/**
 * Copies MapLibre's web worker into `public/vendor/` (docs/DECISIONS.md,
 * ADR-011): the code-split library can't locate it itself.
 *
 * Folders are versioned (`maplibre-6.18.0`), so a library update never runs
 * against files cached from the previous one. Runs before `dev` and `build`;
 * `public/vendor/` is git-ignored.
 */
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const vendorDir = path.join(root, "public", "vendor");

async function versionOf(pkg) {
  const json = JSON.parse(await readFile(path.join(root, "node_modules", pkg, "package.json"), "utf8"));
  return json.version;
}

async function main() {
  const maplibreVersion = await versionOf("maplibre-gl");

  await rm(vendorDir, { recursive: true, force: true });

  const maplibreDir = path.join(vendorDir, `maplibre-${maplibreVersion}`);
  await mkdir(maplibreDir, { recursive: true });
  await cp(
    path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
    path.join(maplibreDir, "maplibre-gl-worker.mjs"),
  );

  console.log(`Vendor files ready: maplibre ${maplibreVersion}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
