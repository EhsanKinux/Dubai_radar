/**
 * Draws the pictures of the introduction and of Home (docs/DECISIONS.md, ADR-034
 * and ADR-035) from the app's own data. README.md in this folder explains how.
 *
 *   npm run pictures                       all of them, into the app
 *   npm run pictures tower room            those with one of these words in their name
 *   npm run pictures tower to=../compare   into another folder, to look at them first
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import sharp from "sharp";

import { map, pictures } from "./list.mjs";
import { priceMap } from "./price-map.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
/** The app's night colour, `--color-night`. */
const NIGHT = [6, 10, 19];
/** The longest that one picture may take. */
const PATIENCE = 5 * 60_000;

const words = process.argv.slice(2);
const to = words.find((word) => word.startsWith("to="))?.slice(3);
const names = words.filter((word) => !word.startsWith("to="));
const wanted = (file) => !names.length || names.some((name) => path.basename(file).includes(name));
const orders = pictures.filter(({ file }) => wanted(file));
if (!orders.length && !wanted(map)) {
  const all = [...pictures.map(({ file }) => path.basename(file)), path.basename(map)];
  console.error(`No picture has such a name. There are: ${all.join(", ")}`);
  process.exit(1);
}
if (!existsSync(path.join(here, ".data", "roads.json"))) {
  console.error("There is nothing to draw from yet: run `npm run pictures:data` first.");
  process.exit(1);
}

async function placeOf(file) {
  const place = to ? path.resolve(to, path.basename(file)) : path.join(root, file);
  await mkdir(path.dirname(place), { recursive: true });
  return place;
}

/* ---- From light to files ---- */

const smooth = (value) => {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
};
const rawOf = (image) => image.raw().toBuffer({ resolveWithObject: true });
const imageOf = ({ data, info }) =>
  sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });

async function save(order, size, pixels) {
  let picture = await rawOf(imageOf({ data: pixels, info: { ...size, channels: 4 } }).flip());
  if (order.cut) picture = await rawOf(imageOf(picture).extract(order.cut));
  if (order.width) picture = await rawOf(imageOf(picture).resize({ width: order.width }));

  const { data, info } = picture;
  const { width, height } = info;
  const fade = (order.fade ?? 0) / 100;
  if (fade || order.darkTop)
    for (let y = 0; y < height; y++) {
      const dark = (order.darkTop ?? 0) * (1 - smooth((y / height - 0.06) / 0.3));
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        NIGHT.forEach((night, i) => (data[at + i] = data[at + i] * (1 - dark) + night * dark));
        if (!fade) continue;
        const [side, end] = [Math.min(x, width - 1 - x) / width, Math.min(y, height - 1 - y) / height];
        data[at + 3] *= smooth(side / fade) * smooth(end / fade);
      }
    }

  const place = await placeOf(order.file);
  const image = () => (order.alpha ? imageOf(picture) : imageOf(picture).removeAlpha());
  const [avif, webp] = order.quality;
  const files = await Promise.all([
    image().avif({ quality: avif, effort: 6 }).toFile(`${place}.avif`),
    image().webp({ quality: webp, effort: 6, alphaQuality: 80 }).toFile(`${place}.webp`),
  ]);
  const weight = files.map(
    (file) => `${file.format === "webp" ? "WebP" : "AVIF"} ${Math.round(file.size / 1024)} KB`,
  );
  console.log(`${path.basename(place)}  ${width} × ${height}, ${weight.join(", ")}`);
}

/* ---- The studio: a small server for one page after the other ---- */

const addressOf = ({ page, ask }) => `/${page}?${new URLSearchParams(ask)}`;
const saving = [];
const scripts = new Map();
let current = 0;
let watch;
let finish;
const finished = new Promise((resolve, reject) => (finish = { resolve, reject }));
const wait = () => {
  clearTimeout(watch);
  watch = setTimeout(() => finish.reject(new Error("This picture takes too long.")), PATIENCE);
};

/** A page with everything it uses in one file. */
async function scriptOf(name) {
  if (!scripts.has(name)) {
    const entry = path.join(here, "studio", name);
    const { outputFiles } = await build({ entryPoints: [entry], bundle: true, write: false, format: "esm" });
    scripts.set(name, outputFiles[0].contents);
  }
  return scripts.get(name);
}

async function answer(request, response) {
  const { pathname, searchParams } = new URL(request.url, "http://studio");
  const file = path.basename(pathname);
  const type = (name) => response.setHeader("content-type", name);

  if (request.method === "POST") {
    const parts = [];
    for await (const part of request) parts.push(part);
    const body = Buffer.concat(parts);
    if (pathname === "/tell") console.log(String(body));
    if (pathname === "/failed") finish.reject(new Error(String(body)));
    if (pathname === "/picture") {
      const size = { width: Number(searchParams.get("width")), height: Number(searchParams.get("height")) };
      saving.push(save(orders[current], size, body));
      current += 1;
      if (current < orders.length) response.write(addressOf(orders[current]));
      else finish.resolve();
      wait();
    }
    return response.end();
  }
  if (pathname.startsWith("/data/")) return response.end(await readFile(path.join(here, ".data", file)));
  if (file.endsWith(".js")) {
    type("text/javascript");
    return response.end(await scriptOf(file));
  }
  if (!orders.some(({ page }) => page === file)) {
    response.statusCode = 404;
    return response.end();
  }
  type("text/html");
  response.end(
    `<!doctype html><meta charset="utf-8"><title>Pictures</title><script type="module" src="/${file}.js"></script>`,
  );
}

/** Edge or Chrome, whichever is there, or the program in `BROWSER_PATH`. */
function findBrowser() {
  const { env } = process;
  const places = [
    env.BROWSER_PATH,
    ...[env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]
      .filter(Boolean)
      .flatMap((base) => [
        path.join(base, "Google/Chrome/Application/chrome.exe"),
        path.join(base, "Microsoft/Edge/Application/msedge.exe"),
      ]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/microsoft-edge",
  ];
  const found = places.find((place) => place && existsSync(place));
  if (!found) throw new Error("Neither Chrome nor Edge was found: set BROWSER_PATH to the program.");
  return found;
}

async function draw() {
  const server = createServer((request, response) => {
    answer(request, response).catch((error) => finish.reject(error));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = `http://127.0.0.1:${server.address().port}${addressOf(orders[0])}`;
  const profile = await mkdtemp(path.join(tmpdir(), "pictures-"));
  const browser = spawn(
    findBrowser(),
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--ignore-gpu-blocklist",
      ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
      address,
    ],
    { stdio: "ignore" },
  );
  const closed = new Promise((resolve) => browser.on("exit", resolve));
  closed.then(() => finish.reject(new Error("The browser closed before the pictures were done.")));
  wait();
  try {
    await finished;
    await Promise.all(saving);
  } finally {
    clearTimeout(watch);
    browser.kill();
    await closed;
    server.close();
    server.closeAllConnections();
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

try {
  if (wanted(map)) {
    const drawing = await priceMap(new URL(".data/", import.meta.url));
    await writeFile(await placeOf(map), drawing);
    console.log(`${path.basename(map)}  ${Math.round(drawing.length / 1024)} KB`);
  }
  if (orders.length) await draw();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
