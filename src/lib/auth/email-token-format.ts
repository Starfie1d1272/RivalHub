import { z } from "zod";

export const emailTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const secondaryEmailLinkProofSchema = z.object({
  requestId: z.uuid(),
  token: emailTokenSchema,
});
