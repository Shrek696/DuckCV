// 06. Helsinki — Full-height tinted left sidebar (32/68)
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
#let use-sidebar = d.columns == 2

#set document(title: if doc-name != "" { doc-name } else { "Curriculum Vitae" }, author: doc-name)
#set page(
  paper: d.paper,
  margin: if use-sidebar { (y: mg, left: mg * 0.72, right: mg) } else { mg },
  background: if use-sidebar {
    place(top + left, rect(width: 34%, height: 100%, fill: sidebar-bg))
  } else { none },
)
#show: doc-style.with(d)

#let sections = visible-sections(cv)
#let c = cv.content.contact
#let contacts = contact-items(c)

#if not use-sidebar {
  render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
  v(16pt * sp)
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)))
} else {
  let (main, rail) = split-two-columns(sections)
  let photo = render-photo(cv, size: 28mm, border: 1.5pt + white)
  let name = str-or(c, "name")
  let role = str-or(c, "role")

  grid(
    columns: (31%, 1fr),
    column-gutter: 18pt,
    // Left Sidebar
    stack(
      dir: ttb,
      spacing: section-gap(sp),
      ..((
        if photo != none { align(center, photo) } else { none },
        if d.headerStyle == "centered" {
          align(center, stack(
            dir: ttb,
            spacing: 3pt,
            if name != "" { text(font: d.headingFont, size: base * 1.8, weight: "bold", fill: ink, name) },
            if role != "" { text(font: d.headingFont, size: base * 0.96, weight: "medium", fill: accent, role) },
          ))
        } else {
          stack(
            dir: ttb,
            spacing: 3pt,
            if name != "" { text(font: d.headingFont, size: base * 1.8, weight: "bold", fill: ink, name) },
            if role != "" { text(font: d.headingFont, size: base * 0.96, weight: "medium", fill: accent, role) },
          )
        },
        if contacts.len() > 0 {
          block(
            width: 100%,
            inset: (top: 9pt),
            stroke: (top: 0.6pt + accent.lighten(60%)),
            stack(
              dir: ttb,
              spacing: 3pt * sp,
              ..contacts.map(item => text(size: base * 0.85, fill: muted, linked(item)))
            ),
          )
        } else { none },
        ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))
      ).filter(x => x != none))
    ),
    // Right Main
    stack(
      dir: ttb,
      spacing: section-gap(sp),
      ..main.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp))
    ),
  )
}
