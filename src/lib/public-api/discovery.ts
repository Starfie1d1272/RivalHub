export const API_CATALOG_CONTENT_TYPE =
  'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';

export const publicApiDiscoveryLinks = [
  { rel: "service-desc", type: "application/json", href: "/api/public/v1/openapi.json" },
  { rel: "service-meta", type: "application/json", href: "/api/public/v1/meta" },
  { rel: "describedby", type: "text/plain", href: "/llms.txt" },
  { rel: "api-catalog", type: "application/linkset+json", href: "/.well-known/api-catalog" },
] as const;

export function buildApiCatalog(origin: string) {
  return {
    linkset: [
      {
        anchor: `${origin}/.well-known/api-catalog`,
        item: [{ href: `${origin}/api/public/v1/meta` }],
      },
      {
        anchor: `${origin}/api/public/v1/meta`,
        "service-desc": [
          { href: `${origin}/api/public/v1/openapi.json`, type: "application/json" },
        ],
        describedby: [{ href: `${origin}/llms.txt`, type: "text/plain" }],
      },
    ],
  };
}

const datasetDescription =
  "本数据集包含本届公开赛事的参赛队伍与名单、已公开赛果，以及选手与战队的聚合统计；覆盖范围取决于已公开赛果与已确认 Demo 数据的实际范围。";

export function seasonDatasetJsonLd(input: {
  enabled: boolean;
  season: { name: string; slug: string; status: string };
  origin: string;
  organizationName?: string;
}) {
  if (!input.enabled || input.season.status === "draft") return null;
  const publisher = input.organizationName?.trim();
  const datasetSlug = encodeURIComponent(input.season.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: input.season.name,
    description: datasetDescription,
    url: `${input.origin}/${datasetSlug}`,
    isAccessibleForFree: true,
    ...(publisher ? { publisher: { "@type": "Organization", name: publisher } } : {}),
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: `${input.origin}/api/public/v1/seasons/${datasetSlug}/dataset`,
    },
  };
}

/** JSON-LD is embedded in a script element, so "<" must never terminate it. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
