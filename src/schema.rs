use serde::{Deserialize, Serialize};

pub const VALID_TEMPLATES: &[&str] = &[
    "stockholm",
    "zurich",
    "oxford",
    "berlin",
    "copenhagen",
    "helsinki",
    "oslo",
    "amsterdam",
    "vienna",
    "tokyo",
    "montreal",
    "lisbon",
];

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CvDocument {
    pub content: CvContent,
    pub design: CvDesign,
    #[serde(default)]
    pub photo_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CvContent {
    pub contact: ContactInfo,
    pub sections: Vec<CvSection>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ContactInfo {
    pub name: String,
    pub role: String,
    pub email: String,
    pub phone: String,
    pub location: String,
    pub website: String,
    pub linkedin: String,
    pub github: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CvSection {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub title: String,
    #[serde(default = "default_true")]
    pub visible: bool,
    pub text: String,
    pub items: Vec<serde_json::Value>,
    pub groups: Vec<SkillGroup>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SkillGroup {
    pub id: String,
    pub label: String,
    pub items: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CvDesign {
    pub template: String,
    pub heading_font: String,
    pub body_font: String,
    pub font_size: f64,
    pub colors: ColorPalette,
    pub columns: u8,
    pub margins: String,
    pub spacing: String,
    pub header_style: String,
    pub photo_shape: String,
    pub section_style: String,
    pub paper: String,
    pub lang: String,
}

impl Default for CvDesign {
    fn default() -> Self {
        Self {
            template: "stockholm".into(),
            heading_font: "Inter".into(),
            body_font: "Inter".into(),
            font_size: 10.0,
            colors: ColorPalette::default(),
            columns: 1,
            margins: "normal".into(),
            spacing: "balanced".into(),
            header_style: "left".into(),
            photo_shape: "circle".into(),
            section_style: "line".into(),
            paper: "a4".into(),
            lang: "en".into(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ColorPalette {
    pub accent: String,
    pub text: String,
    pub muted: String,
    pub sidebar_bg: String,
}

impl Default for ColorPalette {
    fn default() -> Self {
        Self {
            accent: "#1D4ED8".into(),
            text: "#18181B".into(),
            muted: "#52525B".into(),
            sidebar_bg: "#F4F4F5".into(),
        }
    }
}

fn default_true() -> bool {
    true
}

fn sanitize_hex(val: &str, fallback: &str) -> String {
    let trimmed = val.trim();
    if trimmed.len() == 7
        && trimmed.starts_with('#')
        && trimmed[1..].bytes().all(|b| b.is_ascii_hexdigit())
    {
        trimmed.to_uppercase()
    } else {
        fallback.to_string()
    }
}

impl CvDocument {
    /// Normalize and sanitize design tokens so templates never receive invalid colors/enums/bounds.
    /// User text in `content` is NEVER mutated or stripped — Typst reads it strictly as JSON data.
    pub fn normalize(mut self, photo_path: String) -> Self {
        self.photo_path = photo_path;

        if !VALID_TEMPLATES.contains(&self.design.template.as_str()) {
            self.design.template = "stockholm".into();
        }
        if self.design.heading_font.trim().is_empty() {
            self.design.heading_font = "Inter".into();
        }
        if self.design.body_font.trim().is_empty() {
            self.design.body_font = "Inter".into();
        }
        if !self.design.font_size.is_finite() {
            self.design.font_size = 10.0;
        }
        self.design.font_size = self.design.font_size.clamp(8.0, 14.0);

        self.design.colors.accent = sanitize_hex(&self.design.colors.accent, "#1D4ED8");
        self.design.colors.text = sanitize_hex(&self.design.colors.text, "#18181B");
        self.design.colors.muted = sanitize_hex(&self.design.colors.muted, "#52525B");
        self.design.colors.sidebar_bg = sanitize_hex(&self.design.colors.sidebar_bg, "#F4F4F5");

        self.design.columns = if self.design.columns == 2 { 2 } else { 1 };

        if !matches!(self.design.margins.as_str(), "compact" | "normal" | "generous") {
            self.design.margins = "normal".into();
        }
        if !matches!(self.design.spacing.as_str(), "tight" | "balanced" | "airy") {
            self.design.spacing = "balanced".into();
        }
        if !matches!(
            self.design.header_style.as_str(),
            "left" | "centered" | "split" | "banner"
        ) {
            self.design.header_style = "left".into();
        }
        if !matches!(
            self.design.photo_shape.as_str(),
            "circle" | "rounded" | "square" | "none"
        ) {
            self.design.photo_shape = "circle".into();
        }
        if !matches!(
            self.design.section_style.as_str(),
            "line" | "bar" | "pill" | "minimal" | "boxed"
        ) {
            self.design.section_style = "line".into();
        }
        if !matches!(self.design.paper.as_str(), "a4" | "us-letter") {
            self.design.paper = "a4".into();
        }
        if !matches!(self.design.lang.as_str(), "en" | "sv" | "de" | "fr" | "es") {
            self.design.lang = "en".into();
        }

        self
    }

    pub fn collect_all_text(&self) -> String {
        let mut out = String::new();
        let c = &self.content.contact;
        for s in [
            &c.name,
            &c.role,
            &c.email,
            &c.phone,
            &c.location,
            &c.website,
            &c.linkedin,
            &c.github,
        ] {
            if !s.is_empty() {
                out.push_str(s);
                out.push(' ');
            }
        }
        for sec in &self.content.sections {
            if !sec.visible {
                continue;
            }
            out.push_str(&sec.title);
            out.push(' ');
            out.push_str(&sec.text);
            out.push(' ');
            for grp in &sec.groups {
                out.push_str(&grp.label);
                out.push(' ');
                for item in &grp.items {
                    out.push_str(item);
                    out.push(' ');
                }
            }
            for val in &sec.items {
                collect_json_strings(val, &mut out);
            }
        }
        out
    }
}

fn collect_json_strings(val: &serde_json::Value, out: &mut String) {
    match val {
        serde_json::Value::String(s) => {
            out.push_str(s);
            out.push(' ');
        }
        serde_json::Value::Array(arr) => {
            for item in arr {
                collect_json_strings(item, out);
            }
        }
        serde_json::Value::Object(map) => {
            for (k, v) in map {
                if k == "id" {
                    continue;
                }
                collect_json_strings(v, out);
            }
        }
        _ => {}
    }
}
