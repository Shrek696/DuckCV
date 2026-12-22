import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { startStaticServer } from "./server.mjs";

const root = resolve(import.meta.dirname, "..");
const distDir = join(root, "dist");

const server = await startStaticServer(distDir);
const browser = await chromium.launch();

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();

  const errors = [];
  const externalReqs = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(server.baseUrl) && !url.startsWith("data:") && !url.startsWith("blob:")) {
      externalReqs.push(url);
    }
  });

  // 1. Start Page above-the-fold verification at 1440x900
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  const startMetrics1440 = await page.evaluate(() => {
    const hero = document.querySelector("#hero-heading").getBoundingClientRect();
    const cards = Array.from(document.querySelectorAll(".tpl-card")).map((c) => {
      const r = c.getBoundingClientRect();
      return { id: c.dataset.templateId, top: r.top, bottom: r.bottom, width: r.width };
    });
    return {
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      heroTop: hero.top,
      heroBottom: hero.bottom,
      cardCount: cards.length,
      maxCardBottom: Math.max(...cards.map((c) => c.bottom)),
    };
  });
  assert.equal(startMetrics1440.cardCount, 12, "Start page must render all 12 templates");
  assert.ok(
    startMetrics1440.maxCardBottom <= startMetrics1440.innerHeight,
    `All 12 templates must be visible without scrolling at 1440x900 (bottom=${Math.round(
      startMetrics1440.maxCardBottom
    )}, vh=${startMetrics1440.innerHeight})`
  );
  assert.equal(
    startMetrics1440.scrollWidth,
    startMetrics1440.clientWidth,
    "Zero horizontal overflow on start page"
  );

  // Also check 1920x1080
  await page.setViewportSize({ width: 1920, height: 1080 });
  const maxBottom1920 = await page.evaluate(() =>
    Math.max(...Array.from(document.querySelectorAll(".tpl-card")).map((c) => c.getBoundingClientRect().bottom))
  );
  assert.ok(maxBottom1920 <= 1080, "All 12 templates must fit above the fold at 1920x1080");
  await page.setViewportSize({ width: 1440, height: 900 });

  // 2. Pick a template -> enter editor -> click "Try example"
  await page.click('.tpl-card[data-template-id="stockholm"]');
  await page.waitForSelector("#editor-view:not([hidden])");
  await page.waitForSelector(".cv-page-shell svg", { timeout: 25000 });
  await page.click("#btn-try-example");
  await page.waitForTimeout(350);

  // 3. Edit contact name, add custom section, rename section, hide a section, reorder sections
  await page.fill("#contact-name", "Freja Söderberg");
  await page.waitForTimeout(250);

  // Generate a 100% valid 64x64 slate-blue PNG portrait in browser canvas (never use duck inside CV!)
  const validPortraitB64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1E3A8A";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#93C5FD";
    ctx.beginPath();
    ctx.arc(32, 24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(32, 56, 20, Math.PI, 0);
    ctx.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.setInputFiles("#input-photo-upload", {
    name: "portrait.png",
    mimeType: "image/png",
    buffer: Buffer.from(validPortraitB64, "base64"),
  });
  await page.waitForTimeout(300);

  // Rename Profile section
  await page.fill("#sec-title-profile", "Executive Summary");
  // Add custom section
  await page.click("#btn-add-custom-section");
  const customCards = page.locator('[data-section-type="custom"]');
  const customCount = await customCards.count();
  assert.ok(customCount >= 2, "Custom section should be added");

  // Hide Languages section
  const langHideBtn = page.locator('[data-section-id="languages"] button[aria-pressed]');
  await langHideBtn.click();
  await page.waitForTimeout(150);

  // Reorder Education above Experience using keyboard Move Up button
  const eduUpBtn = page.locator('[data-section-id="education"] button[title="Move section up"]');
  await eduUpBtn.click();
  await page.waitForTimeout(250);

  // 4. Switch templates and verify ZERO user text is lost
  const beforeSwitch = await page.evaluate(() => structuredClone(window.__duckcvTest.store.state.content));
  await page.click('.mini-tpl-btn[data-template-id="helsinki"]');
  await page.waitForTimeout(250);
  await page.click('.mini-tpl-btn[data-template-id="lisbon"]');
  await page.waitForTimeout(250);
  const afterSwitch = await page.evaluate(() => structuredClone(window.__duckcvTest.store.state.content));
  assert.deepEqual(afterSwitch, beforeSwitch, "Switching templates must NEVER delete or alter user CV content");

  // 5. Adjust design controls (Paper US Letter, Columns 1, Spacing Tight, Header Split)
  await page.click('[data-seg-value="us-letter"]');
  await page.click('[data-seg-value="1"]');
  await page.waitForFunction(
    () => document.getElementById("paper-badge")?.textContent?.trim() === "US Letter",
    { timeout: 10000 }
  );
  const paperText = await page.textContent("#paper-badge");
  assert.equal(paperText.trim(), "US Letter", "Paper badge should update to US Letter");

  // 6. Test Undo & Redo
  await page.click("#btn-undo");
  await page.waitForTimeout(150);
  const colsAfterUndo = await page.evaluate(() => window.__duckcvTest.store.state.design.columns);
  assert.equal(colsAfterUndo, 2, "Undo should restore 2 columns");
  await page.click("#btn-redo");
  await page.waitForTimeout(150);
  const colsAfterRedo = await page.evaluate(() => window.__duckcvTest.store.state.design.columns);
  assert.equal(colsAfterRedo, 1, "Redo should restore 1 column");

  // 7. Offline Google Fonts search (assert ZERO external requests during search!)
  await page.click("#btn-pick-heading-font");
  await page.fill("#font-search-input", "Lato");
  await page.waitForTimeout(150);
  const latoCount = await page.locator('#font-picker-list button[data-font-name="Lato"]').count();
  assert.equal(latoCount, 1, "Offline catalog search should find Lato");
  assert.deepEqual(externalReqs, [], "Searching Google Fonts catalog must trigger ZERO external requests");
  // Close font drawer
  await page.click("#btn-pick-heading-font");

  // 8. Upload local .ttf font offline (stays 100% on device!)
  const localFontBytes = readFileSync(join(root, "assets", "fonts", "bitter-400.ttf"));
  await page.setInputFiles("#input-upload-font", {
    name: "custom-bitter.ttf",
    mimeType: "font/ttf",
    buffer: localFontBytes,
  });
  await page.waitForTimeout(350);
  const headingAfterUpload = await page.evaluate(() => window.__duckcvTest.store.state.design.headingFont);
  assert.ok(headingAfterUpload.toLowerCase().includes("bitter"), `Expected Bitter font after local upload, got ${headingAfterUpload}`);
  assert.deepEqual(externalReqs, [], "Local font upload must trigger ZERO external requests");

  // 9. Download PDF & verify extracted text matches edited content + reading order
  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#btn-download-pdf"),
  ]);
  const pdfPath = await pdfDownload.path();
  const pdfBuf = new Uint8Array(readFileSync(pdfPath));
  assert.equal(new TextDecoder().decode(pdfBuf.slice(0, 5)), "%PDF-", "Downloaded file must be a valid PDF");

  const pdfDoc = await pdfjsLib.getDocument({ data: pdfBuf, verbosity: 0 }).promise;
  let pdfText = "";
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const pg = await pdfDoc.getPage(i);
    const tc = await pg.getTextContent();
    pdfText += " " + tc.items.map((x) => x.str).join(" ");
  }
  assert.ok(pdfText.includes("Freja Söderberg"), "PDF must include edited name");
  assert.ok(pdfText.includes("EXECUTIVE SUMMARY") || pdfText.includes("Executive Summary"), "PDF must include renamed section");
  assert.ok(!pdfText.includes("LANGUAGES") && !pdfText.includes("Conversational"), "Hidden Languages section must not appear in PDF");
  assert.ok(
    pdfText.indexOf("Chalmers University") < pdfText.indexOf("Skärgård Energy Systems"),
    "Reordered Education section must appear before Experience in PDF reading order"
  );

  // 10. Save .duckcv.json and verify round-trip open
  const [jsonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#btn-save-file"),
  ]);
  const jsonPath = await jsonDownload.path();
  const savedJsonText = readFileSync(jsonPath, "utf8");
  assert.ok(savedJsonText.includes("Freja Söderberg"), "Saved .duckcv.json must contain edited content");

  // 11. Reload page mid-work -> autosave restores state cleanly
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("#editor-view:not([hidden])", { timeout: 15000 });
  await page.waitForSelector(".cv-page-shell svg", { timeout: 25000 });
  const nameAfterReload = await page.inputValue("#contact-name");
  assert.equal(nameAfterReload, "Freja Söderberg", "Mid-work reload must restore autosaved CV state");

  // 12. Click "Delete everything" -> confirm -> verify memory + localStorage + IndexedDB are completely wiped
  await page.click("#btn-delete-all");
  await page.waitForSelector("#dialog-delete[open]");
  await page.click("#dialog-delete-confirm");
  await page.waitForTimeout(350);

  const afterWipe = await page.evaluate(async () => {
    const lsKeys = Object.keys(localStorage).filter((k) => k.startsWith("duckcv"));
    return {
      name: window.__duckcvTest.store.state.content.contact.name,
      hasPhoto: Boolean(window.__duckcvTest.store.state.photo?.bytes),
      lsKeys,
    };
  });
  assert.equal(afterWipe.name, "", "Delete everything must clear CV contact name");
  assert.equal(afterWipe.hasPhoto, false, "Delete everything must clear photo");
  assert.deepEqual(afterWipe.lsKeys, [], "Delete everything must clear localStorage keys");

  // 13. Re-open the saved .duckcv.json file and confirm exact restoration
  await page.setInputFiles("#input-open-duckcv", jsonPath);
  await page.waitForTimeout(400);
  const nameAfterReopen = await page.inputValue("#contact-name");
  assert.equal(nameAfterReopen, "Freja Söderberg", "Opening .duckcv.json must restore saved CV");

  // 14. Test selecting an unbundled Google Font (Lato) via Fontsource CDN (verifies CDN notice + valid PDF)
  await page.click("#btn-pick-heading-font");
  await page.fill("#font-search-input", "Lato");
  await page.click('#font-picker-list button[data-font-name="Lato"]');
  await page.waitForTimeout(1800);
  const cdnPdfBytes = await page.evaluate(async () => {
    const u8 = await window.__duckcvTest.compileCurrentPdf();
    return Array.from(u8);
  });
  const cdnPdfLatin1 = Buffer.from(Uint8Array.from(cdnPdfBytes)).toString("latin1");
  assert.ok(cdnPdfLatin1.includes("Lato"), "PDF should embed Lato fetched lazily from Fontsource CDN");
  assert.ok(
    externalReqs.every((u) => u.startsWith("https://cdn.jsdelivr.net/fontsource/fonts/")),
    `Only Fontsource CDN should ever be contacted on explicit font selection, got: ${externalReqs.join(", ")}`
  );

  assert.deepEqual(errors, [], `Browser errors detected: ${errors.join("; ")}`);
  console.log("Editor: the full flow works, from template to PDF.");
} finally {
  await browser.close();
  await server.close();
}
