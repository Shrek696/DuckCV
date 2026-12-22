// The design agent in the browser, with a fake model in place of the real one.
// tests/agent-wishes.mjs and tests/agent-real.mjs run the real model.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { startStaticServer } from "./server.mjs";

const FAKE_WORKER = `
let calls = 0;
self.onmessage = async ({ data: { id, type, payload } }) => {
  if (type === "load") {
    for (let i = 1; i <= 60; i++) {
      self.postMessage({ type: "progress", loaded: i * 8e6 });
      await new Promise((r) => setTimeout(r, 15));
    }
    self.postMessage({ type: "warming" });
    return self.postMessage({ type: "result", id });
  }
  self.postMessage({ type: "seen", messages: payload.messages });
  const wish = payload.messages.at(-1).content;
  const first = (key) => payload.fields[key][0];
  let text;
  if (wish.includes("BROKEN")) text = "sorry, no";
  else if (wish.includes("ONCE") && calls++ === 0) text = '{"template":"kyoto"}';
  else if (payload.maxChanges) text = JSON.stringify({ reason: "Less space.", spacing: "tight" });
  else text = JSON.stringify({ reason: "<b>Bold</b> idea", template: first("template"), color: "green", headingFont: "Lora", bodyFont: "Inter", columns: 2, spacing: "balanced", headerStyle: "left" });
  await new Promise((r) => setTimeout(r, 60));
  self.postMessage({ type: "result", id, result: { text } });
};`;

const server = await startStaticServer(resolve(import.meta.dirname, "../dist"));
const browser = await chromium.launch();
const problems = [];

async function openAgent({ webgpu }) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("request", (r) => {
    if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(server.baseUrl)) problems.push(`external request: ${r.url()}`);
  });
  await page.route("**/agent-worker.js", (route) => route.fulfill({ contentType: "text/javascript", body: FAKE_WORKER }));
  await page.addInitScript((has) => {
    const adapter = { info: {}, features: new Set(["shader-f16"]) };
    Object.defineProperty(navigator, "gpu", { value: has ? { requestAdapter: async () => adapter } : undefined });
  }, webgpu);
  await page.goto(server.baseUrl);
  await page.click("#start-example-btn");
  await page.waitForSelector(".cv-page-shell svg", { timeout: 40000 });
  await page.click("#tab-agent");
  return page;
}
const state = (page) => page.evaluate(() => structuredClone({ design: window.__duckcvTest.store.state.design, content: window.__duckcvTest.store.state.content }));

async function withWebGpu() {
  const page = await openAgent({ webgpu: true });
  const before = await state(page);
  const facts = await page.textContent(".agent-facts");
  assert.match(facts, /489 MB from Hugging Face/);
  assert.doesNotMatch(await page.textContent("#agent-panel-root"), /null|undefined/);

  // Cancel in the middle of a download, then start again.
  await page.click("#agent-start");
  await page.waitForFunction(() => document.querySelector(".agent-progress")?.value > 0.1);
  await page.click("#agent-cancel");
  await page.waitForSelector("#agent-start");
  assert.equal(await page.locator(".agent-error").count(), 0, "cancel is not an error");
  await page.click("#agent-start");
  await page.waitForSelector("#agent-wish", { timeout: 15000 });

  // Three different previews of the user's own CV.
  await page.fill("#agent-wish", "green please");
  await page.press("#agent-wish", "Enter");
  await page.waitForSelector("#agent-ask", { timeout: 40000 });
  assert.equal(await page.locator(".agent-card .agent-thumb svg").count(), 3);
  const names = await page.locator(".agent-card h4").allTextContents();
  assert.equal(new Set(names).size, 3, `three different designs, got ${names}`);
  assert.doesNotMatch(await page.textContent("#agent-panel-root"), /null|undefined/);
  assert.equal(await page.locator(".agent-reason b").count(), 0, "the model's text is never HTML");
  assert.equal(await page.locator(".agent-reason").first().textContent(), "<b>Bold</b> idea");
  assert.deepEqual(await state(page), before, "suggestions change nothing before Apply");

  // Discard, Apply, Undo.
  await page.locator(".agent-card").first().getByRole("button", { name: "Discard" }).click();
  assert.equal(await page.locator(".agent-card").count(), 2);
  assert.deepEqual(await state(page), before);
  await page.locator(".agent-card").first().getByRole("button", { name: "Apply" }).click();
  const applied = await state(page);
  assert.notEqual(applied.design.template, before.design.template);
  assert.deepEqual(applied.content, before.content, "the CV text is untouched");
  await page.click("#btn-undo");
  assert.deepEqual((await state(page)).design, before.design, "one undo brings the old design back");
  await page.click("#btn-redo");

  // After Apply the agent changes that design. One page is enforced by the layout engine.
  assert.equal(await page.getAttribute('[data-mode="change"]', "aria-pressed"), "true");
  await page.evaluate(() => {
    const { store } = window.__duckcvTest;
    store.applyTemplate("vienna");
    store.updateDesign({ fontSize: 11.5, margins: "generous", spacing: "airy" });
  });
  await page.waitForFunction(() => document.getElementById("page-count-badge").textContent.startsWith("2"));
  await page.fill("#agent-wish", "make it fit one page");
  await page.click("#agent-ask");
  await page.waitForSelector(".agent-card h4", { timeout: 40000 });
  await page.waitForSelector("#agent-ask", { timeout: 40000 });
  assert.equal(await page.locator(".agent-badge").first().textContent(), "1 page");
  await page.locator(".agent-card").first().getByRole("button", { name: "Apply" }).click();
  await page.waitForFunction(() => document.getElementById("page-count-badge").textContent === "1 page");
  const fitted = await state(page);
  assert.ok(fitted.design.fontSize >= 9);
  assert.equal(fitted.design.template, "vienna", "a small change keeps the template");
  assert.deepEqual(fitted.content, before.content);

  // One bad answer is retried, two bad answers give a clear error.
  await page.click('[data-mode="new"]');
  await page.fill("#agent-wish", "ONCE");
  await page.click("#agent-ask");
  await page.waitForSelector("#agent-ask", { timeout: 40000 });
  assert.equal(await page.locator(".agent-card h4").count(), 3);
  await page.fill("#agent-wish", "BROKEN");
  await page.click("#agent-ask");
  await page.waitForSelector(".agent-error");
  assert.match(await page.textContent(".agent-error"), /could not turn that into a design/);

  // The prompt never holds CV text.
  const prompts = await page.evaluate(async () => {
    const seen = [];
    const { client } = window.__duckcvTest.agentPanel;
    client.worker.addEventListener("message", ({ data }) => data.type === "seen" && seen.push(JSON.stringify(data.messages)));
    await client.suggest({ wish: "blue", mode: "change", design: window.__duckcvTest.store.state.design });
    return seen;
  });
  assert.equal(prompts.length, 1);
  for (const secret of ["Astrid", "Lindholm", "Skärgård", "example.test", "Chalmers"]) assert.ok(!prompts[0].includes(secret), `the prompt has ${secret}`);

  // "Delete everything" also stops the agent.
  await page.click("#btn-delete-all");
  await page.click("#dialog-delete-confirm");
  await page.waitForFunction(() => window.__duckcvTest.store.state.content.contact.name === "");
  assert.equal(await page.evaluate(() => window.__duckcvTest.agentPanel.client.worker), null);
}

async function withoutWebGpu() {
  const page = await openAgent({ webgpu: false });
  const before = await state(page);
  await page.waitForSelector(".ready-style");
  assert.equal(await page.locator("#agent-start").count(), 0);
  assert.equal(await page.locator(".ready-style").count(), 8);
  assert.ok(!/\bAI\b/.test(await page.textContent("#agent-panel-root")), "ready-made styles are not called AI");
  await page.locator(".ready-style").nth(4).click();
  const after = await state(page);
  assert.equal(after.design.template, "lisbon");
  assert.deepEqual(after.content, before.content);
  await page.click("#btn-undo");
  assert.deepEqual((await state(page)).design, before.design);
}

try {
  await Promise.all([withWebGpu(), withoutWebGpu()]);
  assert.deepEqual(problems, []);
  console.log("Agent UI: download, cancel, suggestions, apply, undo, one page, retry, error and no WebGPU all work.");
} finally {
  await browser.close();
  await server.close();
}
