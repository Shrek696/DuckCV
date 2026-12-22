// 12. Lisbon — Expressive contemporary two-column with accent header block & pill tags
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

#let c = cv.content.contact
#let contacts = contact-items(c)
#let name = str-or(c, "name")
#let role = str-or(c, "role")
#let photo = render-photo(cv, size: 23mm, border: 2pt + white)

#if d.headerStyle == "banner" {
  block(
    width: 100%,
    inset: (x: 15pt, y: 13pt * sp),
    radius: 8pt,
    fill: accent.lighten(89%),
    stroke: (left: 4pt + accent),
    grid(
      columns: if photo != none { (auto, 1fr) } else { (1fr,) },
      column-gutter: 13pt,
      align: horizon,
      ..if photo != none { (photo,) } else { () },
      stack(
        dir: ttb,
        spacing: 4pt * sp,
        if name != "" { text(font: d.headingFont, size: base * 2.5, weight: "bold", tracking: -0.02em, fill: ink, name) },
        if role != "" { text(font: d.headingFont, size: base * 1.05, weight: "bold", fill: accent, role) },
        if contacts.len() > 0 {
          block(width: 100%, inset: (top: 2pt), {
            set par(leading: 4pt)
            for item in contacts {
              box(
                inset: (x: 6pt, y: 2pt),
                radius: 99pt,
                fill: white,
                stroke: 0.5pt + accent.lighten(55%),
                text(size: base * 0.80, fill: ink, linked(item)),
              )
              h(4pt)
            }
          })
        },
      ),
    ),
  )
} else {
  render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
}

#v(16pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (35%, 1fr) } else { (1fr,) },
    column-gutter: 16pt,
    ..if rail.len() > 0 {
      (block(
        width: 100%,
        inset: 10pt,
        radius: 6pt,
        fill: sidebar-bg,
        stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))),
      ),)
    } else { () },
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true))),
  )
}
