import { HOST_TAG } from "./pageStyles.js";

const SKIP = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "TITLE", "META", "LINK",
  "IFRAME", "OBJECT", "EMBED", "CANVAS", "VIDEO", "AUDIO", "IMG", "PICTURE", "BR", "WBR",
]);
const CONTROLS = 'input:not([type="hidden"]), textarea, select, button';
const ATTR = "data-adapt-fs";
const GROWTH_CAP = 24;
const LOCAL = ["data-adapt-text", "data-adapt-lh"];
const UNSCALED = "data-adapt-unscaled";
const MEASURING = "data-adapt-measuring";
const SIZING = /font|line-height|zoom/i;

export function createTextScale(doc, write) {
  const root = doc.documentElement;
  const rules = new Map([["", `html[data-adapt-text] [${UNSCALED}]{--adapt-text-scale:1 !important}[${MEASURING}],[${MEASURING}] *{transition:none !important}`]]);
  let scale = 1;
  let observer = null;
  let pending = new Set();
  let changed = new Set();
  let frame = 0;
  let changedTimer = 0;
  let resizeTimer = 0;
  let rootFont = root.style.fontSize;

  function skippable(el) {
    return !el || SKIP.has(el.tagName) || el.closest(`svg, math, [data-adapt-ignore], ${HOST_TAG}`);
  }

  function collect(node, out) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data.trim() && !skippable(node.parentElement)) out.add(node.parentElement);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || skippable(node)) return;
    if (node.matches(CONTROLS)) out.add(node);
    for (const el of node.querySelectorAll(CONTROLS)) if (!skippable(el)) out.add(el);
    const walker = doc.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const p = t.parentElement;
      if (t.data.trim() && p && !out.has(p) && !skippable(p)) out.add(p);
    }
  }

  function ensureRule(key, px, ratio) {
    if (rules.has(key)) return;
    const grow = Math.min(px, GROWTH_CAP);
    let css = `html[data-adapt-text] [${ATTR}="${key}"]{font-size:calc(${px}px + ${grow}px * (var(--adapt-text-scale) - 1)) !important}`;
    if (ratio !== "n")
      css += `html[data-adapt-text]:not([data-adapt-lh]) [${ATTR}="${key}"]:not([${UNSCALED}]){line-height:${ratio / 100} !important}`;
    rules.set(key, css);
  }

  function keyOf(el) {
    const cs = getComputedStyle(el);
    const px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    if (!px) return null;
    const lh = parseFloat(cs.lineHeight);
    const ratio = Number.isNaN(lh) ? "n" : Math.round((lh / px) * 100);
    const key = `${px}-${ratio}`;
    ensureRule(key, px, ratio);
    return key;
  }

  function commit(pairs, before) {
    if (rules.size !== before) write([...rules.values()].join("\n"));
    for (const [el, key] of pairs) if (key && el.getAttribute(ATTR) !== key) el.setAttribute(ATTR, key);
  }

  function settle(marked, last) {
    if (last) void getComputedStyle(last).fontSize;
    for (const el of marked) el.removeAttribute(MEASURING);
  }

  function measure(elements) {
    const todo = [];
    for (const el of elements) if (el.isConnected) todo.push(el);
    if (!todo.length) return;
    root.setAttribute(MEASURING, "");
    const saved = LOCAL.map((n) => [n, root.getAttribute(n)]).filter(([, v]) => v !== null);
    for (const [n] of saved) root.removeAttribute(n);
    const before = rules.size;
    const pairs = todo.map((el) => [el, keyOf(el)]);
    for (const [n, v] of saved) root.setAttribute(n, v);
    commit(pairs, before);
    settle([root], todo[todo.length - 1]);
  }

  function measureWithin(scopes) {
    const tops = [];
    for (const n of scopes) {
      const top = n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement;
      if (top?.isConnected && !tops.includes(top)) tops.push(top);
    }
    const roots = tops.filter((t) => !tops.some((o) => o !== t && o.contains(t)));
    const els = new Set();
    for (const t of roots) collect(t, els);
    if (!els.size) return;
    if (root.hasAttribute("data-adapt-lh")) return measure(els);
    const held = [];
    const anchors = new Set();
    for (const t of roots) {
      for (const el of t.matches(`[${ATTR}]`) ? [t, ...t.querySelectorAll(`[${ATTR}]`)] : t.querySelectorAll(`[${ATTR}]`)) held.push([el, el.getAttribute(ATTR)]);
      const anchor = t.parentElement?.closest(`[${ATTR}]`);
      if (anchor) anchors.add(anchor);
    }
    const marked = [...anchors, ...roots];
    for (const el of marked) el.setAttribute(MEASURING, "");
    for (const [el] of held) el.removeAttribute(ATTR);
    for (const a of anchors) a.setAttribute(UNSCALED, "");
    const before = rules.size;
    const old = new Map(held);
    const list = [...els];
    const pairs = list.map((el) => [el, keyOf(el) ?? old.get(el)]);
    for (const a of anchors) a.removeAttribute(UNSCALED);
    for (const [el, key] of held) if (!els.has(el)) el.setAttribute(ATTR, key);
    commit(pairs, before);
    settle(marked, list[list.length - 1]);
  }

  function flush() {
    frame = 0;
    const scopes = [...pending];
    pending = new Set();
    measureWithin(scopes);
  }

  function flushChanged() {
    changedTimer = 0;
    const scopes = [...changed];
    changed = new Set();
    measureWithin(scopes);
  }

  function onMutations(records) {
    for (const r of records) {
      if (r.type === "childList") {
        for (const n of r.addedNodes) if (n.nodeType !== Node.TEXT_NODE || !n.parentElement?.hasAttribute(ATTR)) pending.add(n);
      } else if (r.type === "characterData") {
        if (!r.target.parentElement?.hasAttribute(ATTR)) pending.add(r.target);
      } else if (r.type === "attributes" && r.target.nodeType === 1) {
        const t = r.target;
        if (r.attributeName === "style") {
          if (!SIZING.test(r.oldValue || "") && !SIZING.test(t.getAttribute("style") || "")) continue;
          if (t === root) {
            if (root.style.fontSize === rootFont) continue;
            rootFont = root.style.fontSize;
          }
        }
        if (t.closest(HOST_TAG)) continue;
        changed.add(t);
      }
    }
    if (pending.size && !frame) frame = requestAnimationFrame(flush);
    if (changed.size && !changedTimer) changedTimer = setTimeout(flushChanged, 120);
  }

  function remeasureAll() {
    const els = new Set();
    if (doc.body) collect(doc.body, els);
    measure(els);
  }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(remeasureAll, 200);
  }

  function clear() {
    doc.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
  }

  function start() {
    if (observer || !doc.body) return;
    write([...rules.values()].join("\n"));
    remeasureAll();
    observer = new MutationObserver(onMutations);
    observer.observe(doc.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style"],
      attributeOldValue: true,
    });
    window.addEventListener("resize", onResize);
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    pending = new Set();
    clearTimeout(changedTimer);
    changedTimer = 0;
    changed = new Set();
    clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    clear();
  }

  return {
    set(value) {
      scale = value;
      if (scale === 1) {
        root.style.removeProperty("--adapt-text-scale");
        root.removeAttribute("data-adapt-text");
        stop();
      } else {
        root.style.setProperty("--adapt-text-scale", String(scale));
        start();
        root.setAttribute("data-adapt-text", "");
      }
    },
    destroy() {
      stop();
      root.removeAttribute("data-adapt-text");
      root.style.removeProperty("--adapt-text-scale");
    },
  };
}
