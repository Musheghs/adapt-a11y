import { icon } from "./icons.js";

let counter = 0;
export const uid = (prefix) => `${prefix}-${++counter}`;

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const attrs = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`))
    .join(" ");

export function segmented({ key, options, labelledBy, label, nameAttr, navKind }) {
  const name = nameAttr || uid("segmented");
  return `<div ${attrs({ class: "segmented", role: "radiogroup", "aria-labelledby": labelledBy, "aria-label": labelledBy ? undefined : label, "data-style": `--option-count:${options.length}` })}>
    <span class="segmented-thumb" aria-hidden="true"></span>
    ${options
      .map(
        (o) =>
          `<label class="segmented-option"><input ${attrs({ type: "radio", name, value: String(o.value), "data-key": key, "data-nav-kind": navKind })}><span>${esc(o.label)}</span></label>`,
      )
      .join("")}
  </div>`;
}

export function chips({ key, options, labelledBy }) {
  const name = uid("chip");
  return `<div class="chips" role="radiogroup" aria-labelledby="${labelledBy}">
    ${options
      .map(
        (o) =>
          `<label class="chip"><input type="radio" name="${name}" value="${esc(o.value)}" data-key="${key}"><span>${esc(o.label)}</span></label>`,
      )
      .join("")}
  </div>`;
}

export function pictures({ key, options, labelledBy, label, cols }) {
  const name = uid("pic");
  return `<div class="pictures" role="radiogroup" ${labelledBy ? `aria-labelledby="${labelledBy}"` : `aria-label="${esc(label)}"`} data-style="--columns:${cols || options.length}">
    ${options
      .map(
        (o) => `<label class="picture">
          <input type="radio" name="${name}" value="${esc(o.value)}" data-key="${key}">
          <span class="picture-thumb" ${o.thumbStyle ? `data-style="${esc(o.thumbStyle)}"` : ""} aria-hidden="true">${o.thumb || ""}</span>
          <span class="picture-label">${esc(o.label)}</span>
        </label>`,
      )
      .join("")}
  </div>`;
}

export function slider({ key, labelledBy, label, min, max, step, steps, minIcon = "", maxIcon = "", format = "", hue = false }) {
  const range = steps ? { min: 0, max: steps.length - 1, step: 1, "data-steps": steps.join(",") } : { min, max, step };
  return `<span class="slider-wrap">
    <span class="slider-end" aria-hidden="true">${minIcon}</span>
    <input ${attrs({
      type: "range",
      class: `slider${hue ? " slider--hue" : ""}`,
      "data-key": key,
      "data-format": format,
      "aria-labelledby": labelledBy,
      "aria-label": labelledBy ? undefined : label,
      ...range,
    })}>
    <span class="slider-end" aria-hidden="true">${maxIcon}</span>
  </span>`;
}

export function swatches({ key, labelledBy, options }) {
  const name = uid("sw");
  return `<span class="swatches" role="radiogroup" aria-labelledby="${labelledBy}">
    ${options
      .map(
        (o) => `<label class="swatch" data-style="--swatch-color: ${o.color}; --swatch-ring: ${o.ring || "transparent"}; --swatch-dot: ${o.dot || "#fff"}">
          <input type="radio" name="${name}" value="${esc(o.value)}" data-key="${key}" aria-label="${esc(o.label)}">
          <span class="swatch-dot"></span>
        </label>`,
      )
      .join("")}
  </span>`;
}

export function select({ key, labelledBy, options, cls = "" }) {
  return `<span class="select-wrap ${cls}">
    <select class="select" data-key="${key}" aria-labelledby="${labelledBy}">
      ${options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}
    </select>${icon("chevron-down", { size: 16, cls: "icon select-chevron" })}
  </span>`;
}

export function pill({ action, label, tone = "secondary", iconName, text, showIf, cls = "" }) {
  return `<button ${attrs({ type: "button", class: `button${tone === "primary" ? " button--primary" : ""} ${cls}`.trim(), "data-action": action, "data-if": showIf })}>
    ${iconName ? icon(iconName, { size: 14 }) : ""}<span ${attrs({ "data-text": text })}>${esc(label)}</span>
  </button>`;
}
