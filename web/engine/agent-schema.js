// The only thing the design model may return is a small JSON object with these
// fields and values. Everything else is rejected before it reaches the editor.
import { contrastRatio, mixHex } from "./design-checks.js";
import { getTemplateDefaults } from "../ui/templates-meta.js";

export const AGENT_FONTS = [
  "Inter", "Manrope", "Outfit", "Figtree", "Plus Jakarta Sans", "DM Sans", "Work Sans", "Public Sans",
  "Source Sans 3", "IBM Plex Sans", "Space Grotesk", "EB Garamond", "Lora", "Source Serif 4",
  "Merriweather", "Libre Baskerville", "Playfair Display", "Fraunces", "JetBrains Mono", "IBM Plex Mono",
];

// Code and display fonts are tiring to read in long text.
const NOT_FOR_BODY = ["JetBrains Mono", "IBM Plex Mono", "Playfair Display", "Fraunces"];

// The model knows words like "timeline" and "burgundy" better than our template
// names and color codes, so it chooses between words.
export const TEMPLATE_WORDS = {
  modern: "berlin", academic: "oxford", executive: "oslo", simple: "stockholm",
  minimalist: "zurich", technical: "tokyo", "two columns": "copenhagen", sidebar: "helsinki",
  timeline: "montreal", editorial: "amsterdam", elegant: "vienna", creative: "lisbon",
};
export const COLOR_WORDS = {
  blue: "#1D4ED8", "dark blue": "#1E3A8A", turquoise: "#0F766E", green: "#047857",
  "dark green": "#14532D", orange: "#C2410C", red: "#B91C1C", burgundy: "#881337",
  pink: "#BE185D", purple: "#6D28D9", brown: "#7C2D12", gray: "#475569", black: "#111827",
};

/** The color words with the least color in them. */
export function calmestColors(count) {
  const strength = (hex) => {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Math.max(...channels) - Math.min(...channels);
  };
  return Object.keys(COLOR_WORDS).sort((a, b) => strength(COLOR_WORDS[a]) - strength(COLOR_WORDS[b])).slice(0, count);
}

/** Every field the model may use, in order, and every value it may have. */
export const ALLOWED = {
  template: Object.keys(TEMPLATE_WORDS),
  color: Object.keys(COLOR_WORDS),
  headingFont: AGENT_FONTS,
  bodyFont: AGENT_FONTS.filter((font) => !NOT_FOR_BODY.includes(font)),
  columns: [1, 2],
  spacing: ["tight", "balanced", "airy"],
  headerStyle: ["left", "centered", "split", "banner"],
};
const MAX_REASON = 160;
export const MIN_FONT_SIZE = 9;

/**
 * Returns { ok: true, change } or { ok: false, error }. Never throws.
 * With complete: true, a new design must have a value for every field.
 */
export function parseDesignChange(text, { complete = false } = {}) {
  const fail = (error) => ({ ok: false, error });
  const raw = String(text ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return fail("The answer was not valid JSON.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return fail("The answer was not a JSON object.");

  const change = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === "reason") continue;
    if (Object.hasOwn(ALLOWED, key)) {
      if (!ALLOWED[key].includes(value)) return fail(`"${key}" has a value that is not allowed.`);
      change[key] = value;
    } else {
      return fail(`"${key.slice(0, 40)}" is not an allowed field.`);
    }
  }
  const missing = Object.keys(ALLOWED).filter((key) => !(key in change));
  if (complete && missing.length > 0) return fail(`"${missing[0]}" is missing.`);
  if (Object.keys(change).length === 0) return fail("The answer did not change the design.");
  if (typeof data.reason !== "string" || !data.reason.trim()) return fail(`"reason" is missing.`);
  const reason = data.reason.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
  change.reason = reason.length > MAX_REASON ? `${reason.slice(0, MAX_REASON - 1)}…` : reason;
  return { ok: true, change };
}

function darkenUntilReadable(color, backgrounds, minimum = 4.5) {
  let result = color;
  for (let i = 0; i < 40 && backgrounds.some((bg) => contrastRatio(result, bg) < minimum); i++) {
    result = mixHex(result, "#000000", 0.06);
  }
  return result;
}

// Words that name a setting outright, in English and Swedish.
const SERIF = ["EB Garamond", "Lora", "Source Serif 4", "Merriweather", "Libre Baskerville", "Playfair Display", "Fraunces"];
const CODE = ["JetBrains Mono", "IBM Plex Mono"];
const NAMED = [
  ["color", /\b(dark|navy) ?blue\b|\bnavy\b|mörkblå/, ["dark blue"]],
  ["color", /\bdark green\b|mörkgrön/, ["dark green"]],
  ["color", /\bblue\b|\bblå/, ["blue", "dark blue"]],
  ["color", /\bgreen\b|\bgrön/, ["green", "dark green"]],
  ["color", /\b(turquoise|teal)\b|\bturkos/, ["turquoise"]],
  ["color", /\borange\b|\borang/, ["orange"]],
  ["color", /\bred\b|\br(öd|ött)/, ["red"]],
  ["color", /\b(burgundy|wine)\b|\bvinrö/, ["burgundy"]],
  ["color", /\bpink\b|\brosa\b/, ["pink"]],
  ["color", /\bpurple\b|\blila\b/, ["purple"]],
  ["color", /\bbrown\b|\bbrun/, ["brown"]],
  ["color", /\b(black|gr[ae]y)\b|\b(svart|grå)/, ["black", "gray"]],
  ["template", /\btimeline\b|\btidslinje/, ["timeline"]],
  ["template", /\b(sidebar|side column)\b|\bsid(o|e)?(spalt|kolumn|panel)/, ["sidebar"]],
  ["columns", /\b(two|2)[ -]columns?\b|\b(två|2) (kolumner|spalter)/, [2]],
  ["columns", /\b(one|1|single)( simple)?[ -]column\b|\b(en|1) (kolumn|spalt)\b/, [1]],
  ["spacing", /\b(airy|white space|more space)\b|\bluft/, ["airy"]],
  ["spacing", /\bcompact\b|\bkompakt/, ["tight"]],
  ["headingFont", /(?<!sans[ -])\bserif\b|\bserifer\b/, SERIF],
  ["headingFont", /\b(code|mono(space)?) font|\bkodtypsnitt/, CODE],
];
const NEGATION = /\b(no|not|without|less|fewer|instead|inte|utan|mindre|ingen|inga|inget|istället)\b/;

/**
 * Fields the wish names in plain words, such as "purple" or "två kolumner".
 * The model may only choose among these values. With a "not" or "less" in the
 * wish the words can mean the opposite, so then the model decides alone.
 */
export function namedChoices(wish) {
  const text = wish.toLowerCase();
  const found = {};
  if (NEGATION.test(text)) return found;
  for (const [field, words, values] of NAMED) {
    if (words.test(text)) found[field] ??= values;
  }
  return found;
}

/** Turns a validated change into a complete design with safe contrast. CV text is not involved. */
export function applyDesignChange(current, change) {
  const template = TEMPLATE_WORDS[change.template] || current.template;
  const isNewTemplate = template !== current.template;
  const design = isNewTemplate
    ? { ...getTemplateDefaults(template), paper: current.paper, lang: current.lang }
    : structuredClone(current);
  for (const key of ["headingFont", "bodyFont", "columns", "spacing", "headerStyle"]) {
    if (change[key] !== undefined) design[key] = change[key];
  }
  if (change.color) design.colors.accent = COLOR_WORDS[change.color];
  else if (isNewTemplate) design.colors.accent = current.colors.accent;
  return makeReadable(design);
}

/** Contrast and text size are decided by code, never by the model. */
export function makeReadable(design) {
  const colors = { ...design.colors };
  const strong = darkenUntilReadable(colors.accent, ["#FFFFFF"], 5.4);
  colors.accent = strong;
  colors.sidebarBg = mixHex(strong, "#FFFFFF", 0.94);
  const backgrounds = ["#FFFFFF", colors.sidebarBg, mixHex(strong, "#FFFFFF", 0.88)];
  colors.accent = darkenUntilReadable(colors.accent, backgrounds);
  colors.text = darkenUntilReadable(colors.text, backgrounds, 7);
  colors.muted = darkenUntilReadable(colors.muted, backgrounds);
  return { ...design, colors, fontSize: Math.max(MIN_FONT_SIZE, design.fontSize) };
}

const ONE_PAGE = /\b(?:one|1|single|en|ett|enda)[\s-]*(?:page|pager|sida|sidan|sidigt)\b/i;
export function wantsOnePage(wish) {
  return ONE_PAGE.test(wish);
}

/** Tighter and tighter versions of a design, down to the minimum text size. */
export function* tighterDesigns(design) {
  let next = structuredClone(design);
  yield next;
  const steps = [{ spacing: "tight" }, { margins: "compact" }];
  for (const step of steps) {
    if (Object.entries(step).every(([k, v]) => next[k] === v)) continue;
    next = { ...next, ...step };
    yield next;
  }
  while (next.fontSize > MIN_FONT_SIZE) {
    next = { ...next, fontSize: Math.max(MIN_FONT_SIZE, Math.round((next.fontSize - 0.3) * 10) / 10) };
    yield next;
  }
}
