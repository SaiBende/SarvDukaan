import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const evalsDir = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(evalsDir, "..", "src");

// Live evaluation imports the real Sarvam wrappers. Use with
// `node --conditions=react-server --import ./evals/loader.mjs evals/run.mjs`.
function resolveTsCandidate(basePath) {
  const candidates = [basePath, `${basePath}.ts`, path.join(basePath, "index.ts")];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = resolveTsCandidate(path.join(srcRoot, specifier.slice(2)));
      if (target) return { url: target, shortCircuit: true };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentPath = fileURLToPath(context.parentURL);
      const target = resolveTsCandidate(
        path.resolve(path.dirname(parentPath), specifier),
      );
      if (target) return { url: target, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
