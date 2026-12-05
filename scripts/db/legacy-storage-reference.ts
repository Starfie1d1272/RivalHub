/** Input parser for historical Supabase export and cutover tools. */
export function legacyPublicStorageReference(value: string): {
  bucket: "team-logos" | "season-public-assets";
  path: string;
} | null {
  const prefix = "storage://public/";
  let relative: string;
  if (value.startsWith(prefix)) relative = value.slice(prefix.length);
  else {
    const url = URL.parse(value);
    if (
      !url ||
      value !== url.origin + url.pathname ||
      !(
        (url.protocol === "https:" &&
          /^(?:[a-z0-9]+\.)supabase\.co$/.test(url.hostname) &&
          !url.port) ||
        url.origin === process.env.RIVALHUB_ASSET_SOURCE_URL ||
        url.origin === process.env.NEXT_PUBLIC_SUPABASE_URL
      )
    )
      return null;
    const path = url.pathname.match(/^\/storage\/v1\/object\/public\/(.+)$/)?.[1];
    if (!path) return null;
    relative = path;
  }
  const [bucket, ...encoded] = relative.split("/");
  if (bucket !== "team-logos" && bucket !== "season-public-assets") return null;
  const parts = encoded.map(decodeURIComponent);
  if (
    !parts.length ||
    parts.some((part) => !part || part === "." || part === ".." || /[/\\%?#\p{Cc}]/u.test(part))
  )
    throw new Error("Invalid legacy public asset path");
  return { bucket, path: parts.join("/") };
}
