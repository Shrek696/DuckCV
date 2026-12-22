use std::collections::{BTreeMap, BTreeSet, HashMap};

use serde::Serialize;
use ttf_parser::Face;
use typst::foundations::Bytes;
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;

const NORDIC_AND_EURO_CHECK: &[char] = &['å', 'ä', 'ö', 'Å', 'Ä', 'Ö', 'é', 'ü'];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FontFaceMeta {
    pub key: String,
    pub family: String,
    pub weight: u16,
    pub italic: bool,
    pub glyph_count: u16,
    pub has_nordic: bool,
    pub missing_nordic: Vec<char>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MissingGlyphsReport {
    pub missing_by_font: BTreeMap<String, Vec<String>>,
    pub all_missing: Vec<String>,
}

struct StoredFace {
    family: String,
    family_lower: String,
    raw_bytes: Vec<u8>,
    typst_fonts: Vec<Font>,
    meta: FontFaceMeta,
}

pub struct FontRegistry {
    faces: Vec<StoredFace>,
    by_key: HashMap<String, usize>,
    book_cache: Option<LazyHash<FontBook>>,
    flat_fonts: Vec<Font>,
}

impl Default for FontRegistry {
    fn default() -> Self {
        Self::new()
    }
}

impl FontRegistry {
    pub fn new() -> Self {
        Self {
            faces: Vec::new(),
            by_key: HashMap::new(),
            book_cache: None,
            flat_fonts: Vec::new(),
        }
    }

    pub fn clear(&mut self) {
        self.faces.clear();
        self.by_key.clear();
        self.book_cache = None;
        self.flat_fonts.clear();
    }

    pub fn has_key(&self, key: &str) -> bool {
        self.by_key.contains_key(key)
    }

    pub fn register(&mut self, key: &str, bytes: &[u8]) -> Result<FontFaceMeta, String> {
        if let Some(&idx) = self.by_key.get(key) {
            return Ok(self.faces[idx].meta.clone());
        }

        let face = Face::parse(bytes, 0)
            .map_err(|_| "Invalid font file: could not parse TTF/OTF header".to_string())?;

        let typst_bytes = Bytes::new(bytes.to_vec());
        let typst_fonts: Vec<Font> = Font::iter(typst_bytes).collect();
        if typst_fonts.is_empty() {
            return Err("Font file contains no usable font faces".into());
        }

        let info = typst_fonts[0].info();
        let family = info.family.clone();
        let weight = info.variant.weight.to_number();
        let italic = matches!(
            info.variant.style,
            typst::text::FontStyle::Italic | typst::text::FontStyle::Oblique
        );
        let glyph_count = face.number_of_glyphs();

        let missing_nordic: Vec<char> = NORDIC_AND_EURO_CHECK
            .iter()
            .copied()
            .filter(|&ch| face.glyph_index(ch).map(|g| g.0 == 0).unwrap_or(true))
            .collect();

        let meta = FontFaceMeta {
            key: key.to_string(),
            family: family.clone(),
            weight,
            italic,
            glyph_count,
            has_nordic: missing_nordic.is_empty(),
            missing_nordic,
        };

        let idx = self.faces.len();
        self.faces.push(StoredFace {
            family_lower: family.to_lowercase(),
            family,
            raw_bytes: bytes.to_vec(),
            typst_fonts,
            meta: meta.clone(),
        });
        self.by_key.insert(key.to_string(), idx);
        self.book_cache = None;
        self.flat_fonts.clear();

        Ok(meta)
    }

    pub fn ensure_book(&mut self) -> (&LazyHash<FontBook>, &[Font]) {
        if self.book_cache.is_none() {
            let mut book = FontBook::new();
            let mut flat = Vec::new();
            for stored in &self.faces {
                for font in &stored.typst_fonts {
                    book.push(font.info().clone());
                    flat.push(font.clone());
                }
            }
            self.book_cache = Some(LazyHash::new(book));
            self.flat_fonts = flat;
        }
        (self.book_cache.as_ref().unwrap(), &self.flat_fonts)
    }

    pub fn list_families(&self) -> Vec<String> {
        let mut set = BTreeSet::new();
        for stored in &self.faces {
            set.insert(stored.family.clone());
        }
        set.into_iter().collect()
    }

    pub fn check_missing_glyphs(&self, families: &[String], text: &str) -> MissingGlyphsReport {
        let unique_chars: Vec<char> = {
            let mut seen = BTreeSet::new();
            for ch in text.chars() {
                if ch.is_control()
                    || ch.is_whitespace()
                    || ch == '\u{200B}'
                    || ch == '\u{FEFF}'
                    || ch == '\u{00AD}'
                {
                    continue;
                }
                seen.insert(ch);
            }
            seen.into_iter().collect()
        };

        let mut missing_by_font: BTreeMap<String, Vec<String>> = BTreeMap::new();
        let mut all_missing_set: BTreeSet<char> = BTreeSet::new();

        for fam in families {
            let fam_lower = fam.trim().to_lowercase();
            if fam_lower.is_empty() {
                continue;
            }
            let matching_faces: Vec<Face<'_>> = self
                .faces
                .iter()
                .filter(|f| f.family_lower == fam_lower)
                .filter_map(|f| Face::parse(&f.raw_bytes, 0).ok())
                .collect();

            if matching_faces.is_empty() {
                continue;
            }

            let mut missing_for_fam = Vec::new();
            for &ch in &unique_chars {
                let covered = matching_faces
                    .iter()
                    .any(|face| face.glyph_index(ch).map(|g| g.0 != 0).unwrap_or(false));
                if !covered {
                    missing_for_fam.push(ch.to_string());
                    all_missing_set.insert(ch);
                }
            }

            if !missing_for_fam.is_empty() {
                missing_by_font.insert(fam.clone(), missing_for_fam);
            }
        }

        MissingGlyphsReport {
            missing_by_font,
            all_missing: all_missing_set.into_iter().map(|c| c.to_string()).collect(),
        }
    }
}

pub fn inspect_font_bytes_raw(bytes: &[u8]) -> Result<FontFaceMeta, String> {
    let mut tmp = FontRegistry::new();
    tmp.register("__inspect__", bytes)
}
