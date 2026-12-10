import { accNameWithSource, inWidget, focusables } from "./a11y.js";

const MARK = "data-adapt-fixed";
const HINTS = ["data-tooltip", "data-tooltip-content", "data-tip", "data-title", "data-original-title", "data-bs-original-title", "data-label", "data-hint"];
const CONTROLS = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], summary';
const FIELDS = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="image"]), textarea, select';

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

export function createAutofix(doc) {
  const changes = [];
  const fixed = new Map();
  let observer = null;
  let timer = 0;
  let queue = [];

  function set(el, attr, value, kind) {
    changes.push([el, attr, el.getAttribute(attr)]);
    if (!el.hasAttribute(MARK)) changes.push([el, MARK, null]);
    el.setAttribute(attr, value);
    const kinds = new Set((el.getAttribute(MARK) || "").split(" ").filter(Boolean));
    kinds.add(kind);
    el.setAttribute(MARK, [...kinds].join(" "));
    fixed.set(el, [...kinds]);
  }

  const within = (root, selector) => [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)].filter((el) => !inWidget(el));

  function hint(el) {
    for (const a of HINTS) {
      const v = clean(el.getAttribute(a));
      if (v && v.length <= 80) return v;
    }
    const ids = el.getAttribute("aria-describedby");
    if (ids) {
      const v = clean(ids.split(/\s+/).map((id) => doc.getElementById(id)?.textContent || "").join(" "));
      if (v && v.length <= 80) return v;
    }
    return "";
  }

  function nameControls(root) {
    for (const el of within(root, CONTROLS)) {
      if (accNameWithSource(el).name) continue;
      const v = hint(el);
      if (v) set(el, "aria-label", v, "name");
    }
  }

  function nameFields(root) {
    for (const el of within(root, FIELDS)) {
      const { name, from } = accNameWithSource(el);
      if (name && from !== "placeholder") continue;
      const v = clean(el.getAttribute("placeholder")) || clean(el.getAttribute("title")) || hint(el);
      if (v) set(el, "aria-label", v, "label");
    }
  }

  function images(root) {
    for (const img of within(root, "img:not([alt])")) {
      const w = img.getAttribute("width"), h = img.getAttribute("height");
      const tiny = (w !== null && Number(w) <= 3) || (h !== null && Number(h) <= 3) || (img.complete && img.naturalWidth > 0 && (img.naturalWidth <= 3 || img.naturalHeight <= 3));
      const title = clean(img.getAttribute("title"));
      if (title) {
        set(img, "alt", title, "alt");
        continue;
      }
      const holder = img.closest(CONTROLS);
      if (tiny || (holder && clean(holder.textContent))) set(img, "alt", "", "decorative");
    }
  }

  function frames(root) {
    for (const f of within(root, "iframe")) {
      if (accNameWithSource(f).name) continue;
      let host = "";
      try {
        host = new URL(f.src, doc.baseURI).hostname.replace(/^www\./, "");
      } catch {}
      const v = clean(f.getAttribute("name")) || host;
      if (v) set(f, "title", v, "title");
    }
  }

  function hiddenFocus(root) {
    for (const box of within(root, '[aria-hidden="true"]')) {
      for (const el of focusables(box)) if (el.getAttribute("tabindex") !== "-1") set(el, "tabindex", "-1", "unfocusable");
    }
  }

  function sound(root) {
    for (const m of within(root, "video[autoplay], audio[autoplay]")) {
      if (m.muted || m.hasAttribute("muted")) continue;
      m.muted = true;
      set(m, "muted", "", "muted");
    }
  }

  async function language() {
    const root = doc.documentElement;
    if (clean(root.getAttribute("lang"))) return;
    const api = typeof self !== "undefined" ? self.LanguageDetector : undefined;
    if (typeof api?.create !== "function") return;
    try {
      if ((await api.availability?.()) === "unavailable") return;
      const detector = await api.create();
      const sample = clean(doc.body?.innerText).slice(0, 2000);
      if (sample.length < 40) return;
      const [best] = await detector.detect(sample);
      if (best && best.confidence >= 0.8 && best.detectedLanguage !== "und" && !clean(root.getAttribute("lang"))) set(root, "lang", best.detectedLanguage, "lang");
    } catch {}
  }

  function scan(root) {
    nameControls(root);
    nameFields(root);
    images(root);
    frames(root);
    hiddenFocus(root);
    sound(root);
  }

  function flush() {
    timer = 0;
    const roots = queue.filter((n) => n.isConnected && !queue.some((m) => m !== n && m.contains(n)));
    queue = [];
    for (const r of roots) scan(r);
  }

  return {
    start() {
      if (observer || !doc.body) return;
      scan(doc.body);
      language();
      observer = new MutationObserver((records) => {
        for (const r of records) {
          if (r.type === "childList") for (const n of r.addedNodes) if (n.nodeType === 1 && !inWidget(n)) queue.push(n);
          if (r.type === "attributes" && r.target.nodeType === 1 && !inWidget(r.target)) queue.push(r.target);
        }
        if (queue.length && !timer) timer = setTimeout(flush, 300);
      });
      observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-hidden", "autoplay"] });
    },
    list() {
      return [...fixed].filter(([el]) => el.isConnected).map(([el, kinds]) => ({ el, fixes: kinds }));
    },
    destroy() {
      observer?.disconnect();
      observer = null;
      clearTimeout(timer);
      for (const [el, attr, prev] of changes.reverse()) {
        if (prev === null) el.removeAttribute(attr);
        else el.setAttribute(attr, prev);
        if (attr === "muted" && prev === null) el.muted = false;
      }
      changes.length = 0;
      fixed.clear();
    },
  };
}
