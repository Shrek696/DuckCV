const svgParser = new DOMParser();

/** Typst's SVG is parsed as XML, never as HTML. */
export function svgToNode(svgText) {
  const root = svgParser.parseFromString(svgText, "image/svg+xml").documentElement;
  if (root?.tagName.toLowerCase() !== "svg") return document.createTextNode("");
  root.removeAttribute("width");
  root.removeAttribute("height");
  // Links work in the PDF. In the preview, a click must not leave the editor.
  for (const link of root.querySelectorAll("a")) link.replaceWith(...link.childNodes);
  return document.importNode(root, true);
}

export class PreviewPanel {
  constructor() {
    this.stage = document.getElementById("preview-stage");
    this.pagesEl = document.getElementById("preview-pages");
    this.loadingEl = document.getElementById("preview-loading");
    this.warningsEl = document.getElementById("stage-warnings");
    this.errorEl = document.getElementById("stage-error");
    this.pageBadge = document.getElementById("page-count-badge");
    this.paperBadge = document.getElementById("paper-badge");
    this.renderBadge = document.getElementById("render-state-badge");
    this.zoomLabel = document.getElementById("zoom-label");

    this.zoom = 1.0;
    this.fitMode = true;
    this.basePageWidthPx = 680;
    this.lastPageCount = 1;

    document.getElementById("btn-zoom-in").addEventListener("click", () => {
      this.fitMode = false;
      this.zoom = Math.min(1.8, Math.round((this.zoom + 0.15) * 100) / 100);
      this._applyZoom();
    });
    document.getElementById("btn-zoom-out").addEventListener("click", () => {
      this.fitMode = false;
      this.zoom = Math.max(0.55, Math.round((this.zoom - 0.15) * 100) / 100);
      this._applyZoom();
    });
    document.getElementById("btn-zoom-fit").addEventListener("click", () => {
      this.fitMode = true;
      this.zoom = 1.0;
      this._applyZoom();
    });

    window.addEventListener("resize", () => {
      if (this.fitMode) this._applyZoom();
    });
  }

  setLoading(isLoading) {
    this.renderBadge.hidden = !isLoading;
  }

  setError(msg) {
    if (!msg) {
      this.errorEl.hidden = true;
      this.errorEl.textContent = "";
    } else {
      this.errorEl.hidden = false;
      this.errorEl.textContent = msg;
    }
  }

  setWarnings(warnings = []) {
    this.warningsEl.innerHTML = "";
    for (const w of warnings) {
      const div = document.createElement("div");
      div.className = "warning-banner";
      div.dataset.warningId = w.id || "";
      const dot = document.createElement("span");
      dot.className = "warning-dot";
      dot.setAttribute("aria-hidden", "true");
      const span = document.createElement("span");
      span.textContent = w.text;
      div.append(dot, span);
      this.warningsEl.append(div);
    }
  }

  renderPages({ svgs, pageCount, paper, isBlank }) {
    this.loadingEl.hidden = true;
    this.lastPageCount = pageCount;

    this.pageBadge.textContent = pageCount === 1 ? "1 page" : `${pageCount} pages`;
    this.pageBadge.classList.toggle("is-multi", pageCount > 1);
    this.paperBadge.textContent = paper === "us-letter" ? "US Letter" : "A4";

    this.pagesEl.innerHTML = "";

    for (let i = 0; i < svgs.length; i++) {
      const shell = document.createElement("div");
      shell.className = "cv-page-shell";
      shell.dataset.page = String(i + 1);
      shell.setAttribute("aria-label", `CV page ${i + 1} of ${svgs.length}`);

      shell.append(svgToNode(svgs[i]));
      this.pagesEl.append(shell);
    }

    if (isBlank) {
      const hint = document.createElement("div");
      hint.className = "empty-stage-hint";
      hint.textContent =
        "Your page is ready. Start typing in the left panel or click “Try example” above to fill it with sample content.";
      this.pagesEl.append(hint);
    }

    this._applyZoom();
  }

  _applyZoom() {
    const avail = Math.max(320, this.stage.clientWidth - 48);
    const targetPx = this.fitMode
      ? Math.min(720, avail)
      : Math.round(this.basePageWidthPx * this.zoom);

    const pct = this.fitMode
      ? Math.round((targetPx / this.basePageWidthPx) * 100)
      : Math.round(this.zoom * 100);
    this.zoomLabel.textContent = `${pct}%`;

    for (const shell of this.pagesEl.querySelectorAll(".cv-page-shell")) {
      shell.style.width = `${targetPx}px`;
    }
  }
}
