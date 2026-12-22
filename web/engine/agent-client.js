// Starts the design model, and asks it for design changes.
import { ALLOWED, COLOR_WORDS, TEMPLATE_WORDS, calmestColors, namedChoices, parseDesignChange, wantsOnePage } from "./agent-schema.js";

export const AGENT_MODEL = {
  id: "onnx-community/Qwen3.5-0.8B-Text-ONNX",
  revision: "25cdf33f386b487a25f3d743e86442517bdb77ff",
  name: "Qwen3.5 0.8B",
  license: "Apache-2.0",
  // Download size in bytes for each number format the graphics card may need.
  bytes: { q4f16: 489_200_000, q4: 570_500_000 },
};
const MODEL_CACHE = "transformers-cache";

const SYSTEM_PROMPT = `You are a CV designer. Turn the wish into design settings, as one JSON object.
reason: one short English sentence that repeats what the person wants.
template: modern (IT, tech), academic (law, research, classic, traditional), executive (finance, bank, manager), simple (plain), minimalist (clean, white space), technical (compact, engineer), two columns, sidebar (colored side column), timeline (jobs along a line), editorial (bold lines, newspaper), elegant (luxury, fashion), creative (warm, friendly, colorful).
color: the color in the wish. Without a color: black or gray for classic, orange or pink for warm, blue for modern.
Modern fonts: Inter, Manrope, Outfit, Figtree, DM Sans, Work Sans, Space Grotesk. Serif fonts, for classic and elegant: EB Garamond, Lora, Source Serif 4, Playfair Display, Fraunces. Code fonts: JetBrains Mono, IBM Plex Mono.
spacing: tight (compact), balanced, airy (white space).`;

const NEW_EXAMPLES = [
  ["cozy and personal, for a florist", `{"reason":"A cozy and personal look for a florist, in soft pink.","template":"creative","color":"pink","headingFont":"Fraunces","bodyFont":"Work Sans","columns":2,"spacing":"balanced","headerStyle":"banner"}`],
  ["traditionell och stram i svart, jag söker till en myndighet", `{"reason":"A traditional and strict look in black for a public authority.","template":"academic","color":"black","headingFont":"Source Serif 4","bodyFont":"Source Serif 4","columns":1,"spacing":"balanced","headerStyle":"centered"}`],
  ["futuristic in turquoise with room to breathe", `{"reason":"A futuristic look in turquoise with open spacing.","template":"modern","color":"turquoise","headingFont":"Space Grotesk","bodyFont":"DM Sans","columns":1,"spacing":"airy","headerStyle":"left"}`],
  ["orange sidospalt, jag är säljare", `{"reason":"An orange side column that gives a salesperson energy.","template":"sidebar","color":"orange","headingFont":"Outfit","bodyFont":"Figtree","columns":2,"spacing":"balanced","headerStyle":"left"}`],
];

const CHANGE_EXAMPLES = [
  [{ color: "turquoise" }, "make it red", `{"color":"red","reason":"The color changes to red."}`],
  [{ color: "purple" }, "lugnare färger", `{"color":"gray","reason":"The color becomes calmer, with gray."}`],
  [{ headingFont: "Lora", bodyFont: "Lora" }, "modernare bokstäver", `{"headingFont":"Manrope","bodyFont":"Inter","reason":"The fonts become modern, without serifs."}`],
  [{ headingFont: "Outfit", bodyFont: "Inter" }, "more traditional letters", `{"headingFont":"Lora","bodyFont":"Source Serif 4","reason":"The fonts become traditional serifs."}`],
  [{ spacing: "airy" }, "it takes too much space", `{"spacing":"tight","reason":"The spacing becomes tight to save room."}`],
  [{ spacing: "tight" }, "för trångt", `{"spacing":"airy","reason":"The spacing becomes airy, so it is less crowded."}`],
];

const EXAMPLE_DESIGN = {
  template: "two columns", color: "blue", headingFont: "Work Sans", bodyFont: "Source Sans 3",
  columns: 2, spacing: "balanced", headerStyle: "left",
};

const wordFor = (words, value) => Object.keys(words).find((word) => words[word] === value);
const changeRequest = (design, wish) => `Design now: ${JSON.stringify(design)}\nWish: ${wish}\nChange only what the wish is about.`;

/**
 * Builds the messages from the wish and design settings only. There is no CV text in them.
 * mode "new" asks for a complete design, mode "change" only for what should change.
 */
export function buildMessages({ wish, mode = "new", design }) {
  const isChange = mode === "change";
  const examples = isChange
    ? CHANGE_EXAMPLES.map(([part, text, answer]) => [changeRequest({ ...EXAMPLE_DESIGN, ...part }, text), answer])
    : NEW_EXAMPLES.map(([text, answer]) => [`Wish: ${text}`, answer]);
  const messages = [{ role: "system", content: SYSTEM_PROMPT }];
  for (const [user, assistant] of examples) {
    messages.push({ role: "user", content: user }, { role: "assistant", content: assistant });
  }
  const settings = {
    template: wordFor(TEMPLATE_WORDS, design.template),
    color: wordFor(COLOR_WORDS, design.colors.accent) || "blue",
    headingFont: design.headingFont,
    bodyFont: design.bodyFont,
    columns: design.columns,
    spacing: design.spacing,
    headerStyle: design.headerStyle,
  };
  messages.push({ role: "user", content: isChange ? changeRequest(settings, wish) : `Wish: ${wish}` });
  return messages;
}

const LESS_COLOR = /\b(less|fewer) colou?rs?\b|\bmindre färg/i;
const ONLY_FONTS = /\b(fonts?|letters|typsnitt|bokstäver)/i;

/** The values the model may choose from. Earlier suggestions are left out, so all three differ. */
export function allowedFields({ wish = "", mode = "new", design, earlier = [] }) {
  const fields = structuredClone(ALLOWED);
  if (mode === "change" && wantsOnePage(wish)) {
    // Only these settings can save space. Code then checks the real page count.
    for (const key of Object.keys(fields)) if (!["spacing", "columns"].includes(key)) delete fields[key];
  }
  const named = namedChoices(wish);
  if (mode === "change" && Object.keys(named).length > 0) {
    for (const key of Object.keys(fields)) if (!named[key]) delete fields[key];
  }
  for (const [key, values] of Object.entries(named)) if (fields[key]) fields[key] = [...values];
  if (mode === "change" && ONLY_FONTS.test(wish)) {
    for (const key of Object.keys(fields)) if (!key.endsWith("Font")) delete fields[key];
  }
  if (mode === "change" && LESS_COLOR.test(wish)) {
    for (const key of Object.keys(fields)) if (key !== "color") delete fields[key];
    fields.color = calmestColors(4);
  }
  const remove = (key, value) => {
    if (!fields[key]) return;
    const rest = fields[key].filter((v) => v !== value);
    if (rest.length > 0) fields[key] = rest;
  };
  if (mode === "change") {
    // A change to the value it already has is not a change.
    remove("template", wordFor(TEMPLATE_WORDS, design.template));
    remove("color", wordFor(COLOR_WORDS, design.colors.accent));
    for (const key of ["headingFont", "columns", "spacing", "headerStyle"]) remove(key, design[key]);
  }
  for (const change of earlier) {
    for (const key of mode === "change" ? ["template", "color", "headingFont"] : ["template"]) remove(key, change[key]);
  }
  return fields;
}

export async function detectWebGpu() {
  if (!navigator.gpu) return { ok: false };
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter || adapter.info?.isFallbackAdapter) return { ok: false };
    return { ok: true, dtype: adapter.features.has("shader-f16") ? "q4f16" : "q4" };
  } catch {
    return { ok: false };
  }
}

export async function isModelCached(model = AGENT_MODEL, dtype = "q4f16") {
  try {
    if (!(await caches.has(MODEL_CACHE))) return false;
    const cache = await caches.open(MODEL_CACHE);
    const keys = await cache.keys();
    return keys.some((r) => r.url.includes(model.id) && r.url.includes(`_${dtype}.onnx`));
  } catch {
    return false;
  }
}

export async function deleteModelCache() {
  try {
    await caches.delete(MODEL_CACHE);
  } catch {
    // Nothing was stored.
  }
}

export class AgentClient {
  constructor(model = AGENT_MODEL) {
    this.model = model;
    this.worker = null;
    this.pending = new Map();
    this.nextId = 1;
  }

  get ready() {
    return this.worker !== null && this.loaded === true;
  }

  async load({ dtype, onProgress, onWarming }) {
    this.stop();
    this.worker = new Worker(new URL("./agent-worker.js", import.meta.url), { type: "module" });
    const total = this.model.bytes[dtype];
    this.worker.onmessage = ({ data }) => {
      if (data.type === "progress") onProgress?.(Math.min(data.loaded, total), total);
      else if (data.type === "warming") onWarming?.();
      else this.#settle(data);
    };
    this.worker.onerror = (e) => this.#failAll(new Error(e.message || "The design agent stopped."));
    await this.#call("load", { modelId: this.model.id, revision: this.model.revision, dtype });
    this.loaded = true;
  }

  /** Cancels a download or an answer, and frees the graphics memory. */
  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.loaded = false;
    const error = new Error("Cancelled");
    error.name = "AbortError";
    this.#failAll(error);
  }

  /** One design change. An invalid answer is retried once, then it is an error. */
  async suggest({ wish, mode = "new", design, earlier = [] }) {
    const messages = buildMessages({ wish, mode, design });
    const fields = allowedFields({ wish, mode, design, earlier });
    // When the wish itself names what to change, all of that changes and nothing else.
    const isNamed = mode === "change" && Object.keys(namedChoices(wish)).length > 0;
    const maxChanges = mode === "new" ? 0 : isNamed ? Object.keys(fields).length : 2;
    const answers = [];
    let problem = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const { text } = await this.#call("write", {
        messages,
        fields,
        maxChanges,
        reasonLast: mode === "change",
        temperature: earlier.length === 0 && attempt === 0 ? 0 : 0.8,
      });
      answers.push(text);
      const parsed = parseDesignChange(text, { complete: mode === "new" });
      if (parsed.ok) return { change: parsed.change, answers };
      problem = parsed.error;
    }
    throw Object.assign(new Error(problem), { name: "InvalidAnswerError", answers });
  }

  #call(type, payload) {
    if (!this.worker) return Promise.reject(new Error("The design agent is not started."));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, type, payload });
    });
  }

  #settle({ id, type, result, error }) {
    const entry = this.pending.get(id);
    if (!entry) return;
    this.pending.delete(id);
    if (type === "result") entry.resolve(result);
    else entry.reject(new Error(error));
  }

  #failAll(error) {
    for (const entry of this.pending.values()) entry.reject(error);
    this.pending.clear();
  }
}

