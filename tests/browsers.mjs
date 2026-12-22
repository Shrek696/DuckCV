// A short check in Firefox and Safari's engine, and fast clicking that must not break anything.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { startStaticServer } from "./server.mjs";

const server = await startStaticServer(resolve(import.meta.dirname, "../dist"));
const all = { chromium, firefox, webkit };
const names = process.argv.length > 2 ? process.argv.slice(2) : ["chromium"];

async function check(name) {
  const browser = await all[name].launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    await page.goto(server.baseUrl);
    await page.click("#start-example-btn");
    await page.waitForSelector(".cv-page-shell svg", { timeout: 60000 });
    // Switch template and type without waiting for the page to be drawn.
    for (const button of await page.locator(".mini-tpl-btn").all()) await button.click({ noWaitAfter: true });
    for (const id of ["oslo", "tokyo", "vienna", "oxford"]) await page.click(`.mini-tpl-btn[data-template-id="${id}"]`);
    await page.fill("#contact-name", "Åsa Öberg");
    for (let i = 0; i < 6; i++) await page.click("#btn-undo");
    for (let i = 0; i < 6; i++) await page.click("#btn-redo");
    assert.equal(await page.inputValue("#contact-name"), "Åsa Öberg");
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-download-pdf")]);
    assert.equal(readFileSync(await download.path()).subarray(0, 5).toString(), "%PDF-");
    await page.click("#tab-agent");
    await page.waitForSelector("#agent-start, .ready-style");
    await page.setViewportSize({ width: 390, height: 800 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${overflow}px wider than a 390px window`);
    assert.deepEqual(problems, []);
    console.log(`${name}: works`);
  } finally {
    await browser.close();
  }
}

const results = await Promise.allSettled(names.map(check));
await server.close();
for (const r of results) if (r.status === "rejected") console.error(r.reason);
process.exit(results.every((r) => r.status === "fulfilled") ? 0 : 1);
