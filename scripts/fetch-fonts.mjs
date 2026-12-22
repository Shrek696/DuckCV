import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const assetsDir = join(root, "assets");
const fontsDir = join(assetsDir, "fonts");
const licensesDir = join(fontsDir, "licenses");

mkdirSync(licensesDir, { recursive: true });

const CURATED_FONTS = [
  // 16 Sans-serif
  { id: "inter", name: "Inter", category: "sans-serif" },
  { id: "plus-jakarta-sans", name: "Plus Jakarta Sans", category: "sans-serif" },
  { id: "dm-sans", name: "DM Sans", category: "sans-serif" },
  { id: "ibm-plex-sans", name: "IBM Plex Sans", category: "sans-serif" },
  { id: "work-sans", name: "Work Sans", category: "sans-serif" },
  { id: "public-sans", name: "Public Sans", category: "sans-serif" },
  { id: "rubik", name: "Rubik", category: "sans-serif" },
  { id: "manrope", name: "Manrope", category: "sans-serif" },
  { id: "outfit", name: "Outfit", category: "sans-serif" },
  { id: "figtree", name: "Figtree", category: "sans-serif" },
  { id: "albert-sans", name: "Albert Sans", category: "sans-serif" },
  { id: "space-grotesk", name: "Space Grotesk", category: "sans-serif" },
  { id: "archivo", name: "Archivo", category: "sans-serif" },
  { id: "source-sans-3", name: "Source Sans 3", category: "sans-serif" },
  { id: "fira-sans", name: "Fira Sans", category: "sans-serif" },
  { id: "nunito-sans", name: "Nunito Sans", category: "sans-serif" },
  // 12 Serif
  { id: "source-serif-4", name: "Source Serif 4", category: "serif" },
  { id: "eb-garamond", name: "EB Garamond", category: "serif" },
  { id: "libre-baskerville", name: "Libre Baskerville", category: "serif" },
  { id: "lora", name: "Lora", category: "serif" },
  { id: "merriweather", name: "Merriweather", category: "serif" },
  { id: "crimson-pro", name: "Crimson Pro", category: "serif" },
  { id: "cormorant-garamond", name: "Cormorant Garamond", category: "serif" },
  { id: "spectral", name: "Spectral", category: "serif" },
  { id: "fraunces", name: "Fraunces", category: "serif" },
  { id: "playfair-display", name: "Playfair Display", category: "serif" },
  { id: "ibm-plex-serif", name: "IBM Plex Serif", category: "serif" },
  { id: "bitter", name: "Bitter", category: "serif" },
  // 2 Monospace
  { id: "jetbrains-mono", name: "JetBrains Mono", category: "monospace" },
  { id: "ibm-plex-mono", name: "IBM Plex Mono", category: "monospace" },
];

const CURATED_PAIRS = [
  {
    id: "nordic-clean",
    label: "Nordic Clean",
    note: "Crisp modern sans for tech and product roles",
    heading: "inter",
    body: "inter",
  },
  {
    id: "editorial-serif",
    label: "Editorial Classic",
    note: "Refined serif headings paired with neutral sans body",
    heading: "playfair-display",
    body: "source-sans-3",
  },
  {
    id: "swiss-clarity",
    label: "Swiss Clarity",
    note: "Geometric structure with high-legibility body copy",
    heading: "plus-jakarta-sans",
    body: "ibm-plex-sans",
  },
  {
    id: "academic-oxford",
    label: "Academic Formal",
    note: "Traditional book serif for research, law, and academia",
    heading: "eb-garamond",
    body: "eb-garamond",
  },
  {
    id: "modern-studio",
    label: "Modern Studio",
    note: "Expressive grotesque headings with clean readable sans",
    heading: "space-grotesk",
    body: "dm-sans",
  },
  {
    id: "humanist-warm",
    label: "Warm Humanist",
    note: "Approachable serif headlines with friendly sans text",
    heading: "fraunces",
    body: "work-sans",
  },
  {
    id: "executive-press",
    label: "Executive Press",
    note: "Authoritative serif paired with structured IBM Plex",
    heading: "source-serif-4",
    body: "ibm-plex-sans",
  },
  {
    id: "engineering-mono",
    label: "Engineering Crisp",
    note: "Technical clarity for software and systems engineers",
    heading: "ibm-plex-mono",
    body: "ibm-plex-sans",
  },
  {
    id: "magazine-vienna",
    label: "Magazine Contrast",
    note: "High-contrast display serif with airy sans body",
    heading: "cormorant-garamond",
    body: "manrope",
  },
  {
    id: "public-minimal",
    label: "Civic Minimal",
    note: "Calm, high-contrast public-sector readability",
    heading: "public-sans",
    body: "public-sans",
  },
  {
    id: "literary-lora",
    label: "Literary Balance",
    note: "Balanced contemporary serif with crisp Fira Sans",
    heading: "lora",
    body: "fira-sans",
  },
  {
    id: "sharp-product",
    label: "Sharp Product",
    note: "Tight display sans with clean geometric body",
    heading: "outfit",
    body: "figtree",
  },
];

const OPEN_LICENSES = new Set(["OFL-1.1", "Apache-2.0", "MIT", "UFL", "GPL-2.0-or-later"]);

function parseGoogleCssFaces(cssText) {
  const faces = [];
  const blockRe = /@font-face\s*\{([^}]+)\}/g;
  let match;
  while ((match = blockRe.exec(cssText)) !== null) {
    const body = match[1];
    const style = (body.match(/font-style:\s*([^;]+)/)?.[1] || "normal").trim();
    const weight = Number((body.match(/font-weight:\s*(\d+)/)?.[1] || "400").trim());
    const url = body.match(/url\(([^)]+\.ttf)\)/)?.[1]?.replace(/['"]/g, "").trim();
    if (url) {
      faces.push({ style, weight, url });
    }
  }
  return faces;
}

async function fetchGoogleCssFaces(familyName, hasItalic) {
  const encoded = encodeURIComponent(familyName).replace(/%20/g, "+");
  const urls = hasItalic
    ? [
        `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,700;1,400`,
        `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;700`,
      ]
    : [`https://fonts.googleapis.com/css2?family=${encoded}:wght@400;700`];

  for (const url of urls) {
    const resp = await fetch(url, {
      headers: {
        // Legacy UA makes Google Fonts return full unsubsetted static .ttf URLs
        "User-Agent": "DuckCV-FontFetcher/1.0",
      },
    });
    if (resp.ok) {
      const css = await resp.text();
      const faces = parseGoogleCssFaces(css);
      if (faces.length > 0) return faces;
    }
  }
  throw new Error(`Could not fetch Google Fonts TTF CSS for ${familyName}`);
}

async function fetchLicenseText(id, name, licenseId) {
  const candidates = [
    `https://cdn.jsdelivr.net/npm/@fontsource/${id}/LICENSE`,
    `https://cdn.jsdelivr.net/npm/@fontsource-variable/${id}/LICENSE`,
  ];
  for (const url of candidates) {
    const resp = await fetch(url);
    if (resp.ok) {
      const text = await resp.text();
      if (text.trim().length > 100) {
        return text.trim() + "\n";
      }
    }
  }
  throw new Error(`Failed to download license file for ${name} (${id}, ${licenseId})`);
}

async function downloadFile(url) {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} downloading ${url}`);
  }
  return Buffer.from(await resp.arrayBuffer());
}

console.log("1/3 Fetching Fontsource v1 catalog...");
const catalogResp = await fetch("https://api.fontsource.org/v1/fonts");
if (!catalogResp.ok) {
  throw new Error(`Failed to fetch Fontsource catalog: HTTP ${catalogResp.status}`);
}
const allFontsource = await catalogResp.json();
const byId = new Map(allFontsource.map((f) => [f.id, f]));

const googleCatalog = allFontsource
  .filter(
    (f) =>
      f.type === "google" &&
      OPEN_LICENSES.has(f.license) &&
      Array.isArray(f.subsets) &&
      f.subsets.includes("latin") &&
      Array.isArray(f.weights) &&
      f.weights.length > 0
  )
  .map((f) => ({
    id: f.id,
    family: f.family,
    category: f.category,
    weights: f.weights,
    styles: f.styles,
    subsets: f.subsets.filter((s) => s === "latin" || s === "latin-ext"),
    license: f.license,
  }))
  .sort((a, b) => a.family.localeCompare(b.family));

writeFileSync(
  join(assetsDir, "fonts-catalog.json"),
  JSON.stringify(googleCatalog),
  "utf8"
);
console.log(`Saved assets/fonts-catalog.json (${googleCatalog.length} open Google Fonts)`);

console.log("2/3 Downloading 30 curated OFL-1.1 font families (full unsubsetted TTFs + licenses)...");
const manifestFonts = [];

for (let i = 0; i < CURATED_FONTS.length; i++) {
  const spec = CURATED_FONTS[i];
  const meta = byId.get(spec.id);
  if (!meta) {
    throw new Error(`Curated font not found in Fontsource catalog: ${spec.id}`);
  }
  if (meta.license !== "OFL-1.1") {
    throw new Error(`Expected OFL-1.1 for ${spec.name}, got ${meta.license}`);
  }

  const hasItalic = Array.isArray(meta.styles) && meta.styles.includes("italic");
  const faces = await fetchGoogleCssFaces(spec.name, hasItalic);

  const regularFace = faces.find((f) => f.style === "normal" && f.weight === 400);
  const boldFace = faces.find((f) => f.style === "normal" && f.weight === 700);
  const italicFace = faces.find((f) => f.style === "italic" && f.weight === 400);

  if (!regularFace || !boldFace) {
    throw new Error(`Missing 400/700 normal TTF face for ${spec.name}`);
  }

  const files = {};
  const toFetch = [
    { key: "regular", filename: `${spec.id}-400.ttf`, face: regularFace },
    { key: "bold", filename: `${spec.id}-700.ttf`, face: boldFace },
  ];
  if (italicFace) {
    toFetch.push({ key: "italic", filename: `${spec.id}-400i.ttf`, face: italicFace });
  }

  for (const item of toFetch) {
    const outPath = join(fontsDir, item.filename);
    if (!existsSync(outPath)) {
      const buf = await downloadFile(item.face.url);
      writeFileSync(outPath, buf);
    }
    files[item.key] = item.filename;
  }

  const licenseRel = `licenses/${spec.id}-LICENSE.txt`;
  const licensePath = join(fontsDir, licenseRel);
  if (!existsSync(licensePath)) {
    const licText = await fetchLicenseText(spec.id, spec.name, meta.license);
    writeFileSync(licensePath, licText, "utf8");
  }

  manifestFonts.push({
    id: spec.id,
    name: spec.name,
    category: spec.category,
    license: meta.license,
    licenseFile: licenseRel,
    subsets: meta.subsets.filter((s) => s === "latin" || s === "latin-ext"),
    files,
  });

  console.log(
    `  [${String(i + 1).padStart(2, "0")}/30] ${spec.name} (${Object.keys(files).join(", ")})`
  );
}

console.log("3/3 Writing assets/fonts/manifest.json...");
const manifest = {
  version: 1,
  count: manifestFonts.length,
  fonts: manifestFonts,
  pairs: CURATED_PAIRS,
};
writeFileSync(join(fontsDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("Done! All 30 fonts, licenses, manifest, and catalog are ready.");
