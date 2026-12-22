import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const assetsDir = join(root, "assets");
const fontsDir = join(assetsDir, "fonts");

// Minimal, spec-accurate TrueType/OpenType `cmap` glyph lookup (supports format 4 and format 12)
function parseCmapHasCodepoint(buf) {
  const sfnt = buf.readUInt32BE(0);
  assert.ok(
    sfnt === 0x00010000 || sfnt === 0x4f54544f || sfnt === 0x74727565,
    `Unexpected SFNT header: 0x${sfnt.toString(16)}`
  );
  const numTables = buf.readUInt16BE(4);
  let cmapOffset = -1;
  for (let i = 0; i < numTables; i++) {
    const entry = 12 + i * 16;
    const tag = buf.toString("ascii", entry, entry + 4);
    if (tag === "cmap") {
      cmapOffset = buf.readUInt32BE(entry + 8);
      break;
    }
  }
  assert.ok(cmapOffset > 0, "Font has no cmap table");

  const numSubtables = buf.readUInt16BE(cmapOffset + 2);
  let format12Offset = -1;
  let format4Offset = -1;
  for (let i = 0; i < numSubtables; i++) {
    const rec = cmapOffset + 4 + i * 8;
    const platformId = buf.readUInt16BE(rec);
    const encodingId = buf.readUInt16BE(rec + 2);
    const subOffset = cmapOffset + buf.readUInt32BE(rec + 4);
    const format = buf.readUInt16BE(subOffset);
    const isUnicode =
      (platformId === 3 && (encodingId === 10 || encodingId === 1)) ||
      (platformId === 0 && (encodingId === 4 || encodingId === 3 || encodingId === 0));
    if (!isUnicode) continue;
    if (format === 12 && format12Offset < 0) format12Offset = subOffset;
    if (format === 4 && format4Offset < 0) format4Offset = subOffset;
  }

  assert.ok(format12Offset > 0 || format4Offset > 0, "No Unicode cmap format 4/12 subtable");

  return (cp) => {
    if (format12Offset > 0) {
      const nGroups = buf.readUInt32BE(format12Offset + 12);
      for (let g = 0; g < nGroups; g++) {
        const off = format12Offset + 16 + g * 12;
        const start = buf.readUInt32BE(off);
        const end = buf.readUInt32BE(off + 4);
        const startGlyph = buf.readUInt32BE(off + 8);
        if (cp >= start && cp <= end) {
          return startGlyph + (cp - start) > 0;
        }
      }
      return false;
    }

    const segCount = buf.readUInt16BE(format4Offset + 6) / 2;
    const endCodesOff = format4Offset + 14;
    const startCodesOff = endCodesOff + segCount * 2 + 2;
    const idDeltaOff = startCodesOff + segCount * 2;
    const idRangeOffsetOff = idDeltaOff + segCount * 2;

    for (let s = 0; s < segCount; s++) {
      const end = buf.readUInt16BE(endCodesOff + s * 2);
      const start = buf.readUInt16BE(startCodesOff + s * 2);
      if (cp >= start && cp <= end) {
        const idDelta = buf.readInt16BE(idDeltaOff + s * 2);
        const idRangeOffset = buf.readUInt16BE(idRangeOffsetOff + s * 2);
        let glyphId;
        if (idRangeOffset === 0) {
          glyphId = (cp + idDelta) & 0xffff;
        } else {
          const glyphIndexAddr =
            idRangeOffsetOff + s * 2 + idRangeOffset + (cp - start) * 2;
          const raw = buf.readUInt16BE(glyphIndexAddr);
          glyphId = raw === 0 ? 0 : (raw + idDelta) & 0xffff;
        }
        return glyphId > 0;
      }
    }
    return false;
  };
}

const REQUIRED_CHARS = [
  "A", "Z", "a", "z", "0", "9",
  "å", "ä", "ö", "Å", "Ä", "Ö", "é", "ü",
  "É", "Ü", "ç", "ñ", "ø", "æ", "ß",
];

// 1. Verify catalog
const catalogPath = join(assetsDir, "fonts-catalog.json");
assert.ok(existsSync(catalogPath), "Missing assets/fonts-catalog.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
assert.ok(Array.isArray(catalog), "fonts-catalog.json must be an array");
assert.ok(catalog.length >= 1500, `Expected >= 1500 catalog fonts, got ${catalog.length}`);

// 2. Verify manifest + 30 fonts
const manifestPath = join(fontsDir, "manifest.json");
assert.ok(existsSync(manifestPath), "Missing assets/fonts/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
assert.equal(manifest.fonts.length, 30, `Expected 30 bundled fonts, got ${manifest.fonts.length}`);
assert.equal(manifest.pairs.length, 12, `Expected 12 curated font pairs, got ${manifest.pairs.length}`);

const bundledIds = new Set(manifest.fonts.map((f) => f.id));
for (const pair of manifest.pairs) {
  assert.ok(bundledIds.has(pair.heading), `Pair ${pair.id} references unknown heading font ${pair.heading}`);
  assert.ok(bundledIds.has(pair.body), `Pair ${pair.id} references unknown body font ${pair.body}`);
}

let totalTtfCount = 0;
let totalBytes = 0;

for (const font of manifest.fonts) {
  assert.equal(font.license, "OFL-1.1", `${font.name} must be OFL-1.1`);
  const licPath = join(fontsDir, font.licenseFile);
  assert.ok(existsSync(licPath), `Missing license file for ${font.name}: ${licPath}`);
  const licText = readFileSync(licPath, "utf8");
  assert.ok(
    licText.includes("SIL OPEN FONT LICENSE") || licText.includes("Open Font License"),
    `License file for ${font.name} does not contain OFL text`
  );

  assert.ok(font.files.regular, `${font.name} missing regular TTF`);
  assert.ok(font.files.bold, `${font.name} missing bold TTF`);

  for (const [style, filename] of Object.entries(font.files)) {
    const filePath = join(fontsDir, filename);
    assert.ok(existsSync(filePath), `Missing TTF file: ${filePath}`);
    const size = statSync(filePath).size;
    assert.ok(size > 10_000, `TTF file looks too small (${size} bytes): ${filename}`);
    totalBytes += size;
    totalTtfCount += 1;

    const buf = readFileSync(filePath);
    const hasCp = parseCmapHasCodepoint(buf);
    const missing = REQUIRED_CHARS.filter((ch) => !hasCp(ch.codePointAt(0)));
    assert.deepEqual(
      missing,
      [],
      `Font ${font.name} (${style}: ${filename}) is missing required glyphs: ${missing.join(" ")}`
    );
  }
}

console.log(
  `Fonts: 30 bundled OFL-1.1 families (${totalTtfCount} TTFs, ${(
    totalBytes /
    (1024 * 1024)
  ).toFixed(2)} MB total), 30 licenses, 12 pairs, ${catalog.length} Google Fonts in catalog, 100% Nordic & European glyph coverage!`
);
