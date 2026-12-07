import { HOST_TAG } from "./pageStyles.js";
import { accName } from "./a11y.js";
import { trusted } from "./trusted.js";

const PICTURES = 'img, svg[role="img"], [role="img"]:not(svg), input[type="image"]';
const MIN_W = 48;
const MIN_H = 32;

export function createImageText(doc, layer, { S }) {
  layer.insertAdjacentHTML("beforeend", trusted('<div class="image-notes" aria-hidden="true" hidden></div>'));
  const box = layer.querySelector(".image-notes");
  const chips = new Map();
  const seen = new Set();
  let on = false;
  let io = null;
  let mo = null;
  let ro = null;
  let frame = 0;
  let scanTimer = 0;

  const decorative = (el) => el.getAttribute("role") === "presentation" || el.getAttribute("role") === "none" || !!el.closest('[aria-hidden="true"]') || (el.localName === "img" && el.getAttribute("alt") === "" && !el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby"));

  function describe(el) {
    if (decorative(el)) return null;
    const name = accName(el).replace(/\s+/g, " ").trim();
    if (name) return { text: name, missing: false };
    if (el.localName === "img" && !el.hasAttribute("alt")) return { text: S.images.missing, missing: true };
    if (el.localName === "input" || el.getAttribute("role") === "img") return { text: S.images.missing, missing: true };
    return null;
  }

  function chipFor(el) {
    const info = describe(el);
    let chip = chips.get(el);
    if (!info) {
      chip?.remove();
      chips.delete(el);
      return;
    }
    if (!chip) {
      chip = doc.createElement("span");
      chip.className = "image-note";
      box.append(chip);
      chips.set(el, chip);
    }
    chip.textContent = info.text;
    chip.toggleAttribute("data-missing", info.missing);
  }

  function layout() {
    frame = 0;
    for (const [el, chip] of chips) {
      if (!el.isConnected) {
        chip.remove();
        chips.delete(el);
        continue;
      }
      const r = el.getBoundingClientRect();
      const fits = r.width >= MIN_W && r.height >= MIN_H && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      chip.hidden = !fits;
      if (!fits) continue;
      const narrow = r.width < 140;
      chip.style.maxWidth = narrow ? "" : `${r.width - 12}px`;
      chip.toggleAttribute("data-below", narrow);
      const h = chip.offsetHeight;
      const x = Math.max(narrow ? r.left : r.left + 6, 4);
      const y = narrow ? r.bottom + 4 : Math.max(Math.min(r.bottom - h - 6, innerHeight - h - 4), r.top + 6);
      chip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(layout);
  };

  function watch(el) {
    if (seen.has(el) || el.closest(HOST_TAG)) return;
    seen.add(el);
    io.observe(el);
  }

  function scan() {
    scanTimer = 0;
    for (const el of doc.querySelectorAll(PICTURES)) watch(el);
  }

  function start() {
    box.hidden = false;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) chipFor(e.target);
        else {
          chips.get(e.target)?.remove();
          chips.delete(e.target);
        }
      }
      schedule();
    }, { rootMargin: "200px" });
    scan();
    mo = new MutationObserver((records) => {
      let rescan = false;
      for (const r of records) {
        if (r.type === "attributes") {
          if (chips.has(r.target)) chipFor(r.target);
        } else if (r.addedNodes.length) rescan = true;
      }
      if (rescan && !scanTimer) scanTimer = setTimeout(scan, 300);
      schedule();
    });
    mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["alt", "aria-label", "aria-labelledby", "role", "aria-hidden", "src"] });
    ro = new ResizeObserver(schedule);
    ro.observe(doc.body);
    addEventListener("scroll", schedule, { passive: true, capture: true });
    addEventListener("resize", schedule, { passive: true });
  }

  function stop() {
    io?.disconnect();
    mo?.disconnect();
    ro?.disconnect();
    io = mo = ro = null;
    clearTimeout(scanTimer);
    scanTimer = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    removeEventListener("scroll", schedule, { capture: true });
    removeEventListener("resize", schedule);
    for (const chip of chips.values()) chip.remove();
    chips.clear();
    seen.clear();
    box.hidden = true;
  }

  return {
    configure({ imageText }) {
      const want = !!imageText;
      if (want === on || !doc.body) return;
      on = want;
      on ? start() : stop();
    },
    destroy() {
      this.configure({});
      box.remove();
    },
  };
}
