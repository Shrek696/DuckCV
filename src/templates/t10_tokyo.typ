// 10. Tokyo — Modular hairline-bordered grid cards & architectural precision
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
#set page(paper: d.paper, margin: mg)
#show: doc-style.with(d)

#block(
  width: 100%,
  inset: 11pt,
  radius: 3pt,
  fill: sidebar-bg,
  stroke: 0.7pt + muted.lighten(55%),
  render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, photo-size: 20mm),
)
#v(9pt * sp)

#let render-tokyo-card(sec, compact: false) = {
  let title = str-or(sec, "title")
  block(
    width: 100%,
    inset: 9pt,
    radius: 3pt,
    stroke: 0.65pt + muted.lighten(60%),
    {
      if title != "" {
        render-section-heading(title, d, accent: accent, muted: muted, ink: ink, base: base)
        v(7pt * sp)
      }
      render-section-body(sec, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: compact)
    },
  )
}

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: 9pt * sp, ..sections.map(s => render-tokyo-card(s)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (63%, 1fr) } else { (1fr,) },
    column-gutter: 10pt,
    stack(dir: ttb, spacing: 9pt * sp, ..main.map(s => render-tokyo-card(s))),
    ..if rail.len() > 0 {
      (stack(dir: ttb, spacing: 9pt * sp, ..rail.map(s => render-tokyo-card(s, compact: true))),)
    } else { () },
  )
}
