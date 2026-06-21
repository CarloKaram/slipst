#import "utils.typ": *

#let pause = if dictionary(std).at("html", default: none) == none {
  parbreak()
} else {
  metadata("slipst-pause")
}
#let up(label, offset: 0, dy: 0) = [
  #metadata((slipst-action: (up: label, offset: offset, dy: dy))) <slipst-action>
]
#let alter(num) = metadata((slipst-action: (alter: num)))
#let unnumbered = metadata((slipst-action: (screen-numbering: false)))

#let preview-mode = state("preview-mode", false)
#let slipst-counter = counter("slipst")
#let slipst-alter-counter = counter("slipst-alter")
#let slipst-video-counter = counter("slipst-video")

#let _slipst-video-marker-colors = (
  (paint: rgb("#ff00fe"), attr: "#ff00fe01"),
  (paint: rgb("#00fffe"), attr: "#00fffe01"),
  (paint: rgb("#ffff00"), attr: "#ffff0001"),
  (paint: rgb("#00ff00"), attr: "#00ff0001"),
  (paint: rgb("#ff6600"), attr: "#ff660001"),
  (paint: rgb("#0066ff"), attr: "#0066ff01"),
  (paint: rgb("#cc00ff"), attr: "#cc00ff01"),
  (paint: rgb("#00cc66"), attr: "#00cc6601"),
)

#let _video-marker(index) = {
  _slipst-video-marker-colors.at(calc.rem(index - 1, _slipst-video-marker-colors.len()))
}

#let _video-mime(src, mime) = {
  assert(type(src) == str, message: "Video source must be a string")
  if mime != auto {
    mime
  } else if src.ends-with(".mp4") {
    "video/mp4"
  } else if src.ends-with(".webm") {
    "video/webm"
  } else {
    assert(false, message: "Could not infer video MIME type. Pass mime explicitly.")
  }
}

#let _css-paint(paint, default: "transparent") = {
  if paint == none {
    default
  } else if type(paint) == str {
    paint
  } else if type(paint) == color {
    let components = paint.components()
    let alpha = components.at(3, default: 100%)
    "rgb(" + str(components.at(0)) + " " + str(components.at(1)) + " " + str(components.at(2)) + " / " + str(alpha) + ")"
  } else {
    default
  }
}

#let _css-length(value, default: "0") = {
  if value == none {
    default
  } else if type(value) == str {
    value
  } else if type(value) == length {
    "calc(" + str(value.to-absolute().cm()) + " * var(--slip-1cm))"
  } else if value == 0 {
    "0"
  } else {
    default
  }
}

#let _css-border(stroke) = {
  if stroke == none {
    "0"
  } else if type(stroke) == str {
    stroke
  } else if type(stroke) == color {
    "1px solid " + _css-paint(stroke)
  } else {
    "0"
  }
}

#let _video-box-style(box, fit) = {
  let box = if type(box) == dictionary { box } else { (:) }
  let fill = box.at("fill", default: none)
  let stroke = box.at("stroke", default: none)
  let radius = box.at("radius", default: 0pt)
  let custom = box.at("style", default: "")
  let style = (
    "--slip-video-fit: " + fit,
    "--slip-video-background: " + _css-paint(fill),
    "--slip-video-radius: " + _css-length(radius),
    "border: " + _css-border(stroke),
  ).join("; ")
  if custom == "" {
    style
  } else {
    style + "; " + custom
  }
}

#let _video-active(visible, alter-idx) = {
  if visible == none {
    true
  } else {
    _is_in_ranges(alter-idx, _parse_ranges(visible))
  }
}

#let _strip-actions(it) = {
  if type(it) != content {
    it
  } else if it.func() == metadata and type(it.value) == dictionary and it.value.at("slipst-action", default: none) != none {
    none
  } else if it.func() == sequence {
    it.children.map(_strip-actions).filter(it => it != none).join()
  } else if it.func() == styled {
    let child = _strip-actions(it.child)
    if child == none {
      none
    } else {
      styled(child, it.styles)
    }
  } else {
    it
  }
}

#let _video-overlay(video) = {
  let wrapper-attrs = (
    class: "slip-video-box",
    "data-slip-video": video.name,
    "data-slip-video-marker": video.marker,
    "data-slip-video-autoplay": if video.autoplay { "true" } else { "false" },
    style: _video-box-style(video.box, video.fit),
  )
  let video-attrs = (
    "aria-label": video.label,
    playsinline: "true",
    preload: video.preload,
  )
  if video.controls {
    video-attrs.insert("controls", "true")
  }
  if video.loop {
    video-attrs.insert("loop", "true")
  }
  if video.muted {
    video-attrs.insert("muted", "true")
  }
  if video.poster != none {
    video-attrs.insert("poster", video.poster)
  }
  html.elem(
    "div",
    attrs: wrapper-attrs,
    html.elem(
      "video",
      attrs: video-attrs,
      html.elem("source", attrs: (src: video.src, type: video.mime)),
    ),
  )
}

#let video(
  src,
  width: 100%,
  height: 3.65cm,
  fit: "contain",
  name: none,
  label: none,
  mime: auto,
  controls: false,
  autoplay: false,
  loop: false,
  muted: auto,
  preload: "auto",
  poster: none,
  box: (stroke: none, fill: none, radius: 0pt),
  visible: none,
) = context {
  let name = if name == none { src } else { name }
  let label = if label == none { name } else { label }

  if dictionary(std).at("html", default: none) != none {
    let marker-index = slipst-video-counter.get().first()
    let marker = _video-marker(marker-index)
    let alter-idx = slipst-alter-counter.get().first()
    let muted = muted == true or (muted == auto and autoplay)

    slipst-video-counter.step()
    if _video-active(visible, alter-idx) {
      [
        #metadata((
          slipst-video: (
            src: src,
            name: name,
            label: label,
            mime: _video-mime(src, mime),
            fit: fit,
            marker: marker.attr,
            controls: controls,
            autoplay: autoplay,
            loop: loop,
            muted: muted,
            preload: preload,
            poster: poster,
            box: box,
            slip: slipst-counter.get().first(),
            alter: alter-idx,
          ),
        )) <slipst-video>
      ]
    }
    rect(width: width, height: height, fill: marker.paint.transparentize(99.8%), stroke: none)
  } else {
    let box = if type(box) == dictionary { box } else { (:) }
    let fill = box.at("fill", default: none)
    let stroke = box.at("stroke", default: none)
    let radius = box.at("radius", default: 0pt)
    let pdf-fill = if type(fill) == str { none } else { fill }
    let pdf-stroke = if type(stroke) == str { none } else { stroke }
    let pdf-radius = if type(radius) == str { 0pt } else { radius }
    rect(width: width, height: height, fill: pdf-fill, stroke: pdf-stroke, radius: pdf-radius, inset: 0pt)[
      #align(center + horizon, text(fill: luma(45%), size: 8pt)[#label])
    ]
  }
}

#let uncover(ranges, cover: hide, raw: false, body) = {
  let inner = () => {
    if preview-mode.get() {
      return body
    }

    let ranges = _parse_ranges(ranges)
    let alter-idx = slipst-alter-counter.get().first()
    let should-show = _is_in_ranges(alter-idx, ranges)
    if should-show {
      body
    } else {
      cover(_strip-actions(body))
    }
  }
  if raw {
    inner()
  } else {
    context inner()
  }
}

#let only = uncover.with(cover: it => none)

#let _cut(it) = {
  let (slips, remainder) = it.children.fold((slips: (), remainder: ()), (acc, it) => {
    let (slips, remainder) = acc
    if it.func() == metadata and it.value == "slipst-pause" {
      (slips + (remainder,), (it,))
    } else {
      (slips, remainder + (it,))
    }
  })
  let slips = slips + (remainder,)
  let slips = slips.map(_strip).filter(slip => slip.len() > 0)
  slips
}

#let _metadata-action(it) = {
  if type(it) != content {
    none
  } else if it.func() == metadata and type(it.value) == dictionary {
    it.value.at("slipst-action", default: none)
  } else if it.func() == sequence {
    let children = _strip(it.children)
    if children.len() == 1 {
      _metadata-action(children.first())
    } else {
      none
    }
  } else {
    none
  }
}

#let _slip-actions(slip) = {
  slip
    .map(_metadata-action)
    .filter(it => type(it) == dictionary)
}

#let _slip-up-action(slip) = {
  _slip-actions(slip).rev().find(it => it.at("up", default: none) != none)
}

#let _rendered-actions(slip-idx, alter-idx) = {
  query(<slipst-action>)
    .filter(it => slipst-counter.at(it.location()).first() == slip-idx and slipst-alter-counter.at(it.location()).first() == alter-idx)
    .map(it => it.value.at("slipst-action", default: none))
    .filter(it => type(it) == dictionary)
}

#let _up-attrs(up) = {
  let attrs = (:)
  let anchor = up.at("up")

  let offset = up.at("offset", default: 0)
  assert(type(offset) == int, message: "Offset must be a number")

  let dy = up.at("dy", default: 0)
  assert(type(dy) == length or dy == 0, message: "dy must be a length")

  if type(anchor) == function {
    anchor = anchor()
  }
  let anchor = slipst-counter.at(anchor).first()
  attrs.insert("data-slip-up", str(anchor + offset))
  if dy != 0 {
    attrs.insert("data-slip-dy", str(dy.to-absolute().cm()))
  }
  attrs
}

#let _slip-action-marker(up) = {
  let attrs = (
    class: "slip-action",
    hidden: "true",
    "aria-hidden": "true",
  )
  for (key, value) in _up-attrs(up).pairs() {
    attrs.insert(key, value)
  }
  html.elem("span", attrs: attrs)
}

#let _slip-numbered(slip) = {
  let action = _slip-actions(slip).rev().find(it => it.at("screen-numbering", default: none) != none)
  if type(action) == dictionary {
    action.at("screen-numbering")
  } else {
    true
  }
}

#let _screen-start-indices(slips) = {
  range(slips.len()).filter(i => i == 0 or type(_slip-up-action(slips.at(i))) == dictionary)
}

#let _slip(slip, width: auto, show-fn: it => it) = context {
  let slip-idx = slipst-counter.get().first()
  let attrs = (class: "slip", data-slip: str(slip-idx))

  let actions = _slip-actions(slip)
  let up = _slip-up-action(slip)
  if not _slip-numbered(slip) {
    attrs.insert("data-screen-numbering", "false")
  }

  let alter = actions.rev().find(it => it.at("alter", default: none) != none)
  let alter-num = if type(alter) == dictionary {
    alter.at("alter", default: 1)
  } else {
    1
  }
  attrs.insert("data-slip-alter-num", str(alter-num))

  if type(up) == dictionary {
    for (key, value) in _up-attrs(up).pairs() {
      attrs.insert(key, value)
    }
  }

  for alter-idx in range(1, alter-num + 1) {
    let attrs-local = (
      "data-slip-alter-idx": str(alter-idx),
      "style": "grid-row: " + str(slip-idx) + "; grid-column: 1;",
      ..attrs,
    )
    html.elem(
      "div",
      attrs: attrs-local,
      {
        html.frame(show-fn({
          slipst-alter-counter.update(alter-idx)
          slipst-video-counter.update(1)
          block(width: width, slip.join())
        }))
        context {
          let videos = query(<slipst-video>)
            .map(it => it.value.at("slipst-video", default: none))
            .filter(it => type(it) == dictionary)
            .filter(it => it.at("slip", default: none) == slip-idx and it.at("alter", default: none) == alter-idx)
          for video in videos {
            _video-overlay(video)
          }

          let rendered-up = _rendered-actions(slip-idx, alter-idx)
            .rev()
            .find(it => it.at("up", default: none) != none)
          if type(rendered-up) == dictionary {
            _slip-action-marker(rendered-up)
          }
        }
      },
    )
  }
  slipst-counter.step()
}

#let slipst(body, width: 16cm, spacing: auto, margin: 0.5cm, handout: false, show-fn: it => it) = {
  if dictionary(std).at("html", default: none) == none {
    return context show-fn({
      set page(width: width + margin * 2, height: auto, margin: margin)
      let size = measure(body)
      preview-mode.update(true)
      body
      if not handout {
        footnote(numbering: it => hide[it])[
          #smallcaps[Note]: This is a quick preview of the content of the presentation.
          For the full experience, please export to HTML.
          (Estimated size: #(calc.ceil(size.height.cm() / width.cm() * 9 / 16)) screens.)
        ]
      }
    })
  }

  preview-mode.update(false)
  counter("slipst").update(1)

  fmap(body, it => context {
    let slips = _cut(it)
    let screen-count = _screen-start-indices(slips)
      .filter(i => _slip-numbered(slips.at(i)))
      .len()
    let first-screen-numbered = if slips.len() > 0 {
      _slip-numbered(slips.first())
    } else {
      true
    }
    let spacing = if spacing == auto {
      par.spacing
    } else {
      spacing
    }
    let variables = (
      "--slip-width": width.to-absolute().cm(),
      "--slip-spacing": spacing.to-absolute().cm(),
      "--slip-margin": margin.to-absolute().cm(),
    )
    html.html(style: variables.pairs().map(((k, v)) => k + ": " + str(v)).join("; "), {
      html.meta(charset: "utf-8")
      html.meta(name: "viewport", content: "width=device-width, initial-scale=1")
      html.head({
        html.style(read("slipst.css"))
        html.script(read("slipst.js"), type: "module")
      })
      html.body(html.main({
        html.div(
          id: "container",
          {
            for slip in slips {
              _slip(slip, width: width, show-fn: show-fn)
            }
          },
        )
        html.elem(
          "div",
          attrs: (
            id: "screen-counter",
            "aria-label": "Screen counter",
            "data-screen-count": str(screen-count),
          ),
          if first-screen-numbered and screen-count > 0 {
            [1 / #screen-count]
          },
        )
      }))
    })
  })
}
