import { defineConfig } from "orval";

/**
 * Generates the typed API client from the backend's OpenAPI document
 * (docs/DECISIONS.md, ADR-017). Run `npm run api:generate` after the backend
 * exports a new `openapi.json`. Generated files are committed and never edited.
 */
export default defineConfig({
  dubaiRadar: {
    input: {
      target: process.env.DR_OPENAPI ?? "../dubai_radar_backend/openapi.json",
    },
    output: {
      target: "src/shared/api/generated/endpoints.ts",
      schemas: "src/shared/api/generated/model",
      client: "fetch",
      mode: "tags-split",
      clean: true,
      override: {
        mutator: { path: "src/shared/api/fetcher.ts", name: "apiFetch" },
      },
    },
  },
});
