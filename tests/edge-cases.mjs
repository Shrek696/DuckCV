import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { startStaticServer } from "./server.mjs";

const root = resolve(import.meta.dirname, "..");
const distDir = join(root, "dist");

const server = await startStaticServer(distDir);
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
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

  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.click("#start-blank-btn");
  await page.waitForSelector(".cv-page-shell svg", { timeout: 25000 });

  // EDGE CASE 1: Completely empty CV -> valid 1-page PDF, no crashes, no "undefined"
  {
    const pdfArr = await page.evaluate(async () => Array.from(await window.__duckcvTest.compileCurrentPdf()));
    const pdfBuf = Uint8Array.from(pdfArr);
    const doc = await pdfjsLib.getDocument({ data: pdfBuf, verbosity: 0 }).promise;
    assert.equal(doc.numPages, 1, "Empty CV should render 1 clean page");
    const tc = await (await doc.getPage(1)).getTextContent();
    const txt = tc.items.map((x) => x.str).join(" ");
    assert.equal(txt.includes("undefined"), false, "Empty CV must not contain undefined");
    console.log("  [OK] Edge 1: Completely empty CV");
  }

  // EDGE CASE 2: Very long unbroken 130-char name & URL + hostile Typst/XSS special characters
  {
    const longName = "Alexandrina-Maximiliana-Constantinopolitana-Katarina-Lindqvist-Österberg-Söderström-Bergman-Johansson-Andersson-Fredriksson-123456";
    const hostileText = 'CANARY_PRIVATE_9941 #panic("boom") *not-bold* _not-italic_ $100 @cite <script>alert(1)</script> \\ "quotes" åäöÅÄÖéüößçñ';

    await page.evaluate(({ ln, ht }) => {
      const api = window.__duckcvTest;
      api.store.updateContent((c) => {
        c.contact.name = ln;
        c.contact.website = "https://very-long-portfolio-domain-for-testing-line-wrapping-behavior-across-narrow-sidebars.example/projects/2026/showcase";
        c.sections[0].text = ht;
      });
    }, { ln: longName, ht: hostileText });

    await page.waitForTimeout(450);
    const pdfArr = await page.evaluate(async () => Array.from(await window.__duckcvTest.compileCurrentPdf()));
    const pdfBuf = Uint8Array.from(pdfArr);
    const doc = await pdfjsLib.getDocument({ data: pdfBuf, verbosity: 0 }).promise;
    const tc = await (await doc.getPage(1)).getTextContent();
    const extracted = tc.items.map((x) => x.str).join(" ");
    for (const item of tc.items) {
      assert.ok(item.transform[4] + item.width <= 595.3, `text leaves the page: ${item.str}`);
    }
    assert.ok(extracted.includes("CANARY_PRIVATE_9941"), "Canary text missing");
    assert.ok(extracted.includes('#panic("boom")'), "Hostile Typst call must render verbatim");
    assert.ok(extracted.includes("<script>alert(1)</script>"), "HTML/XSS string must render verbatim");
    assert.ok(extracted.includes("åäöÅÄÖéüößçñ"), "European accents must render verbatim");

    // Verify zero XSS execution
    const xssTriggered = await page.evaluate(() => Boolean(window.__xss));
    assert.equal(xssTriggered, false);
    console.log("  [OK] Edge 2: 130-char unbroken name/URL + hostile Typst & HTML characters");
  }

  // EDGE CASE 3: Dense 3-page CV -> accurate 3 pages badge, orange spill warning, complete 3-page PDF text
  {
    await page.evaluate(() => {
      const api = window.__duckcvTest;
      api.store.loadExample({ templateId: "stockholm" });
      api.store.updateContent((c) => {
        const exp = c.sections.find((s) => s.type === "experience");
        exp.items = [];
        for (let i = 1; i <= 18; i++) {
          exp.items.push({
            id: `dense-${i}`,
            role: `Principal Systems Engineer #${i}`,
            organization: `Nordic Infrastructure Group ${i}`,
            location: "Stockholm",
            start: String(2005 + (i % 20)),
            end: String(2006 + (i % 20)),
            summary: `Led multi-region distributed architecture initiative #${i} with strict latency, reliability, and compliance targets across European clusters.`,
            bullets: [
              `Delivered milestone ${i}A reducing compute cost by 32% while improving p99 availability.`,
              `Authored RFC-${100 + i} and guided cross-functional migration of 40 microservices.`,
            ],
          });
        }
      });
    });

    await page.waitForFunction(
      () => parseInt(document.getElementById("page-count-badge")?.textContent || "0", 10) >= 3,
      { timeout: 15000 }
    );
    const badge = (await page.textContent("#page-count-badge")).trim();
    const pageNum = parseInt(badge, 10);
    assert.ok(pageNum >= 3, `Expected >= 3 pages for dense CV, got "${badge}"`);

    const spillWarningCount = await page.locator('[data-warning-id="page-spill"]').count();
    assert.equal(spillWarningCount, 1, "Dense multi-page CV must show orange page-spill warning");

    const pdfArr = await page.evaluate(async () => Array.from(await window.__duckcvTest.compileCurrentPdf()));
    const pdfBuf = Uint8Array.from(pdfArr);
    const doc = await pdfjsLib.getDocument({ data: pdfBuf, verbosity: 0 }).promise;
    assert.equal(doc.numPages, pageNum, "PDF page count must match preview page badge");

    let allText = "";
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      allText += " " + tc.items.map((x) => x.str).join(" ");
    }
    const order = [...allText.matchAll(/Principal Systems Engineer #(\d+)/g)].map((m) => Number(m[1]));
    assert.deepEqual(order, Array.from({ length: 18 }, (_, i) => i + 1), "all 18 jobs must be in the PDF, in order");
    console.log(`  [OK] Edge 3: Dense ${doc.numPages}-page CV + spill warning + ordered extraction`);
  }

  // EDGE CASE 4: Missing glyph warning (CJK characters in Latin Inter font)
  {
    await page.evaluate(() => {
      const api = window.__duckcvTest;
      api.store.loadBlank({ templateId: "stockholm" });
      api.store.updateContent((c) => {
        c.contact.name = "Test 東京 世界";
      });
    });
    await page.waitForSelector('[data-warning-id="missing-glyphs"]', { timeout: 10000 });
    const glyphWarn = await page.locator('[data-warning-id="missing-glyphs"]').textContent();
    assert.ok(glyphWarn && glyphWarn.includes("東"), `Expected missing glyph warning, got: ${glyphWarn}`);
    console.log("  [OK] Edge 4: Missing glyph orange warning triggered accurately");
  }

  // EDGE CASE 5: Missing / unavailable font falls back gracefully without crashing
  {
    await page.evaluate(() => {
      window.__duckcvTest.store.updateDesign({ headingFont: "NonExistentGhostFont999" });
    });
    await page.waitForSelector('[data-warning-id="font-fallback"]', { timeout: 10000 });
    const fbWarn = await page.locator('[data-warning-id="font-fallback"]').textContent();
    assert.ok(fbWarn && fbWarn.includes("Inter"), "Missing font must warn and fall back cleanly to Inter");
    console.log("  [OK] Edge 5: Missing font graceful fallback");
  }

  // EDGE CASE 6: Corrupted .duckcv.json and invalid .ttf upload show clear error toast, preserve state
  {
    await page.fill("#contact-name", "Intact User");
    await page.setInputFiles("#input-open-duckcv", {
      name: "broken.duckcv.json",
      mimeType: "application/json",
      buffer: Buffer.from("{not valid json!!!", "utf8"),
    });
    await page.waitForTimeout(250);
    const toast1 = await page.locator(".toast.is-error").last().textContent();
    assert.ok(toast1.toLowerCase().includes("json"), `Expected clear JSON error toast, got: ${toast1}`);
    assert.equal(await page.inputValue("#contact-name"), "Intact User", "Broken file must not corrupt editor");

    await page.setInputFiles("#input-upload-font", {
      name: "fake.ttf",
      mimeType: "font/ttf",
      buffer: Buffer.from("NOT_A_REAL_FONT_FILE_BYTES", "utf8"),
    });
    await page.waitForTimeout(250);
    const toast2 = await page.locator(".toast.is-error").last().textContent();
    assert.ok(toast2.toLowerCase().includes("font") || toast2.toLowerCase().includes("parse"), `Expected font error toast, got: ${toast2}`);
    console.log("  [OK] Edge 6: Broken .duckcv.json and corrupt .ttf handled safely");
  }

  // EDGE CASE 7: Narrow viewport (768x900) resilience -> zero horizontal overflow
  {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.waitForTimeout(150);
    const narrowOverflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      tabsVisible: getComputedStyle(document.getElementById("narrow-tabs")).display !== "none",
    }));
    assert.equal(narrowOverflow.tabsVisible, true, "Narrow viewport should show panel switcher tabs");
    assert.ok(narrowOverflow.sw <= narrowOverflow.cw, `Horizontal overflow at 768px: ${narrowOverflow.sw} > ${narrowOverflow.cw}`);
    console.log("  [OK] Edge 7: Narrow viewport (768x900) clean layout");
  }

  // Assert zero CV data leaked externally
  assert.deepEqual(externalReqs, [], `Zero external requests expected during edge tests, got: ${externalReqs.join(", ")}`);
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  console.log("Edge cases: all handled.");
} finally {
  await browser.close();
  await server.close();
}
