import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");

function resolveCargoInvocation() {
  if (process.platform === "win32") {
    const gnuCheck = spawnSync("cargo", ["+stable-x86_64-pc-windows-gnu", "--version"], {
      stdio: "ignore",
      shell: false,
    });
    if (gnuCheck.status === 0) {
      return { cmd: "cargo", prefix: ["+stable-x86_64-pc-windows-gnu"] };
    }
  }
  return { cmd: "cargo", prefix: [] };
}

const LICENSE_FILE = /^(licen[sc]e|copying|notice|unlicense)/i;
const texts = new Map(); // license text -> the packages that use it

function addLicenseTexts(name, dir) {
  let found = false;
  for (const file of readdirSync(dir)) {
    if (!LICENSE_FILE.test(file) || !statSync(join(dir, file)).isFile()) continue;
    const text = readFileSync(join(dir, file), "utf8").replace(/\r/g, "").trim();
    if (!text) continue;
    if (!texts.has(text)) texts.set(text, new Set());
    texts.get(text).add(name);
    found = true;
  }
  return found;
}

function collectRustNotices() {
  const cargo = resolveCargoInvocation();
  const args = ["metadata", "--format-version", "1", "--locked", "--filter-platform", "wasm32-unknown-unknown"];
  const meta = JSON.parse(
    execFileSync(cargo.cmd, [...cargo.prefix, ...args], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  );
  const used = new Set(meta.resolve.nodes.map((node) => node.id));
  const packages = meta.packages.filter((p) => used.has(p.id) && p.name !== "duckcv").sort((a, b) => a.name.localeCompare(b.name));
  const lines = ["=== RUST CRATES ===", ""];
  for (const pkg of packages) {
    const license = pkg.license || (pkg.license_file && "see its license file");
    if (!license) throw new Error(`${pkg.name} has no license`);
    addLicenseTexts(`${pkg.name} ${pkg.version}`, dirname(pkg.manifest_path));
    lines.push(`- ${pkg.name} ${pkg.version} — ${license}${pkg.repository ? ` (${pkg.repository})` : ""}`);
  }
  return [...lines, ""].join("\n");
}

function collectNpmNotices() {
  // Transformers.js has its tokenizer and template packages built in.
  const lines = ["=== JAVASCRIPT PACKAGES ===", ""];
  for (const name of ["@huggingface/transformers", "@huggingface/jinja", "@huggingface/tokenizers", "onnxruntime-web", "onnxruntime-common"]) {
    const dir = join(root, "node_modules", name);
    const { version, license } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    addLicenseTexts(`${name} ${version}`, dir);
    lines.push(`- ${name} ${version} — ${license}`);
  }
  // The onnxruntime packages say MIT but come without the text.
  const mit = readFileSync(join(root, "LICENSE"), "utf8").replace(/\r/g, "");
  const terms = mit.slice(mit.indexOf("Permission is hereby"), mit.indexOf("Brand Asset")).trim();
  texts.set(`MIT License\n\nCopyright (c) Microsoft Corporation\n\n${terms}`, new Set(["onnxruntime-web", "onnxruntime-common"]));
  return [...lines, ""].join("\n");
}

function collectModelNotice() {
  return [
    "=== DESIGN MODEL (downloaded from Hugging Face only after a click) ===",
    "",
    "- Qwen3.5 0.8B by the Qwen team — Apache-2.0 (https://huggingface.co/Qwen/Qwen3.5-0.8B)",
    "  ONNX version: https://huggingface.co/onnx-community/Qwen3.5-0.8B-Text-ONNX",
    "",
  ].join("\n");
}

function collectLicenseTexts() {
  const lines = ["=== LICENSE TEXTS ===", ""];
  for (const [text, names] of texts) lines.push("-".repeat(72), `Used by: ${[...names].join(", ")}`, "", text, "");
  return lines.join("\n");
}

function collectFontNotices() {
  const lines = ["=== BUNDLED FONTS ===", ""];
  const interLic = join(root, "assets", "Inter-LICENSE.txt");
  if (existsSync(interLic)) {
    lines.push("- Inter UI (assets/inter-ui.woff2) — OFL-1.1 (SIL Open Font License 1.1)");
  }
  const manifestPath = join(root, "assets", "fonts", "manifest.json");
  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    for (const font of manifest.fonts || []) {
      lines.push(
        `- ${font.name} (${font.id}) — ${font.license || "OFL-1.1"}${
          font.licenseFile ? ` [assets/fonts/${font.licenseFile}]` : ""
        }`
      );
    }
  }
  const licDir = join(root, "assets", "fonts", "licenses");
  if (existsSync(licDir)) {
    const licFiles = readdirSync(licDir).filter((f) => f.endsWith(".txt")).sort();
    lines.push("");
    lines.push(`Bundled font license files included in assets/fonts/licenses/: ${licFiles.length}`);
  }
  lines.push("");
  return lines.join("\n");
}

const header = [
  "DuckCV — Third-Party Software and Font Notices",
  "==============================================",
  "",
  "DuckCV source code is licensed under the MIT License (see LICENSE).",
  "The sunglasses duck brand logo (assets/duck.png) is excluded from MIT.",
  "",
].join("\n");

const content = [
  header,
  collectFontNotices(),
  collectNpmNotices(),
  collectRustNotices(),
  collectModelNotice(),
  collectLicenseTexts(),
].join("\n");

writeFileSync(join(dist, "THIRD_PARTY_NOTICES.txt"), content, "utf8");
console.log("Generated dist/THIRD_PARTY_NOTICES.txt");
