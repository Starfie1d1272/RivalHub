import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomeFiling } from "./HomeFiling";
import { APP_BRAND } from "@/lib/branding";
import { publicApiEnabled } from "@/lib/public-api/instance";
import { readSiteBrand } from "@/lib/settings/branding";
import pkg from "@/../package.json";

async function PublicDataApiLink() {
  await connection();
  if (!publicApiEnabled()) return null;
  return (
    <a href="/llms.txt" className="hover:text-[var(--color-fg)] transition-colors">
      DATA API ↗
    </a>
  );
}

async function OrganizationIdentity() {
  await connection();
  const brand = await readSiteBrand();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {brand.logoPath && (
        // eslint-disable-next-line @next/next/no-img-element -- 站内资源地址，尺寸已由上传校验限制。
        <img src={brand.logoPath} alt="" className="h-5 w-auto" />
      )}
      <span>{brand.name.toUpperCase()}</span>
      {brand.description && <span className="opacity-70">· {brand.description}</span>}
    </div>
  );
}

export function Footer() {
  return (
    <footer
      className="px-7 py-5"
      style={{
        borderTop: "1px solid var(--color-border)",
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        color: "var(--color-fg-dim)",
        letterSpacing: "var(--tracking-ticker)",
      }}
    >
      <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-between sm:pr-13 sm:text-left">
        <div className="space-y-1">
          <Suspense fallback={<div>{APP_BRAND.name.toUpperCase()}</div>}>
            <OrganizationIdentity />
          </Suspense>
          <div>{APP_BRAND.name.toUpperCase()} · OPEN SOURCE ESPORTS TOURNAMENT PLATFORM</div>
        </div>
        <div className="flex gap-3.5 flex-wrap justify-center">
          <a
            href={APP_BRAND.repositoryUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--color-fg)] transition-colors"
          >
            GITHUB ↗
          </a>
          <Link href="/rules" className="hover:text-[var(--color-fg)] transition-colors">
            RULES
          </Link>
          <Link href="/privacy" className="hover:text-[var(--color-fg)] transition-colors">
            PRIVACY
          </Link>
          <Suspense fallback={null}>
            <PublicDataApiLink />
          </Suspense>
          <span style={{ color: "var(--color-accent)" }}>{pkg.version}</span>
        </div>
      </div>
      <Suspense fallback={null}>
        <HomeFiling />
      </Suspense>
    </footer>
  );
}
