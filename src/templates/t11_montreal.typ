// 11. Montreal — Vertical timeline spine with geometric milestone nodes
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

#render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
#v(16pt * sp)

// The spine is the left border of each entry, so it always follows the text.
#let render-timeline-item(title, subtitle, dates, desc, bullets) = block(
  width: 100%,
  inset: (left: 15pt, bottom: entry-gap(sp)),
  outset: (left: -4pt),
  stroke: (left: 1pt + accent.lighten(60%)),
  {
    place(dx: -14.2pt, dy: 0.28 * base, circle(radius: 3.2pt, fill: accent, stroke: 1.5pt + white))
    entry-head(
      text(font: d.headingFont, weight: "bold", size: base * 1.02, fill: ink, title),
      if dates != "" {
        box(
          inset: (x: 5pt, y: 1pt),
          radius: 2pt,
          fill: sidebar-bg,
          text(size: base * 0.84, weight: "medium", fill: muted, dates),
        )
      } else { [] },
    )
    if subtitle != "" {
      v(1.4pt)
      text(size: base * 0.93, fill: accent, weight: "medium", subtitle)
    }
    if desc != "" {
      v(4pt * sp)
      text(size: base * 0.96, fill: ink, desc)
    }
    render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
  },
)

#let render-montreal-section(sec) = {
  let kind = str-or(sec, "type")
  let title = str-or(sec, "title")
  block(width: 100%, {
    if title != "" {
      render-section-heading(title, d, accent: accent, muted: muted, ink: ink, base: base)
      v(6pt * sp)
    }
    if kind == "experience" {
      stack(
        dir: ttb,
        spacing: 0pt,
        ..arr-or(sec, "items").map(it => {
          let role = str-or(it, "role")
          let org = str-or(it, "organization")
          let loc = str-or(it, "location")
          let dates = date-range(str-or(it, "start"), str-or(it, "end"))
          let summary = str-or(it, "summary")
          let bullets = arr-or(it, "bullets")
          if role == "" and org == "" and summary == "" and bullets.len() == 0 { return none }
          render-timeline-item(
            if role != "" { role } else { org },
            if role != "" { join-nonempty((org, loc), sep: " · ") } else { loc },
            dates,
            summary,
            bullets,
          )
        }).filter(x => x != none)
      )
    } else if kind == "education" {
      stack(
        dir: ttb,
        spacing: 0pt,
        ..arr-or(sec, "items").map(it => {
          let deg = str-or(it, "degree")
          let inst = str-or(it, "institution")
          let loc = str-or(it, "location")
          let dates = date-range(str-or(it, "start"), str-or(it, "end"))
          let details = str-or(it, "details")
          let bullets = arr-or(it, "bullets")
          if deg == "" and inst == "" and details == "" and bullets.len() == 0 { return none }
          render-timeline-item(
            if deg != "" { deg } else { inst },
            if deg != "" { join-nonempty((inst, loc), sep: " · ") } else { loc },
            dates,
            details,
            bullets,
          )
        }).filter(x => x != none)
      )
    } else {
      render-section-body(sec, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true)
    }
  })
}

#let sections = visible-sections(cv)
#if d.columns == 1 {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-montreal-section(s)))
} else {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (67%, 1fr) } else { (1fr,) },
    column-gutter: 16pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-montreal-section(s))),
    ..if rail.len() > 0 {
      (stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: true, compact: true))),)
    } else { () },
  )
}
