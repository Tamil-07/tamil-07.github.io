// The end of every page: linked notes, a star chart of them, and (on the front page) recent notes.
// The chart is drawn when the site is built, so it needs no scripts and never loads blank.
import { h } from "preact"

const simple = (slug) => (slug === "index" ? "/" : slug.replace(/\/index$/, "/"))
const title = (f) => f.frontmatter?.title ?? f.slug
const when = (f) => +new Date(f.dates?.modified ?? f.dates?.created ?? 0)
const isNote = (f) => f.slug && !f.unlisted && f.slug !== "404" && !f.slug.startsWith("tags/") && (f.slug === "index" || !f.slug.endsWith("/index"))
const href = (from, to) => {
  const up = "../".repeat(from.split("/").length - 1) || "./"
  return to === "index" ? up : up + to
}

// Same notes in, same picture out: start on a spiral, then let links pull and notes push.
function layout(n, edges, named) {
  const p = Array.from({ length: n }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + 0.6
    return { x: r * Math.cos(a), y: r * Math.sin(a) }
  })
  const k = 1.1 / Math.sqrt(n)
  for (let step = 0; step < 300; step++) {
    const heat = 0.08 * (1 - step / 300)
    const f = p.map((q) => ({ x: -q.x * 0.25, y: -q.y * 0.25 }))
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, d2 = dx * dx + dy * dy + 1e-4
        const s = (k * k) / d2
        f[i].x += dx * s; f[i].y += dy * s; f[j].x -= dx * s; f[j].y -= dy * s
      }
    for (const [i, j] of edges) {
      const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, s = Math.hypot(dx, dy) / k
      f[i].x -= dx * s; f[i].y -= dy * s; f[j].x += dx * s; f[j].y += dy * s
    }
    p.forEach((q, i) => {
      const len = Math.hypot(f[i].x, f[i].y) || 1, m = Math.min(len, heat)
      q.x += (f[i].x / len) * m; q.y += (f[i].y / len) * m
    })
  }
  const fit = (key, lo, hi) => {
    const v = p.map((q) => q[key]), a = Math.min(...v), b = Math.max(...v)
    return p.map((q) => (b - a < 1e-6 ? (lo + hi) / 2 : lo + ((q[key] - a) / (b - a)) * (hi - lo)))
  }
  const xs = fit("x", n < 4 ? 26 : 14, n < 4 ? 74 : 86), ys = fit("y", n < 4 ? 30 : 10, n < 4 ? 62 : 84)
  // Keep named notes far enough apart that their labels don't touch on a phone
  const gapX = 34, gapY = n < 4 ? 26 : n < 11 ? 14.5 : 12
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  for (let step = 0; step < 400; step++) {
    let moved = false
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        if (!named.has(i) || !named.has(j)) continue
        const dx = xs[i] - xs[j], dy = ys[i] - ys[j], ox = gapX - Math.abs(dx), oy = gapY - Math.abs(dy)
        if (ox <= 0.01 || oy <= 0.01) continue
        moved = true
        const [v, d, o, lo, hi] = ox / gapX < oy / gapY ? [xs, dx, ox, 14, 86] : [ys, dy, oy, 4, 86]
        const m = (d < 0 ? -1 : 1) * (o / 2 + 0.01)
        v[i] = clamp(v[i] + m, lo, hi); v[j] = clamp(v[j] - m, lo, hi)
      }
    if (!moved) break
  }
  return xs.map((x, i) => ({ x: +x.toFixed(2), y: +ys[i].toFixed(2) }))
}

export const StarMap = () => {
  const Component = ({ fileData, allFiles }) => {
    const here = fileData.slug, home = here === "index"
    const notes = allFiles.filter(isNote).sort((a, b) => (a.slug < b.slug ? -1 : 1))
    const at = new Map(notes.map((f, i) => [simple(f.slug), i]))
    const seen = new Set(), edges = []
    notes.forEach((f, i) => (f.links ?? []).forEach((l) => {
      const j = at.get(l), key = [Math.min(i, j), Math.max(i, j)].join()
      if (j === undefined || j === i || seen.has(key)) return
      seen.add(key); edges.push([i, j])
    }))
    const me = at.get(simple(here))
    if (me === undefined) return null
    const near = new Set(edges.filter((e) => e.includes(me)).map(([a, b]) => (a === me ? b : a)))
    const others = notes.filter((f, i) => near.has(i) && f.slug !== "index")
    const degree = notes.map((_, i) => edges.filter((e) => e.includes(i)).length)
    const named = new Set(notes.map((_, i) => i).sort((a, b) => degree[b] - degree[a]).slice(0, 12))
    const pos = layout(notes.length, edges, named)
    const size = notes.length < 4 ? "few" : notes.length < 11 ? "some" : "many"

    const chart = notes.length < 2 ? null : h("nav", { class: `star-map ${size}`, "aria-label": "Map of notes" },
      h("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" },
        edges.map(([a, b]) => h("line", { x1: pos[a].x, y1: pos[a].y, x2: pos[b].x, y2: pos[b].y, class: a === me || b === me ? "near" : "" }))),
      notes.map((f, i) => {
        const stage = String(f.frontmatter?.stage ?? "").toLowerCase()
        const cls = ["star", i === me && "here", near.has(i) && "near", (named.has(i) || i === me || near.has(i)) && "named", ["faint", "rising", "bright"].includes(stage) && `stage-${stage}`]
        return h("a", { href: href(here, f.slug), class: cls.filter(Boolean).join(" "), style: `left:${pos[i].x}%;top:${pos[i].y}%`, "aria-current": i === me ? "page" : undefined },
          h("i", { style: `--s:${Math.min(8 + degree[i] * 1.5, 16)}px` }), h("span", null, title(f)))
      }))

    const list = (files) => h("ul", null, files.map((f) => h("li", null, h("a", { href: href(here, f.slug), class: "internal" }, title(f)))))
    const recent = notes.filter((f) => f.slug !== "index").sort((a, b) => when(b) - when(a)).slice(0, 6)
    return h("div", { class: "after-note" },
      !home && others.length > 0 && h("section", null, h("h2", null, "This connects to"), list(others)),
      chart,
      home && recent.length > 0 && h("section", null, h("h2", null, "Recent notes"), list(recent)))
  }
  return Component
}
