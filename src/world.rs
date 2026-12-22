use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{FileId, RootedPath, Source, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World};

use crate::templates;

pub fn detect_photo_ext(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() >= 8 && bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("png")
    } else if bytes.len() >= 3 && bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("jpg")
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("webp")
    } else {
        None
    }
}

pub struct MemoryWorld<'a> {
    library: LazyHash<Library>,
    book: &'a LazyHash<FontBook>,
    fonts: &'a [Font],
    main_id: FileId,
    main_source: Source,
    common_id: FileId,
    common_source: Source,
    cv_id: FileId,
    cv_bytes: Bytes,
    photo_id: Option<FileId>,
    photo_bytes: Option<Bytes>,
}

impl<'a> MemoryWorld<'a> {
    pub fn new(
        template_id: &str,
        cv_json: String,
        photo_bytes: Option<&[u8]>,
        book: &'a LazyHash<FontBook>,
        fonts: &'a [Font],
    ) -> Self {
        let main_id =
            RootedPath::new(VirtualRoot::Project, VirtualPath::new("/main.typ").unwrap()).intern();
        let main_source = Source::new(main_id, templates::template_source(template_id).to_string());

        let common_id = RootedPath::new(
            VirtualRoot::Project,
            VirtualPath::new("/common.typ").unwrap(),
        )
        .intern();
        let common_source = Source::new(common_id, templates::COMMON_TYP.to_string());

        let cv_id =
            RootedPath::new(VirtualRoot::Project, VirtualPath::new("/cv.json").unwrap()).intern();
        let cv_bytes = Bytes::from_string(cv_json);

        let (photo_id, photo_data) = match photo_bytes.and_then(|b| {
            detect_photo_ext(b).map(|ext| (format!("/photo.{ext}"), Bytes::new(b.to_vec())))
        }) {
            Some((path, data)) => {
                let id =
                    RootedPath::new(VirtualRoot::Project, VirtualPath::new(&path).unwrap()).intern();
                (Some(id), Some(data))
            }
            None => (None, None),
        };

        Self {
            library: LazyHash::new(Library::default()),
            book,
            fonts,
            main_id,
            main_source,
            common_id,
            common_source,
            cv_id,
            cv_bytes,
            photo_id,
            photo_bytes: photo_data,
        }
    }
}

impl<'a> World for MemoryWorld<'a> {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        self.book
    }

    fn main(&self) -> FileId {
        self.main_id
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.main_id {
            Ok(self.main_source.clone())
        } else if id == self.common_id {
            Ok(self.common_source.clone())
        } else {
            Err(FileError::NotFound(id.vpath().get_without_slash().into()))
        }
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        if id == self.cv_id {
            Ok(self.cv_bytes.clone())
        } else if id == self.main_id {
            Ok(Bytes::from_string(self.main_source.text().to_string()))
        } else if id == self.common_id {
            Ok(Bytes::from_string(self.common_source.text().to_string()))
        } else if self.photo_id == Some(id) {
            if let Some(bytes) = &self.photo_bytes {
                Ok(bytes.clone())
            } else {
                Err(FileError::NotFound(id.vpath().get_without_slash().into()))
            }
        } else {
            Err(FileError::NotFound(id.vpath().get_without_slash().into()))
        }
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.fonts.get(index).cloned()
    }

    fn today(&self, _offset: Option<Duration>) -> Option<Datetime> {
        Datetime::from_ymd(2026, 12, 22)
    }
}
