import { idbGetCustomFonts, idbSaveCustomFonts } from "../ui/state.js";

const FONTSOURCE_CDN_BASE = "https://cdn.jsdelivr.net/fontsource/fonts";

export class FontManager {
  constructor(typstClient) {
    this.typst = typstClient;
    this.manifest = null;
    this.catalog = [];
    this.bundledByName = new Map();
    this.bundledById = new Map();
    this.catalogByName = new Map();
    this.catalogById = new Map();
    this.customFonts = new Map(); // familyLower -> { id, family, filename, bytes, hasNordic, missingNordic }
    this.loadedFamilies = new Map(); // familyLower -> { family, source, resolvedFamily }
    this.loadingPromises = new Map();
    this.browserFacesLoaded = new Set();
    this.onStatus = null;
  }

  async init() {
    const [manifestResp, catalogResp] = await Promise.all([
      fetch("./assets/fonts/manifest.json"),
      fetch("./assets/fonts-catalog.json"),
    ]);
    if (!manifestResp.ok) {
      throw new Error("Could not load bundled font manifest.");
    }
    this.manifest = await manifestResp.json();
    for (const f of this.manifest.fonts || []) {
      this.bundledByName.set(f.name.toLowerCase(), f);
      this.bundledById.set(f.id.toLowerCase(), f);
    }

    if (catalogResp.ok) {
      this.catalog = await catalogResp.json();
      for (const f of this.catalog) {
        this.catalogByName.set(f.family.toLowerCase(), f);
        this.catalogById.set(f.id.toLowerCase(), f);
      }
    }

    // Restore any locally uploaded user fonts from IndexedDB (stays 100% on device)
    const stored = await idbGetCustomFonts();
    for (const item of stored) {
      if (item && item.family && item.bytes) {
        const bytes = new Uint8Array(item.bytes);
        this.customFonts.set(item.family.toLowerCase(), {
          ...item,
          bytes,
        });
        await this._registerBrowserFace(item.family, bytes, 400, "normal");
      }
    }

    // Ensure default Inter is ready right away
    await this.ensureFontLoaded("Inter");
  }

  getBundledFonts() {
    return this.manifest?.fonts || [];
  }

  getCuratedPairs() {
    return this.manifest?.pairs || [];
  }

  getCustomFonts() {
    return Array.from(this.customFonts.values());
  }

  getCatalogCount() {
    return this.catalog.length;
  }

  /**
   * Lazily registers @font-face for bundled fonts so every font picker item renders in its own style.
   * Uses local './assets/fonts/*.ttf' only (zero external requests).
   */
  async ensureBundledPickerFaces() {
    const tasks = [];
    for (const font of this.getBundledFonts()) {
      const key = `${font.name}:400:normal`;
      if (this.browserFacesLoaded.has(key)) continue;
      this.browserFacesLoaded.add(key);
      const url = `./assets/fonts/${font.files.regular}`;
      tasks.push(
        (async () => {
          try {
            const face = new FontFace(font.name, `url(${url}) format("truetype")`, {
              weight: "400",
              style: "normal",
            });
            await face.load();
            document.fonts.add(face);
          } catch {
            // Non-fatal in headless environments
          }
        })()
      );
    }
    await Promise.all(tasks);
  }

  async _registerBrowserFace(family, bytes, weight = 400, style = "normal") {
    const key = `${family}:${weight}:${style}`;
    if (this.browserFacesLoaded.has(key) || typeof FontFace === "undefined") return;
    this.browserFacesLoaded.add(key);
    try {
      const face = new FontFace(family, bytes.slice().buffer, {
        weight: String(weight),
        style,
      });
      await face.load();
      document.fonts.add(face);
    } catch {
      // Ignore browser font-face errors if headless lacks font subsystem
    }
  }

  /**
   * 100% offline search across custom uploaded fonts, 30 bundled fonts, and ~1,977 Google Fonts.
   */
  searchCatalog(query, { category = "all", limit = 60 } = {}) {
    const q = (query || "").trim().toLowerCase();
    const results = [];
    const seen = new Set();

    // 1. User-uploaded local fonts first
    for (const cf of this.customFonts.values()) {
      if (q && !cf.family.toLowerCase().includes(q)) continue;
      seen.add(cf.family.toLowerCase());
      results.push({
        id: cf.id,
        name: cf.family,
        category: "uploaded",
        source: "local",
        license: "Your file (on device)",
        hasNordic: cf.hasNordic,
      });
    }

    // 2. Bundled 30 fonts
    for (const bf of this.getBundledFonts()) {
      if (category !== "all" && bf.category !== category) continue;
      if (q && !bf.name.toLowerCase().includes(q) && !bf.id.includes(q)) continue;
      seen.add(bf.name.toLowerCase());
      results.push({
        id: bf.id,
        name: bf.name,
        category: bf.category,
        source: "bundled",
        license: bf.license,
        hasNordic: true,
      });
    }

    // 3. Offline Google Fonts catalog (only fetched from Fontsource CDN if clicked!)
    for (const gf of this.catalog) {
      if (results.length >= limit) break;
      if (seen.has(gf.family.toLowerCase())) continue;
      if (category !== "all" && gf.category !== category) continue;
      if (q && !gf.family.toLowerCase().includes(q) && !gf.id.includes(q)) continue;
      seen.add(gf.family.toLowerCase());
      results.push({
        id: gf.id,
        name: gf.family,
        category: gf.category,
        source: "cdn",
        license: gf.license,
        subsets: gf.subsets,
        weights: gf.weights,
        styles: gf.styles,
      });
    }

    return results;
  }

  /**
   * Ensures a font (bundled, local uploaded, or Fontsource CDN Google Font) is registered in Typst WASM.
   * Returns { resolvedFamily, source, fallback, error }.
   */
  async ensureFontLoaded(familyOrId) {
    const raw = (familyOrId || "Inter").trim();
    const lower = raw.toLowerCase();

    if (this.loadedFamilies.has(lower)) {
      return this.loadedFamilies.get(lower);
    }
    if (this.loadingPromises.has(lower)) {
      return this.loadingPromises.get(lower);
    }

    const promise = this._loadFontInternal(raw, lower);
    this.loadingPromises.set(lower, promise);
    try {
      const res = await promise;
      if (!res.fallback) {
        this.loadedFamilies.set(lower, res);
        this.loadedFamilies.set(res.resolvedFamily.toLowerCase(), res);
      }
      return res;
    } finally {
      this.loadingPromises.delete(lower);
    }
  }

  async _loadFontInternal(raw, lower) {
    // 1. Custom local uploaded font (100% on device)
    const custom = this.customFonts.get(lower);
    if (custom) {
      const meta = await this.typst.registerFont(`local:${custom.id}`, custom.bytes);
      await this._registerBrowserFace(meta.family, custom.bytes, meta.weight || 400, meta.italic ? "italic" : "normal");
      return {
        resolvedFamily: meta.family,
        source: "local",
        fallback: false,
        error: null,
        meta,
      };
    }

    // 2. Bundled local font (100% on device from './assets/fonts/')
    const bundled = this.bundledByName.get(lower) || this.bundledById.get(lower);
    if (bundled) {
      let resolvedFamily = bundled.name;
      const entries = Object.entries(bundled.files);
      await Promise.all(
        entries.map(async ([styleKey, filename]) => {
          const resp = await fetch(`./assets/fonts/${filename}`);
          if (!resp.ok) {
            throw new Error(`Failed to fetch bundled font file: ${filename}`);
          }
          const bytes = new Uint8Array(await resp.arrayBuffer());
          const meta = await this.typst.registerFont(`bundled:${bundled.id}:${styleKey}`, bytes);
          resolvedFamily = meta.family || bundled.name;
          const weight = styleKey === "bold" ? 700 : 400;
          const style = styleKey === "italic" ? "italic" : "normal";
          await this._registerBrowserFace(resolvedFamily, bytes, weight, style);
        })
      );
      return {
        resolvedFamily,
        source: "bundled",
        fallback: false,
        error: null,
      };
    }

    // 3. Unbundled Google Font via Fontsource / jsDelivr CDN (only fetched on explicit selection!)
    const catalogEntry = this.catalogByName.get(lower) || this.catalogById.get(lower);
    if (catalogEntry) {
      this.onStatus?.({
        kind: "cdn-loading",
        family: catalogEntry.family,
        message: `Loading "${catalogEntry.family}" from Fontsource / jsDelivr CDN...`,
      });
      try {
        const result = await this._fetchFromFontsourceCdn(catalogEntry);
        this.onStatus?.({
          kind: "cdn-ready",
          family: catalogEntry.family,
          message: `"${catalogEntry.family}" loaded from Fontsource / jsDelivr CDN (${catalogEntry.license}).`,
        });
        return result;
      } catch (err) {
        this.onStatus?.({
          kind: "cdn-error",
          family: catalogEntry.family,
          message: `Could not load "${catalogEntry.family}" from CDN (${err.message}). Using Inter fallback.`,
        });
        await this.ensureFontLoaded("Inter");
        return {
          resolvedFamily: "Inter",
          source: "fallback",
          fallback: true,
          error: `Could not fetch "${catalogEntry.family}" from Fontsource CDN. Showing fallback font Inter.`,
        };
      }
    }

    // 4. Unknown font name -> safe fallback to bundled Inter
    await this.ensureFontLoaded("Inter");
    return {
      resolvedFamily: "Inter",
      source: "fallback",
      fallback: true,
      error: `Font "${raw}" is not installed on this device. Showing fallback font Inter.`,
    };
  }

  async _fetchFromFontsourceCdn(entry) {
    const weights = Array.isArray(entry.weights) ? entry.weights : [400];
    const styles = Array.isArray(entry.styles) ? entry.styles : ["normal"];
    const regularW = weights.includes(400) ? 400 : weights[0];
    const boldW = weights.includes(700) ? 700 : weights.includes(600) ? 600 : null;
    const hasItalic = styles.includes("italic");

    const targets = [
      { subset: "latin", weight: regularW, style: "normal" },
    ];
    if (boldW && boldW !== regularW) {
      targets.push({ subset: "latin", weight: boldW, style: "normal" });
    }
    if (hasItalic) {
      targets.push({ subset: "latin", weight: regularW, style: "italic" });
    }

    let resolvedFamily = entry.family;
    let loadedAny = false;

    for (const t of targets) {
      const url = `${FONTSOURCE_CDN_BASE}/${entry.id}@latest/${t.subset}-${t.weight}-${t.style}.ttf`;
      const resp = await fetch(url);
      if (!resp.ok) {
        if (t.weight === regularW && t.style === "normal") {
          throw new Error(`CDN returned HTTP ${resp.status}`);
        }
        continue;
      }
      const bytes = new Uint8Array(await resp.arrayBuffer());
      const meta = await this.typst.registerFont(
        `cdn:${entry.id}:${t.subset}:${t.weight}:${t.style}`,
        bytes
      );
      resolvedFamily = meta.family || entry.family;
      loadedAny = true;
      await this._registerBrowserFace(resolvedFamily, bytes, t.weight, t.style);
    }

    if (!loadedAny) {
      throw new Error("No TTF faces returned by CDN");
    }

    return {
      resolvedFamily,
      source: "cdn",
      fallback: false,
      error: null,
    };
  }

  async uploadLocalFont(file) {
    if (!file) throw new Error("No font file selected.");
    const lowerName = (file.name || "").toLowerCase();
    if (!lowerName.endsWith(".ttf") && !lowerName.endsWith(".otf")) {
      throw new Error("Please select a TrueType (.ttf) or OpenType (.otf) font file.");
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error("Font file is too large (maximum 15 MB).");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const meta = await this.typst.inspectFont(bytes);
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const registered = await this.typst.registerFont(`local:${id}`, bytes);

    const record = {
      id,
      family: registered.family || meta.family,
      filename: file.name,
      bytes,
      weight: registered.weight,
      italic: registered.italic,
      hasNordic: registered.hasNordic,
      missingNordic: registered.missingNordic || [],
    };

    this.customFonts.set(record.family.toLowerCase(), record);
    this.loadedFamilies.set(record.family.toLowerCase(), {
      resolvedFamily: record.family,
      source: "local",
      fallback: false,
      error: null,
      meta: registered,
    });
    await this._registerBrowserFace(
      record.family,
      bytes,
      record.weight || 400,
      record.italic ? "italic" : "normal"
    );

    await idbSaveCustomFonts(Array.from(this.customFonts.values()));
    return record;
  }

  clearLocalState() {
    this.customFonts.clear();
    this.loadedFamilies.clear();
    this.loadingPromises.clear();
  }
}
