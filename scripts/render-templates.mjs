// Renders page 1 of every template with the invented example person.
// Writes the start page thumbnails, and a contact sheet with --sheet <file.png>.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { startStaticServer } from "../tests/server.mjs";
import { TEMPLATES } from "../web/ui/templates-meta.js";

const root = resolve(import.meta.dirname, "..");
const outDir = join(root, "assets", "templates");
const sheetIndex = process.argv.indexOf("--sheet");
const sheetPath = sheetIndex > 0 ? process.argv[sheetIndex + 1] : null;
mkdirSync(outDir, { recursive: true });

const server = await startStaticServer(join(root, "dist"));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(server.baseUrl);
  const results = [];
  for (const { id, name } of TEMPLATES) {
    const result = await page.evaluate(async (templateId) => {
      const { createExampleContent } = await import("./web/ui/example-cv.js");
      const { getTemplateDefaults } = await import("./web/ui/templates-meta.js");
      const { ensureEngineBooted, fontManager, typst } = window.__duckcvTest;
      await ensureEngineBooted();
      const design = getTemplateDefaults(templateId);
      await fontManager.ensureFontLoaded(design.headingFont);
      await fontManager.ensureFontLoaded(design.bodyFont);
      const { svgs, pageCount } = await typst.compilePreview({ content: createExampleContent(), design });
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgs[0])}`;
      await img.decode();
      const toWebp = (width, quality) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = Math.round((width * img.naturalHeight) / img.naturalWidth);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/webp", quality);
      };
      return { pageCount, thumb: toWebp(560, 0.82), large: toWebp(900, 0.95) };
    }, id);
    writeFileSync(join(outDir, `${id}.webp`), Buffer.from(result.thumb.split(",")[1], "base64"));
    results.push({ name, ...result });
    console.log(`${name.padEnd(11)} ${result.pageCount} page(s)`);
  }
  if (sheetPath) {
    const sheet = await browser.newPage({ viewport: { width: 1880, height: 900 } });
    const cards = results.map((r) => `<figure><figcaption>${r.name} (${r.pageCount}p)</figcaption><img src="${r.large}"></figure>`);
    await sheet.setContent(
      `<style>body{margin:12px;background:#000;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;font:700 15px sans-serif;color:#fde20e}figure{margin:0}img{width:100%;background:#fff}</style>${cards.join("")}`
    );
    await sheet.screenshot({ path: sheetPath, fullPage: true });
  }
} finally {
  await browser.close();
  await server.close();
}
