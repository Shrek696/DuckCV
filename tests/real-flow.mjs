// The full flow with the real model and a real graphics card. It checks every
// network request for CV data, and takes the screenshots for the README.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { startStaticServer } from "./server.mjs";

const root = resolve(import.meta.dirname, "..");
const shots = resolve(root, "docs/screenshots");
mkdirSync(shots, { recursive: true });
const SECRETS = ["CANARY-NAME", "CANARY-JOB", "Astrid", "Lindholm", "Skärgård", "example.test"];

const server = await startStaticServer(resolve(root, "dist"), 4791);
const context = await chromium.launchPersistentContext(resolve(root, ".agent/browser-profile"), {
  channel: "chromium",
  viewport: { width: 1440, height: 900 },
  args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"],
});
const hosts = new Set();
const problems = [];
context.on("request", (request) => {
  if (/^(data|blob):/.test(request.url())) return;
  const url = new URL(request.url());
  if (url.href.startsWith(server.baseUrl)) {
    if (request.method() !== "GET") problems.push(`${request.method()} ${url}`);
  } else {
    hosts.add(url.hostname);
    if (process.argv.includes("--log")) console.log(request.method(), url.href, request.headers().range || "");
  }
  const sent = decodeURIComponent(url.href) + (request.postData() || "") + JSON.stringify(request.headers());
  for (const secret of SECRETS) if (sent.includes(secret)) problems.push(`${secret} was sent to ${url.hostname}`);
});

try {
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await page.goto(server.baseUrl);
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase("duckcv_db_v1"); });
  await page.reload({ waitUntil: "networkidle" });
  for (const [width, height] of [[1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${shots}/start-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.click("#start-example-btn");
  await page.waitForSelector(".cv-page-shell svg", { timeout: 40000 });
  await page.waitForSelector(".toast", { state: "detached" });
  for (const [width, height] of [[1920, 1080], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${shots}/editor-${width}.png` });
  }

  await page.click("#tab-agent");
  await page.waitForSelector("#agent-start");
  assert.ok(![...hosts].some((h) => h.includes("huggingface")), "no model request before the click");
  await page.click("#agent-start");
  await page.waitForSelector("#agent-wish", { timeout: 120000 });

  // From here on, the text is something that must never leave the page.
  const wishes = [["new", "modern, blue, for an IT job"], ["change", "less color"], ["change", "make it fit one page"]];
  for (const [i, [mode, wish]] of wishes.entries()) {
    const start = Date.now();
    await page.click(`[data-mode="${mode}"]`);
    await page.fill("#agent-wish", wish);
    await page.click("#agent-ask");
    await page.waitForSelector("#agent-stop");
    await page.waitForSelector("#agent-ask", { timeout: 90000 });
    const cards = await page.locator(".agent-card h4").allTextContents();
    console.log(`${wish}: ${cards.length} designs in ${((Date.now() - start) / 1000).toFixed(1)} s: ${cards.join(", ")} | ${(await page.locator(".agent-reason").allTextContents()).join(" | ")}`);
    assert.ok(cards.length > 0, `no design for: ${wish}`);
    if (i === 0) {
      await page.waitForTimeout(1200);
      await page.locator("#agent-status").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${shots}/agent-designs.png` });
    }
    await page.locator(".agent-card").first().getByRole("button", { name: "Apply" }).click();
    if (i === 0) {
      await page.evaluate(() => window.__duckcvTest.store.updateContent((c) => {
        c.contact.name = "CANARY-NAME";
        c.sections[1].items[0].summary = "CANARY-JOB";
      }));
    }
    await page.waitForTimeout(400);
  }
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-download-pdf")]);
  assert.match(download.suggestedFilename(), /\.pdf$/);

  assert.deepEqual(problems, []);
  const allowed = /(^|\.)(huggingface\.co|hf\.co)$/;
  for (const host of hosts) assert.match(host, allowed);
  console.log(`Hosts contacted: ${[...hosts].join(", ") || "none, the model was saved"}. No CV data was sent.`);
} finally {
  await context.close();
  await server.close();
}
