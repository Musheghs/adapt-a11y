import { HOST_TAG, HIGHLIGHT_COLORS } from "./pageStyles.js";
import { fade } from "./fade.js";
import { trusted } from "./trusted.js";

export function createReadingAid(doc, layer) {
  layer.insertAdjacentHTML(
    "beforeend",
    trusted(`<div class="aid-guide" hidden></div>
    <div class="aid-mask" hidden><div class="aid-mask-top"></div><div class="aid-mask-bottom"></div></div>`),
  );
  const guide = layer.querySelector(".aid-guide");
  const mask = layer.querySelector(".aid-mask");
  const top = layer.querySelector(".aid-mask-top");
  const bottom = layer.querySelector(".aid-mask-bottom");

  let mode = "off";
  let y = window.innerHeight / 2;
  let band = 120;
  let scale = 1;
  let frame = 0;
  let listening = false;
  let glideTimer = 0;

  function render() {
    frame = 0;
    if (mode === "guide") guide.style.transform = `translate3d(0, ${Math.round(y + 12)}px, 0)`;
    if (mode === "mask") {
      const h = band * scale;
      top.style.height = `${Math.max(0, y - h / 2)}px`;
      bottom.style.top = `${Math.round(y + h / 2)}px`;
    }
  }
  const schedule = () => frame || (frame = requestAnimationFrame(render));

  function onPointer(e) {
    if (e.composedPath().some((n) => n.localName === HOST_TAG)) return;
    y = e.clientY;
    schedule();
  }

  function onFocus(e) {
    const t = e.target;
    if (!(t instanceof Element) || t.closest(HOST_TAG) || t === doc.body) return;
    const r = t.getBoundingClientRect();
    y = mode === "guide" ? r.bottom - 8 : r.top + r.height / 2;
    layer.setAttribute("data-glide", "");
    clearTimeout(glideTimer);
    glideTimer = setTimeout(() => layer.removeAttribute("data-glide"), 420);
    schedule();
  }

  function listen(on) {
    if (on === listening) return;
    listening = on;
    const m = on ? "addEventListener" : "removeEventListener";
    doc[m]("pointermove", onPointer, { passive: true });
    doc[m]("pointerdown", onPointer, { passive: true });
    doc[m]("focusin", onFocus);
  }

  return {
    configure({ readingAid, readingAidColor, maskHeight, maskOpacity, textScale }) {
      mode = readingAid;
      band = maskHeight;
      scale = Math.min(textScale, 1.5);
      const color = HIGHLIGHT_COLORS[readingAidColor] || HIGHLIGHT_COLORS.yellow;
      layer.style.setProperty("--reading-aid-color", color);
      layer.style.setProperty("--reading-aid-dim", String(maskOpacity));
      listen(mode !== "off");
      render();
      fade(guide, mode === "guide", { enter: 260, leave: 180 });
      fade(mask, mode === "mask", { enter: 260, leave: 180 });
    },
    destroy() {
      clearTimeout(glideTimer);
      listen(false);
      guide.remove();
      mask.remove();
    },
  };
}
