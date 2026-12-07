import { spawn } from "node:child_process";

const MAX_OUTPUT_BYTES = 512 * 1024;

export function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

export class SshRunner {
  constructor(config) {
    this.config = config;
    this.cache = {
      serviceContainers: new Map(),
      deployDir: config.deployDir || null,
    };
  }

  buildSshArgs(remoteCommand) {
    const args = [
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=10",
      "-o",
      "ServerAliveInterval=15",
      "-o",
      "ServerAliveCountMax=3",
    ];
    if (this.config.sshPort) {
      args.push("-p", this.config.sshPort);
    }
    if (this.config.sshUser) {
      args.push("-l", this.config.sshUser);
    }
    args.push(this.config.sshHost, remoteCommand);
    return args;
  }

  run(remoteCommand, options = {}) {
    const timeoutMs = options.timeoutMs ?? this.config.sshTimeoutMs;
    const stdin = options.stdin ?? "";
    const abortSignal = options.signal;

    return new Promise((resolve, reject) => {
      if (abortSignal?.aborted) {
        reject(new Error("SSH command cancelled before start"));
        return;
      }

      const child = spawn(this.config.sshBinary, this.buildSshArgs(remoteCommand), {
        stdio: ["pipe", "pipe", "pipe"],
      });

      const stdoutChunks = [];
      const stderrChunks = [];
      let stdoutLen = 0;
      let stderrLen = 0;
      let stdoutTruncated = false;
      let stderrTruncated = false;
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        if (abortSignal) {
          abortSignal.removeEventListener("abort", onAbort);
        }
      };

      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        child.kill("SIGTERM");
        reject(
          new Error(
            "Request cancelled (local SSH process terminated; remote side-effects may be unknown)",
          ),
        );
      };

      if (abortSignal) {
        abortSignal.addEventListener("abort", onAbort, { once: true });
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        child.kill("SIGTERM");
        reject(
          new Error(
            `SSH command timed out after ${timeoutMs}ms (local SSH process terminated; remote state may be unknown)`,
          ),
        );
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        if (stdoutLen < MAX_OUTPUT_BYTES) {
          const remaining = MAX_OUTPUT_BYTES - stdoutLen;
          if (chunk.length > remaining) {
            stdoutChunks.push(chunk.subarray(0, remaining));
            stdoutLen = MAX_OUTPUT_BYTES;
            stdoutTruncated = true;
          } else {
            stdoutChunks.push(chunk);
            stdoutLen += chunk.length;
          }
        } else {
          stdoutTruncated = true;
        }
      });

      child.stderr.on("data", (chunk) => {
        if (stderrLen < MAX_OUTPUT_BYTES) {
          const remaining = MAX_OUTPUT_BYTES - stderrLen;
          if (chunk.length > remaining) {
            stderrChunks.push(chunk.subarray(0, remaining));
            stderrLen = MAX_OUTPUT_BYTES;
            stderrTruncated = true;
          } else {
            stderrChunks.push(chunk);
            stderrLen += chunk.length;
          }
        } else {
          stderrTruncated = true;
        }
      });

      child.on("error", (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      });

      child.on("close", (code, signal) => {
        if (settled) return;
        settled = true;
        cleanup();
        const stdout =
          Buffer.concat(stdoutChunks).toString("utf8") +
          (stdoutTruncated ? "\n...[stdout truncated at 512 KiB]" : "");
        const stderr =
          Buffer.concat(stderrChunks).toString("utf8") +
          (stderrTruncated ? "\n...[stderr truncated at 512 KiB]" : "");
        resolve({
          code: code ?? -1,
          signal,
          stdout,
          stderr,
          stdoutTruncated,
          stderrTruncated,
        });
      });

      if (stdin) {
        child.stdin.write(stdin);
      }
      child.stdin.end();
    });
  }

  async runOrThrow(remoteCommand, options = {}) {
    const result = await this.run(remoteCommand, options);
    if (result.code !== 0) {
      const details = [result.stderr.trim(), result.stdout.trim()].filter(Boolean).join("\n");
      throw new Error(
        `Remote command exited with code ${result.code}${details ? `:\n${details}` : ""}`,
      );
    }
    return result;
  }

  async findOptionalServiceContainer(serviceName, forceRefresh = false, options = {}) {
    if (!forceRefresh && this.cache.serviceContainers.has(serviceName)) {
      return this.cache.serviceContainers.get(serviceName);
    }
    const project = this.config.composeProject;
    const cmd = [
      "docker ps",
      `--filter ${shellQuote(`label=com.docker.compose.project=${project}`)}`,
      `--filter ${shellQuote(`label=com.docker.compose.service=${serviceName}`)}`,
      "--format '{{.Names}}'",
      "| head -n 1",
    ].join(" ");
    const { stdout } = await this.runOrThrow(cmd, { timeoutMs: 15_000, signal: options.signal });
    const name = stdout.trim() || null;
    if (name) {
      this.cache.serviceContainers.set(serviceName, name);
    } else {
      this.cache.serviceContainers.delete(serviceName);
    }
    return name;
  }

  async findServiceContainer(serviceName, forceRefresh = false, options = {}) {
    const name = await this.findOptionalServiceContainer(serviceName, forceRefresh, options);
    if (!name) {
      throw new Error(
        `Could not find running container for compose project=${this.config.composeProject}, service=${serviceName}`,
      );
    }
    return name;
  }

  async getDeployDir(forceRefresh = false, options = {}) {
    if (!forceRefresh && this.cache.deployDir) {
      return this.cache.deployDir;
    }
    const container = await this.findServiceContainer("rivalhub", forceRefresh, options);
    const cmd = `docker inspect --format '{{ index .Config.Labels "com.docker.compose.project.working_dir" }}' ${shellQuote(container)}`;
    const { stdout } = await this.runOrThrow(cmd, { timeoutMs: 15_000, signal: options.signal });
    const dir = stdout.trim();
    if (!dir) {
      throw new Error(
        "Could not auto-detect RivalHub deploy directory. Set RIVALHUB_DEPLOY_DIR env var.",
      );
    }
    this.cache.deployDir = dir;
    return dir;
  }

  async runPsql(sql, options = {}) {
    const asSuperuser = Boolean(options.asSuperuser);
    const dbUser = asSuperuser ? this.config.dbSuperuser : this.config.dbUser;
    const dbName = this.config.dbName;
    const formatArgs = options.tuplesOnly ? ["-t", "-A"] : ["-P", "pager=off"];
    const timeoutMs = options.timeoutMs ?? 30_000;
    const useCommandFlag = Boolean(options.useCommandFlag);
    const pgOptions = [];
    if (options.readOnlySession) {
      pgOptions.push("-c default_transaction_read_only=on");
    }
    if (options.statementTimeoutMs) {
      pgOptions.push(`-c statement_timeout=${options.statementTimeoutMs}`);
    }

    const executeWithContainer = async (container) => {
      const envPart = pgOptions.length
        ? ["-e", shellQuote(`PGOPTIONS=${pgOptions.join(" ")}`)]
        : [];
      const cmdParts = [
        "docker exec",
        useCommandFlag ? "" : "-i",
        ...envPart,
        shellQuote(container),
        "psql",
        "--no-psqlrc",
        "-v",
        "ON_ERROR_STOP=1",
        ...formatArgs,
        "-U",
        shellQuote(dbUser),
        "-d",
        shellQuote(dbName),
      ].filter(Boolean);
      if (useCommandFlag) {
        cmdParts.push("-c", shellQuote(sql));
        return this.run(cmdParts.join(" "), { timeoutMs, signal: options.signal });
      }
      return this.run(cmdParts.join(" "), { stdin: `${sql}\n`, timeoutMs, signal: options.signal });
    };

    let container = await this.findServiceContainer("postgres", false, options);
    let result = await executeWithContainer(container);
    if (result.code !== 0 && /No such container|is not running/i.test(result.stderr)) {
      container = await this.findServiceContainer("postgres", true, options);
      result = await executeWithContainer(container);
    }
    if (result.code !== 0) {
      const details = [result.stderr.trim(), result.stdout.trim()].filter(Boolean).join("\n");
      throw new Error(`psql failed (exit ${result.code}):\n${details}`);
    }
    if (options.returnMeta) {
      return {
        stdout: result.stdout,
        stdoutTruncated: Boolean(result.stdoutTruncated),
      };
    }
    return result.stdout;
  }
}
