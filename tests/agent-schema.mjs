// The design model is not trusted. These answers must all be handled safely.
import assert from "node:assert/strict";
import { ALLOWED, applyDesignChange, namedChoices, parseDesignChange, tighterDesigns, wantsOnePage } from "../web/engine/agent-schema.js";
import { allowedFields, buildMessages } from "../web/engine/agent-client.js";
import { contrastRatio } from "../web/engine/design-checks.js";
import { READY_STYLES } from "../web/ui/ready-styles.js";
import { TEMPLATES, getTemplateDefaults } from "../web/ui/templates-meta.js";

const good = { reason: "Calm and clear.", template: "modern", color: "blue", headingFont: "Inter", bodyFont: "Inter", columns: 1, spacing: "airy", headerStyle: "left" };
const json = (extra) => JSON.stringify({ ...good, ...extra });

assert.equal(parseDesignChange(json({}), { complete: true }).ok, true);
assert.equal(parseDesignChange("```json\n" + json({}) + "\n```").ok, true, "a code fence is harmless");
assert.equal(parseDesignChange(`{"reason":"Red now.","color":"red"}`).ok, true, "a small change is enough");
assert.equal(parseDesignChange(`{"reason":"Red now.","color":"red"}`, { complete: true }).ok, false, "a new design needs every field");

const rejected = [
  "", null, undefined, "hello", "[]", "null", "42", `"text"`, "{", json({}).slice(0, -5), "{}", `{"reason":"only words"}`,
  json({}) + json({}), "Sure! " + json({}),
  json({ reason: "" }), json({ reason: 5 }), json({ reason: undefined }),
  json({ template: "kyoto" }), json({ template: ["modern"] }), json({ template: { id: "modern" } }), json({ template: "Modern" }),
  json({ color: "#FFFF99" }), json({ color: "url(https://evil.example)" }), json({ headingFont: "Comic Sans" }),
  json({ headingFont: "Inter; } body { display: none" }), json({ columns: 3 }), json({ columns: "2" }), json({ spacing: "huge" }),
  json({ headerStyle: "<img onerror=alert(1)>" }), json({ name: "New Name" }), json({ experience: [] }), json({ content: {} }),
  json({ fontSize: 1 }), json({ constructor: "x" }), `{"__proto__":{"polluted":true},"reason":"x","color":"red"}`,
];
for (const answer of rejected) {
  const result = parseDesignChange(answer);
  assert.equal(result.ok, false, `must be rejected: ${answer}`);
  assert.ok(result.error.length > 0);
}
assert.equal({}.polluted, undefined);

const long = parseDesignChange(json({ reason: "a\u0000b\u202E\n" + "x".repeat(500) }));
assert.ok(long.change.reason.length <= 160 && !/[\u0000-\u001f\u202e]/.test(long.change.reason), "the reason is short plain text");

// Every template and color the model can combine is readable, at 4.5:1 or better.
for (const template of ALLOWED.template) {
  for (const color of ALLOWED.color) {
    const { colors, fontSize } = applyDesignChange(getTemplateDefaults("stockholm"), { template, color, reason: "x" });
    for (const ink of [colors.accent, colors.text, colors.muted]) {
      for (const paper of ["#FFFFFF", colors.sidebarBg]) {
        assert.ok(contrastRatio(ink, paper) >= 4.5, `${template} ${color}: ${ink} on ${paper}`);
      }
    }
    assert.ok(fontSize >= 9);
  }
}
const yellow = { ...getTemplateDefaults("stockholm"), colors: { accent: "#FFFF99", text: "#CCCCCC", muted: "#EEEEEE", sidebarBg: "#FFFFFF" } };
const fixed = applyDesignChange(yellow, { spacing: "tight", reason: "x" });
assert.ok(contrastRatio(fixed.colors.accent, "#FFFFFF") >= 4.5, "a pale color is made darker");

// Tightening ends at 9 pt, and never goes below it.
const steps = [...tighterDesigns({ ...getTemplateDefaults("vienna"), fontSize: 12 })];
assert.equal(steps.at(-1).fontSize, 9);
assert.equal(steps.at(-1).spacing, "tight");
assert.equal(steps.at(-1).margins, "compact");

for (const wish of ["make it fit one page", "fit on 1 page", "single-page please", "få plats på en sida", "gör det till 1 sida"]) assert.ok(wantsOnePage(wish), wish);
for (const wish of ["less color", "two pages is fine", "en sidospalt i grönt"]) assert.ok(!wantsOnePage(wish), wish);

// Settings that the wish names are followed. A "not" leaves the choice to the model.
const named = {
  "timeline layout in purple": { template: ["timeline"], color: ["purple"] },
  "turkos sidospalt": { template: ["sidebar"], color: ["turquoise"] },
  "mörkblå med två kolumner": { color: ["dark blue"], columns: [2] },
  "luftig och grön": { spacing: ["airy"], color: ["green", "dark green"] },
  "vinröda rubriker": { color: ["burgundy"] },
  "less blue": {}, "inte svart": {}, "for a red cross worker": { color: ["red"] }, "sans-serif please": {}, "I am hired as a nurse": {},
};
for (const [wish, expected] of Object.entries(named)) assert.deepEqual(namedChoices(wish), expected, wish);
assert.deepEqual(Object.keys(allowedFields({ wish: "make it purple", mode: "change", design: getTemplateDefaults("berlin") })), ["color"]);

assert.deepEqual(Object.keys(allowedFields({ wish: "make the font more modern", mode: "change", design: getTemplateDefaults("oxford") })), ["headingFont", "bodyFont"]);

for (const wish of ["less color", "mindre färg"]) {
  const { color, ...rest } = allowedFields({ wish, mode: "change", design: getTemplateDefaults("berlin") });
  assert.deepEqual(rest, {});
  assert.ok(color.length >= 3 && !color.some((c) => ["orange", "red", "pink", "blue", "purple"].includes(c)), `calm colors only, got ${color}`);
}

// The prompt has the wish and design settings, and nothing else about the user.
const design = getTemplateDefaults("berlin");
assert.ok(buildMessages({ wish: "less color", mode: "change", design }).at(-1).content.includes("less color"));
const second = allowedFields({ design, earlier: [good] });
assert.ok(!second.template.includes("modern"), "the next suggestion must use another template");

assert.equal(READY_STYLES.length, 8);
for (const { name, change } of READY_STYLES) {
  assert.ok(parseDesignChange(JSON.stringify({ ...change, reason: name }), { complete: true }).ok, name);
}
assert.equal(new Set(ALLOWED.template.map((t) => applyDesignChange(design, { template: t }).template)).size, TEMPLATES.length);
console.log(`Agent schema: ${rejected.length} bad answers rejected, ${ALLOWED.template.length * ALLOWED.color.length} color and template pairs readable.`);
