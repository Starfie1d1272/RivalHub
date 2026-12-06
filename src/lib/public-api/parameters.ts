import { notFound } from "./http";
import { id, slug } from "./schemas";

export async function readSlug(context: { params: Promise<{ slug: string }> }) {
  const parsed = slug.safeParse((await context.params).slug);
  if (!parsed.success) throw notFound();
  return parsed.data;
}

export function readId(value: string) {
  const parsed = id.safeParse(value);
  if (!parsed.success) throw notFound();
  return parsed.data.toLowerCase();
}
