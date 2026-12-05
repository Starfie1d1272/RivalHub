import { z } from "zod";
import { readLiveSnapshot } from "@/lib/runtime/live-snapshots";

const headers = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(_request: Request, context: { params: Promise<{ matchId: string }> }) {
  const id = z.uuid().safeParse((await context.params).matchId);
  if (!id.success) return new Response(null, { status: 400, headers });
  const frame = readLiveSnapshot(id.data);
  return frame ? Response.json(frame, { headers }) : new Response(null, { status: 204, headers });
}
