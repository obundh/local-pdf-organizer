import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "offline/pdf-tool.js",
    "public/pdf-tool.js",
    "PDF-정리함-offline/**",
    ".playwright-cli/**",
    "output/playwright/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
