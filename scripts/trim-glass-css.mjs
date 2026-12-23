// Turbopack loader for one file: Glassy UI's `liquid.css` holds the styles of
// all 38 of its components and loads on every page, and the app uses three of
// them (ADR-027). This leaves the rules that can match something in the app
// and drops the rest while building; the copied file itself stays untouched,
// so a re-install keeps working (src/shared/glassyui/README.md).
//
// What is in use is read from the source: every `lg-…` name that appears in
// `src`. A new Glassy component brings its names along and its rules back.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import postcss from "postcss";

const STYLESHEET = /[\\/]glassyui[\\/]styles[\\/]liquid\.css$/;
const CLASS = /\.(lg-[\w-]+)/g;
/** Not part of the app: the copied filters no page mounts, and generated code. */
const SKIPPED = /[\\/](liquid-filters\.tsx|generated)([\\/]|$)/;

async function sourceFiles(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => !SKIPPED.test(file));
}

/** The selector without what is in brackets: `:not(.lg-x)` does not need an `.lg-x`. */
function withoutArguments(selector) {
  let depth = 0;
  let bare = "";
  for (const character of selector) {
    if (character === ")") depth -= 1;
    if (depth === 0) bare += character;
    if (character === "(") depth += 1;
  }
  return bare;
}

export function trim(css, source) {
  const names = new Set(source.match(/lg-[\w-]+/g));
  const canMatch = (selector) =>
    [...withoutArguments(selector).matchAll(CLASS)].every(([, name]) => names.has(name));
  const root = postcss.parse(css);

  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && rule.parent.name.endsWith("keyframes")) return;
    const kept = rule.selectors.filter(canMatch);
    if (kept.length === 0) rule.remove();
    else if (kept.length < rule.selectors.length) rule.selectors = kept;
  });

  // Animations nothing plays any more.
  const played = [source];
  root.walkDecls((declaration) => {
    if (/animation|^--/.test(declaration.prop)) played.push(declaration.value);
  });
  const animations = played.join("\n");
  root.walkAtRules(/keyframes$/, (rule) => {
    if (!animations.includes(rule.params)) rule.remove();
  });

  // Conditions left with nothing in them. An empty `@layer a, b;` sets the order and stays.
  root.walkAtRules(/^(media|supports|layer)$/, (rule) => {
    if (rule.nodes && rule.nodes.every((node) => node.type === "comment")) rule.remove();
  });
  return root.toString();
}

export default function trimGlassCss(css) {
  if (!STYLESHEET.test(this.resourcePath)) return css;
  const done = this.async();
  const folder = path.join(this.rootContext, "src");
  this.addContextDependency(folder);
  sourceFiles(folder)
    .then(async (files) => {
      const texts = await Promise.all(files.map((file) => readFile(file, "utf8")));
      done(null, trim(css, texts.join("\n")));
    })
    .catch(done);
}
