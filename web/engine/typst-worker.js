import initWasm, {
  register_font,
  has_font,
  clear_fonts,
  list_registered_families,
  inspect_font_bytes,
  check_missing_glyphs,
  compile_preview,
  compile_pdf,
} from "../vendor/duckcv.js";

let readyPromise = null;

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = initWasm();
  }
  await readyPromise;
}

self.onmessage = async (event) => {
  const { id, type, payload } = event.data || {};
  try {
    await ensureReady();

    if (type === "init") {
      self.postMessage({ id, ok: true, result: { ready: true } });
      return;
    }

    if (type === "registerFont") {
      const { key, bytes } = payload;
      const metaJson = register_font(key, new Uint8Array(bytes));
      self.postMessage({ id, ok: true, result: JSON.parse(metaJson) });
      return;
    }

    if (type === "hasFont") {
      self.postMessage({ id, ok: true, result: has_font(payload.key) });
      return;
    }

    if (type === "clearFonts") {
      clear_fonts();
      self.postMessage({ id, ok: true, result: true });
      return;
    }

    if (type === "listFamilies") {
      self.postMessage({ id, ok: true, result: JSON.parse(list_registered_families()) });
      return;
    }

    if (type === "inspectFont") {
      const metaJson = inspect_font_bytes(new Uint8Array(payload.bytes));
      self.postMessage({ id, ok: true, result: JSON.parse(metaJson) });
      return;
    }

    if (type === "checkMissingGlyphs") {
      const reportJson = check_missing_glyphs(
        JSON.stringify(payload.families || []),
        payload.text || ""
      );
      self.postMessage({ id, ok: true, result: JSON.parse(reportJson) });
      return;
    }

    if (type === "compilePreview") {
      const photo = payload.photoBytes ? new Uint8Array(payload.photoBytes) : undefined;
      const resJson = compile_preview(payload.cvJson, photo);
      self.postMessage({ id, ok: true, result: JSON.parse(resJson) });
      return;
    }

    if (type === "compilePdf") {
      const photo = payload.photoBytes ? new Uint8Array(payload.photoBytes) : undefined;
      const pdfBytes = compile_pdf(payload.cvJson, photo);
      const copy = new Uint8Array(pdfBytes);
      self.postMessage({ id, ok: true, result: copy }, [copy.buffer]);
      return;
    }

    throw new Error(`Unknown worker message type: ${type}`);
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
