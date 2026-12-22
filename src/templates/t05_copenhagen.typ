// 05. Copenhagen — Balanced 66/34 two-column with crisp vertical divider
#import "/common.typ": *

#let cv = load-cv()
#let d = cv.design
#let base = d.fontSize * 1pt
#let sp = space-scale(d.spacing)
#let mg = margin-mm(d.margins)
#let accent = rgb(d.colors.accent)
#let ink = rgb(d.colors.text)
#let muted = rgb(d.colors.muted)
#let doc-name = str-or(cv.content.contact, "name")

#set document(title: if doc-name != "" { doc-name } else { "Curriculum Vitae" }, author: doc-name)
#set page(paper: d.paper, margin: mg)
#show: doc-style.with(d)

#render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
#v(11pt * sp)
#line(length: 100%, stroke: 0.75pt + muted.lighten(65%))
#v(14pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (65%, 1fr) } else { (1fr,) },
    column-gutter: 16pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp))),
    ..if rail.len() > 0 {
      (block(
        width: 100%,
        inset: (left: 13pt),
        stroke: (left: 0.75pt + muted.lighten(65%)),
        stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))),
      ),)
    } else { () },
  )
}
