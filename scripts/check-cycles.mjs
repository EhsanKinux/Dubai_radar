// Fails when files of `src` import each other in a circle (ADR-027). ESLint's
// own `import/no-cycle` finds the same ones but takes 40 seconds; this takes
// one. Type-only imports vanish in the build, so they may point back.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const { config } = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent({ ...config, include: [], files: ["next.config.ts"] }, ts.sys, root);
const cache = ts.createModuleResolutionCache(root, (name) => name, options);

const files = readdirSync(path.join(root, "src"), { recursive: true })
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => path.join(root, "src", name));

/** The files a file needs at run time, as it loads. */
function needs(file) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);
  return source.statements.flatMap((statement) => {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) return [];
    if (!statement.moduleSpecifier || statement.isTypeOnly || statement.importClause?.isTypeOnly) return [];
    const names = statement.importClause?.namedBindings;
    const onlyTypes =
      names && ts.isNamedImports(names) && !statement.importClause.name && names.elements.length > 0
        ? names.elements.every((element) => element.isTypeOnly)
        : false;
    if (onlyTypes) return [];
    const found = ts.resolveModuleName(statement.moduleSpecifier.text, file, options, ts.sys, cache);
    const target = found.resolvedModule;
    return target && !target.isExternalLibraryImport ? [path.normalize(target.resolvedFileName)] : [];
  });
}

const graph = new Map(files.map((file) => [path.normalize(file), needs(file)]));
const finished = new Set();
const circles = [];

function visit(file, trail) {
  if (finished.has(file)) return;
  const start = trail.indexOf(file);
  if (start !== -1) {
    circles.push([...trail.slice(start), file]);
    return;
  }
  for (const next of graph.get(file) ?? []) visit(next, [...trail, file]);
  finished.add(file);
}
for (const file of graph.keys()) visit(file, []);

for (const circle of circles) {
  console.error(`Import circle: ${circle.map((file) => path.relative(root, file)).join(" -> ")}`);
}
if (circles.length > 0) process.exit(1);
console.log(`No import circles in ${files.length} files.`);
