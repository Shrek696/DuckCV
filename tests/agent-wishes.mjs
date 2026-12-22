// Runs 25 real wishes through the real model on the local graphics card.
// usage: node tests/agent-wishes.mjs [--model qwen3.5|qwen3|smollm2] [--new] [--out file.json]
// The model is downloaded to .agent/browser-profile the first time.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { startStaticServer } from "./server.mjs";

const MODELS = {
  "qwen3.5": { id: "onnx-community/Qwen3.5-0.8B-Text-ONNX", revision: "25cdf33f386b487a25f3d743e86442517bdb77ff", bytes: { q4f16: 489_200_000 } },
  qwen3: { id: "onnx-community/Qwen3-0.6B-ONNX", revision: "79346d370dfae34801d26993fda9ae2372900fd0", bytes: { q4f16: 578_900_000 } },
  smollm2: { id: "HuggingFaceTB/SmolLM2-1.7B-Instruct", revision: "31b70e2e869a7173562077fd711b654946d38674", bytes: { q4f16: 1_110_800_000 } },
};
const SERIF = ["EB Garamond", "Lora", "Source Serif 4", "Merriweather", "Libre Baskerville", "Playfair Display", "Fraunces", "Crimson Pro", "Cormorant Garamond", "Spectral", "IBM Plex Serif", "Bitter"];
const MONO = ["JetBrains Mono", "IBM Plex Mono"];
const FORMAL = ["oxford", "stockholm", "zurich", "oslo", "vienna", "copenhagen"];
const hsl = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, chroma: d, l: (max + min) / 2 };
};
const hue = (from, to) => (d) => { const c = hsl(d.colors.accent); return c.chroma > 0.25 && (from <= to ? c.h >= from && c.h <= to : c.h >= from || c.h <= to); };
const blue = hue(200, 250), green = hue(80, 185), red = hue(335, 25), warm = hue(320, 60), purple = hue(250, 330), pink = hue(300, 350), teal = hue(160, 200);
const colorful = (d) => hsl(d.colors.accent).chroma;
const neutral = (d) => colorful(d) < 0.22 && hsl(d.colors.accent).l < 0.5;
const serifHead = (d) => SERIF.includes(d.headingFont);
const sansHead = (d) => !SERIF.includes(d.headingFont);
const all = (...fns) => (d, before) => fns.every((f) => f(d, before));

// Each wish has a check for what a person would expect to see. "from" is the design before a follow-up.
export const WISHES = [
  ["modern, blue, for an IT job", all(blue, sansHead)],
  ["classic black and white for a law firm", all(neutral, serifHead, (d) => FORMAL.includes(d.template))],
  ["creative and colorful, I am a graphic designer", (d) => ["lisbon", "amsterdam", "helsinki", "vienna", "berlin", "tokyo", "montreal"].includes(d.template) && !neutral(d)],
  ["minimalist, lots of white space", (d) => d.spacing === "airy"],
  ["elegant serif style with burgundy", all(serifHead, red)],
  ["two columns with a green sidebar", all(green, (d) => d.columns === 2)],
  ["timeline layout in purple", all(purple, (d) => d.template === "montreal")],
  ["compact and technical, code font for headings", (d) => MONO.includes(d.headingFont)],
  ["serious look for a finance director", all((d) => FORMAL.includes(d.template), (d) => !pink(d))],
  ["friendly and warm, I am a preschool teacher", warm],
  ["one simple column, no decoration", (d) => d.columns === 1],
  ["less color", (d, b) => colorful(d) < colorful(b), { template: "lisbon", accent: "#BE185D" }],
  ["make it fit one page", (d, b) => d.template === b.template && d.spacing === "tight", { template: "vienna" }],
  ["modern och blå, jag söker jobb som systemutvecklare", all(blue, sansHead)],
  ["klassisk och svartvit för en juriststudent", all(neutral, serifHead)],
  ["kreativ med två kolumner, jag är UX-designer", (d) => d.columns === 2],
  ["akademisk och luftig", all(serifHead, (d) => d.spacing === "airy")],
  ["enkel och stilren i grönt", green],
  ["varm och personlig, jag jobbar på café", warm],
  ["seriös för ett jobb på bank, mörkblå", all(blue, (d) => FORMAL.includes(d.template))],
  ["elegant tidningskänsla", all(serifHead, (d) => ["vienna", "amsterdam", "oxford", "lisbon", "oslo"].includes(d.template))],
  ["turkos sidospalt och modernt typsnitt", all(teal, sansHead)],
  ["mindre färg", (d, b) => colorful(d) < colorful(b), { template: "amsterdam", accent: "#C2410C" }],
  ["byt till ett typsnitt med serifer", serifHead, { template: "berlin" }],
  ["mer luft mellan raderna", (d) => d.spacing === "airy", { template: "tokyo" }],
];

// Written after the prompt was finished, and never used to improve it.
export const NEW_WISHES = [
  ["professional look for a nurse, light and calm", (d) => !MONO.includes(d.headingFont)],
  ["bold newspaper style in red", all(red, (d) => ["amsterdam", "vienna", "oslo"].includes(d.template))],
  ["I am an architect and want something clean", all((d) => ["zurich", "stockholm", "copenhagen", "tokyo", "berlin"].includes(d.template), sansHead)],
  ["fun and pink for a hairdresser", all(pink, (d) => ["lisbon", "helsinki", "amsterdam", "vienna"].includes(d.template))],
  ["make the font more modern", sansHead, { template: "oxford" }],
  ["stilren i svart för en advokat", all(neutral, (d) => FORMAL.includes(d.template))],
  ["glad och färgstark, jag är barnskötare", all((d) => !neutral(d), (d) => ["lisbon", "helsinki", "amsterdam", "montreal"].includes(d.template))],
  ["teknisk och kompakt för en elektriker", (d) => ["tokyo", "berlin"].includes(d.template) && d.spacing === "tight"],
  ["professionell med brun ton", (d) => d.colors.accent !== "#1D4ED8" && warm(d)],
  ["gör den lila", purple, { template: "stockholm" }],
];

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const modelKey = arg("--model", "qwen3.5");
const root = resolve(import.meta.dirname, "..");
const server = await startStaticServer(resolve(root, "dist"), 4791);
const context = await chromium.launchPersistentContext(resolve(root, ".agent/browser-profile"), {
  channel: "chromium", args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await context.newPage();
  await page.goto(server.baseUrl);
  const loadMs = await page.evaluate(async (model) => {
    const { AgentClient } = await import("./web/engine/agent-client.js");
    window.agent = new AgentClient(model);
    const start = performance.now();
    await window.agent.load({ dtype: "q4f16" });
    return Math.round(performance.now() - start);
  }, MODELS[modelKey]);
  console.log(`${MODELS[modelKey].id}: loaded in ${loadMs} ms`);
  const rows = [];
  for (const [wish, isSensible, from = {}] of process.argv.includes("--new") ? NEW_WISHES : WISHES) {
    const r = await page.evaluate(async ({ wish, from }) => {
      const { applyDesignChange } = await import("./web/engine/agent-schema.js");
      const { getTemplateDefaults } = await import("./web/ui/templates-meta.js");
      const before = getTemplateDefaults(from.template || "stockholm");
      if (from.accent) before.colors.accent = from.accent;
      const start = performance.now();
      try {
        const { change, answers } = await window.agent.suggest({ wish, design: before, mode: Object.keys(from).length ? "change" : "new" });
        return { valid: true, answers, change, before, after: applyDesignChange(before, change), ms: Math.round(performance.now() - start) };
      } catch (err) {
        return { valid: false, answers: err.answers || [], error: err.message, ms: Math.round(performance.now() - start) };
      }
    }, { wish, from });
    r.wish = wish;
    r.sensible = r.valid && !MONO.includes(r.after.bodyFont) && Boolean(isSensible(r.after, r.before));
    rows.push(r);
    console.log(`${r.valid ? "valid  " : "INVALID"} ${r.sensible ? "sensible" : "NOT     "} try${r.answers.length} ${String(r.ms).padStart(5)}ms | ${wish} | ${r.answers.at(-1)?.replace(/\s+/g, " ") || r.error}`);
  }
  const count = (f) => rows.filter(f).length;
  const summary = {
    model: MODELS[modelKey].id,
    valid: count((r) => r.valid),
    validFirstTry: count((r) => r.valid && r.answers.length === 1),
    sensible: count((r) => r.sensible),
    total: rows.length,
    averageMs: Math.round(rows.reduce((s, r) => s + r.ms, 0) / rows.length),
    megabytes: Math.round(MODELS[modelKey].bytes.q4f16 / 1e6),
    loadMs,
  };
  console.log(JSON.stringify(summary));
  const out = arg("--out", "");
  if (out) writeFileSync(out, JSON.stringify({ summary, rows }, null, 2));
} finally {
  await context.close();
  await server.close();
}
