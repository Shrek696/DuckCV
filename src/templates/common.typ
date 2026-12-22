// Shared data-only helpers for all 12 DuckCV templates.
// All user values arrive exclusively via json("/cv.json") as plain strings/arrays.

#let load-cv() = json("/cv.json")

#let str-or(dict, key, default: "") = {
  if type(dict) == dictionary and key in dict and type(dict.at(key)) == str {
    dict.at(key).trim()
  } else {
    default
  }
}

#let arr-or(dict, key) = {
  if type(dict) == dictionary and key in dict and type(dict.at(key)) == array {
    dict.at(key)
  } else {
    ()
  }
}

#let margin-mm(m) = {
  if m == "compact" { 12mm }
  else if m == "generous" { 22mm }
  else { 17mm }
}

#let space-scale(s) = {
  if s == "tight" { 0.78 }
  else if s == "airy" { 1.28 }
  else { 1.0 }
}

// Every line gets the same box in every font, so all gaps below are exact.
#let doc-style(d, body) = {
  let leading = if d.spacing == "tight" { 0.24em } else if d.spacing == "airy" { 0.44em } else { 0.33em }
  set text(
    font: d.bodyFont,
    size: d.fontSize * 1pt,
    fill: rgb(d.colors.text),
    lang: d.lang,
    top-edge: 0.8em,
    bottom-edge: -0.22em,
  )
  set par(leading: leading, spacing: 0pt, justify: false)
  set block(spacing: 0pt)
  body
}

// Gap between two sections, and between two entries in one section.
#let section-gap(sp) = 15pt * sp
#let entry-gap(sp) = 9pt * sp

// Only web and mail addresses become clickable. The visible text never changes.
#let linked(value) = {
  let v = value.trim()
  if v.contains(regex("\\s")) { return v }
  if v.starts-with("https://") or v.starts-with("http://") { link(v, v) }
  else if v.match(regex("^[^@/]+@[^@/]+\\.[^@/]+$")) != none { link("mailto:" + v, v) }
  else if v.match(regex("^[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}(/.*)?$")) != none { link("https://" + v, v) }
  else { v }
}

// Short items stay in one piece. Long ones may wrap, so they never leave the page.
#let contact-flow(items) = {
  set par(leading: 2.5pt)
  for (i, item) in items.enumerate() {
    let last = i == items.len() - 1
    if item.len() <= 46 { box(linked(item)) } else { linked(item) }
    if not last { " " + h(9pt, weak: true) }
  }
}

// Title left, date right. Sticks to the text below it at a page break.
#let entry-head(title, side) = block(width: 100%, sticky: true, grid(
  columns: (1fr, auto),
  column-gutter: 10pt,
  title,
  side,
))

#let date-range(start, end) = {
  let a = start.trim()
  let b = end.trim()
  if a != "" and b != "" { a + " – " + b }
  else if a != "" { a }
  else { b }
}

#let join-nonempty(parts, sep: "  ·  ") = {
  let clean = parts.filter(p => type(p) == str and p.trim() != "").map(p => p.trim())
  clean.join(sep)
}

#let contact-items(contact) = {
  let out = ()
  for k in ("email", "phone", "location", "website", "linkedin", "github") {
    let v = str-or(contact, k)
    if v != "" {
      out.push(v)
    }
  }
  out
}

#let section-has-content(sec) = {
  if not sec.at("visible", default: true) { return false }
  let kind = str-or(sec, "type")
  if kind == "profile" {
    str-or(sec, "text") != ""
  } else if kind == "skills" {
    let groups = arr-or(sec, "groups")
    groups.any(g => {
      let label = str-or(g, "label")
      let items = arr-or(g, "items").filter(x => type(x) == str and x.trim() != "")
      label != "" or items.len() > 0
    })
  } else if kind == "experience" {
    arr-or(sec, "items").any(it => {
      str-or(it, "role") != "" or str-or(it, "organization") != "" or str-or(it, "summary") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    })
  } else if kind == "education" {
    arr-or(sec, "items").any(it => {
      str-or(it, "degree") != "" or str-or(it, "institution") != "" or str-or(it, "details") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    })
  } else if kind == "languages" {
    arr-or(sec, "items").any(it => str-or(it, "name") != "")
  } else if kind == "projects" {
    arr-or(sec, "items").any(it => str-or(it, "name") != "" or str-or(it, "summary") != "")
  } else if kind == "links" {
    arr-or(sec, "items").any(it => str-or(it, "label") != "" or str-or(it, "url") != "")
  } else {
    arr-or(sec, "items").any(it => {
      str-or(it, "heading") != "" or str-or(it, "subheading") != "" or str-or(it, "details") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    }) or str-or(sec, "text") != ""
  }
}

#let visible-sections(cv) = {
  arr-or(cv.content, "sections").filter(s => section-has-content(s))
}

#let is-rail-kind(kind) = {
  kind == "skills" or kind == "languages" or kind == "links"
}

#let render-photo(cv, size: 22mm, border: none) = {
  let shape = str-or(cv.design, "photoShape", default: "circle")
  let path = str-or(cv, "photoPath")
  if path == "" or shape == "none" {
    none
  } else {
    let rad = if shape == "circle" { 50% } else if shape == "rounded" { 5pt } else { 0pt }
    box(
      width: size,
      height: size,
      radius: rad,
      clip: true,
      stroke: border,
      image(path, width: size, height: size, fit: "cover"),
    )
  }
}

#let render-section-heading(title, d, accent: none, muted: none, ink: none, uppercase-title: true, base: 10pt) = {
  let style = str-or(d, "sectionStyle", default: "line")
  let label-text = if uppercase-title { upper(title) } else { title }
  let heading-font = d.headingFont
  let sz = base * 0.92
  let title-el = text(
    font: heading-font,
    size: sz,
    weight: "bold",
    tracking: if uppercase-title { 0.08em } else { 0pt },
    fill: accent,
    label-text,
  )

  if style == "bar" {
    block(
      breakable: false,
      sticky: true,
      inset: (left: 6pt, y: 1pt),
      stroke: (left: 2.4pt + accent),
      title-el,
    )
  } else if style == "pill" {
    block(
      breakable: false,
      sticky: true,
      inset: (x: 7pt, y: 2.5pt),
      radius: 99pt,
      fill: accent.lighten(88%),
      text(font: heading-font, size: sz * 0.95, weight: "bold", tracking: 0.06em, fill: accent, label-text),
    )
  } else if style == "boxed" {
    block(
      breakable: false,
      sticky: true,
      width: 100%,
      inset: (x: 6pt, y: 3pt),
      radius: 2pt,
      stroke: 0.6pt + accent.lighten(55%),
      fill: accent.lighten(95%),
      title-el,
    )
  } else if style == "minimal" {
    block(breakable: false, sticky: true, title-el)
  } else {
    // "line"
    block(
      breakable: false,
      sticky: true,
      width: 100%,
      inset: (bottom: 3pt),
      stroke: (bottom: 0.75pt + accent.lighten(60%)),
      title-el,
    )
  }
}

#let render-bullets(bullets, ink: black, accent: blue, base: 10pt, sp: 1.0) = {
  let clean = bullets.filter(b => type(b) == str and b.trim() != "").map(b => b.trim())
  if clean.len() == 0 { return none }
  v(3pt * sp)
  stack(
    dir: ttb,
    spacing: 2.4pt * sp,
    ..clean.map(b => grid(
      columns: (8pt, 1fr),
      column-gutter: 2pt,
      text(fill: accent, weight: "bold", size: base * 0.96, "•"),
      text(fill: ink, size: base * 0.96, b),
    ))
  )
}

#let render-skill-chips(items, accent: blue, ink: black, base: 10pt, filled: true, mono: false, font: "Inter") = {
  let clean = items.filter(x => type(x) == str and x.trim() != "").map(x => x.trim())
  if clean.len() == 0 { return none }
  block(width: 100%, {
    set par(leading: 3.5pt)
    for item in clean {
      box(
        inset: (x: 5.5pt, y: 1.6pt),
        radius: if mono { 2pt } else { 3.5pt },
        fill: if filled { accent.lighten(90%) } else { none },
        stroke: 0.5pt + accent.lighten(55%),
        text(
          font: font,
          size: base * 0.84,
          fill: if filled { ink } else { accent },
          item,
        ),
      )
      h(3.5pt)
    }
  })
}

#let render-header(cv, d, accent: blue, ink: black, muted: gray, base: 10pt, sp: 1.0, photo-size: 22mm, dark-banner: false) = {
  let c = cv.content.contact
  let name = str-or(c, "name")
  let role = str-or(c, "role")
  let contacts = contact-items(c)
  let style = str-or(d, "headerStyle", default: "left")
  let photo = render-photo(
    cv,
    size: photo-size,
    border: if dark-banner { 1.5pt + white } else { 0.8pt + accent.lighten(60%) },
  )

  let name-el = if name != "" {
    text(
      font: d.headingFont,
      size: base * 2.6,
      weight: "bold",
      tracking: -0.02em,
      fill: if dark-banner or style == "banner" { white } else { ink },
      name,
    )
  } else { none }

  let role-el = if role != "" {
    text(
      font: d.headingFont,
      size: base * 1.12,
      weight: "medium",
      fill: if dark-banner or style == "banner" { white.darken(10%) } else { accent },
      role,
    )
  } else { none }

  let contact-line = if contacts.len() > 0 {
    text(
      size: base * 0.88,
      fill: if dark-banner or style == "banner" { white.darken(12%) } else { muted },
      contact-flow(contacts),
    )
  } else { none }

  if style == "banner" or dark-banner {
    block(
      width: 100%,
      inset: (x: 14pt, y: 13pt * sp),
      radius: 4pt,
      fill: accent,
      grid(
        columns: if photo != none { (1fr, auto) } else { (1fr,) },
        column-gutter: 12pt,
        align: horizon,
        stack(
          dir: ttb,
          spacing: 4pt * sp,
          ..((name-el, role-el, if contact-line != none { v(1.5pt) + contact-line } else { none }).filter(x => x != none))
        ),
        ..if photo != none { (photo,) } else { () },
      ),
    )
  } else if style == "centered" {
    align(center, stack(
      dir: ttb,
      spacing: 4pt * sp,
      ..((photo, name-el, role-el, contact-line).filter(x => x != none))
    ))
  } else if style == "split" {
    let right-contacts = if contacts.len() > 0 {
      stack(
        dir: ttb,
        spacing: 1pt,
        ..contacts.map(item => align(right, text(size: base * 0.86, fill: muted, linked(item))))
      )
    } else { none }

    grid(
      columns: if photo != none { (auto, 1fr, auto) } else { (1fr, auto) },
      column-gutter: 12pt,
      align: horizon,
      ..if photo != none { (photo,) } else { () },
      stack(
        dir: ttb,
        spacing: 4pt * sp,
        ..((name-el, role-el).filter(x => x != none))
      ),
      if right-contacts != none { right-contacts } else { [] },
    )
  } else {
    // "left"
    grid(
      columns: if photo != none { (1fr, auto) } else { (1fr,) },
      column-gutter: 12pt,
      align: horizon,
      stack(
        dir: ttb,
        spacing: 4pt * sp,
        ..((name-el, role-el, if contact-line != none { v(1pt) + contact-line } else { none }).filter(x => x != none))
      ),
      ..if photo != none { (photo,) } else { () },
    )
  }
}

#let render-section-body(sec, d, accent: blue, ink: black, muted: gray, base: 10pt, sp: 1.0, chips: false, compact: false) = {
  let kind = str-or(sec, "type")
  if kind == "profile" {
    let txt = str-or(sec, "text")
    if txt != "" {
      text(size: base, fill: ink, txt)
    }
  } else if kind == "experience" {
    let items = arr-or(sec, "items").filter(it =>
      str-or(it, "role") != "" or str-or(it, "organization") != "" or str-or(it, "summary") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    )
    stack(
      dir: ttb,
      spacing: entry-gap(sp),
      ..items.map(it => {
        let role = str-or(it, "role")
        let org = str-or(it, "organization")
        let loc = str-or(it, "location")
        let dates = date-range(str-or(it, "start"), str-or(it, "end"))
        let summary = str-or(it, "summary")
        let bullets = arr-or(it, "bullets")
        let meta = join-nonempty((org, loc), sep: " · ")

        block(width: 100%, {
          entry-head(
            text(font: d.headingFont, weight: "bold", size: base * 1.03, fill: ink, if role != "" { role } else { org }),
            if dates != "" { text(size: base * 0.88, fill: muted, dates) } else { [] },
            )
          if role != "" and meta != "" {
            v(1.4pt)
            text(size: base * 0.93, fill: accent, weight: "medium", meta)
          } else if role == "" and loc != "" {
            v(1.4pt)
            text(size: base * 0.9, fill: muted, loc)
          }
          if summary != "" {
            v(4pt * sp)
            text(size: base * 0.96, fill: ink, summary)
          }
          render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
        })
      })
    )
  } else if kind == "education" {
    let items = arr-or(sec, "items").filter(it =>
      str-or(it, "degree") != "" or str-or(it, "institution") != "" or str-or(it, "details") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    )
    stack(
      dir: ttb,
      spacing: entry-gap(sp),
      ..items.map(it => {
        let deg = str-or(it, "degree")
        let inst = str-or(it, "institution")
        let loc = str-or(it, "location")
        let dates = date-range(str-or(it, "start"), str-or(it, "end"))
        let details = str-or(it, "details")
        let bullets = arr-or(it, "bullets")
        let meta = join-nonempty((inst, loc), sep: " · ")

        block(width: 100%, {
          entry-head(
            text(font: d.headingFont, weight: "bold", size: base * 1.02, fill: ink, if deg != "" { deg } else { inst }),
            if dates != "" { text(size: base * 0.88, fill: muted, dates) } else { [] },
            )
          if deg != "" and meta != "" {
            v(1.4pt)
            text(size: base * 0.93, fill: muted, meta)
          }
          if details != "" {
            v(3pt * sp)
            text(size: base * 0.95, fill: ink, details)
          }
          render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
        })
      })
    )
  } else if kind == "skills" {
    let groups = arr-or(sec, "groups").filter(g =>
      str-or(g, "label") != "" or arr-or(g, "items").any(x => type(x) == str and x.trim() != "")
    )
    stack(
      dir: ttb,
      spacing: 6pt * sp,
      ..groups.map(g => {
        let label = str-or(g, "label")
        let items = arr-or(g, "items").filter(x => type(x) == str and x.trim() != "").map(x => x.trim())
        if chips {
          block(width: 100%, {
            if label != "" {
              text(font: d.headingFont, weight: "bold", size: base * 0.9, fill: muted, label)
              v(3pt)
            }
            render-skill-chips(items, accent: accent, ink: ink, base: base, font: d.bodyFont)
          })
        } else {
          block(width: 100%, {
            if label != "" {
              text(font: d.headingFont, weight: "bold", size: base * 0.95, fill: ink, label + ": ")
            }
            text(size: base * 0.95, fill: ink, items.join(", "))
          })
        }
      })
    )
  } else if kind == "languages" {
    let items = arr-or(sec, "items").filter(it => str-or(it, "name") != "")
    if not compact {
      // Wide columns: all languages in one line, so name and level stay together.
      for it in items {
        let lv = str-or(it, "level")
        box({
          text(weight: "bold", size: base * 0.95, fill: ink, str-or(it, "name"))
          if lv != "" { text(size: base * 0.92, fill: muted, " " + lv) }
        })
        " " + h(18pt, weak: true)
      }
      return
    }
    stack(
      dir: ttb,
      spacing: 3pt * sp,
      ..items.map(it => {
        let nm = str-or(it, "name")
        let lv = str-or(it, "level")
        grid(
          columns: (1fr, auto),
          column-gutter: 6pt,
          text(weight: "medium", size: base * 0.95, fill: ink, nm),
          if lv != "" { text(size: base * 0.88, fill: muted, lv) } else { [] },
        )
      })
    )
  } else if kind == "projects" {
    let items = arr-or(sec, "items").filter(it => str-or(it, "name") != "" or str-or(it, "summary") != "")
    stack(
      dir: ttb,
      spacing: entry-gap(sp),
      ..items.map(it => {
        let nm = str-or(it, "name")
        let role = str-or(it, "role")
        let dt = str-or(it, "date")
        let url = str-or(it, "url")
        let summary = str-or(it, "summary")
        let bullets = arr-or(it, "bullets")
        let right = join-nonempty((role, dt), sep: " · ")

        block(width: 100%, {
          entry-head(
            text(font: d.headingFont, weight: "bold", size: base * 1.0, fill: ink, nm),
            if right != "" { text(size: base * 0.88, fill: muted, right) } else { [] },
            )
          if url != "" {
            v(1.2pt)
            text(size: base * 0.88, fill: accent, linked(url))
          }
          if summary != "" {
            v(3pt * sp)
            text(size: base * 0.95, fill: ink, summary)
          }
          render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
        })
      })
    )
  } else if kind == "links" {
    let items = arr-or(sec, "items").filter(it => str-or(it, "label") != "" or str-or(it, "url") != "")
    stack(
      dir: ttb,
      spacing: 3pt * sp,
      ..items.map(it => {
        let label = str-or(it, "label")
        let url = str-or(it, "url")
        block(width: 100%, {
          if label != "" {
            text(weight: "medium", size: base * 0.92, fill: ink, label)
            if url != "" { if compact { linebreak() } else { text(fill: muted, " — ") } }
          }
          if url != "" {
            text(size: base * 0.88, fill: accent, linked(url))
          }
        })
      })
    )
  } else {
    // Custom section
    let txt = str-or(sec, "text")
    let items = arr-or(sec, "items").filter(it =>
      str-or(it, "heading") != "" or str-or(it, "subheading") != "" or str-or(it, "details") != "" or arr-or(it, "bullets").any(b => type(b) == str and b.trim() != "")
    )
    if txt != "" {
      text(size: base, fill: ink, txt)
      if items.len() > 0 { v(6pt * sp) }
    }
    if items.len() > 0 {
      stack(
        dir: ttb,
        spacing: entry-gap(sp),
        ..items.map(it => {
          let hd = str-or(it, "heading")
          let sub = str-or(it, "subheading")
          let dt = str-or(it, "date")
          let det = str-or(it, "details")
          let bullets = arr-or(it, "bullets")
          block(width: 100%, {
            entry-head(
              text(font: d.headingFont, weight: "bold", size: base * 1.0, fill: ink, hd),
              if dt != "" { text(size: base * 0.88, fill: muted, dt) } else { [] },
              )
            if sub != "" {
              v(1.2pt)
              text(size: base * 0.92, fill: accent, sub)
            }
            if det != "" {
              v(3pt * sp)
              text(size: base * 0.95, fill: ink, det)
            }
            render-bullets(bullets, ink: ink, accent: accent, base: base, sp: sp)
          })
        })
      )
    }
  }
}

#let render-full-section(sec, d, accent: blue, ink: black, muted: gray, base: 10pt, sp: 1.0, chips: false, compact: false, uppercase-title: true) = {
  let title = str-or(sec, "title")
  block(width: 100%, {
    if title != "" {
      render-section-heading(title, d, accent: accent, muted: muted, ink: ink, uppercase-title: uppercase-title, base: base)
      v(6pt * sp)
    }
    render-section-body(sec, d, accent: accent, ink: ink, muted: muted, base: base, sp: sp, chips: chips, compact: compact)
  })
}

#let split-two-columns(sections) = {
  let main = sections.filter(s => not is-rail-kind(str-or(s, "type")))
  let rail = sections.filter(s => is-rail-kind(str-or(s, "type")))
  if rail.len() == 0 and main.len() > 2 {
    let split = calc.ceil(main.len() * 0.65)
    (main.slice(0, split), main.slice(split))
  } else {
    (main, rail)
  }
}
