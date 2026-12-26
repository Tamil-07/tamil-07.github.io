// The quiet line under a note's title: its stage and when it last changed.
// Set the stage at the top of a note with `stage: faint`, `rising` or `bright`.
import { h } from "preact"

const STAGES = { faint: "Faint: a first glimpse", rising: "Rising: taking shape", bright: "Bright: settled, for now" }

export const NoteLine = () => {
  const Component = ({ fileData, cfg }) => {
    if (fileData.slug === "index") return null
    const stage = String(fileData.frontmatter?.stage ?? "").toLowerCase()
    const date = fileData.dates?.modified ?? fileData.dates?.created
    const parts = []
    if (STAGES[stage]) parts.push(h("span", { class: `stage stage-${stage}` }, h("i", { "aria-hidden": "true" }), STAGES[stage]))
    if (date) {
      const text = new Date(date).toLocaleDateString(cfg.locale ?? "en-US", { day: "numeric", month: "long", year: "numeric" })
      parts.push(h("time", { datetime: new Date(date).toISOString() }, text))
    }
    return parts.length ? h("p", { class: "note-line" }, parts) : null
  }
  return Component
}
