import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testsDir, "..");
const srcRoot = path.join(repoRoot, "src");
const stubDir = path.join(testsDir, "stubs");

// Service tests replace external I/O (Supabase, Twilio, Sarvam) with the
// deterministic in-memory stubs shared by the checked-in test suites.
const serviceStubs = {
  "@/lib/db": path.join(stubDir, "db.mjs"),
  "@/lib/twilio/client": path.join(stubDir, "twilio.mjs"),
  "@/lib/sarvam/llm": path.join(stubDir, "sarvam.mjs"),
  "@/lib/sarvam/stt": path.join(stubDir, "stt.mjs"),
  "@/lib/sarvam/tts": path.join(stubDir, "tts.mjs"),
  "@/lib/sarvam/translate": path.join(stubDir, "translate.mjs"),
  "@/lib/sarvam/vision": path.join(stubDir, "vision.mjs"),
  "@/lib/supabase/storage": path.join(stubDir, "storage.mjs"),
};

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
    if (Object.hasOwn(serviceStubs, specifier)) {
      return { url: pathToFileURL(serviceStubs[specifier]).href, shortCircuit: true };
    }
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
