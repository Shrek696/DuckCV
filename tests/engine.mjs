import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import initWasm, {
  register_font,
  has_font,
  clear_fonts,
  inspect_font_bytes,
  check_missing_glyphs,
  compile_preview,
  compile_pdf,
} from "../dist/web/vendor/duckcv.js";
import { CvStore } from "../web/ui/state.js";
import { parseDuckCvFile, serializeDuckCvFile } from "../web/ui/io.js";
import { TEMPLATES } from "../web/ui/templates-meta.js";

const root = resolve(import.meta.dirname, "..");

// Load real compiled Rust WASM module directly in Node
const wasmBytes = readFileSync(join(root, "dist", "web", "vendor", "duckcv_bg.wasm"));
await initWasm({ module_or_path: wasmBytes });

// 1. Register bundled Inter fonts & verify caching
clear_fonts();
for (const suffix of ["400", "700", "400i"]) {
  const bytes = readFileSync(join(root, "assets", "fonts", `inter-${suffix}.ttf`));
  const meta = JSON.parse(register_font(`inter-${suffix}`, bytes));
  assert.equal(meta.family, "Inter");
  assert.equal(meta.hasNordic, true, `Inter ${suffix} must cover Nordic glyphs`);
  assert.equal(has_font(`inter-${suffix}`), true);
}

// 2. inspect_font_bytes rejects invalid font bytes cleanly
assert.throws(
  () => inspect_font_bytes(new Uint8Array([1, 2, 3, 4, 5, 6])),
  /Invalid font file/,
  "Corrupt font bytes must be rejected"
);

// 3. check_missing_glyphs passes Nordic/European chars & catches missing CJK chars
{
  const ok = JSON.parse(
    check_missing_glyphs(JSON.stringify(["Inter"]), "Åsa Ängström-Öberg café München åäöéü")
  );
  assert.deepEqual(ok.allMissing, [], "Inter should cover Nordic & European chars");

  const miss = JSON.parse(check_missing_glyphs(JSON.stringify(["Inter"]), "Hello 世界 漢字"));
  assert.ok(miss.allMissing.includes("世"), "Missing CJK glyph 世 should be detected");
  assert.ok(miss.allMissing.includes("界"), "Missing CJK glyph 界 should be detected");
  assert.ok(miss.missingByFont.Inter, "missingByFont should list Inter");
}

// 4. Data-only /cv.json safety with hostile Typst characters
{
  const cv = {
    content: {
      contact: {
        name: "Åsa #panic() *bold* _italic_ $100 @cite <lbl>",
        role: "Dev \\ [brackets] {braces} \"quotes\" 'apostrophe'",
        email: "asa@example.test",
      },
      sections: [
        {
          id: "profile",
          type: "profile",
          title: "Profile #import \"bad\"",
          visible: true,
          text: "Special chars: å ä ö Å Ä Ö é ü #set page(width: 1pt) *not bold* $x + y$",
        },
      ],
    },
    design: {
      template: "stockholm",
      headingFont: "Inter",
      bodyFont: "Inter",
      paper: "a4",
    },
  };
  const preview = JSON.parse(compile_preview(JSON.stringify(cv), undefined));
  assert.equal(preview.pageCount, 1);
  assert.ok(preview.svgs[0].includes("<svg"));

  const pdfBytes = compile_pdf(JSON.stringify(cv), undefined);
  assert.equal(new TextDecoder().decode(pdfBytes.slice(0, 5)), "%PDF-");
  const raw = Buffer.from(pdfBytes).toString("latin1").toLowerCase();
  assert.equal(raw.includes("duckcv"), false, "PDF must not contain DuckCV");
  assert.equal(raw.includes("duck"), false, "PDF must not contain duck");
}

// 5. Exact A4 (595.28 x 841.89 pt) and US Letter (612 x 792 pt) dimensions
{
  const mk = (paper) =>
    JSON.stringify({
      content: { contact: { name: "Dimension Test" }, sections: [] },
      design: { template: "stockholm", headingFont: "Inter", bodyFont: "Inter", paper },
    });

  const a4 = JSON.parse(compile_preview(mk("a4"), undefined));
  assert.ok(Math.abs(a4.pagesPt[0][0] - 595.28) < 0.25, `A4 width mismatch: ${a4.pagesPt[0]}`);
  assert.ok(Math.abs(a4.pagesPt[0][1] - 841.89) < 0.25, `A4 height mismatch: ${a4.pagesPt[0]}`);

  const letter = JSON.parse(compile_preview(mk("us-letter"), undefined));
  assert.ok(Math.abs(letter.pagesPt[0][0] - 612.0) < 0.25, `Letter width mismatch: ${letter.pagesPt[0]}`);
  assert.ok(Math.abs(letter.pagesPt[0][1] - 792.0) < 0.25, `Letter height mismatch: ${letter.pagesPt[0]}`);
}

// 6. State store invariants: template switching preserves 100% content, 20-step Undo/Redo, .duckcv.json round-trip
{
  const store = new CvStore();
  store.loadExample({ templateId: "stockholm" });
  const origContent = structuredClone(store.state.content);

  // Switch across all 12 templates -> content must stay byte-identical
  for (const tpl of TEMPLATES) {
    store.applyTemplate(tpl.id);
    assert.deepEqual(store.state.content, origContent, `Template ${tpl.id} altered CV content!`);
  }

  // 20-step Undo / Redo round-trip
  store.loadBlank({ templateId: "stockholm" });
  for (let i = 1; i <= 20; i++) {
    store.updateContent((c) => {
      c.contact.name = `Step ${i}`;
    });
  }
  assert.equal(store.state.content.contact.name, "Step 20");
  for (let i = 19; i >= 1; i--) {
    assert.equal(store.undo(), true);
    assert.equal(store.state.content.contact.name, `Step ${i}`);
  }
  for (let i = 2; i <= 20; i++) {
    assert.equal(store.redo(), true);
    assert.equal(store.state.content.contact.name, `Step ${i}`);
  }

  // .duckcv.json serialize/parse round-trip + malformed JSON rejection
  const serialized = serializeDuckCvFile(store.state);
  const parsed = parseDuckCvFile(serialized);
  assert.equal(parsed.content.contact.name, "Step 20");
  assert.throws(() => parseDuckCvFile("{corrupt"), /not valid JSON/);
  assert.throws(() => parseDuckCvFile('{"format":"other","version":99}'), /Unrecognized file format/);
}

console.log("Engine: fonts, missing characters, page sizes, undo and design files work.");
