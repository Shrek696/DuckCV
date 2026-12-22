// 01. Stockholm — Classic Nordic single-column with left date gutter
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

#let render-stockholm-section(sec) = {
  let kind = str-or(sec, "type")
  let title = str-or(sec, "title")
  block(width: 100%, {
    if title != "" {
      render-section-heading(title, d, accent: accent, muted: muted, ink: ink, base: base)
      v(6pt * sp)
    }
    if kind == "experience" or kind == "education" {
      let items = arr-or(sec, "items")
      stack(
        dir: ttb,
        spacing: entry-gap(sp),
        ..items.map(it => {
          let dates = date-range(str-or(it, "start"), str-or(it, "end"))
          let loc = str-or(it, "location")
          let primary = if kind == "experience" { str-or(it, "role") } else { str-or(it, "degree") }
          let secondary = if kind == "experience" { str-or(it, "organization") } else { str-or(it, "institution") }
          let desc = if kind == "experience" { str-or(it, "summary") } else { str-or(it, "details") }
          let bullets = arr-or(it, "bullets")
          if primary == "" and secondary == "" and desc == "" and bullets.len() == 0 { return none }
          grid(
            columns: (22%, 1fr),
            column-gutter: 10pt,
            stack(
              dir: ttb,
              spacing: 1.5pt,
              if dates != "" { text(size: base * 0.86, weight: "medium", fill: muted, dates) },
              if loc != "" { text(size: base * 0.82, fill: muted.lighten(15%), loc) },
            ),
            block(width: 100%, {
              text(font: d.headingFont, weight: "bold", size: base * 1.03, fill: ink, if primary != "" { primary } else { secondary })
              if primary != "" and secondary != "" {
                v(1.4pt)
                text(size: base * 0.93, fill: accent, weight: "medium", secondary)
              }
              if desc != "" {
                v(4pt * sp)
                text(size: base * 0.96, fill: ink, desc)
              }
              render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
            }),
          )
        }).filter(x => x != none)
      )
    } else {
      render-section-body(sec, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
    }
  })
}

#render-header(cv, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp)
#v(9pt * sp)
#line(length: 100%, stroke: 0.75pt + accent.lighten(65%))
#v(13pt * sp)

#let sections = visible-sections(cv)
#if d.columns == 2 {
  let (main, rail) = split-two-columns(sections)
  grid(
    columns: if rail.len() > 0 { (68%, 1fr) } else { (1fr,) },
    column-gutter: 16pt,
    stack(dir: ttb, spacing: section-gap(sp), ..main.map(s => render-stockholm-section(s))),
    ..if rail.len() > 0 {
      (stack(dir: ttb, spacing: section-gap(sp), ..rail.map(s => render-full-section(s, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, compact: true))),)
    } else { () },
  )
} else {
  stack(dir: ttb, spacing: section-gap(sp), ..sections.map(s => render-stockholm-section(s)))
}
