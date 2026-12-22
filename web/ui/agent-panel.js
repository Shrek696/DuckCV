import { applyDesignChange, tighterDesigns, wantsOnePage } from "../engine/agent-schema.js";
import { AGENT_MODEL, AgentClient, deleteModelCache, detectWebGpu, isModelCached } from "../engine/agent-client.js";
import { contrastRatio } from "../engine/design-checks.js";
import { READY_STYLES } from "./ready-styles.js";
import { svgToNode } from "./preview-panel.js";

const SUGGESTIONS = 3;
const MODES = {
  new: { label: "New design", placeholder: "Modern, blue, for an IT job", examples: ["Modern, blue, for an IT job", "Klassisk och svartvit", "Warm and creative"] },
  change: { label: "Change this one", placeholder: "Less color", examples: ["Less color", "Mer luft", "Make it fit one page"] },
};
const megabytes = (bytes) => `${Math.round(bytes / 1e6)} MB`;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
}

const sameLook = (a, b) =>
  ["template", "headingFont", "bodyFont", "columns", "spacing", "headerStyle", "margins", "fontSize"].every((k) => a[k] === b[k]) &&
  a.colors.accent === b.colors.accent;

export class AgentPanel {
  constructor(root, { store, compileDesign, onToast, client = new AgentClient() }) {
    this.root = root;
    this.store = store;
    this.compileDesign = compileDesign;
    this.onToast = onToast;
    this.client = client;
    this.view = "checking"; // checking | unsupported | intro | loading | ready
    this.busy = false;
    this.mode = "new";
    this.wish = "";
    this.error = "";
    this.suggestions = [];
    this.run = 0;
  }

  /** Called when the tab opens. It only looks at the browser, it downloads nothing. */
  async open() {
    if (this.view === "checking") {
      this.gpu = await detectWebGpu();
      this.cached = this.gpu.ok && (await isModelCached(AGENT_MODEL, this.gpu.dtype));
      this.view = this.gpu.ok ? "intro" : "unsupported";
    }
    this.render();
  }

  async reset() {
    this.run++;
    this.client.stop();
    await deleteModelCache();
    Object.assign(this, { view: "checking", busy: false, mode: "new", wish: "", error: "", suggestions: [] });
    this.root.replaceChildren();
  }

  render() {
    const views = {
      checking: () => [],
      unsupported: () => this.#unsupported(),
      intro: () => this.#intro(),
      loading: () => this.#loading(),
      ready: () => this.#ready(),
    };
    this.root.replaceChildren(...views[this.view]().filter(Boolean));
  }

  #duck(heading, text) {
    const image = el("img", { src: "./assets/duck.png", alt: "", width: 76, height: 62 });
    this.duck = el("div", { className: "agent-duck" }, image);
    return el("div", { className: "agent-intro" }, this.duck, el("h3", { textContent: heading }), el("p", { textContent: text }));
  }

  #errorBox() {
    if (!this.error) return null;
    const box = el("p", { className: "agent-error", textContent: this.error });
    box.setAttribute("role", "alert");
    return box;
  }

  #unsupported() {
    const grid = el("div", { className: "ready-styles" });
    for (const style of READY_STYLES) {
      const dot = el("span", { className: "ready-dot" });
      dot.style.background = style.change.accentColor;
      const button = el("button", { type: "button", className: "ready-style" }, dot, style.name);
      button.addEventListener("click", () => {
        this.store.updateDesign(applyDesignChange(this.store.state.design, style.change));
        this.onToast(`${style.name} applied. Undo brings your old design back.`, "success");
      });
      grid.append(button);
    }
    return [
      this.#duck("The design agent needs WebGPU", "This browser or device does not offer it, so the agent cannot run here. Everything else in DuckCV works as usual. A recent Chrome or Edge on a computer usually has it."),
      el("h4", { className: "agent-subtitle", textContent: "Ready-made styles" }),
      el("p", { className: "agent-note", textContent: "Eight designs made by hand. Your text stays the same." }),
      grid,
    ];
  }

  #intro() {
    const size = megabytes(AGENT_MODEL.bytes[this.gpu.dtype]);
    const start = el("button", { type: "button", className: "btn btn-agent", id: "agent-start", textContent: "Start design agent" });
    start.addEventListener("click", () => this.start());
    const facts = el("ul", { className: "agent-facts" });
    const download = this.cached
      ? `${AGENT_MODEL.name} is already saved in this browser.`
      : `Downloads ${size} from Hugging Face, once. It is then saved in this browser.`;
    for (const fact of [download, "Runs on your own graphics card. No account and no key.", "It sees your wish and your design settings, never your CV text or photo."]) {
      facts.append(el("li", { textContent: fact }));
    }
    return [
      this.#duck("Tell me how it should look", "Write a wish in Swedish or English, and get three designs of your own CV."),
      facts,
      start,
      this.#errorBox(),
    ];
  }

  #loading() {
    this.bar = el("progress", { className: "agent-progress", max: 1, value: 0 });
    this.bar.setAttribute("aria-label", "Model download");
    this.barText = el("p", { className: "agent-note", textContent: this.cached ? "Opening the saved model…" : "Connecting to Hugging Face…" });
    const cancel = el("button", { type: "button", className: "btn btn-secondary", id: "agent-cancel", textContent: "Cancel" });
    cancel.addEventListener("click", () => this.client.stop());
    return [this.#duck("Waking up the duck", "You can keep working on your CV while this loads."), this.bar, this.barText, cancel];
  }

  async start() {
    this.error = "";
    this.view = "loading";
    this.render();
    try {
      await this.client.load({
        dtype: this.gpu.dtype,
        onProgress: (loaded, total) => {
          this.bar.value = loaded / total;
          this.barText.textContent = `${Math.round(loaded / 1e6)} of ${megabytes(total)}`;
        },
        onWarming: () => {
          this.bar.removeAttribute("value");
          this.barText.textContent = "Getting your graphics card ready…";
        },
      });
      this.view = "ready";
      this.cached = true;
    } catch (err) {
      this.client.stop();
      this.view = "intro";
      if (err.name !== "AbortError") {
        this.error = `The design agent could not start: ${err.message} You can try again. The editor still works.`;
      }
    }
    this.render();
    this.root.querySelector(this.view === "ready" ? "#agent-wish" : "#agent-start")?.focus({ preventScroll: true });
  }

  #ready() {
    const input = el("textarea", { id: "agent-wish", className: "input", rows: 2, maxLength: 300, value: this.wish, placeholder: MODES[this.mode].placeholder });
    input.addEventListener("input", () => { this.wish = input.value; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        form.requestSubmit();
      }
    });
    const chips = el("div", { className: "agent-chips" });
    for (const wish of MODES[this.mode].examples) {
      const chip = el("button", { type: "button", className: "agent-chip", textContent: wish, disabled: this.busy });
      chip.addEventListener("click", () => { this.wish = wish; this.ask(); });
      chips.append(chip);
    }
    const submit = this.busy
      ? el("button", { type: "button", className: "btn btn-secondary", id: "agent-stop", textContent: "Stop" })
      : el("button", { type: "submit", className: "btn btn-agent", id: "agent-ask", textContent: "Suggest 3 designs" });
    if (this.busy) submit.addEventListener("click", () => this.stopAsking());
    const modes = el("div", { className: "segmented" });
    modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", "What to ask for");
    for (const [mode, { label: text }] of Object.entries(MODES)) {
      const button = el("button", { type: "button", className: `seg-btn${mode === this.mode ? " is-selected" : ""}`, textContent: text, disabled: this.busy });
      button.dataset.mode = mode;
      button.setAttribute("aria-pressed", String(mode === this.mode));
      button.addEventListener("click", () => {
        this.mode = mode;
        this.render();
        this.root.querySelector(`[data-mode="${mode}"]`).focus();
      });
      modes.append(button);
    }
    const label = el("label", { htmlFor: "agent-wish", textContent: "Your wish" });
    const form = el("form", { className: "agent-form" }, modes, label, input, chips, submit);
    form.addEventListener("submit", (e) => { e.preventDefault(); this.ask(); });

    const status = el("p", { className: "agent-note", id: "agent-status", textContent: this.#statusText() });
    status.setAttribute("role", "status");
    const list = el("div", { className: "agent-results" }, ...this.suggestions.map((s) => this.#card(s)));
    if (this.busy) {
      for (let i = this.suggestions.length; i < SUGGESTIONS; i++) list.append(el("div", { className: "agent-card is-waiting" }));
    }
    const top = this.#duck("Design agent", "I only change the design. Your text is never touched.");
    top.classList.add("is-compact");
    return [top, form, this.#errorBox(), status, list];
  }

  #statusText() {
    if (this.busy) return `Designing ${Math.min(this.suggestions.length + 1, SUGGESTIONS)} of ${SUGGESTIONS}…`;
    if (this.suggestions.length > 0) return "Apply one, and then you can ask for changes to it.";
    return "";
  }

  #card(suggestion) {
    const { design, reason, pageCount, svg } = suggestion;
    const paper = el("div", { className: "agent-thumb" }, svgToNode(svg));
    paper.setAttribute("role", "img");
    paper.setAttribute("aria-label", `Your CV in the ${design.template} design`);
    const pages = el("span", { className: `agent-badge${pageCount > 1 ? " is-warning" : ""}`, textContent: pageCount === 1 ? "1 page" : `${pageCount} pages` });
    const contrast = el("span", { className: "agent-badge", textContent: `Contrast ${contrastRatio(design.colors.accent, "#FFFFFF").toFixed(1)}:1` });
    const apply = el("button", { type: "button", className: "btn btn-primary btn-sm", textContent: "Apply" });
    apply.addEventListener("click", () => {
      this.store.updateDesign(design);
      this.mode = "change";
      this.wish = "";
      this.onToast("Design applied. Undo brings your old design back.", "success");
      this.#remove(suggestion);
    });
    const discard = el("button", { type: "button", className: "btn btn-secondary btn-sm", textContent: "Discard" });
    discard.addEventListener("click", () => this.#remove(suggestion));
    const title = design.template[0].toUpperCase() + design.template.slice(1);
    const info = el("div", { className: "agent-card-info" },
      el("h4", { textContent: title }),
      el("p", { className: "agent-reason", textContent: reason }),
      el("p", { className: "agent-fonts", textContent: design.headingFont === design.bodyFont ? design.headingFont : `${design.headingFont} + ${design.bodyFont}` }),
      el("div", { className: "agent-badges" }, pages, contrast),
      el("div", { className: "agent-card-actions" }, apply, discard));
    return el("article", { className: "agent-card" }, paper, info);
  }

  #remove(suggestion) {
    this.suggestions = this.suggestions.filter((s) => s !== suggestion);
    this.render();
    this.root.querySelector("#agent-wish")?.focus({ preventScroll: true });
  }

  stopAsking() {
    this.run++;
    this.busy = false;
    this.render();
  }

  async ask() {
    const wish = this.wish.trim();
    if (!wish || this.busy) {
      this.root.querySelector("#agent-wish")?.focus();
      return;
    }
    const run = ++this.run;
    Object.assign(this, { busy: true, error: "", suggestions: [] });
    this.render();

    const before = structuredClone(this.store.state.design);
    const earlier = [];
    let problem = "";
    try {
      const { pageCount } = await this.compileDesign(before);
      const maxPages = wantsOnePage(wish) ? 1 : pageCount;
      // One spare try, because a small model sometimes repeats itself.
      for (let i = 0; i < SUGGESTIONS + 1 && this.suggestions.length < SUGGESTIONS; i++) {
        let change;
        try {
          ({ change } = await this.client.suggest({ wish, mode: this.mode, design: before, earlier }));
        } catch (err) {
          if (err.name !== "InvalidAnswerError") throw err;
          problem = err.message;
          continue;
        }
        if (run !== this.run) return;
        earlier.push(change);
        const suggestion = await this.#check(applyDesignChange(before, change), change.reason, maxPages);
        if (run !== this.run) return;
        if (sameLook(suggestion.design, before) || this.suggestions.some((s) => sameLook(s.design, suggestion.design))) continue;
        this.suggestions.push(suggestion);
        this.render();
      }
    } catch (err) {
      if (run !== this.run) return;
      problem = err.message;
    }
    if (run !== this.run) return;
    this.busy = false;
    if (this.suggestions.length === 0) {
      this.error = `I could not turn that into a design. ${problem} Try other words, for example a color, a style or a job.`;
    } else if (this.suggestions.length < SUGGESTIONS) {
      this.error = `I only found ${this.suggestions.length} different design${this.suggestions.length > 1 ? "s" : ""} for that wish.`;
    }
    this.render();
    if (this.suggestions.length > 0) this.duck.classList.add("is-happy");
  }

  /** Makes the design tighter until it fits. The real layout engine counts the pages. */
  async #check(design, reason, maxPages) {
    let best = null;
    for (const candidate of tighterDesigns(design)) {
      const result = await this.compileDesign(candidate);
      best ??= { design: candidate, reason, pageCount: result.pageCount, svg: result.svgs[0] };
      if (result.pageCount < best.pageCount) best = { design: candidate, reason, pageCount: result.pageCount, svg: result.svgs[0] };
      if (result.pageCount <= maxPages) break;
    }
    return best;
  }
}
