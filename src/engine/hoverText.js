import { HOST_TAG } from "./pageStyles.js";
import { accName } from "./a11y.js";
import { fade } from "./fade.js";
import { trusted } from "./trusted.js";

const BLOCKS =
  'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, blockquote, figcaption, caption, label, legend, summary, pre, button, a[href], [role="button"], [role="link"], [role="heading"], option';
const MAX_CHARS = 360;

export const HOVER_THEMES = {
  dark: { bg: "#1c1c1e", fg: "#ffffff", ring: "rgba(255,255,255,0.18)" },
  light: { bg: "#ffffff", fg: "#000000", ring: "rgba(0,0,0,0.18)" },
  yellow: { bg: "#ffd60a", fg: "#000000", ring: "rgba(0,0,0,0.25)" },
  blue: { bg: "#0040dd", fg: "#ffffff", ring: "rgba(255,255,255,0.25)" },
};

export function createHoverText(doc, layer) {
  layer.insertAdjacentHTML("beforeend", trusted('<div class="hover-text" aria-hidden="true" hidden></div>'));
  const bubble = layer.querySelector(".hover-text");

  let enabled = false;
  let needsModifier = false;
  let modifierDown = false;
  let current = null;
  let anchor = null;
  let frame = 0;
  let keyboard = false;

  const clean = (s) => s.replace(/\s+/g, " ").trim();

  function textFor(el) {
    let text = clean(el.matches("a, button, [role='button'], [role='link']") ? accName(el) : el.innerText || "");
    if (!text) return "";
    if (text.length > MAX_CHARS) text = `${text.slice(0, MAX_CHARS - 1)}…`;
    return text;
  }

  function hide() {
    current = null;
    fade(bubble, false, { leave: 130, scale: 0.04 });
  }

  function show(el) {
    if (el === current) return place();
    const text = textFor(el);
    if (!text) return hide();
    current = el;
    bubble.textContent = text;
    fade(bubble, true, { enter: 180, scale: 0.04 });
    place();
  }

  function place() {
    if (frame || bubble.hidden || !anchor) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const b = bubble.getBoundingClientRect();
      const gap = 16;
      let x;
      let topY;
      if (anchor.rect) {
        const r = anchor.rect;
        x = r.left;
        topY = r.top - b.height - gap >= 8 ? r.top - b.height - gap : r.bottom + gap;
      } else {
        x = anchor.x - b.width / 2;
        topY = anchor.y - b.height - 24 >= 8 ? anchor.y - b.height - 24 : anchor.y + 32;
      }
      x = Math.max(8, Math.min(x, vw - b.width - 8));
      topY = Math.max(8, Math.min(topY, vh - b.height - 8));
      bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(topY)}px)`;
    });
  }

  const inside = (t) => !(t instanceof Element) || !!t.closest(HOST_TAG);

  function onMove(e) {
    keyboard = false;
    if (needsModifier && !e.altKey) return hide();
    if (inside(e.target)) return hide();
    const block = e.target.closest(BLOCKS);
    if (!block) return hide();
    anchor = { x: e.clientX, y: e.clientY };
    show(block);
  }

  function onFocus(e) {
    if (!keyboard || inside(e.target) || !(e.target instanceof Element) || e.target === doc.body) return;
    anchor = { rect: e.target.getBoundingClientRect() };
    const text = textFor(e.target) || accName(e.target);
    if (!text) return hide();
    current = e.target;
    bubble.textContent = text;
    fade(bubble, true, { enter: 180, scale: 0.04 });
    place();
  }

  function onKey(e) {
    keyboard = e.type === "keydown" && e.key === "Tab" ? true : keyboard;
    if (e.key === "Escape") hide();
    if (e.key === "Alt") {
      modifierDown = e.type === "keydown";
      if (needsModifier && !modifierDown) hide();
    }
  }

  function listen(on) {
    const m = on ? "addEventListener" : "removeEventListener";
    doc[m]("pointermove", onMove, { passive: true });
    doc[m]("focusin", onFocus);
    doc[m]("keydown", onKey, true);
    doc[m]("keyup", onKey, true);
    doc[m]("pointerleave", hide);
    window[m]("scroll", hide, { passive: true });
    window[m]("blur", hide);
  }

  return {
    configure({ hoverText, hoverTextSize, hoverTextTheme, hoverTextActivation, fontFamily }) {
      if (hoverText !== enabled) {
        enabled = hoverText;
        listen(enabled);
        if (!enabled) hide();
      }
      needsModifier = hoverTextActivation === "modifier";
      const theme = HOVER_THEMES[hoverTextTheme] || HOVER_THEMES.dark;
      bubble.style.setProperty("--hover-text-size", `${hoverTextSize}px`);
      bubble.style.setProperty("--hover-text-background", theme.bg);
      bubble.style.setProperty("--hover-text-color", theme.fg);
      bubble.style.setProperty("--hover-text-border", theme.ring);
      bubble.style.setProperty("--hover-text-font", fontFamily || "inherit");
    },
    destroy() {
      if (enabled) listen(false);
      bubble.remove();
    },
  };
}
