import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const statfsSync = vi.hoisted(() => vi.fn());

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  statfsSync,
}));
vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/settings/service", () => ({
  readInstanceSettingsStrict: vi.fn(),
  SETUP_CLAIM_LOCK_KEY: "rivalhub.setup.claim",
}));

import {
  receiveRestoreArchive,
  RESTORE_ARCHIVE_MAX_BYTES,
  RESTORE_FREE_SPACE_RECHECK_BYTES,
  RestoreUploadError,
} from "@/lib/setup/restore";

const PLENTY = { bavail: 1024 * 1024, bsize: 4096 };
const SHORT = { bavail: 1, bsize: 4096 };

let root: string;
let env: NodeJS.ProcessEnv;
let staging: string;

function requestWith(body: unknown, headers: Record<string, string> = {}): Request {
  return { headers: new Headers(headers), body } as unknown as Request;
}

function streamOf(chunks: unknown[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk as Uint8Array);
      controller.close();
    },
  });
}

/** Yields one chunk, then fails the way a browser abort does. */
function abortingStream(): ReadableStream<Uint8Array> {
  let pulls = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls += 1;
      if (pulls === 1) controller.enqueue(new Uint8Array(4096));
      else controller.error(new Error("client aborted"));
    },
  });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rivalhub-restore-"));
  env = { ...process.env, RIVALHUB_MAINTENANCE_ROOT: root };
  staging = join(root, "requests", "staging");
  statfsSync.mockReturnValue(PLENTY);
});

afterEach(() => {
  statfsSync.mockReset();
  rmSync(root, { recursive: true, force: true });
});

describe("streamed restore archive upload", () => {
  it("rejects a declared size above the cap before touching the disk", async () => {
    const error = await receiveRestoreArchive(
      requestWith(streamOf([]), { "content-length": String(RESTORE_ARCHIVE_MAX_BYTES + 1) }),
      env,
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(RestoreUploadError);
    expect((error as RestoreUploadError).status).toBe(413);
    expect(existsSync(staging)).toBe(false);
  });

  it("removes the partial archive when the stream exceeds the cap", async () => {
    const oversized = { byteLength: RESTORE_ARCHIVE_MAX_BYTES + 1 } as unknown as Uint8Array;

    const error = await receiveRestoreArchive(requestWith(streamOf([oversized])), env).catch(
      (thrown: unknown) => thrown,
    );

    expect((error as RestoreUploadError).status).toBe(413);
    expect(readdirSync(staging)).toEqual([]);
  });

  it("refuses to open the file when the host lacks the reserve", async () => {
    statfsSync.mockReturnValue(SHORT);

    const error = await receiveRestoreArchive(
      requestWith(streamOf([new Uint8Array(16)])),
      env,
    ).catch((thrown: unknown) => thrown);

    expect((error as RestoreUploadError).status).toBe(507);
    expect(readdirSync(staging)).toEqual([]);
  });

  it("removes the partial archive when free space runs out mid-stream", async () => {
    statfsSync.mockReturnValueOnce(PLENTY).mockReturnValue(SHORT);
    const chunk = new Uint8Array(RESTORE_FREE_SPACE_RECHECK_BYTES);

    const error = await receiveRestoreArchive(requestWith(streamOf([chunk])), env).catch(
      (thrown: unknown) => thrown,
    );

    expect((error as RestoreUploadError).status).toBe(507);
    expect(readdirSync(staging)).toEqual([]);
  });

  it("removes the partial archive when the client aborts", async () => {
    const error = await receiveRestoreArchive(requestWith(abortingStream()), env).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("client aborted");
    expect(readdirSync(staging)).toEqual([]);
  });

  it("keeps a complete archive and reports its size", async () => {
    const receipt = await receiveRestoreArchive(
      requestWith(streamOf([new Uint8Array(1024), new Uint8Array(512)])),
      env,
    );

    expect(receipt.bytes).toBe(1536);
    expect(readdirSync(staging)).toEqual([receipt.fileName]);
  });
});
