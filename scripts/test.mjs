// Runs all test files at the same time. Each one has its own server and browser.
import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const suites = ["engine", "fonts", "agent-schema", "templates", "editor", "edge-cases", "agent-ui", "browsers"];

const run = (name) =>
  new Promise((done) => {
    const start = Date.now();
    let output = "";
    const child = spawn(process.execPath, [`tests/${name}.mjs`], { cwd: root });
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "PASS" : "FAIL"} ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)\n${output.trimEnd()}\n`);
      done(code === 0);
    });
  });

const results = await Promise.all(suites.map(run));

// Typst needs a C compiler to run outside WebAssembly. GitHub Actions has one.
const has = (cmd) => spawnSync(cmd, ["--version"], { stdio: "ignore" }).status === 0;
if (process.platform !== "win32" || has("gcc")) {
  results.push(spawnSync("cargo", ["test", "--locked"], { cwd: root, stdio: "inherit" }).status === 0);
} else {
  console.log("SKIP cargo test: no C compiler on this computer. It runs in GitHub Actions.");
}

const failed = results.filter((ok) => !ok).length;
console.log(failed === 0 ? "All tests passed." : `${failed} test file(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
