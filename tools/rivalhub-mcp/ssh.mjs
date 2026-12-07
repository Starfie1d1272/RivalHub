import { spawn } from "node:child_process";

const MAX_OUTPUT_BYTES = 512 * 1024;

export function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

export class SshRunner {
  constructor(config) {
    this.config = config;
    this.cache = {
      postgresContainer: null,
      appContainer: null,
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

    return new Promise((resolve, reject) => {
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

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill("SIGTERM");
        reject(new Error(`SSH command timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        if (stdoutLen < MAX_OUTPUT_BYTES) {
          const remaining = MAX_OUTPUT_BYTES - stdoutLen;
          stdoutChunks.push(chunk.length > remaining ? chunk.subarray(0, remaining) : chunk);
          stdoutLen += Math.min(chunk.length, remaining);
        } else {
          stdoutTruncated = true;
        }
      });

      child.stderr.on("data", (chunk) => {
        if (stderrLen < MAX_OUTPUT_BYTES) {
          const remaining = MAX_OUTPUT_BYTES - stderrLen;
          stderrChunks.push(chunk.length > remaining ? chunk.subarray(0, remaining) : chunk);
          stderrLen += Math.min(chunk.length, remaining);
        } else {
          stderrTruncated = true;
        }
      });

      child.on("error", (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });

      child.on("close", (code, signal) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const stdout =
          Buffer.concat(stdoutChunks).toString("utf8") +
          (stdoutTruncated ? "\n...[stdout truncated at 512 KiB]" : "");
        const stderr =
          Buffer.concat(stderrChunks).toString("utf8") +
          (stderrTruncated ? "\n...[stderr truncated at 512 KiB]" : "");
        resolve({ code: code ?? -1, signal, stdout, stderr });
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

  async findServiceContainer(serviceName, forceRefresh = false) {
    const cacheKey = serviceName === "postgres" ? "postgresContainer" : "appContainer";
    if (!forceRefresh && this.cache[cacheKey]) {
      return this.cache[cacheKey];
    }
    const project = this.config.composeProject;
    const cmd = [
      "docker ps",
      `--filter ${shellQuote(`label=com.docker.compose.project=${project}`)}`,
      `--filter ${shellQuote(`label=com.docker.compose.service=${serviceName}`)}`,
      "--format '{{.Names}}'",
      "| head -n 1",
    ].join(" ");
    const { stdout } = await this.runOrThrow(cmd, { timeoutMs: 15_000 });
    const name = stdout.trim();
    if (!name) {
      throw new Error(
        `Could not find running container for compose project=${project}, service=${serviceName}`,
      );
    }
    this.cache[cacheKey] = name;
    return name;
  }

  async getDeployDir(forceRefresh = false) {
    if (!forceRefresh && this.cache.deployDir) {
      return this.cache.deployDir;
    }
    const container = await this.findServiceContainer("rivalhub", forceRefresh);
    const cmd = `docker inspect --format '{{ index .Config.Labels "com.docker.compose.project.working_dir" }}' ${shellQuote(container)}`;
    const { stdout } = await this.runOrThrow(cmd, { timeoutMs: 15_000 });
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

    const executeWithContainer = async (container) => {
      const cmd = [
        "docker exec -i",
        shellQuote(container),
        "psql",
        "-v",
        "ON_ERROR_STOP=1",
        ...formatArgs,
        "-U",
        shellQuote(dbUser),
        "-d",
        shellQuote(dbName),
      ].join(" ");
      return this.run(cmd, { stdin: `${sql}\n`, timeoutMs });
    };

    let container = await this.findServiceContainer("postgres");
    let result = await executeWithContainer(container);
    if (result.code !== 0 && /No such container|is not running/i.test(result.stderr)) {
      container = await this.findServiceContainer("postgres", true);
      result = await executeWithContainer(container);
    }
    if (result.code !== 0) {
      const details = [result.stderr.trim(), result.stdout.trim()].filter(Boolean).join("\n");
      throw new Error(`psql failed (exit ${result.code}):\n${details}`);
    }
    return result.stdout;
  }
}
