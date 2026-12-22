import { createBlankContent, createDefaultDesign, createExampleContent } from "./example-cv.js";
import { getTemplateDefaults } from "./templates-meta.js";

const DB_NAME = "duckcv_db_v1";
const DB_VERSION = 1;
const STORE_KV = "kv";
const LS_STATE_KEY = "duckcv_state_v1";
const MAX_HISTORY = 60;
const COALESCE_MS = 400;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openDb();
    if (!db) return null;
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KV, "readonly");
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openDb();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KV, "readwrite");
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore quota or private-mode IDB errors gracefully
  }
}

export async function idbGetCustomFonts() {
  const list = await idbGet("custom_fonts");
  return Array.isArray(list) ? list : [];
}

export async function idbSaveCustomFonts(list) {
  await idbSet("custom_fonts", list);
}

async function deleteDatabase() {
  if (typeof indexedDB === "undefined") return;
  await new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

function cloneSnapshot(state) {
  return {
    content: structuredClone(state.content),
    design: structuredClone(state.design),
    photo: state.photo
      ? {
          bytes: state.photo.bytes ? new Uint8Array(state.photo.bytes) : null,
          mime: state.photo.mime || "",
          name: state.photo.name || "",
        }
      : { bytes: null, mime: "", name: "" },
  };
}

export class CvStore {
  constructor() {
    this.state = {
      content: createBlankContent(),
      design: createDefaultDesign("stockholm"),
      photo: { bytes: null, mime: "", name: "" },
    };
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this.lastCoalesceAt = 0;
    this.lastCoalesceKey = "";
    this.saveTimer = null;
    this.hasSavedSession = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(meta = {}) {
    for (const fn of this.listeners) {
      fn(this.state, meta);
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  pushHistory(coalesceKey = "") {
    const now = Date.now();
    if (
      coalesceKey &&
      coalesceKey === this.lastCoalesceKey &&
      now - this.lastCoalesceAt < COALESCE_MS &&
      this.undoStack.length > 0
    ) {
      this.lastCoalesceAt = now;
      return;
    }
    this.undoStack.push(cloneSnapshot(this.state));
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.lastCoalesceKey = coalesceKey;
    this.lastCoalesceAt = now;
  }

  /**
   * Mutate ONLY `state.content` (or photo).
   */
  updateContent(mutator, { coalesceKey = "" } = {}) {
    this.pushHistory(coalesceKey);
    mutator(this.state.content);
    this.scheduleSave();
    this.emit({ kind: "content" });
  }

  /**
   * Mutate ONLY `state.design`. Provably never modifies `state.content` or `state.photo`.
   */
  updateDesign(patch, { coalesceKey = "" } = {}) {
    this.pushHistory(coalesceKey);
    const next = structuredClone(this.state.design);
    for (const [k, v] of Object.entries(patch)) {
      if (k === "colors" && v && typeof v === "object") {
        next.colors = { ...next.colors, ...v };
      } else {
        next[k] = v;
      }
    }
    this.state.design = next;
    this.scheduleSave();
    this.emit({ kind: "design" });
  }

  /**
   * Switch to another template's default design tokens while keeping 100% of CV content & photo intact.
   */
  applyTemplate(templateId, { keepCustomColors = false } = {}) {
    this.pushHistory("");
    const defaults = getTemplateDefaults(templateId);
    if (keepCustomColors) {
      defaults.colors = { ...this.state.design.colors };
    }
    defaults.paper = this.state.design.paper || defaults.paper;
    defaults.lang = this.state.design.lang || defaults.lang;
    this.state.design = defaults;
    this.scheduleSave();
    this.emit({ kind: "design", templateSwitched: true });
  }

  setPhoto(bytes, mime = "image/png", name = "photo.png") {
    this.pushHistory("");
    this.state.photo = bytes
      ? { bytes: new Uint8Array(bytes), mime, name }
      : { bytes: null, mime: "", name: "" };
    this.scheduleSave();
    this.emit({ kind: "photo" });
  }

  loadExample({ templateId = null } = {}) {
    this.pushHistory("");
    this.state.content = createExampleContent();
    if (templateId) {
      this.state.design = getTemplateDefaults(templateId);
    }
    this.scheduleSave();
    this.emit({ kind: "all" });
  }

  loadBlank({ templateId = null } = {}) {
    this.pushHistory("");
    this.state.content = createBlankContent();
    this.state.photo = { bytes: null, mime: "", name: "" };
    if (templateId) {
      this.state.design = getTemplateDefaults(templateId);
    }
    this.scheduleSave();
    this.emit({ kind: "all" });
  }

  replaceAll({ content, design, photo }) {
    this.pushHistory("");
    this.state = {
      content: structuredClone(content),
      design: structuredClone(design),
      photo: photo?.bytes
        ? { bytes: new Uint8Array(photo.bytes), mime: photo.mime || "image/png", name: photo.name || "photo" }
        : { bytes: null, mime: "", name: "" },
    };
    this.scheduleSave();
    this.emit({ kind: "all" });
  }

  undo() {
    if (!this.canUndo()) return false;
    this.redoStack.push(cloneSnapshot(this.state));
    this.state = this.undoStack.pop();
    this.lastCoalesceKey = "";
    this.scheduleSave();
    this.emit({ kind: "all", fromHistory: "undo" });
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.undoStack.push(cloneSnapshot(this.state));
    this.state = this.redoStack.pop();
    this.lastCoalesceKey = "";
    this.scheduleSave();
    this.emit({ kind: "all", fromHistory: "redo" });
    return true;
  }

  scheduleSave() {
    this.hasSavedSession = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.persistNow();
    }, 180);
  }

  async persistNow() {
    const payload = {
      version: 1,
      updatedAt: Date.now(),
      content: this.state.content,
      design: this.state.design,
    };
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(LS_STATE_KEY, JSON.stringify(payload));
      }
    } catch {
      // Ignore storage quota errors
    }
    await idbSet("cv_state", payload);
    await idbSet(
      "cv_photo",
      this.state.photo?.bytes
        ? {
            bytes: new Uint8Array(this.state.photo.bytes),
            mime: this.state.photo.mime,
            name: this.state.photo.name,
          }
        : null
    );
  }

  async hydrate() {
    let saved = await idbGet("cv_state");
    if (!saved) {
      try {
        const raw = typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(LS_STATE_KEY)
          : null;
        if (raw) saved = JSON.parse(raw);
      } catch {
        saved = null;
      }
    }
    const savedPhoto = await idbGet("cv_photo");
    if (saved && saved.content && saved.design) {
      this.state = {
        content: saved.content,
        design: { ...createDefaultDesign(saved.design.template), ...saved.design },
        photo: savedPhoto?.bytes
          ? {
              bytes: new Uint8Array(savedPhoto.bytes),
              mime: savedPhoto.mime || "image/png",
              name: savedPhoto.name || "photo",
            }
          : { bytes: null, mime: "", name: "" },
      };
      this.hasSavedSession = true;
      this.emit({ kind: "all", hydrated: true });
      return true;
    }
    return false;
  }

  async deleteEverything() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.undoStack = [];
    this.redoStack = [];
    this.lastCoalesceKey = "";
    this.hasSavedSession = false;
    this.state = {
      content: createBlankContent(),
      design: createDefaultDesign("stockholm"),
      photo: { bytes: null, mime: "", name: "" },
    };
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(LS_STATE_KEY);
        window.localStorage.removeItem("duckcv_open_view");
      }
    } catch {
      // ignore
    }
    await deleteDatabase();
    this.emit({ kind: "all", wiped: true });
  }
}
