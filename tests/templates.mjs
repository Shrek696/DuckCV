import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { startStaticServer } from "./server.mjs";

const root = resolve(import.meta.dirname, "..");
const distDir = join(root, "dist");
const outDir = join(root, "output", "pdf");
mkdirSync(outDir, { recursive: true });

const TEMPLATES = [
  "stockholm",
  "zurich",
  "oxford",
  "berlin",
  "copenhagen",
  "helsinki",
  "oslo",
  "amsterdam",
  "vienna",
  "tokyo",
  "montreal",
  "lisbon",
];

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
  await page.click("#start-example-btn");
  await page.waitForSelector(".cv-page-shell svg", { timeout: 25000 });

  const svgFingerprints = new Set();

  for (const tplId of TEMPLATES) {
    const data = await page.evaluate(async (id) => {
      const api = window.__duckcvTest;
      api.store.applyTemplate(id);
      await api.ensureEngineBooted();
      const { content, design, photo } = api.store.state;
      const [hRes, bRes] = await Promise.all([
        api.fontManager.ensureFontLoaded(design.headingFont),
        api.fontManager.ensureFontLoaded(design.bodyFont),
      ]);
      const resolved = { ...design, headingFont: hRes.resolvedFamily, bodyFont: bRes.resolvedFamily };
      const preview = await api.typst.compilePreview({ content, design: resolved }, photo?.bytes || null);
      const pdfBytes = await api.typst.compilePdf({ content, design: resolved }, photo?.bytes || null);
      return {
        pageCount: preview.pageCount,
        pagesPt: preview.pagesPt,
        svg: preview.svgs[0],
        missing: preview.missingGlyphs?.allMissing || [],
        headingFont: resolved.headingFont,
        bodyFont: resolved.bodyFont,
        pdfArr: Array.from(pdfBytes),
      };
    }, tplId);

    assert.ok(data.pageCount >= 1, `${tplId}: expected >= 1 page`);
    assert.ok(data.svg && data.svg.includes("<svg"), `${tplId}: missing SVG`);
    assert.deepEqual(data.missing, [], `${tplId}: unexpected missing glyphs ${data.missing.join(",")}`);

    // Structural fingerprint (dimensions + transform coordinates / rect fills) to ensure templates differ
    const fp = data.svg.slice(0, 6000);
    assert.equal(svgFingerprints.has(fp), false, `${tplId}: SVG layout duplicated another template`);
    svgFingerprints.add(fp);

    const pdfBuf = Uint8Array.from(data.pdfArr);
    const pdfSize = pdfBuf.byteLength;
    writeFileSync(join(outDir, `${tplId}.pdf`), pdfBuf);

    // Check PDF header, zero DuckCV/duck branding, and embedded font
    const header = new TextDecoder().decode(pdfBuf.slice(0, 5));
    assert.equal(header, "%PDF-", `${tplId}: invalid PDF header`);

    const rawLatin1 = Buffer.from(pdfBuf).toString("latin1");
    assert.equal(rawLatin1.toLowerCase().includes("duckcv"), false, `${tplId}: PDF must NOT contain DuckCV`);
    assert.equal(rawLatin1.toLowerCase().includes("duck"), false, `${tplId}: PDF must NOT contain duck`);
    const fontToken = data.bodyFont.split(" ")[0];
    assert.equal(
      rawLatin1.includes(fontToken),
      true,
      `${tplId}: embedded font "${fontToken}" not found in PDF`
    );

    // Extract text via pdfjs-dist & verify completeness + logical reading order
    const pdfDoc = await pdfjsLib.getDocument({ data: pdfBuf, verbosity: 0 }).promise;
    assert.equal(pdfDoc.numPages, data.pageCount, `${tplId}: PDF pageCount must match SVG preview pageCount`);

    let fullText = "";
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const pg = await pdfDoc.getPage(p);
      const tc = await pg.getTextContent();
      fullText += " " + tc.items.map((it) => it.str).join(" ");
    }
    const normalized = fullText.replace(/\s+/g, " ");

    assert.ok(normalized.includes("Astrid Lindholm"), `${tplId}: missing candidate name in PDF text`);
    assert.ok(normalized.includes("Skärgård Energy Systems AB"), `${tplId}: missing Swedish employer (ä, å)`);
    assert.ok(normalized.includes("Öresund Digital Studio"), `${tplId}: missing Öresund (Ö)`);
    assert.ok(normalized.includes("München"), `${tplId}: missing München (ü)`);
    assert.ok(normalized.includes("Café"), `${tplId}: missing Café (é)`);
    assert.ok(normalized.includes("Chalmers University"), `${tplId}: missing education`);
    assert.ok(normalized.includes("VäderGrid"), `${tplId}: missing project`);
    assert.ok(normalized.includes("Nordic Web Performance Summit"), `${tplId}: missing custom section`);

    // Logical reading order: name before Experience, Senior Software Engineer before Full-Stack Developer
    const idxName = normalized.indexOf("Astrid Lindholm");
    const idxExp1 = normalized.indexOf("Skärgård Energy Systems AB");
    const idxExp2 = normalized.indexOf("Öresund Digital Studio");
    assert.ok(idxName < idxExp1, `${tplId}: name should appear before experience in PDF reading order`);
    assert.ok(idxExp1 < idxExp2, `${tplId}: experience entries out of order in PDF text`);

    console.log(
      `  [OK] ${tplId.padEnd(11)} | ${data.pageCount}p | ${pdfSize
        .toString()
        .padStart(6)} bytes | fonts: ${data.headingFont} / ${data.bodyFont}`
    );
  }

  assert.deepEqual(externalReqs, [], `Unexpected external requests: ${externalReqs.join(", ")}`);
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  console.log("Templates: all 12 give a correct PDF.");
} finally {
  await browser.close();
  await server.close();
}
