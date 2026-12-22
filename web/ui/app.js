import { TEMPLATES } from "./templates-meta.js";
import { CvStore } from "./state.js";
import { downloadDuckCvFile, downloadPdfFile, parseDuckCvFile } from "./io.js";
import { TypstClient } from "../engine/typst-client.js";
import { FontManager } from "../engine/font-manager.js";
import { evaluateDesignWarnings } from "../engine/design-checks.js";
import { ContentPanel } from "./content-panel.js";
import { PreviewPanel } from "./preview-panel.js";
import { DesignPanel } from "./design-panel.js";
import { AgentPanel } from "./agent-panel.js";

const store = new CvStore();
const typst = new TypstClient();
const fontManager = new FontManager(typst);

const startView = document.getElementById("start-view");
const editorView = document.getElementById("editor-view");
const workspaceEl = document.getElementById("editor-workspace");
const saveStatusEl = document.getElementById("save-status");
const toastRegion = document.getElementById("toast-region");
const btnUndo = document.getElementById("btn-undo");
const btnRedo = document.getElementById("btn-redo");
const btnDownloadPdf = document.getElementById("btn-download-pdf");
const startResumeBtn = document.getElementById("start-resume-btn");

let engineReady = false;
let engineBootPromise = null;
let previewTimer = null;
let previewSeq = 0;
let prevPageCount = 1;

function showToast(message, variant = "default") {
  const toast = document.createElement("div");
  toast.className = `toast${variant === "success" ? " is-success" : variant === "error" ? " is-error" : ""}`;
  toast.textContent = message;
  toastRegion.append(toast);
  setTimeout(() => {
    toast.remove();
  }, 4200);
}

const previewPanel = new PreviewPanel();
const contentPanel = new ContentPanel(document.getElementById("content-panel-root"), store, {
  onToast: showToast,
});
const designPanel = new DesignPanel(document.getElementById("design-panel-root"), store, fontManager, {
  onToast: showToast,
});
const agentPanel = new AgentPanel(document.getElementById("agent-panel-root"), {
  store,
  onToast: showToast,
  compileDesign: async (design) => {
    await ensureEngineBooted();
    const { resolvedDesign } = await resolveCurrentFonts(design);
    const { content, photo } = store.state;
    return typst.compilePreview({ content, design: resolvedDesign }, photo?.bytes || null);
  },
});

function isCvBlank(content) {
  const c = content.contact || {};
  const hasContact = Object.values(c).some((v) => typeof v === "string" && v.trim() !== "");
  if (hasContact) return false;
  return !(content.sections || []).some((s) => {
    if (!s.visible) return false;
    if (s.text && s.text.trim()) return true;
    if ((s.groups || []).some((g) => g.label?.trim() || (g.items || []).length > 0)) return true;
    if ((s.items || []).some((it) => Object.entries(it).some(([k, v]) => k !== "id" && (typeof v === "string" ? v.trim() : Array.isArray(v) && v.some((b) => b.trim()))))) {
      return true;
    }
    return false;
  });
}

function updateUndoRedoButtons() {
  btnUndo.disabled = !store.canUndo();
  btnRedo.disabled = !store.canRedo();
}

function showView(mode) {
  const isEditor = mode === "editor";
  startView.hidden = isEditor;
  editorView.hidden = !isEditor;
  document.body.classList.toggle("editor-open", isEditor);
  try {
    localStorage.setItem("duckcv_open_view", mode);
  } catch {
    // ignore
  }
  if (isEditor) {
    ensureEngineBooted().then(() => schedulePreviewRender(0));
  }
}

async function ensureEngineBooted() {
  if (engineReady) return;
  if (!engineBootPromise) {
    engineBootPromise = (async () => {
      await typst.init();
      await fontManager.init();
      engineReady = true;
      designPanel.render();
    })();
  }
  await engineBootPromise;
}

async function resolveCurrentFonts(design) {
  const [headingRes, bodyRes] = await Promise.all([
    fontManager.ensureFontLoaded(design.headingFont),
    fontManager.ensureFontLoaded(design.bodyFont),
  ]);
  const fallbackErrors = [headingRes.error, bodyRes.error].filter(Boolean);
  const resolvedDesign = {
    ...design,
    headingFont: headingRes.resolvedFamily,
    bodyFont: bodyRes.resolvedFamily,
  };
  return {
    resolvedDesign,
    fallbackError: fallbackErrors.length > 0 ? fallbackErrors[0] : null,
  };
}

function schedulePreviewRender(delayMs = 110) {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    runPreviewRender();
  }, delayMs);
}

async function runPreviewRender() {
  if (editorView.hidden) return;
  const seq = ++previewSeq;
  previewPanel.setLoading(true);
  previewPanel.setError(null);

  try {
    await ensureEngineBooted();
    if (seq !== previewSeq) return;

    const { content, design, photo } = store.state;
    const { resolvedDesign, fallbackError } = await resolveCurrentFonts(design);
    if (seq !== previewSeq) return;

    const payload = { content, design: resolvedDesign };
    const result = await typst.compilePreview(payload, photo?.bytes || null);
    if (seq !== previewSeq) return;

    previewPanel.renderPages({
      svgs: result.svgs,
      pageCount: result.pageCount,
      paper: resolvedDesign.paper,
      isBlank: isCvBlank(content) && !photo?.bytes,
    });

    const warnings = evaluateDesignWarnings({
      design: resolvedDesign,
      pageCount: result.pageCount,
      prevPageCount,
      missingGlyphs: result.missingGlyphs,
      fontFallbackError: fallbackError,
    });
    prevPageCount = result.pageCount;
    previewPanel.setWarnings(warnings);
  } catch (err) {
    if (seq !== previewSeq) return;
    previewPanel.setError(`Could not render preview: ${err.message}`);
  } finally {
    if (seq === previewSeq) {
      previewPanel.setLoading(false);
    }
  }
}

async function handleDownloadPdf() {
  btnDownloadPdf.disabled = true;
  const origLabel = btnDownloadPdf.textContent;
  btnDownloadPdf.textContent = "Creating PDF…";
  try {
    await ensureEngineBooted();
    const { content, design, photo } = store.state;
    const { resolvedDesign } = await resolveCurrentFonts(design);
    const pdfBytes = await typst.compilePdf({ content, design: resolvedDesign }, photo?.bytes || null);
    downloadPdfFile(pdfBytes, content.contact?.name);
    showToast("PDF downloaded.", "success");
  } catch (err) {
    showToast(`PDF export failed: ${err.message}`, "error");
  } finally {
    btnDownloadPdf.disabled = false;
    btnDownloadPdf.textContent = origLabel;
  }
}

function renderStartTemplateGrid() {
  const grid = document.getElementById("start-template-grid");
  grid.innerHTML = "";

  for (const tpl of TEMPLATES) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "tpl-card";
    card.setAttribute("role", "listitem");
    card.dataset.templateId = tpl.id;

    const thumb = document.createElement("div");
    thumb.className = "tpl-thumb";
    const preview = document.createElement("img");
    preview.src = `./assets/templates/${tpl.id}.webp`;
    preview.alt = "";
    preview.width = 560;
    preview.height = 792;
    thumb.append(preview);

    const meta = document.createElement("div");
    meta.className = "tpl-meta";

    const top = document.createElement("div");
    top.className = "tpl-meta-top";
    const name = document.createElement("span");
    name.className = "tpl-name";
    name.textContent = tpl.name;
    const tag = document.createElement("span");
    tag.className = "tpl-tag";
    tag.textContent = tpl.tag;
    top.append(name, tag);

    const desc = document.createElement("span");
    desc.className = "tpl-desc";
    desc.textContent = tpl.summary;

    meta.append(top, desc);
    card.append(thumb, meta);

    card.addEventListener("click", () => {
      store.applyTemplate(tpl.id);
      contentPanel.render();
      designPanel.render();
      showView("editor");
    });

    grid.append(card);
  }
}

// Subscribe store -> UI & preview
store.subscribe((_state, meta) => {
  updateUndoRedoButtons();
  saveStatusEl.textContent = meta.wiped ? "Cleared" : "Saved locally";
  if (meta.kind === "all" || meta.fromHistory) {
    contentPanel.render();
    designPanel.render();
  } else if (meta.kind === "design" && meta.templateSwitched) {
    designPanel.render();
  }
  schedulePreviewRender(meta.kind === "content" ? 130 : 20);
});

// Wire Start Page buttons
document.getElementById("start-example-btn").addEventListener("click", () => {
  store.loadExample({ templateId: store.state.design.template || "stockholm" });
  showView("editor");
  showToast("Loaded sample CV (Astrid Lindholm).", "success");
});

document.getElementById("start-blank-btn").addEventListener("click", () => {
  store.loadBlank({ templateId: "stockholm" });
  showView("editor");
});

startResumeBtn.addEventListener("click", () => {
  contentPanel.render();
  designPanel.render();
  showView("editor");
});

const openFileInput = document.getElementById("input-open-duckcv");
document.getElementById("start-open-btn").addEventListener("click", () => openFileInput.click());
document.getElementById("btn-open-file").addEventListener("click", () => openFileInput.click());

openFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = parseDuckCvFile(text);
    store.replaceAll(parsed);
    showView("editor");
    showToast(`Opened ${file.name}.`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Wire Local Font upload (.ttf / .otf — stays 100% on device)
const uploadFontInput = document.getElementById("input-upload-font");
uploadFontInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    await ensureEngineBooted();
    const record = await fontManager.uploadLocalFont(file);
    store.updateDesign({ headingFont: record.family, bodyFont: record.family });
    designPanel.render();
    const nordicNote = record.hasNordic
      ? ""
      : ` Warning: missing ${record.missingNordic.join(" ")}.`;
    showToast(`Loaded "${record.family}" locally on your device.${nordicNote}`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Wire Editor Topbar
document.getElementById("editor-home-btn").addEventListener("click", () => {
  startResumeBtn.hidden = !store.hasSavedSession;
  showView("start");
});

btnUndo.addEventListener("click", () => store.undo());
btnRedo.addEventListener("click", () => store.redo());

document.getElementById("btn-try-example").addEventListener("click", () => {
  store.loadExample();
  showToast("Loaded sample CV (Astrid Lindholm).", "success");
});

document.getElementById("btn-save-file").addEventListener("click", () => {
  downloadDuckCvFile(store.state);
  showToast("Saved .duckcv.json to your device.", "success");
});

btnDownloadPdf.addEventListener("click", handleDownloadPdf);

// Delete Everything modal
const deleteDialog = document.getElementById("dialog-delete");
document.getElementById("btn-delete-all").addEventListener("click", () => {
  deleteDialog.showModal();
});
document.getElementById("dialog-delete-cancel").addEventListener("click", () => {
  deleteDialog.close();
});
document.getElementById("dialog-delete-confirm").addEventListener("click", async () => {
  deleteDialog.close();
  setRightTab("manual");
  await agentPanel.reset();
  await store.deleteEverything();
  fontManager.clearLocalState();
  if (engineReady) {
    await typst.clearFonts();
    await fontManager.ensureFontLoaded("Inter");
  }
  startResumeBtn.hidden = true;
  contentPanel.render();
  designPanel.render();
  showToast("All CV data, photos, and local storage cleared.", "success");
});

// Right panel tabs (Design vs Design Agent)
const tabManual = document.getElementById("tab-manual");
const tabAgent = document.getElementById("tab-agent");
const manualRoot = document.getElementById("design-panel-root");
const agentRoot = document.getElementById("agent-panel-root");

function setRightTab(which) {
  const isManual = which === "manual";
  tabManual.classList.toggle("is-active", isManual);
  tabManual.setAttribute("aria-selected", String(isManual));
  tabAgent.classList.toggle("is-active", !isManual);
  tabAgent.setAttribute("aria-selected", String(!isManual));
  manualRoot.hidden = !isManual;
  agentRoot.hidden = isManual;
}
tabManual.addEventListener("click", () => setRightTab("manual"));
tabAgent.addEventListener("click", () => {
  setRightTab("agent");
  agentPanel.open();
});

// Narrow viewport panel tabs
for (const btn of document.querySelectorAll(".narrow-tab")) {
  btn.addEventListener("click", () => {
    const pane = btn.dataset.pane;
    workspaceEl.dataset.activePane = pane;
    for (const other of document.querySelectorAll(".narrow-tab")) {
      other.classList.toggle("is-active", other === btn);
    }
  });
}

// Global keyboard shortcuts (Undo / Redo)
window.addEventListener("keydown", (e) => {
  if (editorView.hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return;
  const key = e.key.toLowerCase();
  if (key === "z" && !e.shiftKey) {
    e.preventDefault();
    store.undo();
  } else if (key === "y" || (key === "z" && e.shiftKey)) {
    e.preventDefault();
    store.redo();
  }
});

// Expose safe test handle for Playwright verification (read/compile only, zero secrets)
window.__duckcvTest = {
  store,
  typst,
  fontManager,
  agentPanel,
  ensureEngineBooted,
  compileCurrentPdf: async () => {
    await ensureEngineBooted();
    const { content, design, photo } = store.state;
    const { resolvedDesign } = await resolveCurrentFonts(design);
    return typst.compilePdf({ content, design: resolvedDesign }, photo?.bytes || null);
  },
};

// Boot sequence
renderStartTemplateGrid();

(async () => {
  const restored = await store.hydrate();
  startResumeBtn.hidden = !restored;
  contentPanel.render();
  designPanel.render();
  updateUndoRedoButtons();

  let lastView = "start";
  try {
    lastView = localStorage.getItem("duckcv_open_view") || "start";
  } catch {
    lastView = "start";
  }
  if (restored && lastView === "editor") {
    showView("editor");
  }
})();
