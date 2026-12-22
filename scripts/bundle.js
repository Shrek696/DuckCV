import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// Copy static top-level files
for (const file of ["index.html", "404.html", "LICENSE"]) {
  const src = join(root, file);
  if (existsSync(src)) {
    cpSync(src, join(dist, file));
  }
}

// Copy assets/ and web/
for (const dir of ["assets", "web"]) {
  const src = join(root, dir);
  if (existsSync(src)) {
    cpSync(src, join(dist, dir), { recursive: true });
  }
}

// Vendor Transformers.js and its ONNX Runtime, so no code is loaded from a CDN.
const nodeModules = join(root, "node_modules");
const vendorFiles = [
  ["@huggingface/transformers/dist", "transformers.min.js"],
  ["onnxruntime-web/dist", "ort-wasm-simd-threaded.asyncify.mjs"],
  ["onnxruntime-web/dist", "ort-wasm-simd-threaded.asyncify.wasm"],
];
const vendorTargets = [join(root, "web/vendor/transformers"), join(dist, "web/vendor/transformers")];
for (const target of vendorTargets) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  for (const [dir, name] of vendorFiles) {
    cpSync(join(nodeModules, dir, name), join(target, name));
  }
}

// Ensure GitHub Pages serves dotfiles/nested assets cleanly without Jekyll
writeFileSync(join(dist, ".nojekyll"), "", "utf8");
console.log("Bundled static files into dist/");
