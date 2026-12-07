import { HOST_TAG } from "./pageStyles.js";

export function isVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true, opacityProperty: false });
  const cs = getComputedStyle(el);
  return cs.display !== "none" && cs.visibility !== "hidden" && el.getClientRects().length > 0;
}

export function isHiddenFromAT(el) {
  return !!el.closest('[aria-hidden="true"], [hidden], [inert]') || !isVisible(el);
}

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

export function textAlternative(node, depth = 0) {
  if (depth > 20) return "";
  if (node.nodeType === Node.TEXT_NODE) return node.data;
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node;
  if (el.getAttribute("aria-hidden") === "true") return "";
  if (depth > 0 && !isVisible(el) && !(el instanceof SVGElement)) return "";
  const label = el.getAttribute("aria-label");
  if (label && clean(label)) return ` ${label} `;
  if (el.matches("img, area, input[type='image']")) return ` ${el.getAttribute("alt") || ""} `;
  if (el instanceof SVGSVGElement) {
    const t = el.querySelector(":scope > title");
    return t ? ` ${t.textContent} ` : "";
  }
  if (el.matches("script, style, template, noscript")) return "";
  let out = "";
  for (const child of el.childNodes) out += textAlternative(child, depth + 1);
  const display = el.nodeType === 1 ? getComputedStyle(el).display : "inline";
  return display.startsWith("inline") ? out : ` ${out} `;
}

const NAME_FROM_CONTENT =
  'a, button, summary, h1, h2, h3, h4, h5, h6, td, th, caption, legend, option, label, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="heading"], [role="cell"], [role="columnheader"], [role="rowheader"], [role="switch"], [role="checkbox"], [role="radio"], [role="treeitem"], [role="tooltip"]';

export function accNameWithSource(el) {
  const doc = el.ownerDocument;
  const ids = el.getAttribute("aria-labelledby");
  if (ids) {
    const name = clean(
      ids
        .split(/\s+/)
        .map((id) => doc.getElementById(id))
        .filter(Boolean)
        .map((n) => textAlternative(n))
        .join(" "),
    );
    if (name) return { name, from: "aria-labelledby" };
  }
  const label = clean(el.getAttribute("aria-label"));
  if (label) return { name: label, from: "aria-label" };

  if (el.matches("img, area, input[type='image']")) {
    const alt = el.getAttribute("alt");
    if (alt !== null) return { name: clean(alt), from: "alt" };
  }
  if (el.matches("input, textarea, select, meter, progress, output")) {
    const labels = el.labels ? [...el.labels] : [];
    const name = clean(labels.map((l) => textAlternative(l)).join(" "));
    if (name) return { name, from: "label" };
    if (el.matches("input[type='button'], input[type='submit'], input[type='reset']")) {
      const v = clean(el.value) || (el.type === "submit" ? "Submit" : el.type === "reset" ? "Reset" : "");
      if (v) return { name: v, from: "value" };
    }
  }
  if (el.matches("fieldset")) {
    const legend = el.querySelector(":scope > legend");
    if (legend) return { name: clean(textAlternative(legend)), from: "legend" };
  }
  if (el.matches("figure")) {
    const cap = el.querySelector(":scope > figcaption");
    if (cap) return { name: clean(textAlternative(cap)), from: "figcaption" };
  }
  if (el.matches("table")) {
    const cap = el.querySelector(":scope > caption");
    if (cap) return { name: clean(textAlternative(cap)), from: "caption" };
  }
  if (el instanceof SVGSVGElement) {
    const t = el.querySelector(":scope > title");
    if (t && clean(t.textContent)) return { name: clean(t.textContent), from: "title" };
  }
  if (el.matches(NAME_FROM_CONTENT)) {
    const text = clean(textAlternative(el));
    if (text) return { name: text, from: "content" };
  }
  const title = clean(el.getAttribute("title"));
  if (title) return { name: title, from: "title" };
  const placeholder = clean(el.getAttribute("placeholder"));
  if (placeholder) return { name: placeholder, from: "placeholder" };
  return { name: "", from: "" };
}

export const accName = (el) => accNameWithSource(el).name;

const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [tabindex], [contenteditable=""], [contenteditable="true"], audio[controls], video[controls]';

export function isFocusable(el) {
  if (!el.matches(FOCUSABLE) || el.matches(":disabled")) return false;
  const t = el.getAttribute("tabindex");
  return t === null || Number(t) >= -1;
}

export function focusables(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter((el) => !el.matches(":disabled"));
}

export function goTo(el, { reducedMotion = false } = {}) {
  if (!el || !el.isConnected) return;
  if (!isFocusable(el)) {
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true });
  }
  el.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
  flash(el);
}

export function flash(el, ms = 2200) {
  el.setAttribute("data-adapt-flash", "");
  setTimeout(() => el.removeAttribute("data-adapt-flash"), ms);
}

export function describe(el) {
  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : "";
  let hint = accName(el);
  if (!hint && el.matches("img, source, video, audio, iframe")) {
    const src = el.getAttribute("src") || el.currentSrc || "";
    hint = src.split(/[?#]/)[0].split("/").pop() || "";
  }
  if (!hint && el.matches("input, select, textarea")) hint = el.getAttribute("type") || tag;
  if (!hint) hint = clean(el.textContent).slice(0, 60);
  if (hint.length > 60) hint = `${hint.slice(0, 57)}…`;
  return { tag: `<${tag}${id}>`, hint };
}

export const inWidget = (el) => !!el.closest?.(HOST_TAG);

export function headings(doc) {
  return [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')]
    .filter((el) => !inWidget(el) && !isHiddenFromAT(el))
    .map((el) => {
      const level = Number(el.getAttribute("aria-level")) || Number(el.tagName[1]) || 2;
      return { el, level, name: accName(el) };
    });
}

const LANDMARK_SELECTOR =
  'header, nav, main, aside, footer, search, form, section, [role="banner"], [role="navigation"], [role="main"], [role="complementary"], [role="contentinfo"], [role="search"], [role="form"], [role="region"]';

function landmarkRole(el) {
  const role = el.getAttribute("role");
  if (role) return role;
  const tag = el.tagName.toLowerCase();
  const scoped = el.parentElement?.closest('article, aside, main, nav, section, [role="article"], [role="complementary"], [role="main"], [role="navigation"], [role="region"]');
  switch (tag) {
    case "header":
      return scoped ? null : "banner";
    case "footer":
      return scoped ? null : "contentinfo";
    case "nav":
      return "navigation";
    case "main":
      return "main";
    case "aside":
      return "complementary";
    case "search":
      return "search";
    case "form":
      return accName(el) ? "form" : null;
    case "section":
      return accName(el) ? "region" : null;
    default:
      return null;
  }
}

export function landmarks(doc) {
  return [...doc.querySelectorAll(LANDMARK_SELECTOR)]
    .filter((el) => !inWidget(el) && !isHiddenFromAT(el))
    .map((el) => ({ el, role: landmarkRole(el), name: clean(el.getAttribute("aria-label")) || nameFromRefs(el) }))
    .filter((l) => l.role);
}

function nameFromRefs(el) {
  const ids = el.getAttribute("aria-labelledby");
  if (!ids) return "";
  return clean(ids.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent || "").join(" "));
}

export function links(doc) {
  return [...doc.querySelectorAll("a[href]")]
    .filter((el) => !inWidget(el) && !isHiddenFromAT(el))
    .map((el) => ({ el, name: accName(el), href: el.getAttribute("href") }));
}
