import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = dirname(fileURLToPath(import.meta.resolve("brackets-viewer/package.json")));
const distDir = join(pkgDir, "dist");
const targetDir = fileURLToPath(new URL("../public/vendor/brackets-viewer", import.meta.url));

mkdirSync(targetDir, { recursive: true });
for (const filename of ["brackets-viewer.min.js", "brackets-viewer.min.css"]) {
  copyFileSync(join(distDir, filename), join(targetDir, filename));
}
