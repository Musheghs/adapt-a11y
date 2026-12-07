import { HOST_TAG } from "./pageStyles.js";
import { createSheet } from "./sheet.js";

const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable="false"])';
const ROLES = ["button", "link", "checkbox", "switch", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio", "treeitem"];
const ROLE_SELECTOR = ROLES.map((r) => `[role="${r}"]`).join(", ");
const COMPOSITE = '[role="listbox"], [role="menu"], [role="menubar"], [role="tablist"], [role="tree"], [role="grid"], [role="radiogroup"], [role="combobox"]';
const SPACE_ROLES = new Set(["button", "checkbox", "switch", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio", "tab", "treeitem"]);
const SKIP_TAG = "adapt-skip";
const SKIPPY = /skip|jump|main|content|navigation/i;
const SKIP_CSS = `:host {
  all: initial !important;
  position: fixed !important;
  top: 0 !important;
  left: 0 !important;
  z-index: 2147483646 !important;
  display: block !important;
  width: 0 !important;
  height: 0 !important;
}
a {
  position: fixed;
  top: 12px;
  left: 12px;
  padding: 10px 16px;
  border-radius: 999px;
  background: #1d1d1f;
  color: #ffffff;
  font: 600 15px/1.2 -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "Helvetica Neue", system-ui, "Segoe UI", Roboto, Arial, sans-serif;
  text-decoration: none;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.24);
  transform: translateY(calc(-100% - 24px));
  outline: none;
}
a:focus {
  transform: none;
}
a:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: -5px;
}
@media (prefers-reduced-motion: no-preference) {
  a {
    transition: transform 200ms cubic-bezier(0.2, 0, 0, 1);
  }
}`;

const pinned = (el) => {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const p = getComputedStyle(n).position;
    if (p === "fixed" || p === "sticky") return n;
  }
  return null;
};

export function createKeyboard(doc, { S } = {}) {
  const added = new Map();
  const keyed = new WeakSet();
  let on = false;
  let observer = null;
  let timer = 0;
  let queue = [];
  let skip = null;

  const inside = (el) => el.closest(HOST_TAG) || el.closest(SKIP_TAG);
  const name = (el) => (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || "").replace(/\s+/g, " ").trim();

  function fix(el, role) {
    if (added.has(el) || el.hasAttribute("tabindex") || el.closest("[inert], [aria-hidden='true']")) return;
    const note = { role: null, label: null };
    el.setAttribute("tabindex", "0");
    if (role && !el.hasAttribute("role")) {
      el.setAttribute("role", role);
      note.role = role;
    }
    if (!name(el)) {
      const inner = el.querySelector("img[alt]:not([alt='']), svg title, [aria-label]");
      const label = inner?.getAttribute("alt") || inner?.getAttribute("aria-label") || inner?.textContent || "";
      if (label.trim()) {
        el.setAttribute("aria-label", label.trim());
        note.label = true;
      }
    }
    added.set(el, note);
    keyed.add(el);
  }

  function roleFixes(list) {
    const reachable = new Map();
    const open = (composite) => {
      if (!reachable.has(composite)) reachable.set(composite, composite.matches(FOCUSABLE) || composite.hasAttribute("aria-activedescendant") || !!composite.querySelector(FOCUSABLE));
      return !reachable.get(composite);
    };
    const todo = list.filter((el) => {
      if (el.matches(FOCUSABLE) || inside(el)) return false;
      const composite = el.closest(COMPOSITE);
      return !composite || open(composite);
    });
    for (const el of todo) fix(el, null);
  }

  function pointerFix(el) {
    if (el.matches(FOCUSABLE) || el.closest(`${FOCUSABLE}, label`) || el.querySelector(FOCUSABLE) || inside(el)) return;
    if (el === doc.body || el === doc.documentElement || !el.getClientRects().length) return;
    const text = (el.innerText || "").trim();
    fix(el, text.length <= 80 ? "button" : null);
  }

  const pointy = (cs) => /(^|,\s*)pointer$/.test(cs.cursor);

  function scanTree(root) {
    if (!root || root.nodeType !== 1 || inside(root)) return;
    roleFixes([...(root.matches(ROLE_SELECTOR) ? [root] : []), ...root.querySelectorAll(ROLE_SELECTOR)]);
    if (root.matches("[onclick]")) pointerFix(root);
    for (const el of root.querySelectorAll("[onclick]")) pointerFix(el);
    const cursorAttr = doc.documentElement.getAttribute("data-adapt-cursor");
    if (cursorAttr !== null) doc.documentElement.removeAttribute("data-adapt-cursor");
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.localName === "svg" || n.localName === "script" || n.localName === "style" || n.localName === HOST_TAG || n.localName === SKIP_TAG ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const hits = [];
    for (let el = root; el; el = walker.nextNode()) {
      if (el.matches(FOCUSABLE) || el.localName === "label") continue;
      if (!pointy(getComputedStyle(el))) continue;
      const parent = el.parentElement;
      if (parent && pointy(getComputedStyle(parent))) continue;
      hits.push(el);
    }
    if (cursorAttr !== null) doc.documentElement.setAttribute("data-adapt-cursor", cursorAttr);
    for (const el of hits) pointerFix(el);
  }

  function flush() {
    timer = 0;
    if (!on || !doc.body) return;
    const roots = queue.filter((n) => n.isConnected && !queue.some((m) => m !== n && m.contains(n)));
    queue = [];
    for (const r of roots) scanTree(r);
    placeSkip();
  }

  const later = (nodes) => {
    queue.push(...nodes);
    if (!timer) timer = setTimeout(flush, 300);
  };

  function onKey(e) {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target;
    if (!(el instanceof Element) || !keyed.has(el) || !added.has(el)) return;
    const role = el.getAttribute("role") || "";
    const space = e.key === " " && (SPACE_ROLES.has(role) || !role);
    if (e.key !== "Enter" && !space) return;
    e.preventDefault();
    el.click();
  }

  function mainTarget() {
    return doc.querySelector('main, [role="main"]') || doc.getElementById("main") || doc.getElementById("content") || doc.getElementById("main-content") || doc.querySelector("h1");
  }

  function hasSkip() {
    const first = [...doc.body.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !inside(el)).slice(0, 4);
    return first.some((a) => a.matches('a[href^="#"]') && a.getAttribute("href").length > 1 && (SKIPPY.test(a.textContent) || SKIPPY.test(a.getAttribute("href"))));
  }

  function placeSkip() {
    if (!on || !doc.body) return;
    if (!skip) {
      const target = mainTarget();
      if (!target || hasSkip()) return;
      const host = doc.createElement(SKIP_TAG);
      const shadow = host.attachShadow({ mode: "closed" });
      createSheet(shadow, SKIP_CSS, "skip");
      const a = doc.createElement("a");
      a.href = "#";
      a.tabIndex = 0;
      a.textContent = S?.keyboard?.skip || "Skip to content";
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const t = mainTarget();
        if (!t) return;
        if (!t.matches(FOCUSABLE)) {
          t.setAttribute("tabindex", "-1");
          t.addEventListener("blur", () => t.getAttribute("tabindex") === "-1" && t.removeAttribute("tabindex"), { once: true });
        }
        t.focus({ preventScroll: true });
        const header = cover(innerWidth / 2, 2, t);
        const top = scrollY + t.getBoundingClientRect().top - (header ? header.getBoundingClientRect().bottom + 12 : 0);
        scrollTo({ top: Math.max(0, top), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      });
      shadow.append(a);
      skip = host;
    }
    if (doc.body.firstChild !== skip) doc.body.prepend(skip);
  }

  function cover(x, y, el) {
    if (y < 0 || y > innerHeight) return null;
    const top = doc.elementFromPoint(Math.min(Math.max(x, 1), innerWidth - 1), y);
    if (!top || top === el || el.contains(top) || top.contains(el) || inside(top)) return null;
    const p = pinned(top);
    return p && p.getBoundingClientRect().height < innerHeight * 0.5 ? p : null;
  }

  function unobscure(e) {
    const el = e.target;
    if (!(el instanceof Element) || inside(el)) return;
    let visible = false;
    try {
      visible = el.matches(":focus-visible");
    } catch {}
    if (!visible) return;
    requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = r.left + r.width / 2;
      const above = cover(x, r.top + 2, el);
      if (above) return scrollBy({ top: -(above.getBoundingClientRect().bottom - r.top + 12), behavior: "instant" });
      const below = cover(x, r.bottom - 2, el);
      if (below) scrollBy({ top: r.bottom - below.getBoundingClientRect().top + 12, behavior: "instant" });
    });
  }

  function start() {
    queue = [doc.body];
    flush();
    observer = new MutationObserver((records) => {
      const nodes = [];
      for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 && !inside(n)) nodes.push(n);
      if (nodes.length) later(nodes);
    });
    observer.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("keydown", onKey);
    doc.addEventListener("focusin", unobscure);
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    clearTimeout(timer);
    timer = 0;
    queue = [];
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("focusin", unobscure);
    for (const [el, note] of added) {
      el.removeAttribute("tabindex");
      if (note.role) el.removeAttribute("role");
      if (note.label) el.removeAttribute("aria-label");
    }
    added.clear();
    skip?.remove();
    skip = null;
  }

  return {
    configure({ keyboardFix }) {
      const want = !!keyboardFix;
      if (want === on) return;
      on = want;
      if (!doc.body) return;
      on ? start() : stop();
    },
    get fixed() {
      return added.size;
    },
    destroy() {
      this.configure({});
    },
  };
}
