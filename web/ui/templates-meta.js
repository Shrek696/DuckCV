export const TEMPLATES = [
  {
    id: "stockholm",
    name: "Stockholm",
    tag: "Single column",
    summary: "Classic Nordic layout with left date gutter",
    layout: "single-gutter",
    defaults: {
      template: "stockholm",
      headingFont: "Inter",
      bodyFont: "Inter",
      fontSize: 9.5,
      colors: { accent: "#1D4ED8", text: "#18181B", muted: "#52525B", sidebarBg: "#F4F4F5" },
      columns: 1,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "left",
      photoShape: "circle",
      sectionStyle: "line",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "zurich",
    name: "Zurich",
    tag: "Swiss grid",
    summary: "24% section label rail with crisp rules",
    layout: "swiss-rail",
    defaults: {
      template: "zurich",
      headingFont: "Plus Jakarta Sans",
      bodyFont: "IBM Plex Sans",
      fontSize: 9.8,
      colors: { accent: "#111827", text: "#111827", muted: "#52525B", sidebarBg: "#F4F4F5" },
      columns: 1,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "split",
      photoShape: "square",
      sectionStyle: "minimal",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "oxford",
    name: "Oxford",
    tag: "Academic serif",
    summary: "Formal serif single-column with classic rules",
    layout: "academic",
    defaults: {
      template: "oxford",
      headingFont: "EB Garamond",
      bodyFont: "EB Garamond",
      fontSize: 10.6,
      colors: { accent: "#1F2937", text: "#111827", muted: "#4B5563", sidebarBg: "#F8FAFC" },
      columns: 1,
      margins: "generous",
      spacing: "balanced",
      headerStyle: "centered",
      photoShape: "none",
      sectionStyle: "line",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "berlin",
    name: "Berlin",
    tag: "Tech compact",
    summary: "Top accent bar, tight hierarchy, skill chips",
    layout: "tech-top",
    defaults: {
      template: "berlin",
      headingFont: "Space Grotesk",
      bodyFont: "DM Sans",
      fontSize: 9.7,
      colors: { accent: "#0F766E", text: "#0F172A", muted: "#475569", sidebarBg: "#F0FDFA" },
      columns: 1,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "left",
      photoShape: "rounded",
      sectionStyle: "bar",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "copenhagen",
    name: "Copenhagen",
    tag: "Two column",
    summary: "Balanced 65/35 split with hairline divider",
    layout: "two-col-right",
    defaults: {
      template: "copenhagen",
      headingFont: "Work Sans",
      bodyFont: "Source Sans 3",
      fontSize: 9.8,
      colors: { accent: "#0369A1", text: "#18181B", muted: "#52525B", sidebarBg: "#F8FAFC" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "left",
      photoShape: "circle",
      sectionStyle: "line",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "helsinki",
    name: "Helsinki",
    tag: "Left sidebar",
    summary: "Full-height tinted left rail for profile & skills",
    layout: "left-sidebar",
    defaults: {
      template: "helsinki",
      headingFont: "Manrope",
      bodyFont: "Inter",
      fontSize: 9.7,
      colors: { accent: "#1E40AF", text: "#0F172A", muted: "#475569", sidebarBg: "#EFF6FF" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "left",
      photoShape: "circle",
      sectionStyle: "minimal",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "oslo",
    name: "Oslo",
    tag: "Executive banner",
    summary: "Bold accent banner over asymmetric two-column",
    layout: "banner-two",
    defaults: {
      template: "oslo",
      headingFont: "Source Serif 4",
      bodyFont: "IBM Plex Sans",
      fontSize: 9.8,
      colors: { accent: "#1E293B", text: "#0F172A", muted: "#475569", sidebarBg: "#F1F5F9" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "banner",
      photoShape: "rounded",
      sectionStyle: "line",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "amsterdam",
    name: "Amsterdam",
    tag: "Split editorial",
    summary: "Split hero header with bold left accent bars",
    layout: "split-editorial",
    defaults: {
      template: "amsterdam",
      headingFont: "Outfit",
      bodyFont: "Figtree",
      fontSize: 9.8,
      colors: { accent: "#B45309", text: "#1C1917", muted: "#57534E", sidebarBg: "#FEF3C7" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "split",
      photoShape: "rounded",
      sectionStyle: "bar",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "vienna",
    name: "Vienna",
    tag: "Magazine",
    summary: "Serif contrast with structured bottom grid",
    layout: "magazine",
    defaults: {
      template: "vienna",
      headingFont: "Playfair Display",
      bodyFont: "Source Sans 3",
      fontSize: 10.0,
      colors: { accent: "#7C2D12", text: "#1C1917", muted: "#57534E", sidebarBg: "#FAF5F0" },
      columns: 2,
      margins: "generous",
      spacing: "airy",
      headerStyle: "centered",
      photoShape: "circle",
      sectionStyle: "minimal",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "tokyo",
    name: "Tokyo",
    tag: "Modular cards",
    summary: "Hairline-bordered architectural grid modules",
    layout: "modular",
    defaults: {
      template: "tokyo",
      headingFont: "IBM Plex Mono",
      bodyFont: "IBM Plex Sans",
      fontSize: 9.5,
      colors: { accent: "#2563EB", text: "#111827", muted: "#4B5563", sidebarBg: "#F8FAFC" },
      columns: 2,
      margins: "compact",
      spacing: "tight",
      headerStyle: "left",
      photoShape: "square",
      sectionStyle: "boxed",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "montreal",
    name: "Montreal",
    tag: "Timeline",
    summary: "Vertical milestone spine with date badges",
    layout: "timeline",
    defaults: {
      template: "montreal",
      headingFont: "Lora",
      bodyFont: "Fira Sans",
      fontSize: 9.8,
      colors: { accent: "#047857", text: "#111827", muted: "#4B5563", sidebarBg: "#ECFDF5" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "left",
      photoShape: "circle",
      sectionStyle: "bar",
      paper: "a4",
      lang: "en",
    },
  },
  {
    id: "lisbon",
    name: "Lisbon",
    tag: "Contemporary",
    summary: "Tinted accent header block, left rail & pills",
    layout: "contemporary",
    defaults: {
      template: "lisbon",
      headingFont: "Fraunces",
      bodyFont: "Work Sans",
      fontSize: 9.8,
      colors: { accent: "#9A3412", text: "#1C1917", muted: "#57534E", sidebarBg: "#FFF7ED" },
      columns: 2,
      margins: "normal",
      spacing: "balanced",
      headerStyle: "banner",
      photoShape: "rounded",
      sectionStyle: "pill",
      paper: "a4",
      lang: "en",
    },
  },
];

export const TEMPLATE_MAP = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplateDefaults(templateId) {
  const meta = TEMPLATE_MAP.get(templateId) || TEMPLATES[0];
  return structuredClone(meta.defaults);
}

/**
 * Generates a crisp miniature architectural SVG preview representing each template's actual structure.
 */
export function buildTemplateWireframeSvg(tpl) {
  const acc = tpl.defaults.colors.accent;
  const bg = tpl.defaults.colors.sidebarBg;
  const ink = "#18181B";
  const mut = "#A1A1AA";
  const line = "#E4E4E7";

  const shapes = {
    "single-gutter": `
      <rect x="10" y="10" width="44" height="5" rx="1" fill="${ink}"/>
      <rect x="10" y="18" width="28" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="24" width="80" height="1" fill="${line}"/>
      <rect x="10" y="30" width="22" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="36" width="16" height="2.5" rx="1" fill="${mut}"/>
      <rect x="32" y="36" width="58" height="3" rx="1" fill="${ink}"/>
      <rect x="32" y="42" width="52" height="2" rx="1" fill="${mut}"/>
      <rect x="32" y="47" width="48" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="56" width="16" height="2.5" rx="1" fill="${mut}"/>
      <rect x="32" y="56" width="54" height="3" rx="1" fill="${ink}"/>
      <rect x="32" y="62" width="56" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="72" width="22" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="78" width="16" height="2.5" rx="1" fill="${mut}"/>
      <rect x="32" y="78" width="50" height="3" rx="1" fill="${ink}"/>
      <rect x="32" y="84" width="44" height="2" rx="1" fill="${mut}"/>`,
    "swiss-rail": `
      <rect x="10" y="10" width="42" height="5" rx="1" fill="${ink}"/>
      <rect x="64" y="10" width="26" height="2" rx="1" fill="${mut}"/>
      <rect x="64" y="14" width="26" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="24" width="80" height="1" fill="${ink}"/>
      <rect x="10" y="29" width="18" height="2.5" rx="1" fill="${acc}"/>
      <rect x="34" y="29" width="56" height="3" rx="1" fill="${ink}"/>
      <rect x="34" y="35" width="50" height="2" rx="1" fill="${mut}"/>
      <rect x="34" y="40" width="54" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="49" width="80" height="0.8" fill="${line}"/>
      <rect x="10" y="54" width="18" height="2.5" rx="1" fill="${acc}"/>
      <rect x="34" y="54" width="52" height="3" rx="1" fill="${ink}"/>
      <rect x="34" y="60" width="46" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="70" width="80" height="0.8" fill="${line}"/>
      <rect x="10" y="75" width="18" height="2.5" rx="1" fill="${acc}"/>
      <rect x="34" y="75" width="56" height="2.5" rx="1" fill="${mut}"/>
      <rect x="34" y="81" width="42" height="2.5" rx="1" fill="${mut}"/>`,
    "academic": `
      <rect x="28" y="10" width="44" height="5" rx="1" fill="${ink}"/>
      <rect x="35" y="18" width="30" height="2.2" rx="1" fill="${mut}"/>
      <rect x="10" y="25" width="80" height="1.5" fill="${ink}"/>
      <rect x="10" y="28" width="80" height="0.6" fill="${mut}"/>
      <rect x="10" y="34" width="24" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="39" width="80" height="0.6" fill="${line}"/>
      <rect x="10" y="43" width="54" height="2.8" rx="1" fill="${ink}"/>
      <rect x="74" y="43" width="16" height="2.2" rx="1" fill="${mut}"/>
      <rect x="10" y="49" width="76" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="54" width="70" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="64" width="24" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="69" width="80" height="0.6" fill="${line}"/>
      <rect x="10" y="74" width="52" height="2.8" rx="1" fill="${ink}"/>
      <rect x="74" y="74" width="16" height="2.2" rx="1" fill="${mut}"/>
      <rect x="10" y="80" width="68" height="2" rx="1" fill="${mut}"/>`,
    "tech-top": `
      <rect x="0" y="0" width="100" height="4.5" fill="${acc}"/>
      <rect x="10" y="11" width="48" height="5.5" rx="1" fill="${ink}"/>
      <rect x="10" y="19" width="34" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="25" width="80" height="1.4" fill="${ink}"/>
      <rect x="10" y="32" width="2.5" height="6" fill="${acc}"/>
      <rect x="15" y="33.5" width="24" height="3" rx="1" fill="${ink}"/>
      <rect x="10" y="42" width="76" height="2.5" rx="1" fill="${mut}"/>
      <rect x="10" y="47" width="68" height="2.5" rx="1" fill="${mut}"/>
      <rect x="10" y="56" width="2.5" height="6" fill="${acc}"/>
      <rect x="15" y="57.5" width="20" height="3" rx="1" fill="${ink}"/>
      <rect x="10" y="66" width="18" height="6" rx="1.5" fill="${bg}" stroke="${acc}" stroke-width="0.6"/>
      <rect x="31" y="66" width="22" height="6" rx="1.5" fill="${bg}" stroke="${acc}" stroke-width="0.6"/>
      <rect x="56" y="66" width="16" height="6" rx="1.5" fill="${bg}" stroke="${acc}" stroke-width="0.6"/>
      <rect x="10" y="76" width="24" height="6" rx="1.5" fill="${bg}" stroke="${acc}" stroke-width="0.6"/>
      <rect x="37" y="76" width="19" height="6" rx="1.5" fill="${bg}" stroke="${acc}" stroke-width="0.6"/>`,
    "two-col-right": `
      <rect x="10" y="10" width="46" height="5" rx="1" fill="${ink}"/>
      <rect x="10" y="18" width="32" height="2.4" rx="1" fill="${acc}"/>
      <rect x="10" y="25" width="80" height="0.8" fill="${line}"/>
      <rect x="63" y="30" width="0.8" height="58" fill="${line}"/>
      <rect x="10" y="31" width="22" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="37" width="46" height="2.8" rx="1" fill="${ink}"/>
      <rect x="10" y="42" width="44" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="47" width="40" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="57" width="22" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="63" width="45" height="2.8" rx="1" fill="${ink}"/>
      <rect x="10" y="68" width="42" height="2" rx="1" fill="${mut}"/>
      <rect x="68" y="31" width="18" height="2.5" rx="1" fill="${acc}"/>
      <rect x="68" y="37" width="22" height="4.5" rx="1.5" fill="${bg}"/>
      <rect x="68" y="44" width="18" height="4.5" rx="1.5" fill="${bg}"/>
      <rect x="68" y="54" width="18" height="2.5" rx="1" fill="${acc}"/>
      <rect x="68" y="60" width="22" height="2" rx="1" fill="${mut}"/>
      <rect x="68" y="65" width="19" height="2" rx="1" fill="${mut}"/>`,
    "left-sidebar": `
      <rect x="0" y="0" width="34" height="100" fill="${bg}"/>
      <circle cx="17" cy="18" r="7.5" fill="${acc}" opacity="0.25"/>
      <rect x="7" y="30" width="20" height="3.2" rx="1" fill="${ink}"/>
      <rect x="9" y="36" width="16" height="2" rx="1" fill="${acc}"/>
      <rect x="7" y="45" width="20" height="2" rx="1" fill="${mut}"/>
      <rect x="7" y="50" width="18" height="2" rx="1" fill="${mut}"/>
      <rect x="7" y="60" width="16" height="2.4" rx="1" fill="${acc}"/>
      <rect x="7" y="66" width="20" height="4" rx="1.5" fill="#FFFFFF"/>
      <rect x="7" y="73" width="17" height="4" rx="1.5" fill="#FFFFFF"/>
      <rect x="41" y="12" width="22" height="2.6" rx="1" fill="${acc}"/>
      <rect x="41" y="18" width="49" height="3" rx="1" fill="${ink}"/>
      <rect x="41" y="24" width="47" height="2" rx="1" fill="${mut}"/>
      <rect x="41" y="29" width="42" height="2" rx="1" fill="${mut}"/>
      <rect x="41" y="40" width="22" height="2.6" rx="1" fill="${acc}"/>
      <rect x="41" y="46" width="48" height="3" rx="1" fill="${ink}"/>
      <rect x="41" y="52" width="45" height="2" rx="1" fill="${mut}"/>
      <rect x="41" y="57" width="46" height="2" rx="1" fill="${mut}"/>
      <rect x="41" y="68" width="22" height="2.6" rx="1" fill="${acc}"/>
      <rect x="41" y="74" width="44" height="3" rx="1" fill="${ink}"/>`,
    "banner-two": `
      <rect x="8" y="8" width="84" height="20" rx="3" fill="${acc}"/>
      <rect x="14" y="13" width="38" height="4.5" rx="1" fill="#FFFFFF"/>
      <rect x="14" y="20" width="28" height="2.2" rx="1" fill="#E2E8F0"/>
      <rect x="8" y="34" width="20" height="2.5" rx="1" fill="${acc}"/>
      <rect x="8" y="40" width="48" height="2.8" rx="1" fill="${ink}"/>
      <rect x="8" y="46" width="46" height="2" rx="1" fill="${mut}"/>
      <rect x="8" y="51" width="42" height="2" rx="1" fill="${mut}"/>
      <rect x="8" y="61" width="20" height="2.5" rx="1" fill="${acc}"/>
      <rect x="8" y="67" width="48" height="2.8" rx="1" fill="${ink}"/>
      <rect x="8" y="73" width="44" height="2" rx="1" fill="${mut}"/>
      <rect x="61" y="34" width="31" height="54" rx="3" fill="${bg}"/>
      <rect x="65" y="40" width="18" height="2.4" rx="1" fill="${acc}"/>
      <rect x="65" y="46" width="22" height="2" rx="1" fill="${mut}"/>
      <rect x="65" y="51" width="20" height="2" rx="1" fill="${mut}"/>
      <rect x="65" y="60" width="18" height="2.4" rx="1" fill="${acc}"/>
      <rect x="65" y="66" width="22" height="2" rx="1" fill="${mut}"/>`,
    "split-editorial": `
      <rect x="10" y="10" width="44" height="5.5" rx="1" fill="${ink}"/>
      <rect x="10" y="18" width="28" height="2.4" rx="1" fill="${acc}"/>
      <rect x="62" y="10" width="1.8" height="12" fill="${acc}"/>
      <rect x="67" y="11" width="23" height="2" rx="1" fill="${mut}"/>
      <rect x="67" y="15" width="21" height="2" rx="1" fill="${mut}"/>
      <rect x="67" y="19" width="18" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="26" width="80" height="1.8" fill="${acc}"/>
      <rect x="10" y="34" width="2" height="5" fill="${acc}"/>
      <rect x="14" y="35" width="22" height="2.6" rx="1" fill="${ink}"/>
      <rect x="10" y="43" width="48" height="2.5" rx="1" fill="${mut}"/>
      <rect x="10" y="48" width="44" height="2.5" rx="1" fill="${mut}"/>
      <rect x="10" y="58" width="2" height="5" fill="${acc}"/>
      <rect x="14" y="59" width="20" height="2.6" rx="1" fill="${ink}"/>
      <rect x="10" y="67" width="46" height="2.5" rx="1" fill="${mut}"/>
      <rect x="64" y="34" width="2" height="5" fill="${acc}"/>
      <rect x="68" y="35" width="18" height="2.6" rx="1" fill="${ink}"/>
      <rect x="64" y="43" width="26" height="2.5" rx="1" fill="${mut}"/>
      <rect x="64" y="48" width="22" height="2.5" rx="1" fill="${mut}"/>`,
    "magazine": `
      <rect x="18" y="5" width="64" height="0.8" fill="${acc}"/>
      <rect x="26" y="11" width="48" height="5.5" rx="1" fill="${ink}"/>
      <rect x="34" y="19" width="32" height="2.2" rx="1" fill="${acc}"/>
      <rect x="10" y="26" width="80" height="0.7" fill="${line}"/>
      <rect x="10" y="32" width="24" height="2.5" rx="1" fill="${acc}"/>
      <rect x="10" y="38" width="80" height="2.5" rx="1" fill="${ink}"/>
      <rect x="10" y="43" width="76" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="48" width="72" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="56" width="80" height="2.5" rx="1" fill="${ink}"/>
      <rect x="10" y="61" width="74" height="2" rx="1" fill="${mut}"/>
      <rect x="10" y="70" width="80" height="21" rx="2" fill="${bg}"/>
      <rect x="10" y="70" width="80" height="1.5" fill="${acc}"/>
      <rect x="14" y="76" width="18" height="2.4" rx="1" fill="${acc}"/>
      <rect x="14" y="81" width="20" height="2" rx="1" fill="${mut}"/>
      <rect x="41" y="76" width="18" height="2.4" rx="1" fill="${acc}"/>
      <rect x="41" y="81" width="20" height="2" rx="1" fill="${mut}"/>
      <rect x="68" y="76" width="18" height="2.4" rx="1" fill="${acc}"/>
      <rect x="68" y="81" width="18" height="2" rx="1" fill="${mut}"/>`,
    "modular": `
      <rect x="8" y="8" width="84" height="17" rx="2.5" fill="${bg}" stroke="${line}" stroke-width="0.9"/>
      <rect x="13" y="13" width="38" height="4" rx="1" fill="${ink}"/>
      <rect x="13" y="19" width="26" height="2" rx="1" fill="${acc}"/>
      <rect x="8" y="29" width="52" height="28" rx="2.5" fill="#FFFFFF" stroke="${line}" stroke-width="0.9"/>
      <rect x="12" y="33" width="20" height="2.5" rx="1" fill="${acc}"/>
      <rect x="12" y="39" width="42" height="2.5" rx="1" fill="${ink}"/>
      <rect x="12" y="44" width="40" height="2" rx="1" fill="${mut}"/>
      <rect x="12" y="49" width="36" height="2" rx="1" fill="${mut}"/>
      <rect x="8" y="61" width="52" height="28" rx="2.5" fill="#FFFFFF" stroke="${line}" stroke-width="0.9"/>
      <rect x="12" y="65" width="20" height="2.5" rx="1" fill="${acc}"/>
      <rect x="12" y="71" width="40" height="2.5" rx="1" fill="${ink}"/>
      <rect x="12" y="76" width="38" height="2" rx="1" fill="${mut}"/>
      <rect x="64" y="29" width="28" height="60" rx="2.5" fill="#FFFFFF" stroke="${line}" stroke-width="0.9"/>
      <rect x="68" y="33" width="16" height="2.5" rx="1" fill="${acc}"/>
      <rect x="68" y="39" width="20" height="4" rx="1" fill="${bg}"/>
      <rect x="68" y="46" width="18" height="4" rx="1" fill="${bg}"/>
      <rect x="68" y="56" width="16" height="2.5" rx="1" fill="${acc}"/>
      <rect x="68" y="62" width="20" height="2" rx="1" fill="${mut}"/>`,
    "timeline": `
      <rect x="10" y="10" width="44" height="5" rx="1" fill="${ink}"/>
      <rect x="10" y="18" width="30" height="2.4" rx="1" fill="${acc}"/>
      <rect x="10" y="28" width="22" height="2.6" rx="1" fill="${acc}"/>
      <line x1="14" y1="36" x2="14" y2="82" stroke="${acc}" stroke-width="1" opacity="0.45"/>
      <circle cx="14" cy="38" r="2.6" fill="${acc}"/>
      <rect x="21" y="36" width="38" height="3" rx="1" fill="${ink}"/>
      <rect x="21" y="42" width="36" height="2" rx="1" fill="${mut}"/>
      <rect x="21" y="47" width="32" height="2" rx="1" fill="${mut}"/>
      <circle cx="14" cy="58" r="2.6" fill="${acc}"/>
      <rect x="21" y="56" width="36" height="3" rx="1" fill="${ink}"/>
      <rect x="21" y="62" width="38" height="2" rx="1" fill="${mut}"/>
      <circle cx="14" cy="75" r="2.6" fill="${acc}"/>
      <rect x="21" y="73" width="34" height="3" rx="1" fill="${ink}"/>
      <rect x="67" y="28" width="18" height="2.6" rx="1" fill="${acc}"/>
      <rect x="67" y="35" width="23" height="4" rx="1.5" fill="${bg}"/>
      <rect x="67" y="42" width="19" height="4" rx="1.5" fill="${bg}"/>
      <rect x="67" y="53" width="18" height="2.6" rx="1" fill="${acc}"/>
      <rect x="67" y="60" width="21" height="2" rx="1" fill="${mut}"/>`,
    "contemporary": `
      <rect x="8" y="8" width="84" height="22" rx="5" fill="${bg}"/>
      <rect x="8" y="8" width="3.5" height="22" rx="1.5" fill="${acc}"/>
      <rect x="16" y="12" width="40" height="4.5" rx="1" fill="${ink}"/>
      <rect x="16" y="19" width="24" height="2.2" rx="1" fill="${acc}"/>
      <rect x="16" y="23.5" width="18" height="3.5" rx="1.8" fill="#FFFFFF"/>
      <rect x="37" y="23.5" width="20" height="3.5" rx="1.8" fill="#FFFFFF"/>
      <rect x="8" y="35" width="29" height="55" rx="4" fill="${bg}"/>
      <rect x="12" y="40" width="18" height="4" rx="2" fill="${acc}" opacity="0.2"/>
      <rect x="12" y="48" width="20" height="2" rx="1" fill="${mut}"/>
      <rect x="12" y="53" width="18" height="2" rx="1" fill="${mut}"/>
      <rect x="12" y="62" width="16" height="4" rx="2" fill="${acc}" opacity="0.2"/>
      <rect x="12" y="70" width="21" height="2" rx="1" fill="${mut}"/>
      <rect x="42" y="36" width="22" height="4.5" rx="2.2" fill="${acc}" opacity="0.18"/>
      <rect x="42" y="44" width="48" height="3" rx="1" fill="${ink}"/>
      <rect x="42" y="50" width="45" height="2" rx="1" fill="${mut}"/>
      <rect x="42" y="55" width="42" height="2" rx="1" fill="${mut}"/>
      <rect x="42" y="65" width="22" height="4.5" rx="2.2" fill="${acc}" opacity="0.18"/>
      <rect x="42" y="73" width="46" height="3" rx="1" fill="${ink}"/>`,
  };

  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="100" height="100" fill="#FFFFFF"/>
    ${shapes[tpl.layout] || shapes["single-gutter"]}
  </svg>`;
}
