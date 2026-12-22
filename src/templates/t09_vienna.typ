// 09. Vienna — Magazine serif/sans editorial framing with structured bottom grid
#import "/common.typ": *

#let cv = load-cv()
#let d = cv.design
#let base = d.fontSize * 1pt
#let sp = space-scale(d.spacing)
#let mg = margin-mm(d.margins)
#let accent = rgb(d.colors.accent)
#let ink = rgb(d.colors.text)
#let muted = rgb(d.colors.muted)
#let sidebar-bg = rgb(d.colors.sidebarBg)
#let doc-name = str-or(cv.content.contact, "name")

#set document(title: if doc-name != "" { doc-name } else { "Curriculum Vitae" }, author: doc-name)
#set page(
  paper: d.paper,
  margin: mg,
  background: place(
    top + center,
    dy: 6mm,
    line(length: 84%, stroke: 0.75pt + accent.lighten(45%)),
  ),
)
#show: doc-style.with(d)

#render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, photo-size: 21mm)
#v(12pt * sp)
#line(length: 100%, stroke: 0.5pt + muted.lighten(55%))
#v(15pt * sp)

#let sections = visible-sections(cv)
#let (main, rail) = split-two-columns(sections)

#if d.columns == 2 and rail.len() > 0 {
  // Narrative flow followed by a crisp multi-column bottom band
  stack(
    dir: ttb,
    spacing: section-gap(sp),
    ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, uppercase-title: false))
  )
  v(14pt * sp)
  block(
    width: 100%,
    inset: (x: 11pt, y: 10pt),
    radius: 3pt,
    fill: sidebar-bg,
    stroke: (top: 1.4pt + accent),
    grid(
      columns: range(calc.min(rail.len(), 3)).map(_ => 1fr),
      column-gutter: 14pt,
      row-gutter: 10pt,
      ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base * 0.96, sp: sp, uppercase-title: false, compact: true))
    ),
  )
} else {
  stack(
    dir: ttb,
    spacing: section-gap(sp),
    ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, uppercase-title: false))
  )
}
