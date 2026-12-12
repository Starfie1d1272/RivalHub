import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  authenticateMizar,
  readMizarCredentialHash,
  revokeMizarInstallation,
} from "@/lib/mizar/installation";
import { loadBroadcastStats } from "@/lib/mizar/stats";
import { loadMizarMatchDocument, loadMizarScheduleWindow } from "@/lib/mizar/context";
import {
  claimMizarSource,
  recoverMizarClaim,
  claimRecoverySchema,
  recoverLegacyMizarClaim,
  legacyClaimRecoverySchema,
  releaseMizarSource,
  renewMizarSource,
  readMizarSourceStatus,
  sourceClaimSchema,
  sourceReleaseSchema,
  sourceStatusSchema,
} from "@/lib/mizar/source";
import { ingestMizarReliable } from "@/lib/mizar/reliable";
import { ingestMizarReliableV2 } from "@/lib/mizar/reliable-v2";
import { invalidateLiveBeforeBoundary } from "@/lib/runtime/live-snapshots";
import { reliableEventV1Schema } from "@/lib/mizar/protocol";
import { ingestMizarLive } from "@/lib/mizar/live";
import { withMizarRequest, mizarContextResponse, readBoundedMizarJson } from "@/lib/mizar/http";
import { deliverMatchProjectionInvalidations } from "@/lib/matches/projection-invalidation/delivery";
import { revalidateMatchPaths } from "@/lib/revalidation";
import { db } from "@/db/client";
import { eq } from "drizzle-orm";
import { seasons } from "@/db/schema";
import { recordLiveIngestStage, captureException } from "@/lib/observability/server";

type Context = { params: Promise<{ operation: string }> };
export async function GET(request: Request, context: Context) {
  return withMizarRequest(request, "/api/mizar/[operation]", "get", async (diagnostics) => {
    const { operation } = await context.params;
    diagnostics.operation = ["match", "schedule", "source-status", "claim-recovery"].includes(
      operation,
    )
      ? operation
      : "unknown";
    const installation = await authenticateMizar(request.headers.get("authorization"));
    const query = new URL(request.url).searchParams;
    diagnostics.phase = "validate";
    if (operation === "claim-recovery")
      return Response.json(
        { version: 1, legacyScope: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (operation === "source-status") {
      const input = sourceStatusSchema.parse({
        matchId: query.get("matchId"),
        producerInstanceId: query.get("producerInstanceId"),
        liveSessionId: query.get("liveSessionId"),
        authorityRevision: query.get("authorityRevision") ?? undefined,
      });
      diagnostics.phase = "domain";
      return Response.json(
        await readMizarSourceStatus(installation.id, installation.competitionId, input),
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (operation === "match") {
      const matchId = z.uuid().parse(query.get("matchId"));
      diagnostics.phase = "domain";
      return mizarContextResponse(
        request,
        await loadMizarMatchDocument(matchId, installation.competitionId),
      );
    }
    if (operation === "stats") {
      const matchId = z.uuid().parse(query.get("matchId"));
      diagnostics.phase = "domain";
      return mizarContextResponse(
        request,
        await loadBroadcastStats(matchId, installation.competitionId),
      );
    }
    if (operation === "schedule") {
      diagnostics.phase = "domain";
      return mizarContextResponse(
        request,
        await loadMizarScheduleWindow(
          installation.competitionId,
          new Date(query.get("from") ?? ""),
          new Date(query.get("to") ?? ""),
          installation.authorizedByUserId,
        ),
      );
    }
    return new Response(null, { status: 404 });
  });
}

export async function POST(request: Request, context: Context) {
  return withMizarRequest(request, "/api/mizar/[operation]", "post", async (diagnostics) => {
    const receivedAt = performance.now();
    const { operation } = await context.params;
    diagnostics.operation = [
      "live",
      "disconnect",
      "claim",
      "release",
      "renew",
      "reliable",
      "reliable-v2",
      "claim-recovery",
    ].includes(operation)
      ? operation
      : "unknown";
    if (operation === "live") {
      recordLiveIngestStage("received");
      const credentialHash = readMizarCredentialHash(request.headers.get("authorization"));
      diagnostics.phase = "read";
      const input = await readBoundedMizarJson(request, 262_144, 2000);
      diagnostics.phase = "validate";
      const revision = z.coerce
        .number()
        .int()
        .positive()
        .parse(request.headers.get("x-rivalhub-authority"));
      diagnostics.phase = "domain";
      return Response.json(await ingestMizarLive(credentialHash, input, revision, receivedAt));
    }
    if (operation === "disconnect") {
      const installation = await authenticateMizar(request.headers.get("authorization"), {
        allowRevoked: true,
      });
      diagnostics.phase = "domain";
      await revokeMizarInstallation(installation.id, installation.competitionId, installation.id);
      return Response.json({ revoked: true });
    }
    const installation = await authenticateMizar(request.headers.get("authorization"));
    diagnostics.phase = "read";
    const input = await readBoundedMizarJson(
      request,
      operation === "reliable-v2" ? 32_768 : 20_480,
    );
    diagnostics.phase = "validate";
    if (operation === "reliable-v2") {
      const headerAuthority = request.headers.get("x-rivalhub-authority");
      if (headerAuthority !== null && headerAuthority !== "") {
        z.coerce.number().int().positive().parse(headerAuthority);
      }
      diagnostics.phase = "domain";
      const outcome = await ingestMizarReliableV2(
        installation.id,
        installation.competitionId,
        input,
      );
      diagnostics.phase = "revalidation";
      // A duplicate replay commits nothing, so it must not flush presentation caches.
      if (outcome.duplicate) return Response.json(outcome);
      const { matchId } = z.object({ matchId: z.uuid() }).parse(input);
      const shouldInvalidate = [
        "canonicalized",
        "canonicalized_with_warning",
        "needs_attention",
      ].includes(outcome.outcome);
      try {
        const delivery = shouldInvalidate
          ? await deliverMatchProjectionInvalidations("route", [matchId])
          : undefined;
        if (!delivery?.processed) {
          const [season] = await db
            .select({ slug: seasons.slug })
            .from(seasons)
            .where(eq(seasons.id, installation.competitionId));
          if (season) {
            if (shouldInvalidate) revalidateMatchPaths(season.slug, matchId, { mode: "route" });
            else {
              revalidatePath(`/admin/${season.slug}/matches/${matchId}`);
              revalidatePath(`/${season.slug}/matches/${matchId}`);
            }
          }
        }
      } catch (error) {
        // The canonical receipt is already committed; bounded cache lifetimes heal a missed fan-out.
        captureException("mizar.reliable.invalidation_failed", error, {
          scope: "mizar",
          operation: "reliable.invalidate",
          retryable: true,
        });
      }
      return Response.json(outcome);
    }
    if (operation === "claim-recovery") {
      const recovery = z.union([claimRecoverySchema, legacyClaimRecoverySchema]).parse(input);
      diagnostics.phase = "domain";
      return Response.json(
        "legacy" in recovery
          ? await recoverLegacyMizarClaim(installation.id, installation.competitionId, {
              matchId: recovery.matchId,
              producerInstanceId: recovery.producerInstanceId,
              liveSessionId: recovery.liveSessionId,
            })
          : await recoverMizarClaim(installation.id, installation.competitionId, recovery),
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (operation === "claim") {
      const claim = sourceClaimSchema.parse(input);
      diagnostics.phase = "domain";
      return Response.json(
        await claimMizarSource(installation.id, installation.competitionId, claim),
      );
    }
    const revision = z.coerce
      .number()
      .int()
      .positive()
      .parse(request.headers.get("x-rivalhub-authority"));
    if (operation === "renew") {
      const identity = sourceReleaseSchema.parse(input);
      diagnostics.phase = "domain";
      await renewMizarSource(installation.id, installation.competitionId, identity, revision);
      return Response.json({ renewed: true });
    }
    if (operation === "release") {
      const release = sourceReleaseSchema.parse(input);
      diagnostics.phase = "domain";
      await releaseMizarSource(installation.id, installation.competitionId, release, revision);
      return Response.json({ released: true });
    }
    if (operation === "reliable") {
      const envelope = z
        .strictObject({
          event: z.unknown(),
          lineupSteam64: z
            .array(z.string().regex(/^\d{17}$/))
            .max(10)
            .default([]),
        })
        .parse(input);
      diagnostics.phase = "domain";
      const outcome = await ingestMizarReliable(
        installation.id,
        installation.competitionId,
        envelope.event,
        revision,
        envelope.lineupSteam64,
      );
      const event = reliableEventV1Schema.parse(envelope.event);
      // A duplicate replay commits nothing, so it must not flush presentation caches.
      if (outcome.duplicate) return Response.json(outcome);
      invalidateLiveBeforeBoundary(event, revision, outcome.outcome);
      diagnostics.phase = "revalidation";
      const { matchId } = z.object({ matchId: z.uuid() }).parse(envelope.event);
      try {
        const delivery =
          outcome.outcome === "canonicalized"
            ? await deliverMatchProjectionInvalidations("route", [matchId])
            : undefined;
        if (!delivery?.processed) {
          const [season] = await db
            .select({ slug: seasons.slug })
            .from(seasons)
            .where(eq(seasons.id, installation.competitionId));
          if (season) {
            if (outcome.outcome === "canonicalized")
              revalidateMatchPaths(season.slug, matchId, { mode: "route" });
            else {
              revalidatePath(`/admin/${season.slug}/matches/${matchId}`);
              revalidatePath(`/${season.slug}/matches/${matchId}`);
            }
          }
        }
      } catch (error) {
        // The canonical receipt is already committed; bounded cache lifetimes heal a missed fan-out.
        captureException("mizar.reliable.invalidation_failed", error, {
          scope: "mizar",
          operation: "reliable.invalidate",
          retryable: true,
        });
      }
      return Response.json(outcome);
    }
    return new Response(null, { status: 404 });
  });
}
