import { uid } from "./example-cv.js";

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

function labeledInput({ id, label, value, placeholder = "", full = false, onInput }) {
  const input = el("input", {
    id,
    type: "text",
    class: "input",
    placeholder,
    oninput: (e) => onInput(e.target.value),
  });
  input.value = value || "";
  return el("div", { class: full ? "field field-full" : "field" }, [
    el("label", { for: id, text: label }),
    input,
  ]);
}

function labeledTextarea({ id, label, value, placeholder = "", rows = 3, onInput }) {
  const ta = el("textarea", {
    id,
    class: "textarea",
    rows,
    placeholder,
    oninput: (e) => onInput(e.target.value),
  });
  ta.value = value || "";
  return el("div", { class: "field field-full" }, [
    el("label", { for: id, text: label }),
    ta,
  ]);
}

function linesToArray(str) {
  return str
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[•\-*]\s*/, ""));
}

export class ContentPanel {
  constructor(root, store, { onToast }) {
    this.root = root;
    this.store = store;
    this.onToast = onToast;
    this.collapsed = new Set();
    this.dragSectionId = null;
    this.photoObjectUrl = null;
  }

  render() {
    const activeEl = document.activeElement;
    const focusId = activeEl && this.root.contains(activeEl) ? activeEl.id : null;
    const selStart = activeEl && "selectionStart" in activeEl ? activeEl.selectionStart : null;
    const selEnd = activeEl && "selectionEnd" in activeEl ? activeEl.selectionEnd : null;

    this.root.innerHTML = "";
    const { content, photo } = this.store.state;

    this.root.append(this._renderContactCard(content.contact, photo));

    content.sections.forEach((sec, index) => {
      this.root.append(this._renderSectionCard(sec, index, content.sections.length));
    });

    const addCustomBtn = el("button", {
      type: "button",
      class: "btn btn-secondary",
      id: "btn-add-custom-section",
      text: "+ Add custom section",
      onclick: () => {
        const newId = uid("custom");
        this.store.updateContent((c) => {
          c.sections.push({
            id: newId,
            type: "custom",
            title: "Custom Section",
            visible: true,
            text: "",
            items: [
              {
                id: uid("item"),
                heading: "",
                subheading: "",
                date: "",
                details: "",
                bullets: [],
              },
            ],
            groups: [],
          });
        });
        this.render();
      },
    });
    this.root.append(addCustomBtn);

    // Restore focus cleanly if the user was typing inside a re-rendered control
    if (focusId) {
      const target = document.getElementById(focusId);
      if (target) {
        target.focus();
        if (selStart !== null && "setSelectionRange" in target) {
          try {
            target.setSelectionRange(selStart, selEnd ?? selStart);
          } catch {
            // ignore
          }
        }
      }
    }
  }

  _renderContactCard(contact, photo) {
    const isCollapsed = this.collapsed.has("__contact__");
    const card = el("section", {
      class: `panel-card${isCollapsed ? " is-collapsed" : ""}`,
      "aria-label": "Contact details",
    });

    const header = el("div", { class: "section-bar" }, [
      el("span", { class: "section-title-input", text: "Contact & Photo" }),
      el("button", {
        type: "button",
        class: "icon-btn",
        text: isCollapsed ? "Expand" : "Collapse",
        onclick: () => {
          if (isCollapsed) this.collapsed.delete("__contact__");
          else this.collapsed.add("__contact__");
          this.render();
        },
      }),
    ]);
    card.append(header);

    if (isCollapsed) return card;

    const body = el("div", { class: "section-body" });

    // Optional photo row
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
    const thumb = el("div", { class: "photo-thumb" });
    if (photo?.bytes) {
      const blob = new Blob([photo.bytes], { type: photo.mime || "image/png" });
      this.photoObjectUrl = URL.createObjectURL(blob);
      thumb.append(el("img", { src: this.photoObjectUrl, alt: "Uploaded profile photo" }));
    } else {
      thumb.textContent = "None";
    }

    const photoInput = el("input", {
      type: "file",
      id: "input-photo-upload",
      accept: "image/png,image/jpeg,image/webp",
      hidden: true,
      onchange: async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
          this.onToast?.("Please choose a PNG, JPEG, or WebP photo.", "error");
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          this.onToast?.("Photo is too large (maximum 10 MB).", "error");
          return;
        }
        try {
          if (typeof createImageBitmap === "function") {
            const bmp = await createImageBitmap(file);
            bmp.close();
          }
        } catch {
          this.onToast?.("Could not read that image file. Please try another PNG, JPEG, or WebP.", "error");
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        this.store.setPhoto(bytes, file.type, file.name);
        this.render();
        this.onToast?.("Photo added (stays on your device).", "success");
      },
    });

    const photoBtns = el("div", { class: "photo-btn-row" }, [
      el("button", {
        type: "button",
        class: "btn btn-secondary btn-xs",
        text: photo?.bytes ? "Change photo" : "Add photo (optional)",
        onclick: () => photoInput.click(),
      }),
      photo?.bytes
        ? el("button", {
            type: "button",
            class: "btn btn-danger-ghost btn-xs",
            text: "Remove",
            onclick: () => {
              this.store.setPhoto(null);
              this.render();
            },
          })
        : null,
    ]);

    body.append(
      el("div", { class: "photo-row" }, [
        thumb,
        el("div", { class: "photo-actions" }, [
          photoBtns,
          el("p", { class: "helper-note", text: "PNG/JPG/WebP. Never uploaded anywhere." }),
        ]),
        photoInput,
      ])
    );

    const grid = el("div", { class: "field-grid" }, [
      labeledInput({
        id: "contact-name",
        label: "Full name",
        value: contact.name,
        placeholder: "Astrid Lindholm",
        full: true,
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.name = val; }, { coalesceKey: "c:name" }),
      }),
      labeledInput({
        id: "contact-role",
        label: "Headline / role",
        value: contact.role,
        placeholder: "Senior Software Engineer",
        full: true,
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.role = val; }, { coalesceKey: "c:role" }),
      }),
      labeledInput({
        id: "contact-email",
        label: "Email",
        value: contact.email,
        placeholder: "name@example.com",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.email = val; }, { coalesceKey: "c:email" }),
      }),
      labeledInput({
        id: "contact-phone",
        label: "Phone",
        value: contact.phone,
        placeholder: "+46 70 000 00 00",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.phone = val; }, { coalesceKey: "c:phone" }),
      }),
      labeledInput({
        id: "contact-location",
        label: "Location",
        value: contact.location,
        placeholder: "Stockholm, Sweden",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.location = val; }, { coalesceKey: "c:loc" }),
      }),
      labeledInput({
        id: "contact-website",
        label: "Website",
        value: contact.website,
        placeholder: "yoursite.example",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.website = val; }, { coalesceKey: "c:web" }),
      }),
      labeledInput({
        id: "contact-linkedin",
        label: "LinkedIn",
        value: contact.linkedin,
        placeholder: "linkedin.com/in/...",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.linkedin = val; }, { coalesceKey: "c:li" }),
      }),
      labeledInput({
        id: "contact-github",
        label: "GitHub",
        value: contact.github,
        placeholder: "github.com/...",
        onInput: (val) =>
          this.store.updateContent((c) => { c.contact.github = val; }, { coalesceKey: "c:gh" }),
      }),
    ]);

    body.append(grid);
    card.append(body);
    return card;
  }

  _moveSection(fromIndex, toIndex) {
    if (fromIndex === toIndex || toIndex < 0) return;
    this.store.updateContent((c) => {
      if (toIndex >= c.sections.length) return;
      const [moved] = c.sections.splice(fromIndex, 1);
      c.sections.splice(toIndex, 0, moved);
    });
    this.render();
  }

  _renderSectionCard(sec, index, total) {
    const isCollapsed = this.collapsed.has(sec.id);
    const card = el("section", {
      class: `panel-card${isCollapsed ? " is-collapsed" : ""}${sec.visible ? "" : " is-hidden-section"}`,
      dataset: { sectionId: sec.id, sectionType: sec.type },
      draggable: "true",
    });

    // Drag-to-reorder handlers
    card.addEventListener("dragstart", (e) => {
      this.dragSectionId = sec.id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", sec.id);
    });
    card.addEventListener("dragover", (e) => {
      if (!this.dragSectionId || this.dragSectionId === sec.id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      card.classList.add("is-drag-over");
    });
    card.addEventListener("dragleave", () => {
      card.classList.remove("is-drag-over");
    });
    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("is-drag-over");
      const draggedId = this.dragSectionId || e.dataTransfer.getData("text/plain");
      this.dragSectionId = null;
      if (!draggedId || draggedId === sec.id) return;
      const list = this.store.state.content.sections;
      const fromIdx = list.findIndex((s) => s.id === draggedId);
      const toIdx = list.findIndex((s) => s.id === sec.id);
      if (fromIdx !== -1 && toIdx !== -1) {
        this._moveSection(fromIdx, toIdx);
      }
    });
    card.addEventListener("dragend", () => {
      this.dragSectionId = null;
      card.classList.remove("is-drag-over");
    });

    const titleInput = el("input", {
      id: `sec-title-${sec.id}`,
      type: "text",
      class: "section-title-input",
      "aria-label": `Rename ${sec.title} section`,
      oninput: (e) => {
        const val = e.target.value;
        this.store.updateContent(
          (c) => {
            const target = c.sections.find((s) => s.id === sec.id);
            if (target) target.title = val;
          },
          { coalesceKey: `sec-title:${sec.id}` }
        );
      },
    });
    titleInput.value = sec.title || "";

    const header = el("div", { class: "section-bar" }, [
      el("span", { class: "drag-handle", title: "Drag to reorder", "aria-hidden": "true", text: "⋮⋮" }),
      titleInput,
      el("button", {
        type: "button",
        class: "icon-btn",
        title: "Move section up",
        "aria-label": `Move ${sec.title} up`,
        disabled: index === 0,
        text: "↑",
        onclick: () => this._moveSection(index, index - 1),
      }),
      el("button", {
        type: "button",
        class: "icon-btn",
        title: "Move section down",
        "aria-label": `Move ${sec.title} down`,
        disabled: index === total - 1,
        text: "↓",
        onclick: () => this._moveSection(index, index + 1),
      }),
      el("button", {
        type: "button",
        class: `icon-btn${sec.visible ? "" : " is-active"}`,
        "aria-pressed": String(!sec.visible),
        title: sec.visible ? "Hide section" : "Show section",
        text: sec.visible ? "Hide" : "Show",
        onclick: () => {
          this.store.updateContent((c) => {
            const target = c.sections.find((s) => s.id === sec.id);
            if (target) target.visible = !target.visible;
          });
          this.render();
        },
      }),
      sec.type === "custom"
        ? el("button", {
            type: "button",
            class: "icon-btn is-danger",
            title: "Delete custom section",
            "aria-label": `Delete ${sec.title}`,
            text: "×",
            onclick: () => {
              this.store.updateContent((c) => {
                c.sections = c.sections.filter((s) => s.id !== sec.id);
              });
              this.render();
            },
          })
        : null,
      el("button", {
        type: "button",
        class: "icon-btn",
        title: isCollapsed ? "Expand section" : "Collapse section",
        text: isCollapsed ? "+" : "−",
        onclick: () => {
          if (isCollapsed) this.collapsed.delete(sec.id);
          else this.collapsed.add(sec.id);
          this.render();
        },
      }),
    ]);

    card.append(header);
    if (isCollapsed) return card;

    const body = el("div", { class: "section-body" });
    this._populateSectionBody(body, sec);
    card.append(body);
    return card;
  }

  _populateSectionBody(body, sec) {
    const updateSec = (fn, coalesceKey = "") => {
      this.store.updateContent(
        (c) => {
          const target = c.sections.find((s) => s.id === sec.id);
          if (target) fn(target);
        },
        { coalesceKey }
      );
    };

    if (sec.type === "profile") {
      body.append(
        labeledTextarea({
          id: `sec-text-${sec.id}`,
          label: "Summary",
          value: sec.text,
          rows: 4,
          placeholder: "Write 2–4 concise sentences about your focus and strengths.",
          onInput: (val) => updateSec((s) => { s.text = val; }, `text:${sec.id}`),
        })
      );
      return;
    }

    if (sec.type === "skills") {
      const groups = sec.groups || [];
      groups.forEach((grp, idx) => {
        const entry = el("div", { class: "entry-card" }, [
          el("div", { class: "entry-header" }, [
            el("span", { class: "entry-label", text: `Skill group ${idx + 1}` }),
            el("button", {
              type: "button",
              class: "icon-btn is-danger",
              text: "Remove",
              onclick: () => {
                updateSec((s) => { s.groups.splice(idx, 1); });
                this.render();
              },
            }),
          ]),
          el("div", { class: "field-grid" }, [
            labeledInput({
              id: `sg-label-${sec.id}-${idx}`,
              label: "Category",
              value: grp.label,
              placeholder: "Languages",
              full: true,
              onInput: (val) => updateSec((s) => { s.groups[idx].label = val; }, `sgl:${sec.id}:${idx}`),
            }),
            labeledInput({
              id: `sg-items-${sec.id}-${idx}`,
              label: "Skills (comma separated)",
              value: (grp.items || []).join(", "),
              placeholder: "TypeScript, Rust, SQL",
              full: true,
              onInput: (val) =>
                updateSec(
                  (s) => {
                    s.groups[idx].items = val.split(",").map((x) => x.trim()).filter(Boolean);
                  },
                  `sgi:${sec.id}:${idx}`
                ),
            }),
          ]),
        ]);
        body.append(entry);
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add skill group",
          onclick: () => {
            updateSec((s) => {
              s.groups.push({ id: uid("sg"), label: "", items: [] });
            });
            this.render();
          },
        })
      );
      return;
    }

    if (sec.type === "languages") {
      (sec.items || []).forEach((it, idx) => {
        body.append(
          el("div", { class: "entry-card" }, [
            el("div", { class: "entry-header" }, [
              el("span", { class: "entry-label", text: `Language ${idx + 1}` }),
              el("button", {
                type: "button",
                class: "icon-btn is-danger",
                text: "Remove",
                onclick: () => {
                  updateSec((s) => { s.items.splice(idx, 1); });
                  this.render();
                },
              }),
            ]),
            el("div", { class: "field-grid" }, [
              labeledInput({
                id: `lang-name-${sec.id}-${idx}`,
                label: "Language",
                value: it.name,
                placeholder: "Swedish",
                onInput: (val) => updateSec((s) => { s.items[idx].name = val; }, `ln:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `lang-level-${sec.id}-${idx}`,
                label: "Proficiency",
                value: it.level,
                placeholder: "Native / Fluent",
                onInput: (val) => updateSec((s) => { s.items[idx].level = val; }, `ll:${sec.id}:${idx}`),
              }),
            ]),
          ])
        );
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add language",
          onclick: () => {
            updateSec((s) => { s.items.push({ id: uid("lang"), name: "", level: "" }); });
            this.render();
          },
        })
      );
      return;
    }

    if (sec.type === "links") {
      (sec.items || []).forEach((it, idx) => {
        body.append(
          el("div", { class: "entry-card" }, [
            el("div", { class: "entry-header" }, [
              el("span", { class: "entry-label", text: `Link ${idx + 1}` }),
              el("button", {
                type: "button",
                class: "icon-btn is-danger",
                text: "Remove",
                onclick: () => {
                  updateSec((s) => { s.items.splice(idx, 1); });
                  this.render();
                },
              }),
            ]),
            el("div", { class: "field-grid" }, [
              labeledInput({
                id: `lnk-label-${sec.id}-${idx}`,
                label: "Label",
                value: it.label,
                placeholder: "Portfolio",
                onInput: (val) => updateSec((s) => { s.items[idx].label = val; }, `lkl:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `lnk-url-${sec.id}-${idx}`,
                label: "URL",
                value: it.url,
                placeholder: "https://...",
                onInput: (val) => updateSec((s) => { s.items[idx].url = val; }, `lku:${sec.id}:${idx}`),
              }),
            ]),
          ])
        );
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add link",
          onclick: () => {
            updateSec((s) => { s.items.push({ id: uid("lnk"), label: "", url: "" }); });
            this.render();
          },
        })
      );
      return;
    }

    if (sec.type === "experience") {
      (sec.items || []).forEach((it, idx) => {
        body.append(
          el("div", { class: "entry-card" }, [
            el("div", { class: "entry-header" }, [
              el("span", { class: "entry-label", text: it.role || `Role ${idx + 1}` }),
              el("button", {
                type: "button",
                class: "icon-btn is-danger",
                text: "Remove",
                onclick: () => {
                  updateSec((s) => { s.items.splice(idx, 1); });
                  this.render();
                },
              }),
            ]),
            el("div", { class: "field-grid" }, [
              labeledInput({
                id: `exp-role-${sec.id}-${idx}`,
                label: "Role / title",
                value: it.role,
                placeholder: "Senior Engineer",
                full: true,
                onInput: (val) => updateSec((s) => { s.items[idx].role = val; }, `er:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `exp-org-${sec.id}-${idx}`,
                label: "Company / organization",
                value: it.organization,
                placeholder: "Nordic Systems AB",
                onInput: (val) => updateSec((s) => { s.items[idx].organization = val; }, `eo:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `exp-loc-${sec.id}-${idx}`,
                label: "Location",
                value: it.location,
                placeholder: "Stockholm",
                onInput: (val) => updateSec((s) => { s.items[idx].location = val; }, `el:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `exp-start-${sec.id}-${idx}`,
                label: "Start",
                value: it.start,
                placeholder: "2022",
                onInput: (val) => updateSec((s) => { s.items[idx].start = val; }, `es:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `exp-end-${sec.id}-${idx}`,
                label: "End",
                value: it.end,
                placeholder: "Present",
                onInput: (val) => updateSec((s) => { s.items[idx].end = val; }, `ee:${sec.id}:${idx}`),
              }),
              labeledTextarea({
                id: `exp-sum-${sec.id}-${idx}`,
                label: "Summary (optional)",
                value: it.summary,
                rows: 2,
                onInput: (val) => updateSec((s) => { s.items[idx].summary = val; }, `esm:${sec.id}:${idx}`),
              }),
              labeledTextarea({
                id: `exp-bul-${sec.id}-${idx}`,
                label: "Highlights (one per line)",
                value: (it.bullets || []).join("\n"),
                rows: 3,
                onInput: (val) =>
                  updateSec((s) => { s.items[idx].bullets = linesToArray(val); }, `eb:${sec.id}:${idx}`),
              }),
            ]),
          ])
        );
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add experience",
          onclick: () => {
            updateSec((s) => {
              s.items.push({
                id: uid("exp"),
                role: "",
                organization: "",
                location: "",
                start: "",
                end: "",
                summary: "",
                bullets: [],
              });
            });
            this.render();
          },
        })
      );
      return;
    }

    if (sec.type === "education") {
      (sec.items || []).forEach((it, idx) => {
        body.append(
          el("div", { class: "entry-card" }, [
            el("div", { class: "entry-header" }, [
              el("span", { class: "entry-label", text: it.degree || `Education ${idx + 1}` }),
              el("button", {
                type: "button",
                class: "icon-btn is-danger",
                text: "Remove",
                onclick: () => {
                  updateSec((s) => { s.items.splice(idx, 1); });
                  this.render();
                },
              }),
            ]),
            el("div", { class: "field-grid" }, [
              labeledInput({
                id: `edu-deg-${sec.id}-${idx}`,
                label: "Degree / program",
                value: it.degree,
                placeholder: "M.Sc. Computer Science",
                full: true,
                onInput: (val) => updateSec((s) => { s.items[idx].degree = val; }, `ed:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `edu-inst-${sec.id}-${idx}`,
                label: "Institution",
                value: it.institution,
                placeholder: "Chalmers University",
                onInput: (val) => updateSec((s) => { s.items[idx].institution = val; }, `ei:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `edu-loc-${sec.id}-${idx}`,
                label: "Location",
                value: it.location,
                placeholder: "Göteborg",
                onInput: (val) => updateSec((s) => { s.items[idx].location = val; }, `elc:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `edu-start-${sec.id}-${idx}`,
                label: "Start",
                value: it.start,
                placeholder: "2018",
                onInput: (val) => updateSec((s) => { s.items[idx].start = val; }, `est:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `edu-end-${sec.id}-${idx}`,
                label: "End",
                value: it.end,
                placeholder: "2023",
                onInput: (val) => updateSec((s) => { s.items[idx].end = val; }, `een:${sec.id}:${idx}`),
              }),
              labeledTextarea({
                id: `edu-det-${sec.id}-${idx}`,
                label: "Details (optional)",
                value: it.details,
                rows: 2,
                onInput: (val) => updateSec((s) => { s.items[idx].details = val; }, `edt:${sec.id}:${idx}`),
              }),
            ]),
          ])
        );
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add education",
          onclick: () => {
            updateSec((s) => {
              s.items.push({
                id: uid("edu"),
                degree: "",
                institution: "",
                location: "",
                start: "",
                end: "",
                details: "",
                bullets: [],
              });
            });
            this.render();
          },
        })
      );
      return;
    }

    if (sec.type === "projects") {
      (sec.items || []).forEach((it, idx) => {
        body.append(
          el("div", { class: "entry-card" }, [
            el("div", { class: "entry-header" }, [
              el("span", { class: "entry-label", text: it.name || `Project ${idx + 1}` }),
              el("button", {
                type: "button",
                class: "icon-btn is-danger",
                text: "Remove",
                onclick: () => {
                  updateSec((s) => { s.items.splice(idx, 1); });
                  this.render();
                },
              }),
            ]),
            el("div", { class: "field-grid" }, [
              labeledInput({
                id: `proj-name-${sec.id}-${idx}`,
                label: "Project name",
                value: it.name,
                full: true,
                onInput: (val) => updateSec((s) => { s.items[idx].name = val; }, `pn:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `proj-role-${sec.id}-${idx}`,
                label: "Role",
                value: it.role,
                onInput: (val) => updateSec((s) => { s.items[idx].role = val; }, `pr:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `proj-date-${sec.id}-${idx}`,
                label: "Date",
                value: it.date,
                onInput: (val) => updateSec((s) => { s.items[idx].date = val; }, `pd:${sec.id}:${idx}`),
              }),
              labeledInput({
                id: `proj-url-${sec.id}-${idx}`,
                label: "URL",
                value: it.url,
                full: true,
                onInput: (val) => updateSec((s) => { s.items[idx].url = val; }, `pu:${sec.id}:${idx}`),
              }),
              labeledTextarea({
                id: `proj-sum-${sec.id}-${idx}`,
                label: "Summary",
                value: it.summary,
                rows: 2,
                onInput: (val) => updateSec((s) => { s.items[idx].summary = val; }, `ps:${sec.id}:${idx}`),
              }),
            ]),
          ])
        );
      });
      body.append(
        el("button", {
          type: "button",
          class: "btn btn-secondary btn-xs",
          text: "+ Add project",
          onclick: () => {
            updateSec((s) => {
              s.items.push({ id: uid("proj"), name: "", role: "", date: "", url: "", summary: "", bullets: [] });
            });
            this.render();
          },
        })
      );
      return;
    }

    // Custom section
    (sec.items || []).forEach((it, idx) => {
      body.append(
        el("div", { class: "entry-card" }, [
          el("div", { class: "entry-header" }, [
            el("span", { class: "entry-label", text: it.heading || `Entry ${idx + 1}` }),
            el("button", {
              type: "button",
              class: "icon-btn is-danger",
              text: "Remove",
              onclick: () => {
                updateSec((s) => { s.items.splice(idx, 1); });
                this.render();
              },
            }),
          ]),
          el("div", { class: "field-grid" }, [
            labeledInput({
              id: `cust-hd-${sec.id}-${idx}`,
              label: "Title",
              value: it.heading,
              full: true,
              onInput: (val) => updateSec((s) => { s.items[idx].heading = val; }, `ch:${sec.id}:${idx}`),
            }),
            labeledInput({
              id: `cust-sub-${sec.id}-${idx}`,
              label: "Subtitle",
              value: it.subheading,
              onInput: (val) => updateSec((s) => { s.items[idx].subheading = val; }, `cs:${sec.id}:${idx}`),
            }),
            labeledInput({
              id: `cust-dt-${sec.id}-${idx}`,
              label: "Date",
              value: it.date,
              onInput: (val) => updateSec((s) => { s.items[idx].date = val; }, `cd:${sec.id}:${idx}`),
            }),
            labeledTextarea({
              id: `cust-det-${sec.id}-${idx}`,
              label: "Details",
              value: it.details,
              rows: 2,
              onInput: (val) => updateSec((s) => { s.items[idx].details = val; }, `cdt:${sec.id}:${idx}`),
            }),
          ]),
        ])
      );
    });
    body.append(
      el("button", {
        type: "button",
        class: "btn btn-secondary btn-xs",
        text: "+ Add entry",
        onclick: () => {
          updateSec((s) => {
            s.items.push({ id: uid("item"), heading: "", subheading: "", date: "", details: "", bullets: [] });
          });
          this.render();
        },
      })
    );
  }
}
