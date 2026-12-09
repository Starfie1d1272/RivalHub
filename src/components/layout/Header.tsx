import { cache, Suspense } from "react";
import { ProductTelemetry } from "@/components/telemetry/ProductTelemetry";
import { telemetryBootstrap } from "@/lib/telemetry/server";
import { eq } from "drizzle-orm";
import { connection } from "next/server";

import { db } from "@/db/client";
import { steamProfiles, users } from "@/db/schema";
import { getCurrentUserAuthorization } from "@/lib/auth/session";

import { HeaderClient } from "./HeaderClient";
import { HeaderNavigationFallback } from "./HeaderNavigation";
import { HeaderPublicNavigation } from "./HeaderPublicNavigation";
import { HeaderViewerClient } from "./HeaderViewerClient";
import type { HeaderSession } from "./Header.types";

const getHeaderViewer = cache(
  async (): Promise<{
    session: HeaderSession;
    avatarUrl: string | null;
    personaName: string | null;
    displayName: string | null;
    perfectName: string | null;
    email: string | null;
  } | null> => {
    const authorization = await getCurrentUserAuthorization();
    if (!authorization) return null;

    const [user] = await db
      .select({
        avatarUrl: steamProfiles.avatarUrl,
        personaName: steamProfiles.personaName,
        displayName: users.displayName,
        perfectName: users.perfectName,
        email: users.email,
      })
      .from(users)
      .leftJoin(steamProfiles, eq(users.steam64, steamProfiles.steam64))
      .where(eq(users.id, authorization.userId))
      .limit(1);

    return {
      session: {
        userId: authorization.userId,
        isAdmin: authorization.role === "super_admin" || authorization.seasonIds.length > 0,
        isSuperAdmin: authorization.role === "super_admin",
      },
      avatarUrl: user?.avatarUrl ?? null,
      personaName: user?.personaName ?? null,
      displayName: user?.displayName ?? null,
      perfectName: user?.perfectName ?? null,
      email: user?.email ?? null,
    };
  },
);

async function HeaderViewer({ variant }: { variant: "desktop" | "mobile" }) {
  // iron-session evaluates cookie expiry against the current time while unsealing.
  // Keep that work behind this smallest real-request Suspense island so the
  // public header shell and navigation remain eligible for prerender/prefetch.
  await connection();
  const viewer = await getHeaderViewer();
  const telemetry =
    variant === "desktop" ? await telemetryBootstrap(viewer?.session ?? null) : null;
  return (
    <>
      {variant === "desktop" && <ProductTelemetry config={telemetry} />}
      <HeaderViewerClient
        variant={variant}
        session={viewer?.session ?? null}
        avatarUrl={viewer?.avatarUrl}
        personaName={viewer?.personaName}
        displayName={viewer?.displayName}
        perfectName={viewer?.perfectName}
        email={viewer?.email}
      />
    </>
  );
}

function HeaderViewerFallback({ variant }: { variant: "desktop" | "mobile" }) {
  if (variant === "mobile") return null;
  return (
    <div className="hidden sm:block">
      <span
        aria-hidden="true"
        className="inline-flex h-7 min-w-12 items-center justify-center rounded-sm border border-[var(--color-border)] px-2 text-xs font-bold text-[var(--color-fg-mid)]"
        style={{ fontFamily: "var(--font-mono)", letterSpacing: "var(--tracking-label)" }}
      >
        登录
      </span>
    </div>
  );
}

export function Header() {
  return (
    <HeaderClient
      desktopNavigation={
        <Suspense fallback={<HeaderNavigationFallback />}>
          <HeaderPublicNavigation />
        </Suspense>
      }
      mobileNavigation={
        <Suspense fallback={<HeaderNavigationFallback mobile />}>
          <HeaderPublicNavigation mobile />
        </Suspense>
      }
      desktopViewer={
        <Suspense fallback={<HeaderViewerFallback variant="desktop" />}>
          <HeaderViewer variant="desktop" />
        </Suspense>
      }
      mobileViewer={
        <Suspense fallback={<HeaderViewerFallback variant="mobile" />}>
          <HeaderViewer variant="mobile" />
        </Suspense>
      }
    />
  );
}
