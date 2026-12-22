// 08. Amsterdam — Split hero header + editorial two-column with bold accent rules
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

#let c = cv.content.contact
#let contacts = contact-items(c)
#let name = str-or(c, "name")
#let role = str-or(c, "role")
#let photo = render-photo(cv, size: 22mm, border: 1.5pt + accent)

#if d.headerStyle == "split" {
  grid(
    columns: if photo != none { (auto, 1fr, auto) } else { (1fr, auto) },
    column-gutter: 14pt,
    align: horizon,
    ..if photo != none { (photo,) } else { () },
    stack(
      dir: ttb,
      spacing: 3pt * sp,
      if name != "" { text(font: d.headingFont, size: base * 2.7, weight: "bold", tracking: -0.025em, fill: ink, name) },
      if role != "" { text(font: d.headingFont, size: base * 1.08, weight: "medium", fill: accent, role) },
    ),
    if contacts.len() > 0 {
      block(
        inset: (left: 10pt, y: 2pt),
        stroke: (left: 2pt + accent),
        stack(
          dir: ttb,
          spacing: 2pt,
          ..contacts.map(item => text(size: base * 0.85, fill: muted, linked(item)))
        ),
      )
    } else { [] },
  )
} else {
  render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
}

#v(11pt * sp)
#rect(width: 100%, height: 2pt, fill: accent)
#v(15pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (66%, 1fr) } else { (1fr,) },
    column-gutter: 18pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp))),
    ..if rail.len() > 0 {
      (stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: false, compact: true))),)
    } else { () },
  )
}
