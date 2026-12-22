import { TEMPLATES, buildTemplateWireframeSvg } from "./templates-meta.js";

const ACCENT_SWATCHES = [
  { name: "Nordic Blue", hex: "#1D4ED8" },
  { name: "Slate Ink", hex: "#1E293B" },
  { name: "Deep Teal", hex: "#0F766E" },
  { name: "Forest Green", hex: "#047857" },
  { name: "Warm Amber", hex: "#B45309" },
  { name: "Terracotta", hex: "#9A3412" },
  { name: "Burgundy", hex: "#881337" },
  { name: "Pure Black", hex: "#111827" },
];

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "dataset") {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
    } else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child !== null && child !== undefined) node.append(child);
  }
  return node;
}

function segmentedControl({ label, value, options, onChange }) {
  return el("div", { class: "field" }, [
    el("label", { text: label }),
    el(
      "div",
      { class: "segmented", role: "group", "aria-label": label },
      options.map((opt) =>
        el("button", {
          type: "button",
          class: `seg-btn${opt.value === value ? " is-selected" : ""}`,
          "aria-pressed": String(opt.value === value),
          dataset: { segValue: String(opt.value) },
          text: opt.label,
          onclick: () => onChange(opt.value),
        })
      )
    ),
  ]);
}

export class DesignPanel {
  constructor(root, store, fontManager, { onToast }) {
    this.root = root;
    this.store = store;
    this.fontManager = fontManager;
    this.onToast = onToast;
    this.openFontRole = null; // "heading" | "body" | null
    this.fontQuery = "";
    this.fontCategory = "all";
    this.cdnNoticeText = "";
    this.cdnNoticeActive = false;

    this.fontManager.onStatus = (status) => {
      this.cdnNoticeText = status.message || "";
      this.cdnNoticeActive = status.kind === "cdn-loading" || status.kind === "cdn-ready";
      const noticeEl = document.getElementById("font-cdn-status");
      if (noticeEl) {
        noticeEl.textContent = this.cdnNoticeText;
        noticeEl.classList.toggle("is-active", this.cdnNoticeActive);
      }
    };
  }

  render() {
    const d = this.store.state.design;
    this.root.innerHTML = "";

    // 1. Templates (12)
    const tplGrid = el(
      "div",
      { class: "mini-template-grid" },
      TEMPLATES.map((tpl) => {
        const thumb = el("span", { class: "mini-tpl-thumb" });
        thumb.innerHTML = buildTemplateWireframeSvg(tpl);
        const isSelected = d.template === tpl.id;
        return el(
          "button",
          {
            type: "button",
            class: `mini-tpl-btn${isSelected ? " is-selected" : ""}`,
            "aria-pressed": String(isSelected),
            dataset: { templateId: tpl.id },
            title: `${tpl.name} — ${tpl.summary}`,
            onclick: () => {
              this.store.applyTemplate(tpl.id);
              this.render();
            },
          },
          [thumb, el("span", { class: "mini-tpl-name", text: tpl.name })]
        );
      })
    );
    this.root.append(
      el("section", { class: "design-group" }, [
        el("h3", { class: "design-group-title", text: "Template" }),
        tplGrid,
      ])
    );

    // 2. Typography & Font Picker
    this.root.append(this._renderTypographyGroup(d));

    // 3. Curated Font Pairs
    const pairs = this.fontManager.getCuratedPairs();
    const pairList = el(
      "div",
      { class: "pair-list" },
      pairs.slice(0, 8).map((pair) => {
        const hFont = this.fontManager.bundledById.get(pair.heading)?.name || pair.heading;
        const bFont = this.fontManager.bundledById.get(pair.body)?.name || pair.body;
        return el(
          "button",
          {
            type: "button",
            class: "pair-btn",
            title: pair.note,
            onclick: () => {
              this.store.updateDesign({ headingFont: hFont, bodyFont: bFont });
              this.render();
            },
          },
          [
            el("span", { class: "pair-title", text: pair.label }),
            el("span", { class: "pair-sub", text: `${hFont} + ${bFont}` }),
          ]
        );
      })
    );
    this.root.append(
      el("section", { class: "design-group" }, [
        el("h3", { class: "design-group-title", text: "Suggested font pairs" }),
        pairList,
      ])
    );

    // 4. Colors
    const swatches = el(
      "div",
      { class: "swatch-row", role: "group", "aria-label": "Accent color presets" },
      ACCENT_SWATCHES.map((sw) => {
        const btn = el("button", {
          type: "button",
          class: `swatch-btn${d.colors.accent.toUpperCase() === sw.hex ? " is-selected" : ""}`,
          title: sw.name,
          "aria-label": `Accent color ${sw.name}`,
          onclick: () => {
            this.store.updateDesign({ colors: { accent: sw.hex } });
            this.render();
          },
        });
        btn.style.background = sw.hex;
        return btn;
      })
    );

    const makeColorInput = (id, label, key) => {
      const inp = el("input", {
        id,
        type: "color",
        "aria-label": label,
        oninput: (e) => {
          this.store.updateDesign({ colors: { [key]: e.target.value.toUpperCase() } }, { coalesceKey: `clr:${key}` });
        },
      });
      inp.value = d.colors[key];
      return el("label", { class: "color-field", for: id }, [
        el("span", { text: label }),
        inp,
      ]);
    };

    this.root.append(
      el("section", { class: "design-group" }, [
        el("h3", { class: "design-group-title", text: "Colors" }),
        swatches,
        el("div", { class: "color-grid" }, [
          makeColorInput("clr-accent", "Accent", "accent"),
          makeColorInput("clr-text", "Text", "text"),
          makeColorInput("clr-muted", "Muted", "muted"),
          makeColorInput("clr-sidebar", "Sidebar", "sidebarBg"),
        ]),
      ])
    );

    // 5. Layout & Paper
    this.root.append(
      el("section", { class: "design-group" }, [
        el("h3", { class: "design-group-title", text: "Layout & Page" }),
        segmentedControl({
          label: "Paper size",
          value: d.paper,
          options: [
            { value: "a4", label: "A4" },
            { value: "us-letter", label: "US Letter" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ paper: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Columns",
          value: d.columns,
          options: [
            { value: 1, label: "1 column" },
            { value: 2, label: "2 columns" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ columns: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Margins",
          value: d.margins,
          options: [
            { value: "compact", label: "Compact" },
            { value: "normal", label: "Normal" },
            { value: "generous", label: "Generous" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ margins: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Spacing",
          value: d.spacing,
          options: [
            { value: "tight", label: "Tight" },
            { value: "balanced", label: "Balanced" },
            { value: "airy", label: "Airy" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ spacing: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Header style",
          value: d.headerStyle,
          options: [
            { value: "left", label: "Left" },
            { value: "centered", label: "Center" },
            { value: "split", label: "Split" },
            { value: "banner", label: "Banner" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ headerStyle: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Photo shape",
          value: d.photoShape,
          options: [
            { value: "circle", label: "Circle" },
            { value: "rounded", label: "Round" },
            { value: "square", label: "Square" },
            { value: "none", label: "Hide" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ photoShape: val });
            this.render();
          },
        }),
        segmentedControl({
          label: "Section headings",
          value: d.sectionStyle,
          options: [
            { value: "line", label: "Line" },
            { value: "bar", label: "Bar" },
            { value: "pill", label: "Pill" },
            { value: "minimal", label: "Plain" },
            { value: "boxed", label: "Box" },
          ],
          onChange: (val) => {
            this.store.updateDesign({ sectionStyle: val });
            this.render();
          },
        }),
      ])
    );
  }

  _renderTypographyGroup(d) {
    const group = el("section", { class: "design-group" }, [
      el("h3", { class: "design-group-title", text: "Typography" }),
    ]);

    const makeTrigger = (role, label, currentFont) => {
      const isOpen = this.openFontRole === role;
      const sample = el("span", { class: "font-trigger-name", text: currentFont });
      sample.style.fontFamily = `"${currentFont}", var(--font-ui)`;
      return el(
        "button",
        {
          type: "button",
          id: `btn-pick-${role}-font`,
          class: `font-trigger${isOpen ? " is-open" : ""}`,
          "aria-expanded": String(isOpen),
          onclick: () => {
            this.openFontRole = isOpen ? null : role;
            this.fontQuery = "";
            if (this.openFontRole) {
              this.fontManager.ensureBundledPickerFaces();
            }
            this.render();
          },
        },
        [
          el("span", {}, [
            el("span", { class: "font-trigger-role", text: `${label}: ` }),
            sample,
          ]),
          el("span", { class: "font-trigger-role", text: isOpen ? "Close" : "Change" }),
        ]
      );
    };

    group.append(makeTrigger("heading", "Headings", d.headingFont));
    group.append(makeTrigger("body", "Body", d.bodyFont));

    if (this.openFontRole) {
      group.append(this._renderFontDrawer(d));
    }

    // Upload local TTF / OTF button
    const uploadRow = el("div", { class: "photo-btn-row" }, [
      el("button", {
        type: "button",
        class: "btn btn-secondary btn-xs",
        id: "btn-upload-local-font",
        text: "Upload .ttf / .otf (stays on device)",
        onclick: () => {
          document.getElementById("input-upload-font").click();
        },
      }),
    ]);
    group.append(uploadRow);

    // Body font size slider
    const sizeVal = el("span", { class: "range-value", text: `${d.fontSize.toFixed(1)} pt` });
    const sizeInput = el("input", {
      id: "range-font-size",
      type: "range",
      min: "8.5",
      max: "12.5",
      step: "0.2",
      "aria-label": "Body font size",
      oninput: (e) => {
        const val = Number(e.target.value);
        sizeVal.textContent = `${val.toFixed(1)} pt`;
        this.store.updateDesign({ fontSize: val }, { coalesceKey: "font-size" });
      },
    });
    sizeInput.value = String(d.fontSize);

    group.append(
      el("div", { class: "field" }, [
        el("label", { for: "range-font-size", text: "Text size" }),
        el("div", { class: "range-row" }, [sizeInput, sizeVal]),
      ])
    );

    return group;
  }

  _renderFontDrawer(d) {
    const role = this.openFontRole;
    const currentFont = role === "heading" ? d.headingFont : d.bodyFont;
    const drawer = el("div", { class: "font-drawer", id: "font-picker-drawer" });

    const searchInput = el("input", {
      id: "font-search-input",
      type: "search",
      class: "input",
      placeholder: `Search 30 bundled + ${this.fontManager.getCatalogCount().toLocaleString()} Google Fonts…`,
      "aria-label": "Search fonts",
      oninput: (e) => {
        this.fontQuery = e.target.value;
        this._populateFontList(listEl, currentFont, role);
      },
    });
    searchInput.value = this.fontQuery;

    const catRow = el(
      "div",
      { class: "segmented" },
      [
        { value: "all", label: "All" },
        { value: "sans-serif", label: "Sans" },
        { value: "serif", label: "Serif" },
        { value: "monospace", label: "Mono" },
      ].map((c) =>
        el("button", {
          type: "button",
          class: `seg-btn${this.fontCategory === c.value ? " is-selected" : ""}`,
          text: c.label,
          onclick: () => {
            this.fontCategory = c.value;
            this.render();
          },
        })
      )
    );

    const notice = el("div", {
      id: "font-cdn-status",
      class: `cdn-notice${this.cdnNoticeActive ? " is-active" : ""}`,
      text:
        this.cdnNoticeText ||
        "30 bundled fonts work offline. Unbundled Google Fonts are fetched from Fontsource / jsDelivr CDN only when you pick them.",
    });

    const listEl = el("div", { class: "font-list", id: "font-picker-list", role: "listbox" });
    this._populateFontList(listEl, currentFont, role);

    drawer.append(searchInput, catRow, notice, listEl);
    return drawer;
  }

  _populateFontList(listEl, currentFont, role) {
    listEl.innerHTML = "";
    const results = this.fontManager.searchCatalog(this.fontQuery, {
      category: this.fontCategory,
      limit: 60,
    });

    if (results.length === 0) {
      listEl.append(el("p", { class: "helper-note", text: "No matching fonts found." }));
      return;
    }

    for (const item of results) {
      const isSelected = item.name.toLowerCase() === currentFont.toLowerCase();
      const sample = el("span", { class: "font-option-sample", text: item.name });
      if (item.source === "bundled" || item.source === "local") {
        sample.style.fontFamily = `"${item.name}", var(--font-ui)`;
      }
      const badge =
        item.source === "local"
          ? "Local file"
          : item.source === "bundled"
          ? "Bundled"
          : "CDN · Fontsource";

      const btn = el(
        "button",
        {
          type: "button",
          role: "option",
          class: `font-option${isSelected ? " is-selected" : ""}`,
          "aria-selected": String(isSelected),
          dataset: { fontName: item.name, fontSource: item.source },
          onclick: () => {
            const key = role === "heading" ? "headingFont" : "bodyFont";
            this.store.updateDesign({ [key]: item.name });
            this.openFontRole = null;
            this.render();
          },
        },
        [sample, el("span", { class: "font-option-meta", text: badge })]
      );
      listEl.append(btn);
    }
  }
}
