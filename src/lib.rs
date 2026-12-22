pub mod fonts;
pub mod schema;
pub mod templates;
pub mod world;

use std::cell::RefCell;

use serde::Serialize;
use typst::foundations::Smart;
use typst_layout::PagedDocument;
use typst_pdf::{PdfOptions, pdf};
use typst_svg::{SvgOptions, svg};
use wasm_bindgen::prelude::*;

use crate::fonts::{FontFaceMeta, FontRegistry, MissingGlyphsReport, inspect_font_bytes_raw};
use crate::schema::CvDocument;
use crate::world::{MemoryWorld, detect_photo_ext};

thread_local! {
    static REGISTRY: RefCell<FontRegistry> = RefCell::new(FontRegistry::new());
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewResult {
    pub page_count: usize,
    pub pages_pt: Vec<[f64; 2]>,
    pub svgs: Vec<String>,
    pub warnings: Vec<String>,
    pub missing_glyphs: MissingGlyphsReport,
}

pub fn compile_document_with_registry(
    registry: &mut FontRegistry,
    cv_json: &str,
    photo_bytes: Option<&[u8]>,
) -> Result<(PagedDocument, Vec<String>, MissingGlyphsReport), String> {
    let parsed: CvDocument =
        serde_json::from_str(cv_json).map_err(|e| format!("Invalid CV JSON: {e}"))?;

    let photo_path = photo_bytes
        .and_then(detect_photo_ext)
        .map(|ext| format!("/photo.{ext}"))
        .unwrap_or_default();

    let normalized = parsed.normalize(photo_path);
    let template_id = normalized.design.template.clone();
    let heading_font = normalized.design.heading_font.clone();
    let body_font = normalized.design.body_font.clone();
    let all_text = normalized.collect_all_text();

    let mut families_to_check = vec![body_font.clone()];
    if !heading_font.eq_ignore_ascii_case(&body_font) {
        families_to_check.push(heading_font.clone());
    }
    let missing_glyphs = registry.check_missing_glyphs(&families_to_check, &all_text);

    let serialized_cv = serde_json::to_string(&normalized)
        .map_err(|e| format!("Failed to serialize normalized CV: {e}"))?;

    let (book, fonts) = registry.ensure_book();
    if fonts.is_empty() {
        return Err("No fonts registered in layout engine".into());
    }

    let world = MemoryWorld::new(&template_id, serialized_cv, photo_bytes, book, fonts);
    let warned = typst::compile::<PagedDocument>(&world);
    let warnings: Vec<String> = warned
        .warnings
        .iter()
        .map(|w| w.message.to_string())
        .collect();

    let doc = warned.output.map_err(|errs| {
        errs.iter()
            .map(|d| d.message.as_str())
            .collect::<Vec<_>>()
            .join("; ")
    })?;

    Ok((doc, warnings, missing_glyphs))
}

pub fn render_preview_core(
    registry: &mut FontRegistry,
    cv_json: &str,
    photo_bytes: Option<&[u8]>,
) -> Result<PreviewResult, String> {
    let (doc, warnings, missing_glyphs) =
        compile_document_with_registry(registry, cv_json, photo_bytes)?;
    let pages = doc.pages();
    let mut svgs = Vec::with_capacity(pages.len());
    let mut pages_pt = Vec::with_capacity(pages.len());
    for page in pages {
        let size = page.frame.size();
        pages_pt.push([size.x.to_pt(), size.y.to_pt()]);
        svgs.push(svg(page, &SvgOptions::default()));
    }
    Ok(PreviewResult {
        page_count: pages.len(),
        pages_pt,
        svgs,
        warnings,
        missing_glyphs,
    })
}

pub fn render_pdf_core(
    registry: &mut FontRegistry,
    cv_json: &str,
    photo_bytes: Option<&[u8]>,
) -> Result<Vec<u8>, String> {
    let (doc, _warnings, _missing) =
        compile_document_with_registry(registry, cv_json, photo_bytes)?;
    let opts = PdfOptions {
        creator: Smart::Custom(None),
        tagged: true,
        ..PdfOptions::default()
    };
    pdf(&doc, &opts).map_err(|errs| {
        errs.iter()
            .map(|d| d.message.as_str())
            .collect::<Vec<_>>()
            .join("; ")
    })
}

#[wasm_bindgen]
pub fn register_font(key: &str, bytes: &[u8]) -> Result<String, JsError> {
    let meta: FontFaceMeta = REGISTRY
        .with(|reg| reg.borrow_mut().register(key, bytes))
        .map_err(|e| JsError::new(&e))?;
    serde_json::to_string(&meta).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn has_font(key: &str) -> bool {
    REGISTRY.with(|reg| reg.borrow().has_key(key))
}

#[wasm_bindgen]
pub fn clear_fonts() {
    REGISTRY.with(|reg| reg.borrow_mut().clear());
}

#[wasm_bindgen]
pub fn list_registered_families() -> Result<String, JsError> {
    let families = REGISTRY.with(|reg| reg.borrow().list_families());
    serde_json::to_string(&families).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn inspect_font_bytes(bytes: &[u8]) -> Result<String, JsError> {
    let meta = inspect_font_bytes_raw(bytes).map_err(|e| JsError::new(&e))?;
    serde_json::to_string(&meta).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn check_missing_glyphs(families_json: &str, text: &str) -> Result<String, JsError> {
    let families: Vec<String> = serde_json::from_str(families_json)
        .map_err(|e| JsError::new(&format!("Invalid families JSON: {e}")))?;
    let report = REGISTRY.with(|reg| reg.borrow().check_missing_glyphs(&families, text));
    serde_json::to_string(&report).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn compile_preview(cv_json: &str, photo_bytes: Option<Vec<u8>>) -> Result<String, JsError> {
    let res = REGISTRY
        .with(|reg| {
            render_preview_core(&mut reg.borrow_mut(), cv_json, photo_bytes.as_deref())
        })
        .map_err(|e| JsError::new(&e))?;
    serde_json::to_string(&res).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn compile_pdf(cv_json: &str, photo_bytes: Option<Vec<u8>>) -> Result<Vec<u8>, JsError> {
    REGISTRY
        .with(|reg| render_pdf_core(&mut reg.borrow_mut(), cv_json, photo_bytes.as_deref()))
        .map_err(|e| JsError::new(&e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn load_bundled_inter(reg: &mut FontRegistry) {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        for suffix in ["400", "700", "400i"] {
            let p = root.join("assets").join("fonts").join(format!("inter-{suffix}.ttf"));
            let bytes = std::fs::read(&p).expect("Bundled Inter TTF should exist");
            reg.register(&format!("inter-{suffix}"), &bytes)
                .expect("Inter TTF should register cleanly");
        }
    }

    #[test]
    fn test_hostile_typst_characters_are_data_only() {
        let mut reg = FontRegistry::new();
        load_bundled_inter(&mut reg);

        let cv = serde_json::json!({
            "content": {
                "contact": {
                    "name": "Åsa #panic() *bold* _italic_ $100 @cite <lbl>",
                    "role": "Dev \\ [brackets] {braces} \"quotes\" 'apostrophe'",
                    "email": "asa@example.test"
                },
                "sections": [
                    {
                        "id": "profile",
                        "type": "profile",
                        "title": "Profile #import \"bad\"",
                        "visible": true,
                        "text": "Special chars: å ä ö Å Ä Ö é ü #set page(width: 1pt) *not bold* $x + y$"
                    }
                ]
            },
            "design": {
                "template": "stockholm",
                "headingFont": "Inter",
                "bodyFont": "Inter",
                "paper": "a4"
            }
        });

        let preview = render_preview_core(&mut reg, &cv.to_string(), None)
            .expect("Hostile strings must compile safely as data");
        assert_eq!(preview.page_count, 1);
        assert!(preview.svgs[0].contains("<svg"));

        let pdf_bytes = render_pdf_core(&mut reg, &cv.to_string(), None)
            .expect("Hostile strings must export to PDF");
        assert!(pdf_bytes.starts_with(b"%PDF-"));
        let raw = String::from_utf8_lossy(&pdf_bytes);
        assert!(!raw.contains("DuckCV"), "PDF must not contain DuckCV branding");
    }

    #[test]
    fn test_missing_glyph_detection() {
        let mut reg = FontRegistry::new();
        load_bundled_inter(&mut reg);

        let ok = reg.check_missing_glyphs(&["Inter".into()], "Åsa Ängström-Öberg café München åäöéü");
        assert!(ok.all_missing.is_empty(), "Inter must cover Nordic & European chars");

        let missing = reg.check_missing_glyphs(&["Inter".into()], "Hello 世界 漢字");
        assert!(missing.all_missing.contains(&"世".to_string()));
        assert!(missing.all_missing.contains(&"界".to_string()));
        assert!(missing.missing_by_font.contains_key("Inter"));
    }

    #[test]
    fn test_a4_and_us_letter_exact_dimensions() {
        let mut reg = FontRegistry::new();
        load_bundled_inter(&mut reg);

        let make_cv = |paper: &str| {
            serde_json::json!({
                "content": {
                    "contact": { "name": "Test Person", "role": "Engineer" },
                    "sections": []
                },
                "design": {
                    "template": "stockholm",
                    "headingFont": "Inter",
                    "bodyFont": "Inter",
                    "paper": paper
                }
            })
            .to_string()
        };

        let a4 = render_preview_core(&mut reg, &make_cv("a4"), None).expect("A4 compiles");
        assert!((a4.pages_pt[0][0] - 595.28).abs() < 0.2, "A4 width mismatch: {:?}", a4.pages_pt[0]);
        assert!((a4.pages_pt[0][1] - 841.89).abs() < 0.2, "A4 height mismatch: {:?}", a4.pages_pt[0]);

        let letter =
            render_preview_core(&mut reg, &make_cv("us-letter"), None).expect("US Letter compiles");
        assert!(
            (letter.pages_pt[0][0] - 612.0).abs() < 0.2,
            "US Letter width mismatch: {:?}",
            letter.pages_pt[0]
        );
        assert!(
            (letter.pages_pt[0][1] - 792.0).abs() < 0.2,
            "US Letter height mismatch: {:?}",
            letter.pages_pt[0]
        );
    }

    #[test]
    fn test_all_12_templates_compile_cleanly() {
        let mut reg = FontRegistry::new();
        load_bundled_inter(&mut reg);

        for &tpl in schema::VALID_TEMPLATES {
            let cv = serde_json::json!({
                "content": {
                    "contact": {
                        "name": "Astrid Lindholm",
                        "role": "Senior Software Engineer",
                        "email": "astrid@example.test",
                        "phone": "+46 70 123 45 67",
                        "location": "Stockholm, Sweden"
                    },
                    "sections": [
                        { "id": "profile", "type": "profile", "title": "Profile", "visible": true, "text": "Pragmatic engineer focused on reliable systems." },
                        { "id": "experience", "type": "experience", "title": "Experience", "visible": true, "items": [
                            { "role": "Lead Engineer", "organization": "Nordic Systems", "location": "Stockholm", "start": "2022", "end": "Present", "summary": "Led core platform.", "bullets": ["Cut build times by 40%.", "Mentored 5 engineers."] }
                        ]},
                        { "id": "education", "type": "education", "title": "Education", "visible": true, "items": [
                            { "degree": "M.Sc. Computer Science", "institution": "KTH", "location": "Stockholm", "start": "2015", "end": "2020", "details": "Distributed systems", "bullets": [] }
                        ]},
                        { "id": "skills", "type": "skills", "title": "Skills", "visible": true, "groups": [
                            { "label": "Languages", "items": ["Rust", "TypeScript", "SQL"] }
                        ]},
                        { "id": "languages", "type": "languages", "title": "Languages", "visible": true, "items": [
                            { "name": "Swedish", "level": "Native" },
                            { "name": "English", "level": "Fluent" }
                        ]},
                        { "id": "projects", "type": "projects", "title": "Projects", "visible": true, "items": [
                            { "name": "OpenGrid", "role": "Creator", "date": "2024", "url": "https://opengrid.example", "summary": "Fast layout toolkit.", "bullets": [] }
                        ]},
                        { "id": "links", "type": "links", "title": "Links", "visible": true, "items": [
                            { "label": "GitHub", "url": "https://github.example/astrid" }
                        ]},
                        { "id": "custom-1", "type": "custom", "title": "Awards", "visible": true, "items": [
                            { "heading": "Open Source Grant", "subheading": "Nordic Tech", "date": "2023", "details": "Awarded for tooling work.", "bullets": [] }
                        ]}
                    ]
                },
                "design": {
                    "template": tpl,
                    "headingFont": "Inter",
                    "bodyFont": "Inter",
                    "paper": "a4"
                }
            });

            let res = render_preview_core(&mut reg, &cv.to_string(), None)
                .unwrap_or_else(|e| panic!("Template '{tpl}' failed to compile: {e}"));
            assert!(res.page_count >= 1, "Template '{tpl}' produced 0 pages");
        }
    }
}
