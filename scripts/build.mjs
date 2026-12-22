import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

function hasCommand(cmd, args = ["--version"]) {
  const res = spawnSync(cmd, args, { stdio: "ignore", shell: false });
  return res.status === 0;
}

function resolveCargoInvocation() {
  if (process.platform === "win32") {
    // Check if gnu toolchain is installed (needed on Windows hosts without MSVC link.exe)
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

function resolveWasmBindgen() {
  if (hasCommand("wasm-bindgen")) {
    return "wasm-bindgen";
  }
  const localCandidates = [
    join(root, ".agent", "poc-typst", "bin", "wasm-bindgen.exe"),
    join(root, ".local", "bin", "wasm-bindgen.exe"),
    join(root, ".local", "bin", "wasm-bindgen"),
  ];
  for (const candidate of localCandidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    "wasm-bindgen (0.2.130) not found on PATH or in local bin directory. Install with: cargo install --locked wasm-bindgen-cli --version 0.2.130"
  );
}

function run(cmd, args, opts = {}) {
  console.log(`> ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    ...opts,
  });
}

const cargo = resolveCargoInvocation();
const wasmBindgen = resolveWasmBindgen();

console.log("1/4 Compiling Rust Typst engine to wasm32-unknown-unknown...");
const buildArgs = [...cargo.prefix, "build", "--release", "--target", "wasm32-unknown-unknown"];
if (existsSync(join(root, "Cargo.lock"))) {
  buildArgs.push("--locked");
}
run(cargo.cmd, buildArgs);

const wasmIn = join(root, "target", "wasm32-unknown-unknown", "release", "duckcv.wasm");
const vendorDir = join(root, "web", "vendor");
mkdirSync(vendorDir, { recursive: true });

console.log("2/4 Running wasm-bindgen...");
run(wasmBindgen, [
  "--target",
  "web",
  "--out-dir",
  vendorDir,
  "--out-name",
  "duckcv",
  wasmIn,
]);

console.log("3/4 Bundling static assets into dist/...");
run(process.execPath, [join(root, "scripts", "bundle.js")]);

console.log("4/4 Generating THIRD_PARTY_NOTICES.txt...");
run(process.execPath, [join(root, "scripts", "notices.js")]);

console.log("DuckCV build complete -> dist/");
