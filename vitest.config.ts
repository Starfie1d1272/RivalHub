import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  // Next.js preserves JSX for its compiler; Vite 8 must lower it for tests.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
      tests: resolve(__dirname, "./tests"),
      "server-only": resolve(__dirname, "./tests/mocks/server-only.ts"),
    },
  },
  test: {
    globals: true,
    pool: process.env.CI ? "threads" : "forks",
    isolate: true,
    reporters: ["default", ...(process.env.GITHUB_ACTIONS === "true" ? ["github-actions"] : [])],
    projects: [
      {
        extends: true,
        test: {
          name: "unit-domain-node",
          environment: "node",
          // Negated includes keep the same file set while letting --exclude reach this
          // project; a project-level exclude would override the CLI flag entirely.
          include: [
            "tests/unit/**/*.test.ts",
            "tests/unit/**/*.test.mjs",
            "src/**/*.test.ts",
            "!tests/unit/actions/**",
            "!tests/unit/api/**",
            "!tests/unit/app/**",
            "!tests/unit/db/**",
            "!tests/unit/release/**",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "unit-server-node",
          environment: "node",
          include: [
            "tests/unit/actions/**/*.test.ts",
            "tests/unit/api/**/*.test.ts",
            "tests/unit/app/**/*.test.ts",
            "tests/unit/db/**/*.test.ts",
            "tests/unit/release/**/*.test.ts",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "unit-react-jsdom",
          environment: "jsdom",
          pool: "forks",
          setupFiles: ["./tests/setup-dom.ts"],
          include: ["tests/unit/**/*.test.tsx", "src/**/*.test.tsx"],
        },
      },
    ],
  },
});
