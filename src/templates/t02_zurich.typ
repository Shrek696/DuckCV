// 02. Zurich — Swiss grid with 24% left section-label rail and hairline top rules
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
#v(16pt * sp)

#let render-zurich-row(sec) = {
  let title = str-or(sec, "title")
  block(
    width: 100%,
    inset: (top: 9pt * sp),
    stroke: (top: 0.6pt + muted.lighten(65%)),
    grid(
      columns: (24%, 1fr),
      column-gutter: 14pt,
      render-section-heading(title, d, accent: accent, muted: muted, ink: ink, base: base),
      render-section-body(sec, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp),
    ),
  )
}

#let sections = visible-sections(cv)
#if d.columns == 2 {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (65%, 1fr) } else { (1fr,) },
    column-gutter: 16pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-zurich-row(s))),
    ..if rail.len() > 0 {
      (block(
        inset: (left: 12pt),
        stroke: (left: 0.6pt + muted.lighten(65%)),
        stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, compact: true))),
      ),)
    } else { () },
  )
} else {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-zurich-row(s)))
}
