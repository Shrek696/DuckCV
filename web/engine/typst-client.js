export class TypstClient {
  constructor() {
    this.worker = null;
    this.nextId = 1;
    this.pending = new Map();
    this.initPromise = null;
  }

  _ensureWorker() {
    if (this.worker) return;
    this.worker = new Worker(new URL("./typst-worker.js", import.meta.url), {
      type: "module",
    });
    this.worker.onmessage = (event) => {
      const { id, ok, result, error } = event.data || {};
      const entry = this.pending.get(id);
      if (!entry) return;
      this.pending.delete(id);
      if (ok) {
        entry.resolve(result);
      } else {
        entry.reject(new Error(error || "Typst layout worker error"));
      }
    };
    this.worker.onerror = (err) => {
      const msg = err?.message || "Typst worker crashed";
      for (const entry of this.pending.values()) {
        entry.reject(new Error(msg));
      }
      this.pending.clear();
      this.worker = null;
      this.initPromise = null;
    };
  }

  _call(type, payload = {}, transfer = []) {
    this._ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, type, payload }, transfer);
    });
  }

  async init() {
    if (!this.initPromise) {
      this.initPromise = this._call("init");
    }
    return this.initPromise;
  }

  async registerFont(key, bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return this._call("registerFont", { key, bytes: u8 });
  }

  async hasFont(key) {
    return this._call("hasFont", { key });
  }

  async inspectFont(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return this._call("inspectFont", { bytes: u8 });
  }

  async checkMissingGlyphs(families, text) {
    return this._call("checkMissingGlyphs", { families, text });
  }

  async compilePreview(cvObj, photoBytes = null) {
    const cvJson = typeof cvObj === "string" ? cvObj : JSON.stringify(cvObj);
    const photo = photoBytes ? new Uint8Array(photoBytes) : null;
    return this._call("compilePreview", { cvJson, photoBytes: photo });
  }

  async compilePdf(cvObj, photoBytes = null) {
    const cvJson = typeof cvObj === "string" ? cvObj : JSON.stringify(cvObj);
    const photo = photoBytes ? new Uint8Array(photoBytes) : null;
    return this._call("compilePdf", { cvJson, photoBytes: photo });
  }

  async clearFonts() {
    return this._call("clearFonts");
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.initPromise = null;
    }
    for (const entry of this.pending.values()) {
      entry.reject(new Error("Worker terminated"));
    }
    this.pending.clear();
  }
}
