#!/usr/bin/env node
import process from "node:process";
import readline from "node:readline";
import { loadConfig } from "./config.mjs";
import { SshRunner } from "./ssh.mjs";
import { getToolDefinitions, handleToolCall } from "./tools.mjs";

const SERVER_INFO = {
  name: "rivalhub-mcp",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  "2024-11-05",
  "2025-03-26",
  "2025-06-18",
  "2025-11-25",
]);

const config = loadConfig();
const ssh = new SshRunner(config);
const inFlight = new Map();

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return;
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;

  if (method === "notifications/initialized") {
    return;
  }

  if (method === "notifications/cancelled") {
    const targetId = params?.requestId;
    if (targetId !== undefined && targetId !== null) {
      const controller = inFlight.get(targetId);
      if (controller) {
        controller.abort();
      }
    }
    return;
  }

  if (isNotification) {
    return;
  }

  try {
    switch (method) {
      case "initialize": {
        const requestedVersion = params?.protocolVersion;
        const protocolVersion =
          typeof requestedVersion === "string" && SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
            ? requestedVersion
            : "2024-11-05";
        sendResult(id, {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: SERVER_INFO,
        });
        return;
      }

      case "ping": {
        sendResult(id, {});
        return;
      }

      case "tools/list": {
        sendResult(id, { tools: getToolDefinitions(config) });
        return;
      }

      case "tools/call": {
        const toolName = params?.name;
        const toolArgs = params?.arguments ?? {};
        if (typeof toolName !== "string") {
          sendError(id, -32602, "Missing tool name");
          return;
        }
        const controller = new AbortController();
        inFlight.set(id, controller);
        try {
          const result = await handleToolCall(toolName, toolArgs, ssh, config, {
            signal: controller.signal,
          });
          if (controller.signal.aborted) {
            return;
          }
          const text = typeof result === "string" ? result : result.text;
          const isError = typeof result === "string" ? false : Boolean(result.isError);
          sendResult(id, {
            content: [{ type: "text", text }],
            isError,
          });
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }
          const message = error instanceof Error ? error.message : String(error);
          sendResult(id, {
            content: [{ type: "text", text: `Error: ${message}` }],
            isError: true,
          });
        } finally {
          inFlight.delete(id);
        }
        return;
      }

      default:
        sendError(id, -32601, `Method not found: ${String(method)}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    sendError(id, -32603, message);
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    process.stderr.write(`[rivalhub-mcp] Invalid JSON input: ${String(error)}\n`);
    return;
  }
  void handleMessage(parsed);
});

process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
