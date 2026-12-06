import "server-only";

export class BoundedBodyError extends Error {
  constructor(public readonly code: "invalid_body" | "body_timeout" | "payload_too_large") {
    super(code);
  }
}

/** Bound bytes while streaming; Content-Length is untrusted. */
export async function readBoundedRequestBytes(
  request: Request,
  maxBytes: number,
  timeoutMs?: number,
): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) throw new BoundedBodyError("invalid_body");
  let timedOut = false;
  const timer =
    timeoutMs === undefined
      ? undefined
      : setTimeout(() => {
          timedOut = true;
          void reader.cancel().catch(() => {});
        }, timeoutMs);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (timedOut) throw new BoundedBodyError("body_timeout");
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new BoundedBodyError("payload_too_large");
      }
      chunks.push(value);
    }
    if (chunks.length === 1) return chunks[0]!;
    const buffer = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, offset);
      offset += chunk.length;
    }
    return buffer;
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

export { BoundedBodyError as BoundedJsonError };

export async function readBoundedRequestJson(
  request: Request,
  maxBytes: number,
  timeoutMs?: number,
): Promise<unknown> {
  const buffer = await readBoundedRequestBytes(request, maxBytes, timeoutMs);
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer));
  } catch {
    // Malformed JSON/UTF-8 is client input; never retain its parser message/body.
    throw new BoundedBodyError("invalid_body");
  }
}
