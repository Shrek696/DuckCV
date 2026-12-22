// 07. Oslo — Executive top banner + asymmetric two-column layout with tinted sidebar card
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

#render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, dark-banner: d.headerStyle == "banner" or d.headerStyle == "left")
#v(16pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (64%, 1fr) } else { (1fr,) },
    column-gutter: 14pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp))),
    ..if rail.len() > 0 {
      (block(
        width: 100%,
        inset: 10pt,
        radius: 4pt,
        fill: sidebar-bg,
        stroke: 0.5pt + accent.lighten(75%),
        stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))),
      ),)
    } else { () },
  )
}
