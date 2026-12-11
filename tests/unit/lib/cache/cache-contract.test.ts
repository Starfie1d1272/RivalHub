import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { expect, it } from "vitest";

function sources(dir: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      for (const [nested, source] of sources(path)) found.set(nested, source);
    } else if (/\.tsx?$/.test(entry) && !/\.test\./.test(entry))
      found.set(relative(process.cwd(), path), readFileSync(path, "utf8"));
  }
  return found;
}

const REQUEST_SCOPED_CACHE_MODULES = [
  "next/cache",
  "@/lib/revalidation",
  "@/lib/matches/projection-invalidation/",
];

it("bounds every retained read-model cache with an explicit freshness policy", () => {
  const unbounded: string[] = [];
  for (const [path, source] of sources(resolve("src/lib"))) {
    const [, ...scopes] = source.split('"use cache"');
    scopes.forEach((scope, index) => {
      if (!/cacheLife\(|CachePolicy\(/.test(scope)) unbounded.push(`${path}#${index + 1}`);
    });
  }
  expect(unbounded).toEqual([]);
});

it("keeps scheduler runners and their services free of request-scoped cache modules", () => {
  const files = sources(resolve("src"));
  const seen = new Set<string>();
  const visit = (path: string, direct: boolean) => {
    if (seen.has(path)) return;
    seen.add(path);
    const importPattern =
      /(?:import|export)\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']/g;
    for (const match of files.get(path)!.matchAll(importPattern)) {
      if (match[1]) continue;
      const specifier = match[2] ?? match[3]!;
      const forbidden =
        direct && /^next\//.test(specifier)
          ? specifier
          : REQUEST_SCOPED_CACHE_MODULES.find((module) => specifier.startsWith(module));
      if (forbidden) throw new Error(`${path} imports ${forbidden}`);
      const base = specifier.startsWith("@/")
        ? resolve("src", specifier.slice(2))
        : specifier.startsWith(".")
          ? resolve(dirname(path), specifier)
          : null;
      const target =
        base &&
        [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find((candidate) =>
          files.has(relative(process.cwd(), candidate)),
        );
      if (target) visit(relative(process.cwd(), target), false);
    }
  };
  expect(() => visit("src/lib/scheduler/runners.ts", true)).not.toThrow();
  expect(seen.size).toBeGreaterThan(1);
});
