function hexToRgb(hex) {
  const clean = (hex || "").trim().replace(/^#/, "");
  if (clean.length !== 6) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/** Mixes two #RRGGBB colors. amount 0 gives a, amount 1 gives b. */
export function mixHex(a, b, amount) {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const channel = (from, to) =>
    Math.round(from + (to - from) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(x.r, y.r)}${channel(x.g, y.g)}${channel(x.b, y.b)}`.toUpperCase();
}

export function evaluateDesignWarnings({
  design,
  pageCount = 1,
  prevPageCount = 1,
  missingGlyphs = null,
  fontFallbackError = null,
}) {
  const warnings = [];

  if (fontFallbackError) {
    warnings.push({
      id: "font-fallback",
      severity: "warning",
      text: fontFallbackError,
    });
  }

  if (missingGlyphs && Array.isArray(missingGlyphs.allMissing) && missingGlyphs.allMissing.length > 0) {
    const sample = missingGlyphs.allMissing.slice(0, 10).join(" ");
    const extra = missingGlyphs.allMissing.length > 10 ? ` (+${missingGlyphs.allMissing.length - 10} more)` : "";
    const fontNames = Object.keys(missingGlyphs.missingByFont || {}).join(", ");
    warnings.push({
      id: "missing-glyphs",
      severity: "warning",
      text: `Missing characters in ${fontNames || "selected font"}: ${sample}${extra}. Try another font for complete glyphs.`,
    });
  }

  if (pageCount > 1) {
    const spilledNow = pageCount > prevPageCount;
    warnings.push({
      id: "page-spill",
      severity: "warning",
      text: spilledNow
        ? `Text spilled onto page ${pageCount}. Use tighter spacing, compact margins, or smaller text to fit fewer pages.`
        : `Your CV spans ${pageCount} pages. Adjust spacing or margins if you want a tighter layout.`,
    });
  }

  if (design) {
    if (typeof design.fontSize === "number" && design.fontSize < 9.0) {
      warnings.push({
        id: "small-font",
        severity: "warning",
        text: `Body text (${design.fontSize.toFixed(1)} pt) is below 9 pt and may be hard to read in print.`,
      });
    }

    const textContrast = contrastRatio(design.colors?.text || "#18181B", "#FFFFFF");
    if (textContrast < 4.5) {
      warnings.push({
        id: "text-contrast",
        severity: "warning",
        text: `Low text contrast (${textContrast.toFixed(1)}:1 on white). Aim for at least 4.5:1.`,
      });
    }

    if (design.headerStyle === "banner" && design.template !== "lisbon") {
      const bannerContrast = contrastRatio("#FFFFFF", design.colors?.accent || "#1D4ED8");
      if (bannerContrast < 4.5) {
        warnings.push({
          id: "banner-contrast",
          severity: "warning",
          text: `Header banner contrast is low (${bannerContrast.toFixed(1)}:1). Choose a darker accent color.`,
        });
      }
    }

    if (design.columns === 2 && design.colors?.sidebarBg) {
      const sideContrast = contrastRatio(design.colors?.text || "#18181B", design.colors.sidebarBg);
      if (sideContrast < 4.5) {
        warnings.push({
          id: "sidebar-contrast",
          severity: "warning",
          text: `Sidebar text contrast is low (${sideContrast.toFixed(1)}:1). Choose a lighter sidebar background or darker text.`,
        });
      }
    }
  }

  return warnings;
}
