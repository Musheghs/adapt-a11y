import { ours } from "./pageStyles.js";
import { trusted } from "./trusted.js";

let probe = null;
const parsed = new Map();

function toRgb(value) {
  if (!value) return null;
  if (parsed.has(value)) return parsed.get(value);
  let out = null;
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(value);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    out = { r: +m[1], g: +m[2], b: +m[3], a };
  } else {
    probe ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "#000";
      probe.fillStyle = value;
      probe.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
      out = { r, g, b, a: a / 255 };
    }
  }
  if (parsed.size > 500) parsed.clear();
  parsed.set(value, out);
  return out;
}

const hex = ({ r, g, b }) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

function hsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}

function colorName(rgb, N) {
  const { h, s, l } = hsl(rgb);
  if (l >= 0.95) return N.white;
  if (l <= 0.09) return N.black;
  if (s < 0.1 || (s < 0.18 && (l < 0.2 || l > 0.88))) return l > 0.8 ? N.lightGray : l < 0.3 ? N.darkGray : N.gray;
  let base;
  let tone = true;
  if (h < 12 || h >= 345) base = l > 0.78 ? N.pink : l < 0.28 ? N.maroon : N.red;
  else if (h < 42) {
    if (l < 0.42 && s < 0.75) {
      base = N.brown;
    } else if (l > 0.8 && s < 0.7) {
      base = N.beige;
      tone = false;
    } else base = N.orange;
  } else if (h < 66) base = l < 0.34 ? N.olive : l > 0.86 && s < 0.8 ? N.cream : N.yellow;
  else if (h < 95) base = N.lime;
  else if (h < 165) base = N.green;
  else if (h < 186) base = N.teal;
  else if (h < 200) base = N.cyan;
  else if (h < 250) base = l < 0.26 ? N.navy : N.blue;
  else if (h < 290) base = N.purple;
  else if (h < 325) base = l > 0.7 ? N.pink : N.magenta;
  else base = l > 0.62 ? N.pink : N.crimson;
  if (!tone || base === N.navy || base === N.maroon || base === N.brown) return s < 0.3 ? N.muted.replace("{color}", base) : base;
  if (l > 0.84) return N.pale.replace("{color}", base);
  if (l > 0.68) return N.light.replace("{color}", base);
  if (l < 0.25) return N.dark.replace("{color}", base);
  if (s < 0.3) return N.muted.replace("{color}", base);
  return base;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function createColorNames(doc, layer, { S }) {
  const N = S.colorNames;
  layer.insertAdjacentHTML("beforeend", trusted('<div class="color-note" aria-hidden="true" hidden></div>'));
  const note = layer.querySelector(".color-note");
  const corsCopies = new Map();
  let on = false;
  let frame = 0;
  let pending = null;
  let hideTimer = 0;
  let lastKey = "";

  function background(el) {
    const stack = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = toRgb(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) {
        stack.push(c);
        if (c.a >= 1) break;
      }
    }
    let out = { r: 255, g: 255, b: 255 };
    for (const c of stack.reverse()) out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) };
    return out;
  }

  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());

  function samplePoint(img, x, y) {
    const r = img.getBoundingClientRect();
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh || !r.width || !r.height) return null;
    const fit = getComputedStyle(img).objectFit;
    let sx = (x - r.left) / r.width;
    let sy = (y - r.top) / r.height;
    if (fit === "cover" || fit === "contain") {
      const scale = fit === "cover" ? Math.max(r.width / nw, r.height / nh) : Math.min(r.width / nw, r.height / nh);
      const w = nw * scale;
      const h = nh * scale;
      sx = (x - r.left - (r.width - w) / 2) / w;
      sy = (y - r.top - (r.height - h) / 2) / h;
      if (sx < 0 || sx > 1 || sy < 0 || sy > 1) return null;
    }
    return { px: Math.min(nw - 1, Math.max(0, Math.floor(sx * nw))), py: Math.min(nh - 1, Math.max(0, Math.floor(sy * nh))) };
  }

  function pixel(source, px, py) {
    const c = doc.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, px, py, 1, 1, 0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return a ? { r, g, b } : null;
  }

  function pictureColor(img, x, y) {
    const at = samplePoint(img, x, y);
    if (!at) return null;
    try {
      return pixel(img, at.px, at.py);
    } catch {}
    const src = img.currentSrc || img.src;
    if (!src || src.startsWith("data:")) return "locked";
    let copy = corsCopies.get(src);
    if (!copy) {
      copy = new Image();
      copy.crossOrigin = "anonymous";
      copy.decoding = "async";
      copy.state = "loading";
      copy.onload = () => {
        copy.state = "ready";
        if (pending?.target === img) schedule(pending);
      };
      copy.onerror = () => (copy.state = "failed");
      copy.src = src;
      corsCopies.set(src, copy);
    }
    if (copy.state === "loading") return null;
    if (copy.state !== "ready") return "locked";
    try {
      const sx = copy.naturalWidth / img.naturalWidth;
      return pixel(copy, Math.floor(at.px * sx), Math.floor(at.py * sx));
    } catch {
      copy.state = "failed";
      return "locked";
    }
  }

  function rows(target, x, y) {
    if (target.localName === "img") {
      const c = target.complete ? pictureColor(target, x, y) : null;
      if (c === "locked") return [{ label: N.picture, text: N.locked }];
      return c ? [{ label: N.picture, color: c }] : [];
    }
    if (target instanceof SVGElement && !(target instanceof SVGSVGElement)) {
      const fill = toRgb(getComputedStyle(target).fill);
      if (fill && fill.a > 0) return [{ label: N.fill, color: fill }, { label: N.background, color: background(target.ownerSVGElement?.parentElement || target.parentElement) }];
    }
    const out = [];
    if (ownText(target)) {
      const t = toRgb(getComputedStyle(target).color);
      if (t) out.push({ label: N.text, color: t.a < 1 ? blend(t, background(target)) : t });
    }
    out.push({ label: N.background, color: background(target) });
    return out;
  }

  const blend = (c, under) => ({ r: c.r * c.a + under.r * (1 - c.a), g: c.g * c.a + under.g * (1 - c.a), b: c.b * c.a + under.b * (1 - c.a) });

  function render(list) {
    const key = list.map((r) => `${r.label}:${r.color ? hex(r.color) : r.text}`).join("|");
    if (key === lastKey && !note.hidden) return;
    lastKey = key;
    note.replaceChildren(
      ...list.map((r) => {
        const row = doc.createElement("p");
        row.className = "color-note-row";
        if (r.color) {
          const sw = doc.createElement("span");
          sw.className = "color-note-swatch";
          sw.style.background = hex(r.color);
          row.append(sw);
        }
        const label = doc.createElement("span");
        label.className = "color-note-label";
        label.textContent = r.label;
        const name = doc.createElement("span");
        name.className = "color-note-name";
        name.textContent = r.color ? cap(colorName(r.color, N)) : r.text;
        row.append(label, name);
        if (r.color) {
          const code = doc.createElement("span");
          code.className = "color-note-hex";
          code.textContent = hex(r.color);
          row.append(code);
        }
        return row;
      }),
    );
  }

  function place(x, y, rect) {
    const n = note.getBoundingClientRect();
    let left;
    let top;
    if (rect) {
      left = rect.left;
      top = rect.bottom + 8 + n.height <= innerHeight - 8 ? rect.bottom + 8 : rect.top - 8 - n.height;
    } else {
      left = x + 16;
      top = y + 20;
      if (left + n.width > innerWidth - 8) left = x - 16 - n.width;
      if (top + n.height > innerHeight - 8) top = y - 20 - n.height;
    }
    left = Math.max(8, Math.min(left, innerWidth - n.width - 8));
    top = Math.max(8, Math.min(top, innerHeight - n.height - 8));
    note.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  function update() {
    frame = 0;
    const p = pending;
    if (!p) return;
    const t = p.target;
    if (!(t instanceof Element) || ours(t) || t === doc.documentElement) return hide();
    const list = rows(t, p.x, p.y);
    if (!list.length) return hide();
    render(list);
    note.hidden = false;
    place(p.x, p.y, p.rect);
  }

  function schedule(p) {
    pending = p;
    clearTimeout(hideTimer);
    if (!frame) frame = requestAnimationFrame(update);
  }

  function hide() {
    pending = null;
    lastKey = "";
    note.hidden = true;
  }

  function onMove(e) {
    if (e.pointerType === "touch") return;
    schedule({ target: e.composedPath()[0], x: e.clientX, y: e.clientY });
  }

  function onDown(e) {
    if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
    schedule({ target: e.composedPath()[0], x: e.clientX, y: e.clientY });
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 3200);
  }

  function onFocus(e) {
    const t = e.composedPath()[0];
    let visible = false;
    try {
      visible = t instanceof Element && t.matches(":focus-visible");
    } catch {}
    if (!visible || t === doc.body) return;
    const rect = t.getBoundingClientRect();
    schedule({ target: t, x: rect.left, y: rect.bottom, rect });
  }

  const onKey = (e) => e.key === "Escape" && hide();

  function listen(want) {
    const m = want ? "addEventListener" : "removeEventListener";
    doc[m]("pointermove", onMove, { passive: true });
    doc[m]("pointerdown", onDown, { passive: true });
    doc[m]("focusin", onFocus);
    doc[m]("keydown", onKey, true);
    doc.documentElement[m]("pointerleave", hide);
    window[m]("scroll", hide, { passive: true });
    window[m]("blur", hide);
  }

  return {
    configure({ colorNames }) {
      const want = !!colorNames;
      if (want === on) return;
      on = want;
      listen(on);
      if (!on) {
        hide();
        clearTimeout(hideTimer);
        corsCopies.clear();
      }
    },
    destroy() {
      this.configure({});
      note.remove();
    },
  };
}
