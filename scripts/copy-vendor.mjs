/**
 * Copies the files the map libraries load at runtime from their own URLs into
 * `public/vendor/` (docs/DECISIONS.md, ADR-011 and ADR-012):
 *
 * - MapLibre's web worker, which the code-split library can't locate itself;
 * - CesiumJS's prebuilt bundle, workers and assets. Cesium is loaded as a
 *   script on demand instead of going through the app bundler: it is several
 *   megabytes, only the 3D city needs it, and its workers and assets must sit
 *   at a known base URL anyway.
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
  const cesiumVersion = await versionOf("cesium");

  await rm(vendorDir, { recursive: true, force: true });

  const maplibreDir = path.join(vendorDir, `maplibre-${maplibreVersion}`);
  await mkdir(maplibreDir, { recursive: true });
  await cp(
    path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
    path.join(maplibreDir, "maplibre-gl-worker.mjs"),
  );

  const cesiumSource = path.join(root, "node_modules", "cesium", "Build", "Cesium");
  const cesiumDir = path.join(vendorDir, `cesium-${cesiumVersion}`);
  for (const entry of ["Cesium.js", "Workers", "Assets", "ThirdParty", "Widgets"]) {
    await cp(path.join(cesiumSource, entry), path.join(cesiumDir, entry), { recursive: true });
  }

  console.log(`Vendor files ready: maplibre ${maplibreVersion}, cesium ${cesiumVersion}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
