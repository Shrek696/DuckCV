import { TEMPLATE_MAP, getTemplateDefaults } from "./templates-meta.js";

const VALID_MARGINS = new Set(["compact", "normal", "generous"]);
const VALID_SPACING = new Set(["tight", "balanced", "airy"]);
const VALID_HEADERS = new Set(["left", "centered", "split", "banner"]);
const VALID_PHOTO_SHAPES = new Set(["circle", "rounded", "square", "none"]);
const VALID_SECTION_STYLES = new Set(["line", "bar", "pill", "minimal", "boxed"]);
const VALID_PAPERS = new Set(["a4", "us-letter"]);
const VALID_SECTION_TYPES = new Set([
  "profile",
  "experience",
  "education",
  "skills",
  "languages",
  "projects",
  "links",
  "custom",
]);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function slugifyFilename(name, fallback) {
  const clean = (name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || fallback;
}

export function serializeDuckCvFile(state) {
  const payload = {
    format: "duckcv",
    version: 1,
    exportedAt: new Date().toISOString(),
    content: state.content,
    design: state.design,
    photo: state.photo?.bytes
      ? {
          mime: state.photo.mime || "image/png",
          name: state.photo.name || "photo.png",
          dataBase64: bytesToBase64(state.photo.bytes),
        }
      : null,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseDuckCvFile(rawText) {
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    throw new Error("The selected file is empty.");
  }
  if (rawText.length > 15 * 1024 * 1024) {
    throw new Error("The selected file is too large (maximum 15 MB).");
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error("This file is not valid JSON. Please choose a .duckcv.json file.");
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid file structure: expected a DuckCV object.");
  }
  if (data.format !== "duckcv" || data.version !== 1) {
    throw new Error("Unrecognized file format. Expected a DuckCV v1 (.duckcv.json) file.");
  }
  if (!data.content || typeof data.content !== "object" || !data.design || typeof data.design !== "object") {
    throw new Error("This DuckCV file is missing required content or design data.");
  }
  if (!data.content.contact || typeof data.content.contact !== "object") {
    throw new Error("This DuckCV file is missing contact fields.");
  }
  if (!Array.isArray(data.content.sections)) {
    throw new Error("This DuckCV file has an invalid sections list.");
  }

  const str = (v) => (typeof v === "string" ? v : "");
  const c = data.content.contact;
  const contact = {
    name: str(c.name),
    role: str(c.role),
    email: str(c.email),
    phone: str(c.phone),
    location: str(c.location),
    website: str(c.website),
    linkedin: str(c.linkedin),
    github: str(c.github),
  };

  const sections = data.content.sections
    .filter((s) => s && typeof s === "object")
    .map((s, idx) => ({
      id: str(s.id) || `sec-${idx}`,
      type: VALID_SECTION_TYPES.has(s.type) ? s.type : "custom",
      title: str(s.title) || "Section",
      visible: typeof s.visible === "boolean" ? s.visible : true,
      text: str(s.text),
      items: Array.isArray(s.items) ? s.items : [],
      groups: Array.isArray(s.groups) ? s.groups : [],
    }));

  const tplId = TEMPLATE_MAP.has(data.design.template) ? data.design.template : "stockholm";
  const baseDesign = getTemplateDefaults(tplId);
  const d = data.design;
  const colors = d.colors && typeof d.colors === "object" ? d.colors : {};

  const design = {
    template: tplId,
    headingFont: str(d.headingFont) || baseDesign.headingFont,
    bodyFont: str(d.bodyFont) || baseDesign.bodyFont,
    fontSize:
      typeof d.fontSize === "number" && Number.isFinite(d.fontSize)
        ? Math.min(14, Math.max(8, d.fontSize))
        : baseDesign.fontSize,
    colors: {
      accent: HEX_RE.test(colors.accent || "") ? colors.accent : baseDesign.colors.accent,
      text: HEX_RE.test(colors.text || "") ? colors.text : baseDesign.colors.text,
      muted: HEX_RE.test(colors.muted || "") ? colors.muted : baseDesign.colors.muted,
      sidebarBg: HEX_RE.test(colors.sidebarBg || "") ? colors.sidebarBg : baseDesign.colors.sidebarBg,
    },
    columns: d.columns === 2 ? 2 : 1,
    margins: VALID_MARGINS.has(d.margins) ? d.margins : baseDesign.margins,
    spacing: VALID_SPACING.has(d.spacing) ? d.spacing : baseDesign.spacing,
    headerStyle: VALID_HEADERS.has(d.headerStyle) ? d.headerStyle : baseDesign.headerStyle,
    photoShape: VALID_PHOTO_SHAPES.has(d.photoShape) ? d.photoShape : baseDesign.photoShape,
    sectionStyle: VALID_SECTION_STYLES.has(d.sectionStyle) ? d.sectionStyle : baseDesign.sectionStyle,
    paper: VALID_PAPERS.has(d.paper) ? d.paper : baseDesign.paper,
    lang: typeof d.lang === "string" && ["en", "sv", "de", "fr", "es"].includes(d.lang) ? d.lang : "en",
  };

  let photo = { bytes: null, mime: "", name: "" };
  if (data.photo && typeof data.photo === "object" && typeof data.photo.dataBase64 === "string") {
    try {
      photo = {
        bytes: base64ToBytes(data.photo.dataBase64),
        mime: str(data.photo.mime) || "image/png",
        name: str(data.photo.name) || "photo.png",
      };
    } catch {
      throw new Error("The embedded photo in this .duckcv.json file is corrupted.");
    }
  }

  return {
    content: { contact, sections },
    design,
    photo,
  };
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadDuckCvFile(state) {
  const json = serializeDuckCvFile(state);
  const slug = slugifyFilename(state.content?.contact?.name, "my-cv");
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  triggerBlobDownload(blob, `${slug}.duckcv.json`);
}

export function downloadPdfFile(pdfBytes, name = "") {
  const slug = slugifyFilename(name, "Curriculum-Vitae");
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  triggerBlobDownload(blob, `${slug}-CV.pdf`);
}
