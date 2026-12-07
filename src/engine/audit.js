import {
  accNameWithSource,
  isHiddenFromAT,
  isVisible,
  inWidget,
  isFocusable,
  focusables,
  headings as getHeadings,
  landmarks as getLandmarks,
} from "./a11y.js";

const UNDERSTANDING = "https://www.w3.org/WAI/WCAG22/Understanding/";

const CRITERIA = {
  "1.1.1": ["Non-text Content", "A", "non-text-content"],
  "1.3.1": ["Info and Relationships", "A", "info-and-relationships"],
  "1.4.2": ["Audio Control", "A", "audio-control"],
  "1.4.3": ["Contrast (Minimum)", "AA", "contrast-minimum"],
  "1.4.4": ["Resize Text", "AA", "resize-text"],
  "2.2.2": ["Pause, Stop, Hide", "A", "pause-stop-hide"],
  "2.4.1": ["Bypass Blocks", "A", "bypass-blocks"],
  "2.4.2": ["Page Titled", "A", "page-titled"],
  "2.4.3": ["Focus Order", "A", "focus-order"],
  "2.4.4": ["Link Purpose (In Context)", "A", "link-purpose-in-context"],
  "2.4.6": ["Headings and Labels", "AA", "headings-and-labels"],
  "2.5.8": ["Target Size (Minimum)", "AA", "target-size-minimum"],
  "3.1.1": ["Language of Page", "A", "language-of-page"],
  "3.3.2": ["Labels or Instructions", "A", "labels-or-instructions"],
  "4.1.2": ["Name, Role, Value", "A", "name-role-value"],
};

const NEW_IN = { "2.5.8": "2.2" };
export const STANDARDS = [
  { id: "wcag22", wcag: "2.2" },
  { id: "ada", wcag: "2.1" },
  { id: "s508", wcag: "2.0" },
  { id: "en301549", wcag: "2.1" },
];
export const STANDARD_SOURCES = {
  wcag22: (slug) => `https://www.w3.org/TR/WCAG22/${slug ? `#${slug}` : ""}`,
  ada: () => "https://www.ada.gov/resources/2024-03-08-web-rule/",
  s508: () => "https://www.access-board.gov/ict/",
  en301549: () => "https://www.etsi.org/deliver/etsi_en/301500_301599/301549/03.02.01_60/en_301549v030201p.pdf",
};
const sinceVersion = (sc) => NEW_IN[sc] || "2.0";
export const coveredBy = (sc) => STANDARDS.filter((s) => s.wcag >= sinceVersion(sc)).map((s) => s.id);

export function criterion(sc) {
  const [name, level, slug] = CRITERIA[sc];
  return { sc, name, level, slug, url: UNDERSTANDING + slug + ".html" };
}

const visibleIn = (doc, selector) =>
  [...doc.querySelectorAll(selector)].filter((el) => !inWidget(el) && !isHiddenFromAT(el));

function parseColor(str) {
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}

const over = (top, bottom) => ({
  r: top.r * top.a + bottom.r * (1 - top.a),
  g: top.g * top.a + bottom.g * (1 - top.a),
  b: top.b * top.a + bottom.b * (1 - top.a),
  a: 1,
});

function luminance({ r, g, b }) {
  const f = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function ratio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function backgroundOf(el) {
  const layers = [];
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
    const c = parseColor(cs.backgroundColor);
    if (c && c.a > 0) {
      layers.push(c);
      if (c.a >= 1) break;
    }
  }
  let color = { r: 255, g: 255, b: 255, a: 1 };
  for (let i = layers.length - 1; i >= 0; i--) color = over(layers[i], color);
  return color;
}

function contrastIssues(doc) {
  const seen = new Set();
  const issues = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let checked = 0;
  for (let n = walker.nextNode(); n && checked < 2000; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.data.trim() || inWidget(el)) continue;
    seen.add(el);
    if (el.closest("script, style, noscript, svg, [aria-hidden='true']") || !isVisible(el)) continue;
    checked++;
    const cs = getComputedStyle(el);
    if (parseFloat(cs.opacity) === 0) continue;
    const fg = parseColor(cs.color);
    const bg = backgroundOf(el);
    if (!fg || !bg) continue;
    const r = ratio(over(fg, bg), bg);
    const size = parseFloat(cs.fontSize);
    const bold = Number(cs.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    if (r < need && !el.closest(":disabled, [aria-disabled='true']")) {
      issues.push({ el, note: `${(Math.floor(r * 100) / 100).toFixed(2)}:1, needs ${need}:1` });
    }
  }
  return issues;
}

export function runChecks(doc) {
  const results = [];
  const add = (id, sc, status, items = []) => results.push({ id, ...criterion(sc), status, items });

  const lang = doc.documentElement.getAttribute("lang");
  add("lang", "3.1.1", lang && lang.trim() ? "pass" : "fail", lang && lang.trim() ? [] : [{ el: doc.documentElement }]);
  add("title", "2.4.2", doc.title.trim() ? "pass" : "fail");

  const viewport = doc.querySelector('meta[name="viewport"]')?.getAttribute("content") || "";
  const maxScale = viewport.match(/maximum-scale\s*=\s*([\d.]+)/i);
  const blocksZoom = /user-scalable\s*=\s*(no|0)\b/i.test(viewport) || (maxScale && parseFloat(maxScale[1]) < 2);
  add("zoom", "1.4.4", blocksZoom ? "fail" : "pass");

  const images = visibleIn(doc, 'img, [role="img"]').filter((el) => !el.matches('[role="presentation"], [role="none"]'));
  const noAlt = images.filter((el) => (el.matches("img") ? !el.hasAttribute("alt") : true) && !accNameWithSource(el).name);
  add("img-alt", "1.1.1", noAlt.length ? "fail" : "pass", noAlt.map((el) => ({ el })));

  const namelessLinks = visibleIn(doc, "a[href]").filter((el) => !accNameWithSource(el).name);
  add("link-name", "2.4.4", namelessLinks.length ? "fail" : "pass", namelessLinks.map((el) => ({ el })));

  const buttons = visibleIn(doc, 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]');
  const namelessButtons = buttons.filter((el) => !accNameWithSource(el).name);
  add("button-name", "4.1.2", namelessButtons.length ? "fail" : "pass", namelessButtons.map((el) => ({ el })));

  const fields = visibleIn(
    doc,
    'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="image"]), select, textarea',
  );
  const unlabeled = [];
  const placeholderOnly = [];
  for (const el of fields) {
    const { name, from } = accNameWithSource(el);
    if (!name) unlabeled.push({ el });
    else if (from === "placeholder" || from === "title") placeholderOnly.push({ el, note: `named only by ${from}` });
  }
  add("label", "4.1.2", unlabeled.length ? "fail" : "pass", unlabeled);
  add("placeholder-label", "3.3.2", placeholderOnly.length ? "review" : "pass", placeholderOnly);

  const hs = getHeadings(doc);
  const empty = hs.filter((h) => !h.name);
  add("heading-empty", "2.4.6", empty.length ? "fail" : "pass", empty.map((h) => ({ el: h.el })));
  const skips = [];
  hs.forEach((h, i) => {
    const prev = i ? hs[i - 1].level : 0;
    if (h.level > prev + 1) skips.push({ el: h.el, note: prev ? `h${prev} → h${h.level}` : `starts at h${h.level}` });
  });
  const noH1 = !hs.some((h) => h.level === 1);
  add("heading-order", "1.3.1", skips.length || noH1 ? "review" : "pass", skips);

  const hasMain = getLandmarks(doc).some((l) => l.role === "main");
  const firstFocusable = focusables(doc.body).find((el) => !inWidget(el) && isVisible(el));
  const skipLink = firstFocusable?.matches('a[href^="#"]');
  add("bypass", "2.4.1", hasMain || skipLink ? "pass" : "review");

  const lowContrast = contrastIssues(doc);
  add("contrast", "1.4.3", lowContrast.length ? "fail" : "pass", lowContrast);

  const positive = [...doc.querySelectorAll("[tabindex]")].filter((el) => !inWidget(el) && Number(el.getAttribute("tabindex")) > 0);
  add("tabindex", "2.4.3", positive.length ? "review" : "pass", positive.map((el) => ({ el, note: `tabindex="${el.getAttribute("tabindex")}"` })));

  const frames = visibleIn(doc, "iframe").filter((el) => !accNameWithSource(el).name);
  add("frame-title", "4.1.2", frames.length ? "fail" : "pass", frames.map((el) => ({ el })));

  const ghosts = [...doc.querySelectorAll('[aria-hidden="true"]')]
    .filter((el) => !inWidget(el))
    .flatMap((el) => [el, ...el.querySelectorAll("*")])
    .filter((el) => isFocusable(el) && el.getAttribute("tabindex") !== "-1" && isVisible(el));
  add("hidden-focus", "4.1.2", ghosts.length ? "fail" : "pass", ghosts.map((el) => ({ el })));

  const media = [...doc.querySelectorAll("video[autoplay], audio[autoplay]")].filter((el) => !inWidget(el));
  const loud = media.filter((el) => !el.muted && !el.hasAttribute("muted"));
  add("autoplay-audio", "1.4.2", loud.length ? "fail" : "pass", loud.map((el) => ({ el })));
  const endless = media.filter((el) => el.loop && !el.controls);
  add("autoplay-motion", "2.2.2", endless.length ? "review" : "pass", endless.map((el) => ({ el, note: "loops with no controls" })));

  const small = visibleIn(doc, 'a[href], button, input:not([type="hidden"]), select, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"]')
    .filter((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || (r.width >= 24 && r.height >= 24)) return false;
      if (el.matches("a") && getComputedStyle(el).display === "inline") return false;
      return true;
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { el, note: `${Math.round(r.width)}×${Math.round(r.height)}px` };
    });
  add("target-size", "2.5.8", small.length ? "review" : "pass", small);

  const refs = new Set();
  doc.querySelectorAll("[aria-labelledby], [aria-describedby], [aria-controls], label[for]").forEach((el) => {
    (el.getAttribute("aria-labelledby") || "")
      .concat(" ", el.getAttribute("aria-describedby") || "", " ", el.getAttribute("aria-controls") || "", " ", el.getAttribute("for") || "")
      .split(/\s+/)
      .filter(Boolean)
      .forEach((id) => refs.add(id));
  });
  const dupes = [...refs]
    .map((id) => doc.querySelectorAll(`[id="${CSS.escape(id)}"]`))
    .filter((list) => list.length > 1)
    .map((list) => ({ el: list[1], note: `id="${list[1].id}" used ${list.length}×` }));
  add("duplicate-id", "1.3.1", dupes.length ? "fail" : "pass", dupes);

  return results;
}
