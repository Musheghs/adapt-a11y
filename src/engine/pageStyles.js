
import { spring } from "./spring.js";

export const HOST_TAG = "adapt-widget";
export function ours(el) {
  for (let n = el; n; n = n.getRootNode?.().host) if (n.closest?.(HOST_TAG)) return true;
  return false;
}
const ZOOM_EASE = spring(9, 640);

const html = (attr, value) =>
  value === undefined ? `html[data-adapt-${attr}]` : `html[data-adapt-${attr}="${value}"]`;

export const IGNORE = "[data-adapt-ignore]";
export const NAMESPACES = "@namespace svg url(http://www.w3.org/2000/svg);\n@namespace math url(http://www.w3.org/1998/Math/MathML);\n";

function selectors(fast, ignore) {
  const svg = fast ? ["svg|*"] : ["svg", "svg *"];
  const math = fast ? ["math|*"] : ["math", "math *"];
  return {
    ALL: ignore ? `body *:not(${HOST_TAG}, ${IGNORE}, ${IGNORE} *)` : `body *:not(${HOST_TAG})`,
    KEEP_FONT: [
      "i", "code", "code *", "pre", "pre *", "kbd", "samp", "var", "tt",
      ...svg, ...math,
      '[aria-hidden="true"]', '[aria-hidden="true"] *',
      '[class*="icon" i]', '[class*="fa-"]', '[class^="fa "]', ".fa", ".fas", ".far", ".fab",
      '[class*="material-icons"]', '[class*="material-symbols"]', '[class*="glyph" i]', "[data-icon]",
      HOST_TAG,
      ...(ignore ? [IGNORE, `${IGNORE} *`] : []),
    ].join(", "),
    MEDIA: ["img", "picture", "video", "canvas", "iframe", "object", "embed", ...svg].join(", "),
    MEDIA_TOP: `img:not(picture img), picture, video, canvas, iframe, object, embed, [role="img"]:not(${svg.join(", ")})`,
  };
}


const INTERACTIVE =
  'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], label, select, summary, input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"], input[type="reset"], input[type="file"], input[type="range"], input[type="color"]';
const TEXT_ENTRY =
  'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="password"], input[type="number"], textarea, [contenteditable=""], [contenteditable="true"]';

export const INVERT = "invert(1) hue-rotate(180deg)";

export const CONTRAST_THEMES = {
  soft: { scheme: "dark", bg: "#17181b", fg: "#dcdde0", muted: "#a6a8ae", link: "#8ab4f8", border: "#6b6e75" },
  dark: { scheme: "dark", bg: "#000000", fg: "#ffffff", muted: "#c7c7cc", link: "#ffd60a", border: "#98989d" },
  light: { scheme: "light", bg: "#ffffff", fg: "#000000", muted: "#3a3a3c", link: "#0040dd", border: "#636366" },
  yellow: { scheme: "dark", bg: "#000000", fg: "#ffd60a", muted: "#ffe57a", link: "#70d7ff", border: "#ffd60a" },
  cream: { scheme: "light", bg: "#fbf3e2", fg: "#2b2118", muted: "#4e4033", link: "#0a4ab0", border: "#7b6a57" },
};

export const FOCUS_COLORS = {
  yellow: ["#ffd60a", "#000000"],
  blue: ["#0a84ff", "#ffffff"],
  pink: ["#ff375f", "#ffffff"],
  green: ["#30d158", "#000000"],
  orange: ["#ff9f0a", "#000000"],
};

export const HIGHLIGHT_COLORS = {
  yellow: "#ffd60a",
  green: "#7ee8a1",
  blue: "#8fd3ff",
  pink: "#ffa3bd",
  purple: "#d7b5ff",
};

export const CAPTION_STYLES = {
  boxed: { fg: "#ffffff", bg: "rgb(0 0 0 / 0.85)", shadow: "none" },
  yellow: { fg: "#ffd60a", bg: "rgb(0 0 0 / 0.9)", shadow: "none" },
  outline: { fg: "#ffffff", bg: "transparent", shadow: "0 0 2px #000, 0 0 2px #000, 0 0 3px #000, 0 0 4px #000" },
  light: { fg: "#000000", bg: "rgb(255 255 255 / 0.92)", shadow: "none" },
};

export const CURSOR_COLORS = {
  black: ["#000000", "#ffffff"],
  white: ["#ffffff", "#000000"],
  blue: ["#0a84ff", "#ffffff"],
  red: ["#ff3b30", "#ffffff"],
  green: ["#34c759", "#000000"],
  purple: ["#af52de", "#ffffff"],
};

function cursorUrl(svg, x, y, fallback) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, ${fallback}`;
}

export function cursors(fill, stroke, size = 1.5) {
  const px = Math.round(32 * size);
  const k = px / 24;
  const wrap = (body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const arrow = wrap('<path d="M5.5 3.2v16.4l4.2-3.8 2.9 6.5 2.8-1.2-2.8-6.4h5.7z"/>');
  const hand = wrap(
    '<path d="M8 3.5a1.5 1.5 0 0 1 3 0V10a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4c0 3.5-2.5 6-6 6h-2c-2 0-3.3-.8-4.5-2l-4-4a1.5 1.5 0 0 1 2.1-2.1L8 15.5z"/>',
  );
  const text = wrap(
    `<path d="M9 3h6M9 21h6M12 3v18" stroke-width="3.6" stroke="${stroke}"/><path d="M9 3h6M9 21h6M12 3v18" stroke-width="1.6" stroke="${fill}"/>`,
  );
  const at = (v) => Math.round(v * k);
  return {
    arrow: cursorUrl(arrow, at(5.5), at(3.2), "auto"),
    hand: cursorUrl(hand, at(9.5), at(2), "pointer"),
    text: cursorUrl(text, at(12), at(12), "text"),
    svg: arrow,
  };
}

export function buildPageCss(fast = false, ignore = true) {
  const { ALL, KEEP_FONT, MEDIA, MEDIA_TOP } = selectors(fast, ignore);
  return `
${HOST_TAG} {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483647 !important;
  pointer-events: none !important;
  display: block !important;
  contain: layout style !important;
}

html:is(.translated-ltr, .translated-rtl) body { top: 0 !important; }
body > .skiptranslate, iframe.goog-te-banner-frame, iframe[id$=".container"].skiptranslate, #goog-gt-tt, .goog-te-balloon-frame, #adapt-google-translate { display: none !important; }
.goog-text-highlight { background: none !important; box-shadow: none !important; }

${html("font")} body :not(${KEEP_FONT}) { font-family: var(--adapt-font-family) !important; }
${html("bold")} body :not(${KEEP_FONT}) { font-weight: 700 !important; }
${html("bold")} body :is(h1, h2, h3, h4, h5, h6, b, strong, th) { font-weight: 800 !important; }

${["1.5", "1.75", "2"].map((v) => `${html("lh", v)} ${ALL} { line-height: ${v} !important; }`).join("\n")}
${["1.5", "1.75", "2"].map((v) => `${html("lh", v)} ${ALL}:is(h1, h2, h3, h4, h5, h6, [role="heading"]) { line-height: 1.3 !important; }`).join("\n")}
${html("spacing", "wider")} ${ALL} { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
${html("spacing", "widest")} ${ALL} { letter-spacing: 0.2em !important; word-spacing: 0.3em !important; }
${html("spacing")} body p { margin-block-end: 2em !important; }
${["left", "center", "right"].map((v) => `${html("align", v)} ${ALL}:not(button, input, select, textarea, [role="button"], td, th) { text-align: ${v} !important; }`).join("\n")}

${html("contrast")} { color-scheme: var(--adapt-hc-scheme) !important; }
${html("contrast")}, ${html("contrast")} body { background: var(--adapt-hc-bg) !important; }
${html("contrast")} ${ALL}:not(${MEDIA}) {
  background-color: var(--adapt-hc-bg) !important;
  color: var(--adapt-hc-fg) !important;
  border-color: var(--adapt-hc-border) !important;
  text-shadow: none !important;
  box-shadow: none !important;
}
${html("contrast")} ${ALL}:not(${MEDIA}, [role="img"]) { background-image: none !important; }
${html("contrast")} body :is(a[href], a[href] *) { color: var(--adapt-hc-link) !important; }
${html("contrast")} body a[href] { text-decoration-line: underline !important; text-underline-offset: 0.2em !important; }
${html("contrast")} body :is(button, [role="button"], input, select, textarea) { border: 1px solid var(--adapt-hc-fg) !important; }
${html("contrast")} body ::placeholder { color: var(--adapt-hc-muted) !important; opacity: 1 !important; }
${html("contrast")} body ::selection { background: var(--adapt-hc-link) !important; color: var(--adapt-hc-bg) !important; }

${html("filter")} { filter: var(--adapt-filter) !important; }
${html("invert")} { background-color: var(--adapt-canvas, #fff) !important; }
${html("invert", "smart")} body :is(${MEDIA_TOP}) { filter: ${INVERT} !important; }
${html("invert")} ${HOST_TAG}:not([popover]) { filter: ${INVERT} !important; }

${html("links", "underline")} body a[href] {
  text-decoration-line: underline !important;
  text-decoration-thickness: max(2px, 0.1em) !important;
  text-underline-offset: 0.22em !important;
}
${html("links", "highlight")} body a[href] {
  background-color: #ffd60a !important;
  color: #000000 !important;
  text-decoration-line: underline !important;
  text-decoration-thickness: max(2px, 0.1em) !important;
  text-underline-offset: 0.2em !important;
  box-shadow: 0 0 0 2px #ffd60a !important;
  border-radius: 2px !important;
}
${html("links", "highlight")} body a[href] *:not(${MEDIA}) { color: #000000 !important; background-color: transparent !important; }
${html("links", "outline")} body a[href] {
  outline: 2px solid currentColor !important;
  outline-offset: 2px !important;
  border-radius: 3px !important;
}

${html("headings")} body :is(h1, h2, h3, h4, h5, h6, [role="heading"]) {
  outline: 2px dashed currentColor !important;
  outline-offset: 4px !important;
}

${html("measure")} body :is(p, li, dd, dt, blockquote, figcaption) { max-inline-size: 70ch !important; }
${html("targets")} body :is(button, [role="button"], select, summary, input[type="submit"], input[type="button"], input[type="reset"]):not(${HOST_TAG} *) { min-block-size: 44px !important; min-inline-size: 44px !important; }
${html("targets")} body :is(input[type="checkbox"], input[type="radio"]) { inline-size: 24px !important; block-size: 24px !important; }
${html("targets")} body a[href] { padding-block: 0.3em !important; }
${html("labels")} body [data-adapt-label]::after {
  content: attr(data-adapt-label) !important;
  display: inline-block !important;
  margin-inline-start: 0.35em !important;
  font: 600 0.75rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif !important;
  color: currentColor !important;
  vertical-align: middle !important;
  white-space: nowrap !important;
}
${html("calm")} body [data-adapt-calm="hide"] { visibility: hidden !important; pointer-events: none !important; }
${html("calm")} body [data-adapt-calm="scroll"] { position: absolute !important; }
${html("calm")} body [data-adapt-calm="still"] { position: static !important; }
${html("tint")}::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  background: var(--adapt-tint);
  mix-blend-mode: multiply;
  pointer-events: none;
}
${html("images")} body :is(${MEDIA_TOP}) { opacity: 0 !important; }
${html("images")} ${ALL}:not(${MEDIA}) { background-image: none !important; }

${html("speak")} body :is(p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, blockquote, figcaption, caption, label, legend, summary):hover {
  outline: 2px dashed currentColor !important;
  outline-offset: 3px !important;
}
html body [data-adapt-reading][data-adapt-reading] {
  outline: 2px solid var(--adapt-hl, #ffd60a) !important;
  outline-offset: 4px !important;
}
::highlight(adapt-word) { background-color: var(--adapt-hl, #ffd60a); color: #000000; }
::highlight(adapt-sentence) { background-color: color-mix(in srgb, var(--adapt-hl, #ffd60a) 38%, transparent); }
${html("hl-style", "underline")} ::highlight(adapt-word) {
  background-color: transparent;
  color: inherit;
  text-decoration: underline 3px var(--adapt-hl, #ffd60a);
}
${html("hl-style", "underline")} ::highlight(adapt-sentence) {
  background-color: transparent;
  text-decoration: underline 1px var(--adapt-hl, #ffd60a);
}

${html("cursor", "system")} body, ${html("cursor", "system")} ${ALL} { cursor: auto !important; }
${html("cursor", "system")} body :is(${INTERACTIVE}), ${html("cursor", "system")} body :is(${INTERACTIVE}) * { cursor: pointer !important; }
${html("cursor", "system")} body :is(${TEXT_ENTRY}) { cursor: text !important; }
${html("cursor", "large")} body, ${html("cursor", "large")} ${ALL} { cursor: var(--adapt-cursor-arrow) !important; }
${html("cursor", "large")} body :is(${INTERACTIVE}), ${html("cursor", "large")} body :is(${INTERACTIVE}) * { cursor: var(--adapt-cursor-hand) !important; }
${html("cursor", "large")} body :is(${TEXT_ENTRY}) { cursor: var(--adapt-cursor-text) !important; }
${html("cursor")} ${ALL}::before, ${html("cursor")} ${ALL}::after { cursor: inherit !important; }
${html("cursor")} body [data-adapt-follower] { visibility: hidden !important; opacity: 0 !important; }

${html("cue")} ::cue {
  font-size: var(--adapt-cue-size) !important;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif !important;
  line-height: 1.3 !important;
  color: var(--adapt-cue-fg) !important;
  background: var(--adapt-cue-bg) !important;
  text-shadow: var(--adapt-cue-shadow) !important;
}

${html("focus")} ${ALL}:focus-visible {
  outline: 3px solid var(--adapt-focus-a) !important;
  outline-offset: 0 !important;
  box-shadow: 0 0 0 7px var(--adapt-focus-b) !important;
  border-radius: 2px;
}

${html("motion")}, ${html("motion")} body, ${html("motion")} ${ALL},
${html("motion")} ${ALL}::before, ${html("motion")} ${ALL}::after {
  animation-duration: 0.01ms !important;
  animation-delay: 0s !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.01ms !important;
  transition-delay: 0s !important;
  scroll-behavior: auto !important;
}

html body [data-adapt-flash][data-adapt-flash] {
  outline: 3px solid #ffd60a !important;
  outline-offset: 2px !important;
  box-shadow: 0 0 0 7px #000000 !important;
}
`;
}

export function buildTransitionCss() {
  return `
${html("crossing")} ${HOST_TAG} { view-transition-name: adapt-widget !important; }
${html("crossing")} ${HOST_TAG}::part(panel) { view-transition-name: adapt-panel; }
${html("crossing")}::view-transition { background: var(--adapt-vt-bg, transparent); }
${html("crossing")}::view-transition-group(*), ${html("crossing")}::view-transition-old(*), ${html("crossing")}::view-transition-new(*) {
  animation-duration: 460ms;
  animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}
${html("crossing")}::view-transition-group(adapt-panel), ${html("crossing")}::view-transition-group(adapt-widget), ${html("crossing")}::view-transition-new(adapt-panel), ${html("crossing")}::view-transition-new(adapt-widget) { animation: none; }
${html("crossing")}::view-transition-old(adapt-panel), ${html("crossing")}::view-transition-old(adapt-widget) { display: none; }
${html("crossing", "settle")}::view-transition-group(root) { animation-duration: 560ms; }
${html("crossing", "settle")}::view-transition-old(root) {
  animation: adapt-settle-out 220ms cubic-bezier(0.4, 0, 0.6, 1) both;
  mix-blend-mode: normal;
}
${html("crossing", "settle")}::view-transition-new(root) {
  animation: adapt-settle-in 380ms cubic-bezier(0.2, 0, 0.2, 1) 170ms both;
  mix-blend-mode: normal;
}
${html("crossing", "zoom")}::view-transition-group(root) { animation-duration: 680ms; }
${html("crossing", "zoom")}::view-transition-old(root) {
  animation: adapt-zoom-scale-out 680ms ${ZOOM_EASE} both, adapt-zoom-fade-out 380ms cubic-bezier(0.66, 0, 0.34, 1) both;
  transform-origin: 20% 30%;
  mix-blend-mode: plus-lighter;
}
${html("crossing", "zoom")}::view-transition-new(root) {
  animation: adapt-zoom-scale-in 680ms ${ZOOM_EASE} both, adapt-zoom-fade-in 380ms cubic-bezier(0.66, 0, 0.34, 1) both;
  transform-origin: 20% 30%;
  mix-blend-mode: plus-lighter;
}
@keyframes adapt-zoom-scale-out { to { transform: scale(var(--adapt-vt-k, 1)); } }
@keyframes adapt-zoom-scale-in { from { transform: scale(calc(1 / var(--adapt-vt-k, 1))); } }
@keyframes adapt-zoom-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes adapt-zoom-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes adapt-settle-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes adapt-settle-in { from { opacity: 0; } to { opacity: 1; } }
`;
}
