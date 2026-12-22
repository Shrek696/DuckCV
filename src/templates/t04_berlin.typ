// 04. Berlin — Compact technical layout with top accent bar & bordered skill chips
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
  margin: (top: mg + 2mm, bottom: mg, x: mg),
  background: place(top + left, rect(width: 100%, height: 4.5pt, fill: accent)),
)
#show: doc-style.with(d)

#block(
  width: 100%,
  inset: (bottom: 11pt * sp),
  stroke: (bottom: 1.5pt + ink),
  render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, photo-size: 21mm),
)
#v(14pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 2 {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (67%, 1fr) } else { (1fr,) },
    column-gutter: 14pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true))),
    ..if rail.len() > 0 {
      (block(
        width: 100%,
        inset: 9pt,
        radius: 3pt,
        fill: sidebar-bg,
        stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))),
      ),)
    } else { () },
  )
} else {
  stack(
    dir: ttb,
    spacing: section-gap(sp),
    ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true))
  )
}
