import { z } from "zod";

// Research ZIP versions accepted by both the archive endpoint and PRISM.
// Extend the match_demo_archives CHECK in the same migration when adding one.
export const researchZipVersion = z.enum([
  "cs2-demo-format/3.0",
  "cs2-demo-format/3.1",
  "cs2-demo-format/3.2",
]);
