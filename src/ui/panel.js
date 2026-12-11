import css from "./panel.css?inline";
import { icon } from "./icons.js";
import { esc, pill, segmented } from "./controls.js";
import { createTiles } from "./tiles.js";
import { createReaderView } from "./reader.js";
import { slideHint } from "./hint.js";
import { EASE, EASE_OUT, EASE_IN, FADE_IN, FAST, BASE, SLOW, tween } from "./motion.js";
import { spring } from "../engine/spring.js";
import { BY_KEY, PROFILES, DEFAULTS, activeCount, profileIsOn } from "../settings.js";
import { fill } from "../strings.js";
import { PACK_LANGS, DEVICE_ONLY, deviceTranslates, nativeName } from "../locales.js";
import { cursors, CURSOR_COLORS, HIGHLIGHT_COLORS, CAPTION_STYLES } from "../engine/pageStyles.js";
import { HOVER_THEMES } from "../engine/hoverText.js";
import { headings, landmarks, links, goTo, describe } from "../engine/a11y.js";
import { runChecks, coveredBy, STANDARDS, STANDARD_SOURCES } from "../engine/audit.js";
import { filterMatrix, toFeValues } from "../engine/colorFilters.js";
import { base } from "../engine/translate.js";
import { createSheet, hydrate } from "../engine/sheet.js";
import { trusted } from "../engine/trusted.js";
import { points } from "../engine/summary.js";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const SUGGESTED = ["contrast", "textScale", "listen", "reader", "boldText", "captions", "reduceMotion"];
const clone = (el) => el.outerHTML.replace(/ style="[^"]*"/g, "");
const timing = (a) => (typeof a.effect?.getTiming === "function" ? a.effect.getTiming() : {});
const progress = (a) => (typeof a.effect?.getComputedTiming === "function" ? a.effect.getComputedTiming().progress : null) ?? 1;

function parseShortcut(spec) {
  if (!spec) return null;
  const parts = String(spec).toLowerCase().split("+").map((p) => p.trim());
  const key = parts.pop();
  if (!key || key.length !== 1) return null;
  return {
    alt: parts.includes("alt") || parts.includes("option"),
    shift: parts.includes("shift"),
    ctrl: parts.includes("ctrl") || parts.includes("control"),
    meta: parts.includes("meta") || parts.includes("cmd"),
    code: /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`,
    key: key.toUpperCase(),
  };
}

const MODS = ["ctrl", "alt", "shift", "meta"];
function shortcutText(sc, forAria = false) {
  const on = MODS.filter((m) => sc[m]);
  if (forAria) return [...on.map((m) => ({ ctrl: "Control", alt: "Alt", shift: "Shift", meta: "Meta" })[m]), sc.key].join("+");
  if (isMac) return on.map((m) => ({ ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘" })[m]).join("") + sc.key;
  return [...on.map((m) => ({ ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" })[m]), sc.key].join(" + ");
}

const TRIGGER_ICON = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="6.75" r="1.35" fill="currentColor" stroke="none"/><path d="m7 9.75 5 1.25 5-1.25"/><path d="M12 11v3.5"/><path d="m9.25 18.25 2.75-3.75 2.75 3.75"/></svg>`;

const GROUP_TAB = { profiles: "adjust", text: "adjust", color: "adjust", reading: "adjust", content: "adjust", media: "adjust", pointer: "adjust", button: "adjust" };

const LEGACY = {
  hearing: "media",
  video: "media",
  sound: "media",
  captions: "media",
  motion: "content",
  keyboard: "pointer",
  read: "reading",
  speech: "reading",
  listen: "reading",
  language: "reading",
  translate: "reading",
  tools: "reading",
  dictionary: "reading",
};

export function createPanel({ doc, host, store, engine, strings: S, config, aids }) {
  const shadow = host.attachShadow({ mode: "open" });
  const dir = config.dir || (getComputedStyle(doc.documentElement).direction === "rtl" ? "rtl" : "ltr");
  const shortcut = parseShortcut(config.shortcut);
  const shortcutLabel = shortcut ? shortcutText(shortcut) : "";
  const quiet = parseShortcut(config.quietShortcut);
  const launcherKind = config.launcher === "button" ? "button" : "tab";
  const configSide = config.position === "start" || config.position === "left" ? "start" : "end";
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches || store.get().reduceMotion;
  const tabNames = ["adjust", "navigate", ...(config.check ? ["check"] : [])];
  const TAB_ICONS = { adjust: "sliders-horizontal", navigate: "list-tree", check: "clipboard-check" };

  const ctx = {
    S,
    config,
    engine,
    dir,
    doc,
    stacks: config.fontStacks,
    shortcutLabel,
    quietLabel: quiet ? shortcutText(quiet) : "",
    quietAria: quiet ? shortcutText(quiet, true) : "",
    modifierLabel: isMac ? "⌥ Option" : "Alt",
    dictionaryKeys: isMac ? "⌥⇧D" : "Alt + Shift + D",
    passwordKeys: isMac ? "⌥⇧P" : "Alt + Shift + P",
  };

  const styles = createSheet(shadow, css, "panel");
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) hydrate(n);
  }).observe(shadow, { childList: true, subtree: true });
  shadow.innerHTML = trusted(`<div class="root" lang="${S.locale || "en"}" dir="${dir}" data-side="${configSide}" data-theme="light" data-launcher="${launcherKind}">
    <div class="aids"></div>
    <div class="dock">
      <div class="player" role="region" aria-label="${esc(S.player.region)}" hidden>
        <span class="player-label"><span class="player-bars" aria-hidden="true"><i></i><i></i><i></i></span>${esc(S.player.reading)}</span>
        <button type="button" class="player-stop">${icon("square", { size: 12 })}${esc(S.player.stop)}</button>
      </div>
      <div class="voice-help" hidden>
        <p class="voice-help-title">${esc(S.voice.helpTitle)}</p>
        <ul class="voice-help-list">${S.voice.help.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      </div>
      <div class="player voice-player" role="region" aria-label="${esc(S.voice.region)}" hidden>
        <span class="player-label"><span class="voice-mic" aria-hidden="true">${icon("mic", { size: 14 })}</span><span class="voice-text" aria-hidden="true"></span><span class="sr-only" aria-live="polite" data-voice-live></span></span>
        <button type="button" class="player-stop voice-stop">${icon("square", { size: 12 })}${esc(S.voice.stop)}</button>
      </div>
      <div class="trigger-wrap launcher-wrap"${launcherKind === "button" ? "" : " hidden"}>
        <button type="button" class="trigger launcher" aria-haspopup="dialog" aria-expanded="false" aria-controls="adapt-panel"
          aria-label="${esc(S.trigger)}"${shortcut ? ` aria-keyshortcuts="${shortcutText(shortcut, true)}" aria-describedby="tip-desc"` : ""}>
          ${TRIGGER_ICON}
          <span class="badge" aria-hidden="true" hidden></span>
        </button>
        <span class="launcher-tip" aria-hidden="true">${esc(S.trigger)}${shortcut ? ` <kbd>${esc(shortcutLabel)}</kbd>` : ""}</span>
      </div>
    </div>

    <div class="edge-tab-wrap launcher-wrap"${launcherKind === "tab" ? "" : " hidden"}>
      <button type="button" class="edge-tab launcher is-intro" aria-haspopup="dialog" aria-expanded="false" aria-controls="adapt-panel"
        aria-label="${esc(S.trigger)}"${shortcut ? ` aria-keyshortcuts="${shortcutText(shortcut, true)}" aria-describedby="tip-desc"` : ""}>
        <span class="edge-tab-icon">${TRIGGER_ICON}</span>
        <span class="badge" aria-hidden="true" hidden></span>
      </button>
      <span class="launcher-tip" aria-hidden="true">${esc(S.trigger)}${shortcut ? ` <kbd>${esc(shortcutLabel)}</kbd>` : ""}</span>
    </div>
    ${shortcut ? `<span class="sr-only" id="tip-desc">${esc(fill(S.shortcutHint, { shortcut: shortcutLabel }))}</span>` : ""}

    <dialog class="panel" part="panel" id="adapt-panel" aria-labelledby="adapt-title" closedby="any">
      <span class="morph-icon" aria-hidden="true"></span>
      <span class="theme-veil" aria-hidden="true"></span>
      <div class="sheet">
        <div class="panel-header">
          <div class="panel-header-row">
            <div class="panel-titles">
              <h2 class="title" id="adapt-title" tabindex="-1">${esc(S.title)}</h2>
              <p class="panel-status" data-status></p>
            </div>
            <div class="panel-actions">
              <button type="button" class="button reset-button" data-action="reset" hidden>${esc(S.reset)}</button>
              <button type="button" class="icon-button icon-button--ghost language-button" data-action="language-open" aria-haspopup="dialog" aria-expanded="false" aria-controls="adapt-language-menu">${icon("languages", { size: 16 })}</button>
              <button type="button" class="icon-button icon-button--ghost" data-action="close" aria-label="${esc(S.close)}">${icon("x", { size: 16 })}</button>
            </div>
          </div>
        </div>

        <div class="nav-bar">
          <div class="tab-bar" role="tablist" aria-label="${esc(S.tabs.label)}">
            <span class="tab-lens" aria-hidden="true"></span>
            ${tabNames
              .map(
                (t, i) =>
                  `<button type="button" class="tab" role="tab" id="tab-${t}" data-tab="${t}" aria-controls="view-${t}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" aria-describedby="tab-${t}-count"><span class="tab-icon" aria-hidden="true">${icon(TAB_ICONS[t], { size: 24 })}<span class="tab-badge" hidden></span></span><span class="tab-label">${esc(S.tabs[t])}</span></button>`,
              )
              .join("")}
          </div>
          ${tabNames.map((t) => `<span class="sr-only" id="tab-${t}-count"></span>`).join("")}
          <div class="searchbox">
            <button type="button" class="search-button" data-action="search-open" aria-label="${esc(S.search.open)}" aria-keyshortcuts="/">${icon("search", { size: 20 })}</button>
            <input id="adapt-search" class="search-input" type="search" placeholder=" " aria-label="${esc(S.search.placeholder)}" autocomplete="off" spellcheck="false" tabindex="-1">
            <span class="slide-hint" aria-hidden="true"></span>
            <button type="button" class="search-clear" data-action="search-close" aria-label="${esc(S.search.close)}" tabindex="-1">${icon("x", { size: 12 })}</button>
          </div>
        </div>

        <div class="views">
          <section class="view" id="view-adjust" data-view="adjust" role="tabpanel" aria-labelledby="tab-adjust">
            <div class="scroller"><div class="view-body" data-body="adjust"></div></div>
          </section>
          <section class="view" id="view-navigate" data-view="navigate" role="tabpanel" aria-labelledby="tab-navigate" hidden>
            <div class="scroller">
              <div class="view-body">
                <div class="navigate-tools">
                  ${segmented({ label: S.tabs.navigate, nameAttr: "nav-kind", navKind: "1", options: ["headings", "landmarks", "links", "media"].map((k) => ({ value: k, label: S.navigator[k] })) })}
                  <div class="field-search">
                    ${icon("search", { size: 16 })}
                    <input class="filter-input navigate-filter" type="search" placeholder="${esc(S.navigator.search.headings)}" aria-label="${esc(S.navigator.search.headings)}" autocomplete="off" spellcheck="false">
                    <button type="button" class="search-clear field-clear" data-field-clear aria-label="${esc(S.search.clear)}" hidden>${icon("x", { size: 12 })}</button>
                  </div>
                </div>
                <p class="view-description" data-nav-count></p>
                <div class="outline-out"></div>
              </div>
            </div>
          </section>
          ${config.check ? `<section class="view" id="view-check" data-view="check" role="tabpanel" aria-labelledby="tab-check" hidden>
            <div class="scroller"><div class="view-body"><div class="check-view"></div></div></div>
          </section>` : ""}
          <section class="view view--results" id="view-search" data-view="search" aria-label="${esc(S.search.open)}" hidden>
            <div class="scroller"><div class="view-body">
              <p class="results-count" role="status"></p>
              <div class="results"></div>
            </div></div>
          </section>
        </div>

      </div>

      <div class="tray-layer" hidden>
        <div class="tray-scrim" data-action="tray-close"></div>
        <div class="tray" role="dialog" aria-modal="true" aria-labelledby="tray-title">
          <div class="tray-head">
            <span class="tray-icon" aria-hidden="true"></span>
            <h3 class="tray-title" id="tray-title" tabindex="-1"></h3>
            <button type="button" class="icon-button icon-button--ghost" data-action="tray-close" aria-label="${esc(S.close)}">${icon("x", { size: 16 })}</button>
          </div>
          <div class="tray-body"></div>
          <div class="tray-foot"><button type="button" class="done-button" data-action="tray-close">${esc(S.done)}</button></div>
        </div>
      </div>

      <div class="tooltip" aria-hidden="true" hidden></div>
      <div class="sr-only" role="status" aria-live="polite" data-live="inner"></div>
    </dialog>
    <div class="sr-only" role="status" aria-live="polite" data-live="outer"></div>
    <svg class="svg-defs" aria-hidden="true" focusable="false" width="0" height="0"><filter id="adapt-pv-filter" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/></filter></svg>
  </div>`);

  if (aids) shadow.querySelector(".aids")?.replaceWith(aids);
  const $ = (sel) => shadow.querySelector(sel);
  const $$ = (sel) => [...shadow.querySelectorAll(sel)];
  const root = $(".root");
  if (engine.summarySupported) engine.summaryAvailable().then((ok) => root.toggleAttribute("data-no-summary", !ok));
  const dialog = $(".panel");
  const sheet = $(".sheet");
  const morphIcon = $(".morph-icon");
  const veil = $(".theme-veil");
  const trigger = $(".trigger");
  const edge = $(".edge-tab");
  const edgeWrap = $(".edge-tab-wrap");
  const endIntro = () => edge.classList.remove("is-intro");
  edge.addEventListener("animationend", (e) => e.target === edge && endIntro());
  setTimeout(endIntro, 1400);
  const launch = launcherKind === "tab" ? edge : trigger;
  const launchWrap = launch.parentElement;
  const player = $(".player");
  const title = $("#adapt-title");
  const searchInput = $("#adapt-search");
  const bar = $(".nav-bar");
  const trayLayer = $(".tray-layer");
  const tray = $(".tray");
  const tooltip = $(".tooltip");
  const resetButton = $('[data-action="reset"]');
  let undo = null;

  root.style.setProperty("--launcher-offset-x", `${Number(config.offsetX) || 0}px`);
  root.style.setProperty("--launcher-offset-y", `${Number(config.offsetY) || 0}px`);

  function announce(message) {
    const region = $(`[data-live="${dialog.open ? "inner" : "outer"}"]`);
    region.textContent = "";
    setTimeout(() => (region.textContent = message), 60);
  }

  const probe = doc.createElement("span");
  probe.style.fontSize = "medium";
  shadow.append(probe);
  const basePx = parseFloat(getComputedStyle(probe).fontSize) || 16;
  probe.remove();

  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const themeFor = (pref) =>
    pref === "light" || pref === "dark" ? pref : config.theme === "dark" || (config.theme !== "light" && darkQuery.matches) ? "dark" : "light";
  let themePending = null;
  let veilToken = 0;
  function veilFade(change) {
    const token = ++veilToken;
    veil.style.background = getComputedStyle(dialog).backgroundColor;
    veil.getAnimations().forEach((a) => a.cancel());
    const inn = veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
    inn.onfinish = () => {
      change();
      if (token !== veilToken) return;
      const out = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 460, easing: "cubic-bezier(0.2, 0, 0.2, 1)", fill: "forwards" });
      out.onfinish = () => token === veilToken && out.cancel();
    };
  }
  function applyTheme() {
    const t = themeFor(store.get().appearance);
    if (root.dataset.theme === t || themePending === t) return;
    if (!dialog.open || reducedMotion()) {
      root.dataset.theme = t;
      return;
    }
    themePending = t;
    const seg = [...$$(".segmented")].find((el) => el.offsetParent && el.querySelector('[data-key="appearance"]'));
    const done = () => {
      if (themePending === t) themePending = null;
      if (seg) {
        seg.style.removeProperty("view-transition-name");
        seg.removeAttribute("data-live-control");
      }
      root.classList.remove("is-theming");
    };
    if (typeof dialog.startViewTransition === "function") {
      if (seg) {
        seg.style.setProperty("view-transition-name", "live");
        seg.setAttribute("data-live-control", "");
      }
      root.classList.add("is-theming");
      const vt = dialog.startViewTransition(() => {
        root.dataset.theme = t;
      });
      vt.ready.catch(() => {});
      vt.updateCallbackDone.catch(() => {});
      vt.finished.then(done, done);
      return;
    }
    setTimeout(
      () =>
        veilFade(() => {
          root.dataset.theme = t;
          done();
        }),
      180,
    );
  }
  applyTheme();
  darkQuery.addEventListener?.("change", applyTheme);
  const forcedQuery = matchMedia("(forced-colors: active)");

  let formatters = {};
  let trays = {};
  let built = false;
  let reader = null;

  function build() {
    if (built) return;
    built = true;
    reader = createReaderView({
      doc,
      mount: root,
      store,
      engine,
      S,
      stacks: config.fontStacks,
      onClose: () => launch.focus(),
    });
    const made = createTiles(ctx);
    formatters = made.formatters;
    trays = made.trays;
    $('[data-body="adjust"]').innerHTML = trusted(made.adjust);
    hydrate($('[data-body="adjust"]'));
    for (const id of openFolds) setFold(id, true, { animate: false });
    if (lastTranslation) setTranslation(lastTranslation);
    engine.translator?.probe?.().then(() => setTranslation(engine.translator.state));
  }

  let currentTab = "adjust";
  let drag = null;
  const tabbar = $(".tab-bar");
  const views = $(".views");
  const tabEls = () => $$(".tab");
  const viewOf = (name) => $(`[data-view="${name}"]`);
  const unit = () => parseFloat(root.style.getPropertyValue("--panel-unit")) || basePx;

  const lineFor = (tab) => ({ x: tab.offsetLeft, w: tab.offsetWidth });
  function setLine({ x, w }) {
    tabbar.style.setProperty("--lens-x", `${x}px`);
    tabbar.style.setProperty("--lens-width", `${w}px`);
  }
  let placing = 0;
  function placeSoon() {
    if (placing) return;
    placing = requestAnimationFrame(() => {
      placing = 0;
      placeIndicator();
    });
  }
  function placeIndicator() {
    const t = $(".tab[aria-selected='true']");
    if (!t || !t.offsetWidth || drag) return;
    setLine(lineFor(t));
    if (!tabbar.hasAttribute("data-ready")) requestAnimationFrame(() => tabbar.setAttribute("data-ready", ""));
  }
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => placeIndicator());
    ro.observe(tabbar);
    $$(".tab-inner").forEach((el) => ro.observe(el));
  }

  function selectTab(name, { focus = false, fromPx = 0, rendered = false } = {}) {
    if (!tabNames.includes(name)) return;
    if (searching) closeSearch({ restoreFocus: false });
    const from = tabNames.indexOf(currentTab);
    const to = tabNames.indexOf(name);
    const changed = from !== to;
    currentTab = name;
    tabEls().forEach((t, i) => {
      const on = i === to;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    placeIndicator();
    slide(changed ? viewOf(tabNames[from]) : null, viewOf(name), to > from ? 1 : -1, fromPx);
    if (changed && !rendered) renderTab();
  }

  let sliding = [];
  function settle() {
    const ends = sliding;
    sliding = [];
    for (const end of ends) end();
  }
  function track(a, after = () => {}) {
    let over = false;
    const t = timing(a);
    const timer = setTimeout(() => end(), (Number(t.duration ?? 500) || 0) + (t.delay || 0) + 60);
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      after();
      a.cancel();
    };
    a.onfinish = end;
    sliding.push(end);
  }
  const move = (x) => ({ transform: `translateX(${x}px)` });
  function slide(out, inn, direction, fromPx = 0) {
    settle();
    for (const v of $$(".view")) {
      if (v !== out && v !== inn) {
        v.hidden = true;
        v.style.transform = "";
      }
    }
    inn.hidden = false;
    inn.inert = false;
    inn.style.transform = "";
    if (!out || out === inn) return;
    out.style.transform = "";
    out.inert = true;
    const done = (a) =>
      track(a, () => {
        out.inert = false;
        if (out.dataset.view !== currentTab || searching) out.hidden = true;
      });
    if (reducedMotion()) {
      done(out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" }));
      track(inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "linear" }));
      return;
    }
    const sign = direction * (dir === "rtl" ? -1 : 1);
    if (fromPx) {
      const w = views.clientWidth;
      const opts = { duration: Math.max(FAST, SLOW * (1 - Math.abs(fromPx) / w)), easing: EASE_OUT, fill: "forwards" };
      done(out.animate([move(fromPx), move(-sign * w)], opts));
      track(inn.animate([move(fromPx + sign * w), move(0)], opts));
      return;
    }
    done(out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: FADE_IN, fill: "forwards" }));
    track(inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 90, easing: FADE_IN, fill: "backwards" }));
    const body = inn.querySelector(".view-body");
    if (body) cascade([...body.children], { base: 90, step: 32, max: 5, from: 10 });
  }

  const prerender = (name) => {
    if (name === "navigate") renderOutline();
    if (name === "check") {
      renderCheck();
      refresh(store.get());
    }
  };
  function dragBegin() {
    settle();
    hideTip();
    const i = tabNames.indexOf(currentTab);
    drag = { i, j: null, dx: 0, w: views.clientWidth, neighbor: null, samples: [], line0: lineFor(tabEls()[i]), seen: new Set() };
    tabbar.setAttribute("data-dragging", "");
  }
  function dragMove(dx, t) {
    const d = drag;
    const step = dx * (dir === "rtl" ? -1 : 1) < 0 ? 1 : -1;
    const j = d.i + step;
    const has = j >= 0 && j < tabNames.length;
    const x = has ? Math.max(-d.w, Math.min(d.w, dx)) : dx * 0.3;
    d.dx = x;
    d.samples.push({ x, t });
    if (d.samples.length > 6) d.samples.shift();
    viewOf(tabNames[d.i]).style.transform = `translateX(${x}px)`;
    const nb = has ? viewOf(tabNames[j]) : null;
    if (d.neighbor && d.neighbor !== nb) {
      d.neighbor.hidden = true;
      d.neighbor.style.transform = "";
    }
    d.neighbor = nb;
    d.j = has ? j : null;
    if (!nb) return setLine(d.line0);
    if (!d.seen.has(j)) {
      d.seen.add(j);
      prerender(tabNames[j]);
    }
    nb.hidden = false;
    nb.inert = true;
    nb.style.transform = `translateX(${x + (x < 0 ? d.w : -d.w)}px)`;
    const p = Math.min(1, Math.abs(x) / d.w);
    const to = lineFor(tabEls()[j]);
    setLine({ x: d.line0.x + (to.x - d.line0.x) * p, w: d.line0.w + (to.w - d.line0.w) * p });
  }
  function dragEnd() {
    const d = drag;
    if (!d) return;
    drag = null;
    tabbar.removeAttribute("data-dragging");
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const v = first && last && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
    const flick = Math.abs(v) > 0.4 && Math.sign(v) === Math.sign(d.dx);
    if (d.j !== null && (Math.abs(d.dx) > d.w / 3 || flick)) {
      selectTab(tabNames[d.j], { fromPx: d.dx, rendered: true });
      return;
    }
    const cur = viewOf(tabNames[d.i]);
    cur.style.transform = "";
    const opts = { duration: SLOW, easing: EASE_OUT, fill: "forwards" };
    track(cur.animate([move(d.dx), move(0)], opts));
    if (d.neighbor) {
      const nb = d.neighbor;
      const off = d.dx < 0 ? d.w : -d.w;
      nb.style.transform = "";
      track(nb.animate([move(d.dx + off), move(off)], opts), () => {
        if (nb.dataset.view !== currentTab) nb.hidden = true;
        nb.inert = false;
      });
    }
    placeIndicator();
  }
  const swipeBlocked = (t) => searching || trayOpen || reducedMotion() || t.closest?.('input[type="range"], .segmented, .themes, .stepper, .tray-layer');

  let touch = null;
  let swallowClick = false;
  views.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || swipeBlocked(e.target)) return;
    touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false };
  });
  views.addEventListener("pointermove", (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x0;
    const dy = e.clientY - touch.y0;
    if (!touch.on) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dy) >= Math.abs(dx)) return void (touch = null);
      touch.on = true;
      touch.x0 = e.clientX;
      try {
        views.setPointerCapture(e.pointerId);
      } catch {
      }
      dragBegin();
    }
    dragMove(e.clientX - touch.x0, e.timeStamp);
  });
  const touchEnd = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const was = touch.on;
    touch = null;
    if (!was) return;
    swallowClick = true;
    setTimeout(() => (swallowClick = false), 300);
    dragEnd();
  };
  views.addEventListener("pointerup", touchEnd);
  views.addEventListener("pointercancel", touchEnd);
  views.addEventListener("click", (e) => swallowClick && (e.stopPropagation(), e.preventDefault()), true);

  shadow.addEventListener("touchstart", () => {}, { passive: true });

  function setBadge(name, n) {
    const tab = $(`#tab-${name}`);
    const b = tab?.querySelector(".tab-badge");
    if (!b) return;
    const prev = Number(b.dataset.n || 0);
    if (n === prev) return;
    b.dataset.n = String(n);
    shadow.getElementById(`tab-${name}-count`).textContent = n ? fill(S.tabs.counts[name], { n }) : "";
    if (!n) {
      b.hidden = true;
      b.textContent = "";
    } else {
      const roll = !b.hidden && prev > 0 && !reducedMotion();
      b.hidden = false;
      b.innerHTML = trusted(roll
        ? `<span class="number-roll" data-dir="${n > prev ? "up" : "down"}"><span class="number-roll-digit number-roll-out">${prev}</span><span class="number-roll-digit number-roll-in">${n}</span></span>`
        : String(n));
    }
    placeSoon();
  }

  function renderTab() {
    if (currentTab === "navigate") renderOutline();
    if (currentTab === "check") {
      renderCheck();
      refresh(store.get());
    }
  }

  $(".tab-bar").addEventListener("keydown", (e) => {
    const i = tabNames.indexOf(currentTab);
    const fwd = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    let next = null;
    if (e.key === fwd) next = tabNames[(i + 1) % tabNames.length];
    else if (e.key === back) next = tabNames[(i - 1 + tabNames.length) % tabNames.length];
    else if (e.key === "Home") next = tabNames[0];
    else if (e.key === "End") next = tabNames[tabNames.length - 1];
    if (!next) return;
    e.preventDefault();
    selectTab(next, { focus: true });
  });

  const foldKey = `${config.storageKey}:open`;
  let openFolds = new Set();
  try {
    sessionStorage.removeItem(foldKey);
  } catch {
  }
  const FOLD_OPEN_MS = 520;
  const FOLD_CLOSE_MS = 400;
  const FOLD_OPEN = spring(12, FOLD_OPEN_MS, "cubic-bezier(0.4, 0, 0.1, 1)");
  const FOLD_CLOSE = spring(15, FOLD_CLOSE_MS, "cubic-bezier(0.4, 0, 0.1, 1)");
  root.style.setProperty("--ease-spring", spring(12, 520, "cubic-bezier(0.4, 0, 0.1, 1)"));
  root.style.setProperty("--easing-enter", spring(11, 420, "cubic-bezier(0.22, 1, 0.36, 1)"));
  const folding = new WeakMap();
  function disclose(head, open, { animate = true } = {}) {
    const body = shadow.getElementById(head.getAttribute("aria-controls"));
    const box = head.closest(".group--fold, .issue, .profiles-more");
    if (!body || !box) return;
    head.setAttribute("aria-expanded", String(open));
    body.inert = !open;
    const scroller = box.closest(".scroller");
    const from = body.getBoundingClientRect().height;
    const scrolled = scroller ? { top: scroller.scrollTop, max: scroller.scrollHeight - scroller.clientHeight } : null;
    for (const a of folding.get(body) || []) a.cancel();
    folding.delete(body);
    box.toggleAttribute("data-open", open);
    if (!animate || !body.isConnected || !box.offsetParent) return;
    if (reducedMotion()) {
      if (open) folding.set(body, [body.querySelector(".fold-content").animate([{ opacity: 0 }, { opacity: 1 }], { duration: BASE, easing: EASE })]);
      return;
    }
    const to = open ? body.getBoundingClientRect().height : 0;
    const ms = open ? FOLD_OPEN_MS : FOLD_CLOSE_MS;
    const anims = [body.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: ms, easing: open ? FOLD_OPEN : FOLD_CLOSE })];
    const content = body.querySelector(".fold-content");
    if (open) {
      anims.push(content.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 60, easing: FADE_IN, fill: "backwards" }));
      const items = content.querySelectorAll(":scope > .tiles > *, :scope > .features > *, :scope > .settings-card, :scope > .profiles > *, :scope > :not(.tiles, .features, .profiles)");
      anims.push(...cascade(items, { base: 40, step: 26, max: 10, from: 12 }));
      reveal(box, to);
    } else {
      anims.push(content.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE, fill: "forwards" }));
      const floor = scrolled ? Math.max(0, scrolled.max - from) : 0;
      if (scrolled && scrolled.top > floor + 0.5) {
        const lead = anims[0];
        const glide = () => {
          if (folding.get(body) !== anims) return;
          const p = Math.min(1, Math.max(0, progress(lead)));
          scroller.scrollTop = scrolled.top - (scrolled.top - floor) * p;
          if (lead.playState === "running") requestAnimationFrame(glide);
        };
        requestAnimationFrame(glide);
      }
    }
    folding.set(body, anims);
    const end = () => {
      if (folding.get(body) !== anims) return;
      folding.delete(body);
      for (const a of anims) a.cancel();
    };
    anims[0].onfinish = end;
    setTimeout(end, ms + 160);
  }
  let revealing = null;
  function reveal(box, grow) {
    const sc = box.closest(".scroller");
    if (!sc) return;
    const s = sc.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const head = box.querySelector(".fold-heading, .issue-toggle, .profiles-toggle").getBoundingClientRect();
    const over = head.bottom + grow - s.bottom + unit();
    if (over <= 0) return;
    const by = Math.min(over, b.top - s.top - unit() * 0.5);
    if (by <= 0) return;
    revealing?.();
    const start = sc.scrollTop;
    if (reducedMotion()) return void (sc.scrollTop = start + by);
    revealing = tween(520, "cubic-bezier(0.4, 0, 0.1, 1)", (p) => (sc.scrollTop = start + by * p));
  }
  function setFold(id, open, opts) {
    const head = $(`#gh-${id}.group-toggle`);
    if (!head) return;
    disclose(head, open, opts);
    if (open) openFolds.add(id);
    else openFolds.delete(id);
    try {
      sessionStorage.setItem(foldKey, JSON.stringify([...openFolds]));
    } catch {
    }
  }

  function jump(groupId) {
    const tab = GROUP_TAB[groupId];
    if (!tab) return;
    selectTab(tab);
    const g = $(`#g-${groupId}`);
    if (!g) return;
    setFold(groupId, true, { animate: false });
    const sc = g.closest(".scroller");
    sc.scrollTo({ top: Math.max(0, g.offsetTop - 8), behavior: reducedMotion() ? "auto" : "smooth" });
    (g.querySelector(".group-toggle") || g.querySelector(".group-title"))?.focus({ preventScroll: true });
  }

  $$(".scroller").forEach((sc) => sc.addEventListener("scroll", () => hideTip(), { passive: true }));

  let searching = false;
  function arrive(view, delay = 0) {
    view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: BASE, delay, easing: FADE_IN, fill: "backwards" });
  }
  function leave(view, then) {
    if (!live() || reducedMotion()) return then();
    const a = view.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: `0 ${-unit() * 0.375}px` }], { duration: 100, easing: FADE_IN, fill: "forwards" });
    view.leaving = a;
    a.onfinish = () => {
      if (view.leaving !== a) return;
      view.leaving = null;
      then();
      a.cancel();
    };
  }
  function cascade(els, { base = 0, step = 28, max = 8, from = 10, ms = 560 } = {}) {
    if (!live() || reducedMotion()) return [];
    return [...els].slice(0, max).map((el, i) => el.animate([{ translate: `0 ${from}px` }, { translate: "0 0" }], { duration: ms, delay: base + i * step, easing: FOLD_OPEN, fill: "backwards" }));
  }
  const live = () => dialog.open;
  const pose = (frame) => (reducedMotion() ? { opacity: frame.opacity } : frame);
  function rise(els, { step = 24, max = 14, from = 6, base = 0 } = {}) {
    if (!live()) return;
    [...els].slice(0, max).forEach((el, i) =>
      el.animate([pose({ opacity: 0, translate: `0 ${from}px` }), pose({ opacity: 1, translate: "0 0" })], { duration: SLOW, delay: base + i * step, easing: EASE_OUT, fill: "backwards" }),
    );
  }
  function swapText(el, text) {
    if (el.textContent === text) return;
    el.textContent = text;
    if (live()) el.animate([pose({ opacity: 0, translate: "0 4px" }), pose({ opacity: 1, translate: "0 0" })], { duration: BASE, easing: EASE_OUT });
  }
  function showHide(el, show, { y = 0, enter = true, force = false } = {}) {
    el.wanted = show;
    if (el.hidden !== show) {
      if (show && el.leaving) {
        el.leaving = false;
        el.getAnimations().forEach((a) => a.cancel());
      }
      return;
    }
    el.getAnimations().forEach((a) => a.cancel());
    if (!(force || live()) || !el.isConnected) {
      el.hidden = !show;
      return;
    }
    const away = pose({ opacity: 0, scale: 0.96, translate: `0 ${y}px` });
    const here = pose({ opacity: 1, scale: 1, translate: "0 0" });
    if (show) {
      el.hidden = false;
      if (enter) el.animate([away, here], { duration: SLOW, easing: EASE_OUT });
    } else {
      el.leaving = true;
      el.animate([here, away], { duration: FAST, easing: EASE }).onfinish = () => {
        if (!el.leaving) return;
        el.leaving = false;
        if (!el.wanted) el.hidden = true;
      };
    }
  }
  let searchFade = null;
  const searchHint = slideHint($(".searchbox .slide-hint"), { reduced: reducedMotion });
  function openSearch() {
    if (searching) return searchInput.focus();
    settle();
    if (searchFade) {
      searchFade.cancel();
      searchFade = null;
    }
    searching = true;
    bar.dataset.searching = "";
    tabbar.inert = true;
    searchInput.tabIndex = 0;
    $(".search-clear").tabIndex = 0;
    $(".search-button").tabIndex = -1;
    const names = $$("#view-adjust :is(.tile-title, .feature-title)").map((e) => e.textContent);
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    searchHint.set(S.search.hint, names.slice(0, 12));
    searchInput.focus();
    search();
    arrive($("#view-search"), 90);
  }
  function closeSearch({ restoreFocus = true } = {}) {
    if (!searching) return;
    searching = false;
    delete bar.dataset.searching;
    searchHint.stop();
    tabbar.inert = false;
    searchInput.tabIndex = -1;
    $(".search-clear").tabIndex = -1;
    $(".search-button").tabIndex = 0;
    const results = $("#view-search");
    const view = $(`[data-view="${currentTab}"]`);
    if (view.leaving) {
      view.leaving.cancel();
      view.leaving = null;
    }
    const wasHidden = view.hidden;
    view.hidden = false;
    if (wasHidden && dialog.open) {
      arrive(view, 90);
      const body = view.querySelector(".view-body");
      if (body) cascade([...body.children], { base: 90, step: 32, max: 5, from: 8 });
    }
    const finish = () => {
      if (searching) return;
      searchFade = null;
      results.getAnimations().forEach((a) => a.cancel());
      results.hidden = true;
      $(".results").innerHTML = trusted("");
      searchInput.value = "";
    };
    if (dialog.open && !results.hidden) {
      searchFade?.cancel();
      const fadeOut = results.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: FADE_IN, fill: "forwards" });
      searchFade = fadeOut;
      fadeOut.onfinish = () => searchFade === fadeOut && finish();
    } else finish();
    if (restoreFocus) $(".search-button").focus();
  }

  function search() {
    const q = searchInput.value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const results = $(".results");
    const view = $("#view-search");
    const entering = view.hidden;
    for (const v of $$(".view")) {
      if (v === view || v.hidden || v.leaving) continue;
      if (entering) leave(v, () => searching && (v.hidden = true));
      else v.hidden = true;
    }
    view.hidden = false;
    const hits = [];
    if (!words.length) {
      const tiles = SUGGESTED.map((id) => $(`#view-adjust [data-tile="${id}"]`)).filter(Boolean);
      hits.push({ label: S.search.suggested, tiles, profiles: [], n: tiles.length });
    }
    for (const g of words.length ? $$(".view:not(#view-search) .group") : []) {
      const tiles = [...g.querySelectorAll(".tiles > [data-search], .settings-row[data-search], .feature[data-search]")].filter((t) =>
        words.every((w) => (t.dataset.search || "").includes(w)),
      );
      const profiles = g.dataset.group === "profiles" ? [...g.querySelectorAll(".profile")].filter((p) => words.every((w) => `${p.textContent} ${p.dataset.tip}`.toLowerCase().includes(w))) : [];
      if (tiles.length || profiles.length) hits.push({ key: g.dataset.group, label: (g.querySelector(".group-name") || g.querySelector(".group-title")).textContent, tiles, profiles, n: tiles.length + profiles.length });
    }
    const n = hits.reduce((sum, h) => sum + h.n, 0);
    const none = fill(S.search.empty, { q: searchInput.value.trim() });
    $(".results-count").textContent = !words.length ? "" : n === 0 ? none : n === 1 ? S.search.one : fill(S.search.results, { n });
    if (!n) {
      results.innerHTML = trusted(`<div class="empty"><span class="empty-icon" aria-hidden="true">${icon("search", { size: 20 })}</span><p class="empty-title" aria-hidden="true">${esc(none)}</p><p>${esc(S.search.emptyHint)}</p><button type="button" class="button" data-search-clear>${esc(S.search.clear)}</button></div>`);
      return;
    }
    results.innerHTML = trusted(hits
      .map(({ label, tiles, profiles }) => {
        return `<section class="group" aria-label="${esc(label)}"><header class="group-header"><h3 class="group-title">${esc(label)}</h3></header>
          ${profiles.length ? `<div class="profiles">${profiles.map(clone).join("")}</div>` : ""}
          ${tiles.length ? `<div class="tiles">${tiles.map((t) => (t.classList.contains("settings-row") ? `<div class="settings-card">${clone(t)}</div>` : clone(t))).join("")}</div>` : ""}
        </section>`;
      })
      .join(""));
    const map = new Map();
    for (const el of results.querySelectorAll("[id]")) {
      const id = `s-${el.id}`;
      map.set(el.id, id);
      el.id = id;
    }
    for (const el of results.querySelectorAll("[aria-labelledby], [aria-describedby], [aria-controls]")) {
      for (const a of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
        const v = el.getAttribute(a);
        if (v) el.setAttribute(a, v.split(/\s+/).map((t) => map.get(t) || t).join(" "));
      }
    }
    for (const r of results.querySelectorAll('input[type="radio"]')) r.name = `s-${r.name}`;
    refresh(store.get());
    rise(results.querySelectorAll(".group"), { step: 40, max: 6, from: 8 });
    $("#view-search .scroller").scrollTop = 0;
  }

  const nothing = (name, text) => `<div class="empty"><span class="empty-icon" aria-hidden="true">${icon(name, { size: 20 })}</span><p class="empty-title">${esc(text)}</p></div>`;
  const noMatch = () => `<div class="empty"><span class="empty-icon" aria-hidden="true">${icon("search", { size: 20 })}</span><p class="empty-title">${esc(fill(S.search.empty, { q: ($(".navigate-filter")?.value || "").trim() }))}</p><p>${esc(S.navigator.empty.filterHint)}</p><button type="button" class="button" data-nav-clear>${esc(S.search.clear)}</button></div>`;
  let navKind = "headings";
  let navItems = [];
  let mediaList = [];
  let untrack = () => {};
  let transcriptRun = 0;
  const clock = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const mm = String(Math.floor((s % 3600) / 60));
    const ss = String(s % 60).padStart(2, "0");
    return h ? `${h}:${mm.padStart(2, "0")}:${ss}` : `${mm}:${ss}`;
  };
  const mediaName = (m, i) =>
    (m.getAttribute("aria-label") || m.getAttribute("title") || m.closest("figure")?.querySelector("figcaption")?.textContent || "").replace(/\s+/g, " ").trim() ||
    fill(m.localName === "audio" ? S.navigator.audioN : S.navigator.videoN, { n: i + 1 });

  async function renderTranscripts(box, q) {
    const run = ++transcriptRun;
    if (!mediaList.length) box.innerHTML = trusted(`<p class="view-description">${esc(S.navigator.readingCaptions)}</p>`);
    const list = await engine.transcripts();
    if (run !== transcriptRun || navKind !== "media") return;
    mediaList = list;
    untrack();
    if (!list.length) {
      box.innerHTML = trusted(nothing("film", S.navigator.empty.media));
      return;
    }
    const shown = list
      .map((t, mi) => ({ t, mi, cues: t.cues.map((c, ci) => ({ ...c, ci })).filter((c) => !q || c.text.toLowerCase().includes(q)) }))
      .filter((x) => !q || x.cues.length);
    if (!shown.length) {
      box.innerHTML = trusted(noMatch());
      return;
    }
    box.innerHTML = trusted(shown
      .map(({ t, mi, cues }) => {
        const meta = t.cues.length ? [t.label, fill(S.navigator.lines, { n: t.cues.length })].filter(Boolean).join(" · ") : S.navigator.noCaptions;
        return `<section class="transcript" aria-labelledby="tr-${mi}">
          <h3 class="transcript-title" id="tr-${mi}">${esc(mediaName(t.media, mi))}</h3>
          <p class="transcript-meta">${esc(meta)}</p>
          ${cues.length ? `<ul class="outline outline--media" aria-labelledby="tr-${mi}">${cues
            .map((c) => `<li><button type="button" class="outline-item" data-action="cue" data-m="${mi}" data-c="${c.ci}"><span class="cue-time" aria-hidden="true">${clock(c.start)}</span><span class="sr-only">${esc(fill(S.navigator.playFrom, { time: clock(c.start) }))}: </span><span class="outline-text"><span class="outline-name">${esc(c.text)}</span></span></button></li>`)
            .join("")}</ul>` : ""}
        </section>`;
      })
      .join(""));
    const offs = list.map((t, mi) => {
      const mark = () => {
        const now = t.media.currentTime;
        let at = -1;
        for (let i = 0; i < t.cues.length && t.cues[i].start <= now + 0.05; i++) at = i;
        for (const b of box.querySelectorAll(`[data-action="cue"][data-m="${mi}"]`)) {
          const here = Number(b.dataset.c) === at && !t.media.paused;
          if (here === b.hasAttribute("aria-current")) continue;
          if (here) b.setAttribute("aria-current", "true");
          else b.removeAttribute("aria-current");
          const scroller = b.closest(".scroller");
          if (here && scroller && dialog.open && !scroller.matches(":focus-within")) {
            const r = b.getBoundingClientRect();
            const s = scroller.getBoundingClientRect();
            if (r.top < s.top + 120 || r.bottom > s.bottom - 24) scroller.scrollTo({ top: scroller.scrollTop + r.top - s.top - s.height / 3, behavior: reducedMotion() ? "instant" : "smooth" });
          }
        }
      };
      for (const type of ["timeupdate", "seeked", "pause", "play"]) t.media.addEventListener(type, mark);
      mark();
      return () => ["timeupdate", "seeked", "pause", "play"].forEach((type) => t.media.removeEventListener(type, mark));
    });
    untrack = () => {
      offs.forEach((off) => off());
      untrack = () => {};
    };
    rise(box.querySelectorAll(".transcript"), { step: 30, max: 6, from: 4 });
  }

  function renderOutline() {
    const box = $(".outline-out");
    const q = ($(".filter-input")?.value || "").trim().toLowerCase();
    if (navKind === "media") {
      $$("input[data-nav-kind]").forEach((r) => (r.checked = r.value === navKind));
      syncSegs();
      $("[data-nav-count]").hidden = true;
      return renderTranscripts(box, q);
    }
    transcriptRun++;
    mediaList = [];
    untrack();
    let items = (navKind === "headings" ? headings(doc) : navKind === "landmarks" ? landmarks(doc) : links(doc)).slice(0, 400);
    const all = items.length;
    if (q) items = items.filter((it) => `${it.name} ${it.href || ""} ${S.navigator.roles[it.role] || ""}`.toLowerCase().includes(q));
    navItems = items;
    $$("input[data-nav-kind]").forEach((r) => (r.checked = r.value === navKind));
    syncSegs();
    $("[data-nav-count]").hidden = true;
    if (!items.length) {
      box.innerHTML = trusted(q ? noMatch() : nothing(navKind === "links" ? "link" : navKind === "landmarks" ? "landmark" : "heading", S.navigator.empty[navKind]));
      return;
    }
    box.innerHTML = trusted(`<ul class="outline outline--${navKind}" aria-label="${esc(S.navigator[navKind])}">${items
      .map((it, i) => {
        let label = it.name;
        let sub = "";
        let lead = "";
        if (navKind === "headings") lead = `<span class="heading-level" aria-hidden="true">H${it.level}</span><span class="sr-only">${esc(fill(S.navigator.level, { n: it.level }))}: </span>`;
        if (navKind === "landmarks") {
          label = S.navigator.roles[it.role] || it.role;
          sub = it.name;
          lead = `<span class="outline-icon" aria-hidden="true">${icon("landmark", { size: 14 })}</span>`;
        }
        if (navKind === "links") {
          sub = it.href;
          lead = `<span class="outline-icon" aria-hidden="true">${icon("link", { size: 14 })}</span>`;
        }
        const name = label ? esc(label) : `<span class="missing">${esc(S.navigator.noName)}</span>`;
        const indent = navKind === "headings" ? ` data-style="--heading-level:${Math.min(it.level, 4)}" data-level="${Math.min(it.level, 4)}"` : "";
        return `<li${indent}><button type="button" class="outline-item" data-action="go" data-i="${i}">${lead}<span class="outline-text"><span class="outline-name">${name}</span>${sub ? `<span class="outline-detail">${esc(sub)}</span>` : ""}</span><span class="outline-arrow" aria-hidden="true">${icon("arrow-right", { size: 14 })}</span></button></li>`;
      })
      .join("")}</ul>`);
    rise(box.querySelectorAll("li"), { step: 10, max: 16, from: 4 });
  }

  let checkResults = null;
  const statusWord = (st) => ({ fail: S.check.fail, review: S.check.review, pass: S.check.pass })[st];
  const issueItems = (x) => x.items.filter((it) => it.el !== doc.documentElement);
  let checkStd = "wcag22";
  let precheckTimer = 0;
  function precheck() {
    clearTimeout(precheckTimer);
    precheckTimer = setTimeout(() => {
      const run = () => {
        if (!dialog.open || currentTab === "check") return;
        checkResults = runChecks(doc);
        const fails = checkResults.filter((x) => coveredBy(x.sc).includes(checkStd) && x.status === "fail").length;
        setBadge("check", fails);
      };
      if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 1500 });
      else run();
    }, 420);
  }
  function renderCheck({ rerun = true } = {}) {
    const box = $(".check-view");
    if (!box) return [];
    const all = rerun || !checkResults ? (checkResults = runChecks(doc)) : checkResults;
    const inStd = (x) => coveredBy(x.sc).includes(checkStd);
    const r = all.map((x) => (inStd(x) ? x : { ...x, status: "beyond" }));
    const fails = r.filter((x) => x.status === "fail").length;
    setBadge("check", fails);
    const reviews = r.filter((x) => x.status === "review").length;
    const passes = r.filter((x) => x.status === "pass").length;
    const beyond = r.filter((x) => x.status === "beyond");
    const T = S.check.items;
    const STD = S.check.standards;
    const ext = `<span class="sr-only"> (${esc(S.check.opensNewTab)})</span>`;
    const stdLink = (id, slug, label) =>
      `<a href="${esc(STANDARD_SOURCES[id](slug))}" target="_blank" rel="noopener">${esc(label)}${icon("arrow-up-right", { size: 12 })}${ext}</a>`;
    const requiredBy = (x) =>
      coveredBy(x.sc)
        .map((id) => stdLink(id, id === "wcag22" ? x.slug : "", id === "en301549" ? `${STD[id].name} ${`9.${x.sc}`}` : STD[id].name))
        .join("");
    const issue = (x, i) => {
      const items = issueItems(x).slice(0, 30);
      return `<div class="issue issue--${x.status}">
        <button type="button" class="issue-toggle" aria-expanded="false" aria-controls="is-${i}">
          <span class="issue-text"><span class="sr-only">${esc(statusWord(x.status))}: </span><span class="issue-title">${esc(T[x.id].title)}</span><span class="issue-criterion">${x.sc} ${esc(x.name)} · ${x.level}</span></span>
          ${x.items.length ? `<span class="issue-count">${x.items.length}</span>` : ""}
          <span class="issue-chevron" aria-hidden="true">${icon("chevron-down", { size: 14 })}</span>
        </button>
        <div class="fold" id="is-${i}" inert><div class="fold-content issue-body">
          <p>${esc(T[x.id].help)}</p>
          <a class="issue-learn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(fill(S.check.learn, { sc: x.sc }))} ${icon("arrow-up-right", { size: 12 })}${ext}</a>
          <div class="issue-standards"><span class="issue-standards-label">${esc(S.check.requiredBy)}</span><span class="standard-links">${requiredBy(x)}</span></div>
          ${items.length ? `<ul class="issue-elements">${items
            .map((it, j) => {
              const d = describe(it.el);
              return `<li><span class="element-text"><code>${esc(d.tag)}</code><span>${esc([it.note, d.hint].filter(Boolean).join(" · ") || "—")}</span></span>
                <button type="button" class="small-button" data-action="show" data-i="${i}" data-j="${j}" aria-label="${esc(`${S.check.show} ${d.tag} ${d.hint}`)}">${esc(S.check.show)}</button></li>`;
            })
            .join("")}</ul>` : ""}
        </div></div>
      </div>`;
    };
    const head = (status, title, n) => `<header class="group-header"><h3 class="group-title"><span class="group-dot" aria-hidden="true"></span>${esc(title)}<span class="group-count">${n}</span></h3></header>`;
    const group = (status, title) => {
      const list = r.map((x, i) => [x, i]).filter(([x]) => x.status === status);
      if (!list.length) return "";
      return `<section class="group" data-status="${status}">
        ${head(status, title, list.length)}
        <div class="list">${list.map(([x, i]) => issue(x, i)).join("")}</div>
      </section>`;
    };
    if (!box.firstElementChild) {
      box.innerHTML = trusted(`<div class="check-header">
          <div class="check-title-row">
            <div class="check-titles">
              <p class="check-title">${esc(S.check.title)}</p>
              <p class="check-subtitle" data-check-sub></p>
            </div>
            <button type="button" class="button rerun" data-action="rerun">${icon("rotate-ccw", { size: 14 })}<span>${esc(S.check.run)}</span></button>
          </div>
          <div class="check-notes">
            <p class="check-note check-note--fine">${esc(S.check.intro)}</p>
          </div>
        </div>
        <p class="sr-only" role="status" data-check-ran></p>
        <div class="check-results"></div>
        <section class="standards" aria-labelledby="check-standards">
          <h3 class="group-title" id="check-standards">${esc(S.check.standardsTitle)}</h3>
          <ul class="standards-list">${STANDARDS.map(
            (st) => `<li class="standard"><p class="standard-name">${esc(STD[st.id].name)}</p><p class="standard-note">${esc(STD[st.id].note)}</p><a class="check-source" href="${esc(STANDARD_SOURCES[st.id]())}" target="_blank" rel="noopener">${esc(fill(S.check.readStandard, { name: STD[st.id].name }))} ${icon("arrow-up-right", { size: 12 })}${ext}</a></li>`,
          ).join("")}</ul>
        </section>`);
    }
    $("[data-check-sub]").textContent = `${fill(S.check.total, { n: r.length - beyond.length })} · ${STD[checkStd].name}`;
    $("[data-check-ran]").textContent = fill(S.check.ran, { fail: fails, review: reviews, pass: passes });
    $(".check-results").innerHTML = trusted(`
      ${group("fail", S.check.fail)}
      ${group("review", S.check.review)}
      <section class="group" data-status="pass">
        ${head("pass", S.check.pass, passes)}
        <div class="list">
          <div class="issue issue--passed">
            <button type="button" class="issue-toggle" aria-expanded="false" aria-controls="is-passed"><span class="issue-text"><span class="issue-title">${esc(S.check.passed)}</span></span><span class="issue-chevron" aria-hidden="true">${icon("chevron-down", { size: 14 })}</span></button>
            <div class="fold" id="is-passed" inert><div class="fold-content">
              <ul class="passed-list">${r.filter((x) => x.status === "pass").map((x) => `<li><span>${esc(T[x.id].title)}</span><span class="passed-criterion">${x.sc}</span></li>`).join("")}</ul>
            </div></div>
          </div>
        </div>
      </section>`);
    if (rerun) rise($$(".check-results .issue, .check-results .group-header"), { step: 18, max: 10 });
    return r;
  }

  function fillVoices() {
    const sel = $('select[data-key="speechVoice"]');
    if (!sel || !engine.reader) return;
    const list = engine.reader.voices();
    sel.innerHTML =
      trusted(`<option value="">${esc(S.values.automatic)}</option>` +
      list.map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name.replace(/\s*\(.*\)$/, ""))} · ${esc(v.lang)}</option>`).join(""));
    sel.value = store.get().speechVoice;
  }

  const segSizer = new ResizeObserver((entries) => entries.forEach((e) => placeThumb(e.target)));
  function placeThumb(seg) {
    const on = seg.querySelector("input:checked")?.closest(".segmented-option") || seg.querySelector(".segmented-option");
    if (!on || !seg.clientWidth) return;
    const pad = parseFloat(getComputedStyle(seg).paddingInlineStart) || 0;
    const start = dir === "rtl" ? seg.clientWidth - on.offsetLeft - on.offsetWidth : on.offsetLeft;
    seg.style.setProperty("--thumb-x", `${(dir === "rtl" ? -1 : 1) * (start - pad)}px`);
    seg.style.setProperty("--thumb-width", `${on.offsetWidth}px`);
  }
  function syncSegs() {
    for (const seg of $$(".segmented")) {
      const inputs = [...seg.querySelectorAll("input")];
      const i = inputs.findIndex((r) => r.checked);
      seg.style.setProperty("--selected-index", String(Math.max(0, i)));
      seg.toggleAttribute("data-empty", i < 0);
      if (!seg.dataset.sized) {
        seg.dataset.sized = "";
        segSizer.observe(seg);
      }
      placeThumb(seg);
    }
  }

  let lastTranslation = engine.translator?.state || null;
  const uiLocale = () => S.locale || doc.documentElement.getAttribute("lang") || navigator.language || "en";
  function langName(code, locale = uiLocale()) {
    try {
      const n = new Intl.DisplayNames([locale], { type: "language" }).of(code) || code;
      return n.charAt(0).toLocaleUpperCase(locale) + n.slice(1);
    } catch {
      return code;
    }
  }

  let lastMedia = null;
  function setMedia(state) {
    lastMedia = state;
    const note = $("[data-live-status]");
    if (!note) return;
    const msg = state && state.live && state.live !== "idle" ? S.trays.liveStatus[state.live] : "";
    note.hidden = !msg;
    if (msg) note.querySelector("span").textContent = fill(msg, { language: langName(state.lang || "en") });
  }

  function setTranslation(state) {
    lastTranslation = state;
    const label = $("[data-translate-label]");
    if (!label) return;
    const T = S.translate;
    const target = state.target ? nativeName(state.target) : "";
    const pct = `${Math.round((state.progress || 0) * 100)}%`;
    label.textContent =
      {
        checking: T.checking,
        downloading: fill(T.downloading, { pct }),
        translating: state.route === "google" ? T.checking : fill(T.translating, { pct }),
        done: target,
        same: target,
        unavailable: T.unavailable,
        error: T.error,
      }[state.status] || S.off;
    const note = $("[data-translate-note]");
    if (note) note.textContent = translateNote();
    if (state.status === "done" && prevTranslateStatus !== "done" && dialog.open) flash(fill(T.toast, { lang: target }));
    prevTranslateStatus = state.status;
  }
  let prevTranslateStatus = "";

  function translateNote() {
    const T = S.translate;
    const tr = engine.translator;
    if (tr?.serviceName && lastTranslation?.route === "service") return fill(T.viaService, { name: tr.serviceName });
    if (tr?.onDevice && tr.usesGoogle) return T.deviceOrGoogle;
    if (tr?.onDevice) return T.private;
    return T.viaGoogle;
  }

  function translateTray() {
    const T = S.translate;
    const current = store.get().translateTo;
    const source = lastTranslation?.source || base(doc.documentElement.getAttribute("lang") || "en");
    const offered = (engine.translator?.languages || []).filter((l) => l !== source && langName(l) !== l);
    const preferred = [...new Set((navigator.languages || [navigator.language]).map(base))].filter((l) => offered.includes(l));
    const rest = offered.filter((l) => !preferred.includes(l)).sort((a, b) => langName(a).localeCompare(langName(b), uiLocale()));
    const opt = (code) => {
      const label = code ? nativeName(code) : fill(T.original, { lang: langName(source) });
      const sub = code ? langName(code) : "";
      return `<li><button type="button" class="language-option" data-action="translate-to" data-lang="${code}" aria-pressed="${code === current}" data-search="${esc(`${label} ${sub} ${code}`.toLowerCase())}" lang="${code || source}">
        <span class="language-text"><span class="language-name">${esc(label)}</span>${sub && sub !== label ? `<span class="language-local-name" lang="${esc(uiLocale())}">${esc(sub)}</span>` : ""}</span>
      </button></li>`;
    };
    return `<p class="tray-note tray-note--top">${icon("info", { size: 16 })}<span data-translate-note>${esc(translateNote())}</span></p>
      <div class="field-search">${icon("search", { size: 16 })}<input class="filter-input language-filter" type="search" placeholder="${esc(T.search)}" aria-label="${esc(T.search)}" autocomplete="off" spellcheck="false"><button type="button" class="search-clear field-clear" data-field-clear aria-label="${esc(S.search.clear)}" hidden>${icon("x", { size: 12 })}</button></div>
      <ul class="language-list" aria-label="${esc(T.languages)}">${[opt(""), ...preferred.map(opt), ...rest.map(opt)].join("")}</ul>`;
  }

  const panelLanguages = () => ["en", ...PACK_LANGS, ...(deviceTranslates() ? DEVICE_ONLY : [])];
  const languageValue = (code) => (code && panelLanguages().includes(code) ? nativeName(code) : fill(S.language.auto, { lang: nativeName(config.autoLanguage || "en") }));

  let menu = null;
  function openLanguageMenu(anchor) {
    if (menu) return closeLanguageMenu();
    hideTip();
    menu = doc.createElement("div");
    menu.className = "select-menu";
    menu.id = "adapt-language-menu";
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-label", S.language.title);
    menu.innerHTML = trusted(languageTray());
    dialog.append(menu);
    const box = dialog.getBoundingClientRect();
    const at = anchor.getBoundingClientRect();
    const cs = getComputedStyle(menu);
    const gap = parseFloat(cs.getPropertyValue("--menu-gap")) || 0;
    const width = Math.min(Math.max(at.width, parseFloat(cs.minWidth) || 0), box.width - gap * 4);
    const fromStart = dir === "rtl" ? box.right - at.right : at.left - box.left;
    const fromEnd = dir === "rtl" ? at.left - box.left : box.right - at.right;
    const start = fromStart + width <= box.width - gap * 2 ? fromStart : box.width - fromEnd - width;
    const bar = $(".nav-bar")?.getBoundingClientRect();
    const floor = bar && bar.top > at.bottom ? Math.min(bar.top, box.bottom) : box.bottom;
    const below = floor - at.bottom - gap * 2;
    const headRect = $(".panel-header")?.getBoundingClientRect();
    const ceiling = headRect && headRect.bottom < at.top ? headRect.bottom : box.top;
    const above = at.top - ceiling - gap * 2;
    const up = below < menu.offsetHeight && above > below;
    menu.style.insetInlineStart = `${Math.max(start, gap * 2)}px`;
    menu.style.width = `${width}px`;
    menu.style.maxHeight = `${Math.max(up ? above : below, 0)}px`;
    if (up) menu.style.bottom = `${box.bottom - at.top + gap}px`;
    else menu.style.top = `${at.bottom - box.top + gap}px`;
    menu.dataset.side = up ? "top" : "bottom";
    anchor.setAttribute("aria-expanded", "true");
    menu.anchor = anchor;
    menu.querySelector(".language-filter").focus({ preventScroll: true });
    menu.querySelector(".language-option[aria-pressed='true']")?.scrollIntoView({ block: "nearest" });
  }
  function closeLanguageMenu({ restore = true } = {}) {
    if (!menu) return;
    const m = menu;
    menu = null;
    m.anchor.setAttribute("aria-expanded", "false");
    if (restore) m.anchor.focus({ preventScroll: true });
    m.classList.add("is-closing");
    m.inert = true;
    setTimeout(() => m.remove(), FAST);
  }

  function languageTray() {
    const current = store.get().language || "";
    const list = panelLanguages().sort((a, b) => nativeName(a).localeCompare(nativeName(b), uiLocale()));
    const opt = (code) => {
      const label = languageValue(code);
      const sub = code ? langName(code) : "";
      return `<li><button type="button" class="language-option" data-action="ui-language" data-lang="${code}" aria-pressed="${code === current}" data-search="${esc(`${label} ${sub} ${code}`.toLowerCase())}" lang="${code || uiLocale()}">
        <span class="language-text"><span class="language-name">${esc(label)}</span>${sub && sub !== label ? `<span class="language-local-name" lang="${esc(uiLocale())}">${esc(sub)}</span>` : ""}</span>
      </button></li>`;
    };
    return `<div class="field-search">${icon("search", { size: 16 })}<input class="filter-input language-filter" type="search" placeholder="${esc(S.translate.search)}" aria-label="${esc(S.translate.search)}" autocomplete="off" spellcheck="false"><button type="button" class="search-clear field-clear" data-field-clear aria-label="${esc(S.search.clear)}" hidden>${icon("x", { size: 12 })}</button></div>
      <ul class="language-list" aria-label="${esc(S.translate.languages)}">${[opt(""), ...list.map(opt)].join("")}</ul>`;
  }

  const test = (expr, s) =>
    expr.split("|").some((alt) =>
      alt.split("&").every((part) => {
        let m;
        if ((m = part.match(/^(\w+)!=(.*)$/))) return String(s[m[1]]) !== m[2];
        if ((m = part.match(/^(\w+)=(.*)$/))) return String(s[m[1]]) === m[2];
        if (part.startsWith("!")) return !s[part.slice(1)];
        return !!s[part] && s[part] !== "off";
      }),
    );

  const effective = (key, s) => {
    if (key === "buttonSide") return s.buttonSide === "auto" ? configSide : s.buttonSide;
    return s[key];
  };
  const parseStep = (key, raw) => (BY_KEY[key].type === "steps" || BY_KEY[key].type === "range" ? Number(raw) : raw);
  const stepsOf = (el) => el.dataset.steps.split("|").map((v) => parseStep(el.dataset.cycle, v));

  const GLIDE_MS = 680;
  const GLIDE_EASE = spring(10, GLIDE_MS, "cubic-bezier(0.4, 0, 0.1, 1)");
  function glide(change) {
    const movers = [dialog.open ? dialog : null, edgeWrap, trigger.parentElement, $(".dock")].filter((el) => el && el.getClientRects().length);
    const firsts = movers.map((el) => el.getBoundingClientRect());
    change();
    root.dataset.corner = (root.dataset.side === "end") !== (dir === "rtl") ? "right" : "left";
    if (reducedMotion()) return;
    movers.forEach((el, i) => {
      const last = el.getBoundingClientRect();
      const dx = firsts[i].left - last.left;
      if (Math.abs(dx) < 2) return;
      el.animate([{ translate: `${dx}px 0` }, { translate: "0 0" }], { duration: GLIDE_MS, easing: GLIDE_EASE });
    });
  }

  let lastCount = 0;
  let prevStatusN = -1;
  let flashing = false;
  let flashTimer = 0;
  const statusEl = () => $("[data-status]");
  function countLine(n, from) {
    if (n === 0) return esc(S.status.none);
    const [before, after = ""] = (n === 1 ? S.status.one : S.status.some).split("{n}");
    const roll =
      from > 0 && from !== n && !reducedMotion()
        ? `<span class="number-roll" data-dir="${n > from ? "up" : "down"}"><span class="number-roll-digit number-roll-out">${from}</span><span class="number-roll-digit number-roll-in">${n}</span></span>`
        : `<span class="number-roll"><span class="number-roll-digit">${n}</span></span>`;
    return `${esc(before)}${roll}${esc(after)}`;
  }
  function swapLine(html) {
    const el = statusEl();
    const current = el.querySelector(".status-text:not(.status-text-out)");
    if (!current || reducedMotion()) {
      el.innerHTML = trusted(`<span class="status-text">${html}</span>`);
      return;
    }
    current.className = "status-text status-text-out";
    current.setAttribute("aria-hidden", "true");
    el.querySelectorAll(".status-text-out").forEach((o) => o !== current && o.remove());
    current.insertAdjacentHTML("afterend", trusted(`<span class="status-text status-text-in">${html}</span>`));
    setTimeout(() => current.remove(), 400);
  }
  function setStatus(n) {
    if (flashing) return;
    const el = statusEl();
    const line = el.querySelector(".status-text:not(.status-text-out)");
    if (!line) el.innerHTML = trusted(`<span class="status-text">${countLine(n, -1)}</span>`);
    else if (n !== prevStatusN) {
      if (n === 0 || prevStatusN <= 0) swapLine(countLine(n, -1));
      else line.innerHTML = trusted(countLine(n, prevStatusN));
    }
    prevStatusN = n;
  }
  function flash(text, spoken = text) {
    announce(spoken);
    if (!dialog.open) return;
    flashing = true;
    swapLine(esc(text));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashing = false;
      const n = activeCount(store.get());
      prevStatusN = n;
      swapLine(countLine(n, -1));
    }, 2600);
  }

  function refresh(state) {
    for (const sw of $$('[role="switch"][data-key]')) {
      const k = sw.dataset.key;
      const on = sw.dataset.on ? state[k] === sw.dataset.on : sw.hasAttribute("data-invert") ? !state[k] : !!state[k];
      sw.setAttribute("aria-checked", String(on));
    }
    for (const b of $$("[data-profile]")) b.setAttribute("aria-pressed", String(profileIsOn(PROFILES.find((p) => p.key === b.dataset.profile), state)));
    const more = $(".profiles-toggle");
    if (more && more.getAttribute("aria-expanded") !== "true" && $(".profiles-more [data-profile][aria-pressed='true']")) disclose(more, true, { animate: false });
    for (const r of $$('input[type="radio"][data-key]')) r.checked = String(effective(r.dataset.key, state)) === r.value;
    syncSegs();
    const langValue = $("[data-language-value]");
    if (langValue) langValue.textContent = languageValue(state.language);
    const langButton = $(".language-button");
    if (langButton) {
      const label = `${S.language.title} · ${languageValue(state.language)}`;
      langButton.setAttribute("aria-label", label);
      langButton.dataset.tip = label;
    }
    for (const sel of $$("select[data-key]")) if (sel.value !== state[sel.dataset.key]) sel.value = state[sel.dataset.key];
    for (const sl of $$('input[type="range"][data-key]')) {
      const v = state[sl.dataset.key];
      const steps = sl.dataset.steps?.split(",").map(Number);
      const pos = steps ? steps.indexOf(v) : v;
      if (Number(sl.value) !== pos) sl.value = String(pos);
      const f = formatters[sl.dataset.format];
      sl.setAttribute("aria-valuetext", f ? f(v) : String(v));
      sl.style.setProperty("--slider-position", `${((pos - Number(sl.min)) / (Number(sl.max) - Number(sl.min))) * 100}%`);
    }
    for (const btn of $$("[data-cycle]")) {
      const key = btn.dataset.cycle;
      const steps = stepsOf(btn);
      const i = steps.indexOf(state[key]);
      btn.querySelectorAll(".step-dots i").forEach((p, j) => p.classList.toggle("on", j === i));
      const next = steps[(i + 1) % steps.length];
      const fmt = formatters[btn.querySelector(".tile-value")?.dataset.text];
      const tile = btn.closest(".tile");
      const hint = tile.querySelector("[data-next]");
      if (hint && fmt) hint.textContent = fill(S.next, { value: fmt({ ...state, [key]: next }) });
    }
    for (const wrap of $$(".stepper")) {
      const btn = wrap.querySelector("[data-step]");
      const key = btn.dataset.step;
      const steps = BY_KEY[key].steps;
      const i = steps.indexOf(state[key]);
      wrap.querySelectorAll(".step-dots i").forEach((p, j) => p.classList.toggle("on", j === i));
      wrap.querySelectorAll("[data-step]").forEach((b) => b.setAttribute("aria-disabled", String(b.dataset.dir === "-1" ? i <= 0 : i >= steps.length - 1)));
    }
    const n = activeCount(state);
    setBadge("adjust", n);
    for (const t of $$("[data-text]")) {
      const f = formatters[t.dataset.text];
      if (f) swapText(t, f(state));
    }
    setStatus(n);
    for (const c of $$("[data-if]")) showHide(c, test(c.dataset.if, state));
    for (const c of $$("[data-active-if]")) c.toggleAttribute("data-on", !!c.dataset.activeIf && test(c.dataset.activeIf, state));
    const titles = (els) => els.map((el) => el.querySelector(".tile-title, .feature-title")?.textContent.trim()).filter(Boolean);
    for (const sum of $$("[data-sum]")) {
      const g = sum.closest(".group");
      let text;
      let on = false;
      if (sum.dataset.sum === "button") text = [...g.querySelectorAll(".segmented-option input:checked + span")].map((x) => x.textContent).join(" · ");
      else {
        const lit = [...g.querySelectorAll(".fold-content :is(.tile, .feature)[data-on]")];
        on = lit.length > 0;
        text = (on ? titles(lit) : titles([...g.querySelectorAll(".fold-content :is(.tile, .feature)")])).join(", ");
      }
      swapText(sum, text);
      sum.toggleAttribute("data-on", on);
    }
    for (const nEl of $$("[data-forced]")) nEl.hidden = !forcedQuery.matches;
    if (undo?.after && JSON.stringify(state) !== undo.after) endUndo();
    showHide(resetButton, n > 0 || !!undo);
    for (const b of $$('.language-option[data-action="translate-to"]')) b.setAttribute("aria-pressed", String(b.dataset.lang === state.translateTo));
    for (const b of $$('.language-option[data-action="ui-language"]')) b.setAttribute("aria-pressed", String(b.dataset.lang === (state.language || "")));

    const family = state.font !== "original" ? config.fontStacks[state.font] : "";
    const fpv = $(".filter-preview");
    if (fpv) {
      const parts = [];
      if (state.colorFilters) {
        if (state.colorFilter === "grayscale") parts.push(`grayscale(${state.filterIntensity})`);
        else {
          $("#adapt-pv-filter feColorMatrix").setAttribute("values", toFeValues(filterMatrix(state.colorFilter, state.filterIntensity, state.tintHue)));
          parts.push("url(#adapt-pv-filter)");
        }
      }
      fpv.style.filter = parts.join(" ");
    }
    const ptr = $('[data-preview="pointer"]');
    if (ptr) {
      const [f, s] = CURSOR_COLORS[state.cursorColor];
      ptr.src = `data:image/svg+xml,${encodeURIComponent(cursors(f, s, state.cursorSize).svg)}`;
      ptr.width = ptr.height = Math.round(32 * state.cursorSize);
    }
    const hv = $('[data-preview="hover"]');
    if (hv) {
      const th = HOVER_THEMES[state.hoverTextTheme];
      hv.style.fontSize = `${Math.min(state.hoverTextSize, 48)}px`;
      hv.style.background = th.bg;
      hv.style.color = th.fg;
      hv.style.boxShadow = `0 0 0 1px ${th.ring}`;
      hv.style.fontFamily = family;
    }
    const hl = $('[data-preview="highlight"]');
    if (hl) {
      hl.style.setProperty("--highlight-color", HIGHLIGHT_COLORS[state.highlightColor]);
      hl.dataset.mode = state.highlightSpeech ? state.highlightMode : "off";
      hl.dataset.style = state.highlightStyle;
    }
    const cue = $('[data-preview="cue"]');
    if (cue) {
      const c = CAPTION_STYLES[state.captionStyle];
      cue.style.color = c.fg;
      cue.style.background = c.bg;
      cue.style.textShadow = c.shadow;
      cue.style.fontSize = `${0.75 * state.captionSize}em`;
    }

    for (const badge of $$(".badge")) {
      if (n > 0) {
        badge.textContent = String(n);
        badge.wanted = true;
        if (badge.leaving) {
          badge.leaving = false;
          badge.getAnimations().forEach((a) => a.cancel());
        }
        if (badge.hidden) badge.hidden = false;
        if (n > lastCount) {
          badge.classList.remove("is-popping");
          void badge.offsetWidth;
          badge.classList.add("is-popping");
        }
      } else showHide(badge, false);
    }
    lastCount = n;
    if (built && dialog.open && currentTab !== "check") precheck();
    for (const b of [trigger, edge]) b.setAttribute("aria-label", n ? fill(S.triggerActive, { n }) : S.trigger);

    const side = effective("buttonSide", state);
    if (root.dataset.side && root.dataset.side !== side && built) glide(() => (root.dataset.side = side));
    else root.dataset.side = side;
    root.dataset.size = config.buttonSize === "large" ? "large" : "regular";
    root.dataset.corner = (root.dataset.side === "end") !== (dir === "rtl") ? "right" : "left";
    const mirror = state.panelMatches;
    root.style.setProperty("--panel-unit", `${basePx * (mirror ? Math.min(state.textScale, 1.25) : 1)}px`);
    applyTheme();
    root.toggleAttribute("data-reduce-motion", state.reduceMotion);
    root.toggleAttribute("data-bold", mirror && state.boldText);
    if (mirror && state.font !== "original") {
      root.dataset.font = state.font;
      root.style.setProperty("--panel-font", config.fontStacks[state.font]);
    } else delete root.dataset.font;
    if (mirror && state.cursorMode === "large") {
      const [f, s] = CURSOR_COLORS[state.cursorColor];
      const c = cursors(f, s, state.cursorSize);
      root.dataset.cursor = "";
      root.style.setProperty("--panel-cursor-arrow", c.arrow);
      root.style.setProperty("--panel-cursor-hand", c.hand);
    } else delete root.dataset.cursor;

    const reading = engine.reader?.speaking ? engine.reader.what : "";
    $(".feature--listen")?.toggleAttribute("data-playing", reading === "page");
    for (const b of $$(".sample-button")) {
      const on = reading === (b.dataset.for || "sample");
      b.toggleAttribute("data-playing", on);
      swapText(b.querySelector("[data-sample-label]"), on ? S.trays.sampleStop : b.dataset.idle || S.trays.sample);
    }
    reader?.sync(state);
  }

  let tipTimer = 0;
  let tipFor = null;
  function showTip(el) {
    const text = el.dataset.tip;
    if (!text || !dialog.open) return;
    tooltip.textContent = text;
    if (tooltip.leaving) {
      tooltip.leaving = false;
      tooltip.getAnimations().forEach((a) => a.cancel());
    }
    tooltip.hidden = false;
    const d = dialog.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const t = tooltip.getBoundingClientRect();
    let x = r.left + r.width / 2 - t.width / 2 - d.left;
    x = Math.max(10, Math.min(x, d.width - t.width - 10));
    let y = r.top - t.height - 8 - d.top;
    let below = false;
    if (y < 64) {
      y = r.bottom + 8 - d.top;
      below = true;
    }
    tooltip.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
    tooltip.toggleAttribute("data-below", below);
    tooltip.classList.remove("is-in");
    void tooltip.offsetWidth;
    tooltip.classList.add("is-in");
  }
  function hideTip() {
    clearTimeout(tipTimer);
    tipFor = null;
    if (tooltip.hidden || tooltip.leaving) return;
    if (!dialog.open || reducedMotion()) {
      tooltip.hidden = true;
      return;
    }
    tooltip.leaving = true;
    tooltip.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: EASE }).onfinish = () => {
      if (!tooltip.leaving) return;
      tooltip.leaving = false;
      tooltip.hidden = true;
    };
  }
  dialog.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const el = e.target.closest?.("[data-tip]");
    if (el === tipFor) return;
    hideTip();
    if (!el || trayOpen) return;
    tipFor = el;
    tipTimer = setTimeout(() => showTip(el), el.matches(".tile-info") ? 120 : 600);
  });
  dialog.addEventListener("pointerdown", hideTip);
  dialog.addEventListener("focusin", (e) => {
    const el = e.target.closest?.("[data-tip]");
    hideTip();
    if (!el || trayOpen || !e.target.matches(":focus-visible")) return;
    tipFor = el;
    tipTimer = setTimeout(() => showTip(el), el.matches(".tile-info") ? 0 : 500);
  });
  dialog.addEventListener("focusout", hideTip);

  let trayOpen = null;
  let followTimer = 0;
  function followDemo(on) {
    clearInterval(followTimer);
    followTimer = 0;
    const words = [...$$(".highlight-preview .hl-w")];
    if (!on || !words.length) return;
    words.forEach((w, i) => w.classList.toggle("highlight-word", i === 0));
    if (reducedMotion()) return;
    let i = 0;
    followTimer = setInterval(() => {
      i = (i + 1) % (words.length + 2);
      words.forEach((w, j) => w.classList.toggle("highlight-word", j === i));
    }, 380);
  }
  function openTray(id, from) {
    const def = id === "translate" ? { icon: "languages", title: S.tiles.translate.title, body: translateTray } : trays[id];
    if (!def) return;
    hideTip();
    trayOpen = { id, from };
    $(".tray-icon").innerHTML = trusted(icon(def.icon, { size: 16 }));
    $(".tray-title").textContent = def.title;
    const tid = "tray-sw";
    $(".tray-body").innerHTML =
      trusted((def.desc ? `<p class="tray-desc">${esc(def.desc)}</p>` : "") +
      (def.switchKey
        ? `<div class="tray-switch"><span id="${tid}">${esc(def.title)}</span><button type="button" class="switch" role="switch" aria-checked="false" data-key="${def.switchKey}" aria-labelledby="${tid}"><span class="switch-thumb"></span></button></div>`
        : "") +
      `<div class="tray-content"${def.switchKey ? ` data-if="${def.switchKey}"` : ""}>${def.body()}</div>`);
    tray.dataset.trayId = id;
    trayLayer.hidden = false;
    trayLayer.classList.remove("is-closing");
    dialog.dataset.tray = "";
    sheet.inert = true;
    refresh(store.get());
    if (id === "voice") fillVoices();
    if (id === "captions") setMedia(lastMedia ?? engine.mediaState);
    if (id === "summary") runSummary();
    followDemo(id === "highlight");
    $(".tray-body").scrollTop = 0;
    const firstPressed = $(".language-option[aria-pressed='true']");
    (id === "translate" ? $(".language-filter") || $(".tray-title") : $(".tray-title")).focus({ preventScroll: true });
    if (firstPressed) firstPressed.scrollIntoView({ block: "center" });
  }
  let summaryRun = null;
  let summaryText = "";
  async function runSummary() {
    summaryRun?.abort();
    const run = new AbortController();
    summaryRun = run;
    const status = $(".summary-status");
    const list = $(".summary-points");
    const actions = $(".summary-actions");
    if (!status) return;
    const say = (t) => {
      if (summaryRun === run) status.textContent = t;
    };
    summaryText = "";
    list.replaceChildren();
    actions.hidden = true;
    status.dataset.state = "busy";
    say(S.summary.checking);
    const draw = (text) => {
      if (summaryRun !== run) return;
      summaryText = text;
      const items = points(text);
      while (list.children.length > items.length) list.lastElementChild.remove();
      items.forEach((t, i) => {
        let li = list.children[i];
        if (!li) {
          li = doc.createElement("li");
          list.append(li);
          if (live()) li.animate([pose({ opacity: 0, translate: "0 4px" }), pose({ opacity: 1, translate: "0 0" })], { duration: BASE, easing: EASE_OUT });
        }
        if (li.textContent !== t) li.textContent = t;
      });
    };
    const result = await engine.summarize({
      signal: run.signal,
      onStatus: (s) => say(s.status === "downloading" ? fill(S.summary.downloading, { n: Math.round((s.progress || 0) * 100) }) : S.summary.writing),
      onText: draw,
    });
    if (summaryRun !== run || result.error === "aborted") return;
    status.dataset.state = result.error ? "error" : "done";
    if (result.error) {
      say(S.summary[result.error] || S.summary.failed);
      actions.hidden = result.error === "short" || result.error === "unavailable";
      actions.querySelector('[data-action="summary-listen"]')?.toggleAttribute("hidden", true);
      return;
    }
    draw(result.text);
    const n = points(result.text).length;
    say(n === 1 ? S.summary.doneOne : fill(S.summary.done, { n }));
    actions.hidden = false;
    actions.querySelector('[data-action="summary-listen"]')?.toggleAttribute("hidden", false);
  }

  function closeTray({ restore = true } = {}) {
    if (!trayOpen) return;
    if (trayOpen.id === "summary") {
      summaryRun?.abort();
      summaryRun = null;
    }
    const { from } = trayOpen;
    trayOpen = null;
    followDemo(false);
    sheet.inert = false;
    delete dialog.dataset.tray;
    const finish = () => {
      if (trayOpen) return;
      trayLayer.hidden = true;
      trayLayer.classList.remove("is-closing");
      $(".tray-body").innerHTML = trusted("");
    };
    trayLayer.classList.add("is-closing");
    setTimeout(finish, SLOW);
    if (restore && from?.isConnected) from.focus({ preventScroll: true });
  }

  function setFrom(input) {
    const key = input.dataset.key;
    const s = BY_KEY[key];
    let v = input.value;
    if (input.type === "range") v = input.dataset.steps ? Number(input.dataset.steps.split(",")[Number(v)]) : Number(v);
    else if (s.type === "steps" || s.type === "range") v = Number(v);
    store.set({ [key]: v });
  }

  dialog.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches('input[type="radio"][data-key], select[data-key]')) setFrom(t);
    if (t.matches("input[data-check-std]")) {
      checkStd = t.value;
      renderCheck({ rerun: false });
      syncSegs();
      return;
    }
    if (t.matches("input[data-nav-kind]")) {
      navKind = t.value;
      const f = $(".navigate-filter");
      f.placeholder = S.navigator.search[navKind];
      f.setAttribute("aria-label", S.navigator.search[navKind]);
      renderOutline();
    }
  });

  dialog.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches('input[type="range"][data-key]')) setFrom(t);
    if (t === searchInput) search();
    if (t.matches(".filter-input")) t.parentElement.querySelector(".field-clear")?.toggleAttribute("hidden", !t.value);
    if (t.matches(".filter-input:not(.language-filter)")) renderOutline();
    if (t.matches(".language-filter")) {
      const q = t.value.trim().toLowerCase();
      for (const b of $$(".language-option")) b.parentElement.hidden = !!q && !b.dataset.search.includes(q);
    }
  });

  dialog.addEventListener("pointerdown", (e) => {
    if (menu && !menu.contains(e.target) && !menu.anchor.contains(e.target)) closeLanguageMenu({ restore: false });
  });
  dialog.addEventListener("focusin", (e) => {
    if (menu && !menu.contains(e.target) && e.target !== menu.anchor) closeLanguageMenu({ restore: false });
  });
  $$(".scroller").forEach((sc) => sc.addEventListener("scroll", () => menu && closeLanguageMenu({ restore: false }), { passive: true }));

  dialog.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    if (t === dialog) {
      const r = dialog.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) close();
      return;
    }

    if (t.closest("[data-search-clear]")) {
      searchInput.value = "";
      search();
      return searchInput.focus();
    }

    const clearing = t.closest("[data-field-clear]") ? t.closest(".field-search").querySelector(".filter-input") : t.closest("[data-nav-clear]") ? $(".navigate-filter") : null;
    if (clearing) {
      clearing.value = "";
      clearing.dispatchEvent(new Event("input", { bubbles: true }));
      return clearing.focus();
    }

    const profile = t.closest("[data-profile]");
    if (profile) return toggleProfile(profile.dataset.profile);

    const sw = t.closest('[role="switch"][data-key]');
    if (sw) {
      const k = sw.dataset.key;
      const on = sw.getAttribute("aria-checked") !== "true";
      store.set({ [k]: sw.dataset.on ? (on ? sw.dataset.on : sw.dataset.off) : sw.hasAttribute("data-invert") ? !on : on });
      return;
    }

    const cyc = t.closest("[data-cycle]");
    if (cyc) {
      const key = cyc.dataset.cycle;
      const steps = stepsOf(cyc);
      const i = steps.indexOf(store.get()[key]);
      store.set({ [key]: steps[(i + 1) % steps.length] });
      return;
    }

    const step = t.closest("[data-step]");
    if (step) {
      if (step.getAttribute("aria-disabled") === "true") return;
      const key = step.dataset.step;
      const steps = BY_KEY[key].steps;
      const i = steps.indexOf(store.get()[key]);
      const next = steps[Math.max(0, Math.min(steps.length - 1, (i < 0 ? 0 : i) + Number(step.dataset.dir)))];
      store.set({ [key]: next });
      return;
    }

    const tab = t.closest(".tab");
    if (tab) return selectTab(tab.dataset.tab);

    const head = t.closest(".group-toggle, .issue-toggle, .profiles-toggle");
    if (head) {
      const open = head.getAttribute("aria-expanded") !== "true";
      if (head.matches(".group-toggle")) return setFold(head.id.slice(3), open);
      return disclose(head, open);
    }

    const info = t.closest(".tile-info");
    if (info) {
      tipFor = info;
      return showTip(info);
    }

    const more = t.closest("button[data-tray]");
    if (more) return openTray(more.dataset.tray, more);

    const actionEl = t.closest("[data-action]");
    if (actionEl) return act(actionEl.dataset.action, actionEl);
  });

  function voiceNote(text) {
    const note = $("[data-voice-note]");
    if (!note) return;
    if (text) note.querySelector("span").textContent = text;
    showHide(note, !!text, { y: -4 });
    if (text) announce(text);
  }

  function act(action, el) {
    switch (action) {
      case "close":
        return close();
      case "reset":
        return undo ? undoReset() : resetAll();
      case "read-page":
        if (engine.reader?.speaking && engine.reader.what === "page") return engine.stopReading();
        return engine.reader?.readPage();
      case "sample":
        voiceNote("");
        if (engine.reader?.speaking && engine.reader.what === "sample") return engine.stopReading();
        return engine.reader?.sample(store.get().speechVoice, S.trays.sampleText);
      case "open-summary":
        return openTray("summary", el);
      case "summary-again":
        return runSummary();
      case "summary-listen": {
        if (engine.reader?.speaking) return engine.stopReading();
        if (summaryText) engine.reader?.say(summaryText);
        return;
      }
      case "open-reader":
        skipRestore = true;
        close();
        return reader?.open();
      case "go":
        return jumpTo(navItems[Number(el.dataset.i)]?.el);
      case "cue": {
        const t = mediaList[Number(el.dataset.m)];
        const c = t?.cues[Number(el.dataset.c)];
        if (!t || !c) return;
        t.media.currentTime = c.start + 0.01;
        if (t.media.paused) t.media.play().catch(() => {});
        return;
      }
      case "show": {
        const x = checkResults?.[Number(el.dataset.i)];
        return jumpTo(x && issueItems(x)[Number(el.dataset.j)]?.el);
      }
      case "rerun": {
        el.classList.remove("is-spinning");
        void el.offsetWidth;
        el.classList.add("is-spinning");
        setTimeout(() => {
          const r = renderCheck();
          refresh(store.get());
          announce(fill(S.check.ran, { fail: r.filter((x) => x.status === "fail").length, review: r.filter((x) => x.status === "review").length, pass: r.filter((x) => x.status === "pass").length }));
          $('[data-action="rerun"]')?.focus();
        }, reducedMotion() ? 0 : 280);
        return;
      }
      case "tray-close":
        return closeTray();
      case "search-open":
        return openSearch();
      case "search-close":
        return closeSearch();
      case "language-open":
        return openLanguageMenu(el);
      case "ui-language":
        closeLanguageMenu();
        store.set({ language: el.dataset.lang });
        return;
      case "translate-to":
        closeTray();
        store.set({ translateTo: el.dataset.lang });
        return;
    }
  }

  const beforeProfile = new Map();
  function resetAll() {
    const saved = store.get();
    const profiles = new Map(beforeProfile);
    undo = { saved, profiles, after: null };
    beforeProfile.clear();
    store.set({ ...DEFAULTS, appearance: saved.appearance });
    undo.after = JSON.stringify(store.get());
    engine.stopReading();
    swapText(resetButton, S.undo);
    flash(S.resetDone, `${S.resetDone}. ${S.undoHint}`);
    undo.timer = setTimeout(expireUndo, 8000);
  }
  function undoReset() {
    const { saved, profiles } = undo;
    endUndo();
    for (const [k, v] of profiles) beforeProfile.set(k, v);
    store.set(saved);
    flash(S.resetUndone);
  }
  function expireUndo() {
    if (!undo) return;
    if (shadow.activeElement === resetButton) return resetButton.addEventListener("blur", expireUndo, { once: true });
    endUndo();
  }
  function endUndo() {
    if (!undo) return;
    clearTimeout(undo.timer);
    resetButton.removeEventListener("blur", expireUndo);
    undo = null;
    swapText(resetButton, S.reset);
    showHide(resetButton, activeCount(store.get()) > 0);
  }
  function toggleProfile(key) {
    const state = store.get();
    const profile = PROFILES.find((p) => p.key === key);
    const name = S.profiles.items[key].name;
    if (profileIsOn(profile, state)) {
      const keep = new Set(PROFILES.filter((p) => p !== profile && profileIsOn(p, state)).flatMap((p) => Object.keys(p.set)));
      const before = beforeProfile.get(key) || {};
      beforeProfile.delete(key);
      store.set(Object.fromEntries(Object.keys(profile.set).filter((k) => !keep.has(k)).map((k) => [k, k in before ? before[k] : DEFAULTS[k]])));
      if (profile.read && engine.reader?.speaking) engine.stopReading();
      flash(fill(S.profiles.off, { name }));
    } else {
      const changed = Object.entries(profile.set).filter(([k, v]) => state[k] !== v).map(([k]) => k);
      beforeProfile.set(key, Object.fromEntries(Object.keys(profile.set).map((k) => [k, state[k]])));
      store.set(profile.set);
      if (profile.read && engine.readerSupported) engine.reader.readPage();
      flash(fill(changed.length === 1 ? S.profiles.onOne : S.profiles.on, { name, n: changed.length }));
    }
  }

  dialog.addEventListener(
    "keydown",
    (e) => {
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === "Escape") {
        if (!tooltip.hidden) return stop(), hideTip();
        if (trayOpen) return stop(), closeTray();
        if (e.target.matches(".filter-input") && e.target.value) {
          stop();
          e.target.value = "";
          e.target.dispatchEvent(new Event("input", { bubbles: true }));
          return;
        }
        if (searching) return stop(), closeSearch();
        return;
      }
      if (e.key === "/" && !e.target.matches("input, select, textarea") && !trayOpen) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === "ArrowDown" && e.target === searchInput) {
        e.preventDefault();
        $(".results button, .results input")?.focus();
        return;
      }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && (e.target.matches(".language-option") || e.target.matches(".language-filter"))) {
        const opts = $$(".language-option").filter((b) => !b.parentElement.hidden);
        const i = opts.indexOf(e.target);
        const next = e.key === "ArrowDown" ? opts[i + 1] || opts[0] : opts[i - 1] || opts[opts.length - 1];
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }
    },
    true,
  );
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    dismissSeq = pressSeq;
    if (menu) closeLanguageMenu();
    else if (trayOpen) closeTray();
    else if (searching) closeSearch();
    else close();
  });

  let returnFocus = null;
  let skipRestore = false;

  let animating = [];
  let closing = false;
  const isSheet = () => matchMedia("(max-width: 34em)").matches;
  const head = $(".panel-header");

  function stopAnimating() {
    for (const a of animating) a.cancel();
    animating = [];
  }

  function launcherShape() {
    const L = launch.getBoundingClientRect();
    const D = dialog.getBoundingClientRect();
    const right = root.dataset.corner !== "left";
    const left = Math.max(0, L.left);
    const edge = Math.min(doc.documentElement.clientWidth, L.right);
    const w = Math.max(1, edge - left);
    const h = Math.max(1, L.height);
    const r = launcherKind === "button" ? `${w / 2}px` : right ? `${h / 3.5}px 0 0 ${h / 3.5}px` : `0 ${h / 3.5}px ${h / 3.5}px 0`;
    const glyph = launch.querySelector("svg");
    const gs = glyph ? glyph.getBoundingClientRect() : { width: 20, height: 20 };
    return {
      glyph,
      glyphSize: gs.width,
      glyphX: Math.max(0, (w - gs.width) / 2),
      glyphY: Math.max(0, (h - gs.height) / 2),
      ring: getComputedStyle(launch).boxShadow,
      shadow: getComputedStyle(dialog).boxShadow,
      small: { width: `${w}px`, height: `${h}px`, translate: `${right ? edge - D.right : left - D.left}px ${L.bottom - D.bottom}px`, borderRadius: r },
      full: { width: `${D.width}px`, height: `${D.height}px`, translate: "0 0", borderRadius: getComputedStyle(dialog).borderRadius },
      blue: getComputedStyle(launch).backgroundColor,
      bg: getComputedStyle(dialog).backgroundColor,
    };
  }

  const LAND_EASE = spring(9, 620, "cubic-bezier(0.2, 0, 0, 1)");
  const OPEN_MS = 680;
  const CLOSE_MS = 520;
  const OPEN_EASE = spring(9, OPEN_MS, "cubic-bezier(0.4, 0, 0.1, 1)");
  const CLOSE_EASE = spring(11, CLOSE_MS, "cubic-bezier(0.4, 0, 0.1, 1)");

  function snapshot() {
    if (!animating.some((a) => a.playState === "running")) return null;
    const cs = getComputedStyle(dialog);
    return {
      shape: { width: cs.width, height: cs.height, translate: cs.translate === "none" ? "0 0" : cs.translate, borderRadius: cs.borderRadius },
      width: parseFloat(cs.width),
      bg: cs.backgroundColor,
      shadow: cs.boxShadow,
      content: Number(getComputedStyle(sheet).opacity),
      transform: cs.transform === "none" ? "none" : cs.transform,
      opacity: Number(cs.opacity),
    };
  }

  function travelled(m, from) {
    if (!from) return null;
    const a = parseFloat(m.small.width);
    return Math.min(1, Math.max(0, (from.width - a) / Math.max(1, parseFloat(m.full.width) - a)));
  }

  function dress(m) {
    if (m.glyph && !morphIcon.firstChild) morphIcon.append(m.glyph.cloneNode(true));
    morphIcon.style.setProperty("--morph-x", `${m.glyphX}px`);
    morphIcon.style.setProperty("--morph-y", `${m.glyphY}px`);
    morphIcon.style.setProperty("--morph-size", `${m.glyphSize}px`);
  }

  function playOpen(from = null) {
    stopAnimating();
    if (reducedMotion()) {
      animating = [dialog.animate([{ opacity: from?.opacity ?? 0 }, { opacity: 1 }], { duration: BASE, easing: EASE })];
    } else if (isSheet()) {
      animating = [dialog.animate([{ transform: from?.transform ?? "translateY(100%)" }, { transform: "none" }], { duration: SLOW + 120, easing: EASE_OUT })];
    } else {
      const m = launcherShape();
      const done = travelled(m, from);
      const dur = from ? Math.max(260, OPEN_MS * (1 - done)) : OPEN_MS;
      dress(m);
      animating = [
        morphIcon.animate([{ opacity: from ? 0 : 1, scale: 1 }, { opacity: 0, scale: 0.6 }], { duration: 170, easing: EASE, fill: "both" }),
        dialog.animate([{ boxShadow: from?.shadow ?? m.ring }, { boxShadow: m.shadow }], { duration: Math.min(dur, 420), easing: EASE }),
        dialog.animate([from?.shape ?? m.small, m.full], { duration: dur, easing: OPEN_EASE }),
        dialog.animate([{ backgroundColor: from?.bg ?? m.blue }, { backgroundColor: m.bg }], { duration: 160, easing: EASE }),
        sheet.animate([{ opacity: from?.content ?? 0 }, { opacity: 1 }], { duration: 300, delay: from ? 0 : 70, easing: FADE_IN, fill: "backwards" }),
      ];
    }
  }

  function playClose(pulled = 0, from = null) {
    stopAnimating();
    const fill = "forwards";
    if (reducedMotion()) {
      animating = [dialog.animate([{ opacity: from?.opacity ?? 1 }, { opacity: 0 }], { duration: BASE, easing: EASE, fill })];
    } else if (isSheet()) {
      animating = [dialog.animate([{ transform: from?.transform ?? `translateY(${pulled}px)` }, { transform: "translateY(100%)" }], { duration: BASE + 60, easing: EASE_OUT, fill })];
    } else {
      const m = launcherShape();
      const done = travelled(m, from);
      const dur = from ? Math.max(240, CLOSE_MS * done) : CLOSE_MS;
      dress(m);
      animating = [
        sheet.animate([{ opacity: from?.content ?? 1 }, { opacity: 0 }], { duration: BASE, easing: EASE, fill }),
        dialog.animate([{ backgroundColor: from?.bg ?? m.bg }, { backgroundColor: m.blue }], { duration: 180, delay: Math.round(dur * 0.5), easing: EASE, fill }),
        morphIcon.animate([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], { duration: Math.round(dur * 0.28), delay: Math.round(dur * 0.68), easing: EASE_OUT, fill: "both" }),
        dialog.animate([{ boxShadow: from?.shadow ?? m.shadow }, { boxShadow: m.ring }], { duration: Math.round(dur * 0.55), delay: Math.round(dur * 0.45), easing: EASE, fill }),
        dialog.animate([from?.shape ?? m.full, m.small], { duration: dur, easing: CLOSE_EASE, fill }),
      ];
    }
    return animating[animating.length - 1];
  }

  function stagger() {
    if (reducedMotion() || isSheet()) return;
    const body = $(`[data-view="${currentTab}"] .view-body`);
    cascade([$(".panel-header"), ...(body ? [...body.children] : []), $(".nav-bar")], { base: 70, step: 40, max: 6, from: 14, ms: 640 });
  }

  let pull = null;
  head.addEventListener("pointerdown", (e) => {
    if (!isSheet() || e.button !== 0 || e.target.closest("button")) return;
    stopAnimating();
    pull = { id: e.pointerId, y: e.clientY, dy: 0, t: e.timeStamp, v: 0 };
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener("pointermove", (e) => {
    if (pull?.id !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - pull.y);
    pull.v = (dy - pull.dy) / Math.max(1, e.timeStamp - pull.t);
    pull.dy = dy;
    pull.t = e.timeStamp;
    dialog.style.transform = `translateY(${dy}px)`;
  });
  const release = (e) => {
    if (pull?.id !== e.pointerId) return;
    const { dy, v } = pull;
    pull = null;
    dialog.style.transform = "";
    if (dy > dialog.offsetHeight / 4 || v > 0.5) return close(dy);
    if (dy) animating = [dialog.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: SLOW, easing: EASE_OUT })];
  };
  head.addEventListener("pointerup", release);
  head.addEventListener("pointercancel", release);

  let pressSeq = 0;
  let dismissSeq = -1;
  let sameGesture = false;
  const onPress = () => pressSeq++;
  const onClick = () => {
    sameGesture = dismissSeq === pressSeq;
    setTimeout(() => (sameGesture = false));
  };
  doc.addEventListener("pointerdown", onPress, true);
  doc.addEventListener("click", onClick, true);
  function open(target) {
    build();
    if (closing && sameGesture) return;
    const resume = closing ? snapshot() : null;
    if (closing) {
      closing = false;
      stopAnimating();
    }
    if (resume) {
      playOpen(resume);
      root.classList.add("is-open");
      launch.setAttribute("aria-expanded", "true");
    } else if (!dialog.open) {
      const active = doc.activeElement;
      returnFocus = active && active !== doc.body && active !== host ? active : null;
      refresh(store.get());
      dialog.showModal();
      placeIndicator();
      playOpen();
      stagger();
      precheck();
      root.classList.add("is-open");
      launch.setAttribute("aria-expanded", "true");
      fillVoices();
      if (!tabNames.includes(target)) renderTab();
      title.focus();
    }
    if (!target || target === "root") return;
    if (tabNames.includes(target)) return selectTab(target);
    jump(LEGACY[target] || target);
  }

  function close(pulled = 0) {
    if (!dialog.open || closing) return;
    const from = snapshot();
    closing = true;
    hideTip();
    const a = playClose(pulled, from);
    let done = false;
    const finish = () => {
      if (done || !closing) return;
      done = true;
      closing = false;
      root.classList.remove("is-open");
      dialog.close();
      stopAnimating();
      if (!reducedMotion()) launch.animate([{ scale: 1 }, { scale: 1.07, offset: 0.3 }, { scale: 1 }], { duration: 520, easing: LAND_EASE });
    };
    a.onfinish = finish;
    setTimeout(finish, (Number(timing(a).duration ?? 500) || 0) + (Number(timing(a).delay) || 0) + 120);
  }

  function collapseAll() {
    openFolds.clear();
    try {
      sessionStorage.removeItem(foldKey);
    } catch {
    }
    for (const head of $$(".group-toggle[aria-expanded='true'], .profiles-toggle[aria-expanded='true']")) disclose(head, false, { animate: false });
  }
  dialog.addEventListener("close", () => {
    collapseAll();
    followDemo(false);
    closing = false;
    stopAnimating();
    endUndo();
    closeTray({ restore: false });
    closeSearch({ restoreFocus: false });
    hideTip();
    root.classList.remove("is-open");
    launch.setAttribute("aria-expanded", "false");
    launchWrap.classList.add("is-tip-hidden");
    if (skipRestore) {
      skipRestore = false;
      return;
    }
    (returnFocus?.isConnected ? returnFocus : launch).focus();
    returnFocus = null;
  });

  function jumpTo(el) {
    if (!el) return;
    skipRestore = true;
    close();
    goTo(el, { reducedMotion: reducedMotion() });
  }

  launch.addEventListener("click", () => open());

  launch.addEventListener("keydown", (e) => {
    if (e.key === "Escape") launchWrap.classList.add("is-tip-hidden");
  });
  const tipOn = () => launchWrap.classList.remove("is-tip-hidden");
  launchWrap.addEventListener("pointerenter", tipOn);
  launchWrap.addEventListener("pointerleave", tipOn);
  launch.addEventListener("blur", tipOn);

  $(".player-stop").addEventListener("click", () => engine.stopReading());
  $(".voice-stop").addEventListener("click", () => store.set({ voiceControl: false }));
  const voicePlayer = $(".voice-player");
  const voiceHelp = $(".voice-help");
  let voiceSaid = "";
  function setVoice(v) {
    if (v.turnOff) {
      store.set({ voiceControl: false });
      return;
    }
    const showing = v.status !== "off";
    showHide(voicePlayer, showing, { y: 6, enter: false, force: true });
    showHide(voiceHelp, showing && v.help, { y: 6, force: true });
    voicePlayer.dataset.voice = v.status;
    const V = S.voice;
    const status = { starting: V.starting, downloading: V.downloading, blocked: V.blocked, unavailable: V.unavailable }[v.status];
    const line = status || v.message || (v.heard ? (v.interim ? v.heard : `“${v.heard}”`) : `${V.listening} · ${V.hint}`);
    $(".voice-text").textContent = line;
    const spoken = status || v.message || (v.help ? [V.helpTitle, ...V.help].join(". ") : "");
    if (spoken && spoken !== voiceSaid) $("[data-voice-live]").textContent = spoken;
    voiceSaid = spoken;
  }

  const dock = $(".dock");
  let dodging = false;
  function dodge() {
    dodging = false;
    const t = doc.activeElement;
    for (const el of [dock, edgeWrap]) {
      el.style.translate = "";
      if (!t || t === host || t === doc.body || el.hidden) continue;
      const a = t.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const overlaps = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      if (!overlaps || a.height > 160) continue;
      el.style.translate = `0 ${-Math.min(b.bottom - a.top + 12, b.top - 8)}px`;
      dodging = true;
    }
  }
  let dodgeFrame = 0;
  const onScroll = () => dodging && !dodgeFrame && (dodgeFrame = requestAnimationFrame(() => ((dodgeFrame = 0), dodge())));
  doc.addEventListener("focusin", dodge);
  window.addEventListener("scroll", onScroll, { passive: true });

  const pressed = (e, sc) => sc && e.code === sc.code && e.altKey === sc.alt && e.shiftKey === sc.shift && e.ctrlKey === sc.ctrl && e.metaKey === sc.meta;
  function onKey(e) {
    const which = pressed(e, shortcut) ? "open" : pressed(e, quiet) ? "quiet" : "";
    if (!which) return;
    const t = e.composedPath()[0];
    if (t instanceof Element && t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") && !shadow.contains(t)) return;
    e.preventDefault();
    if (which === "quiet") {
      const on = !profileIsOn(PROFILES.find((p) => p.key === "autism"), store.get());
      if (on) engine.pauseMedia?.();
      toggleProfile("autism");
      return;
    }
    dialog.open && !closing ? close() : open();
  }
  doc.addEventListener("keydown", onKey, true);

  const offVoices = engine.reader?.onVoices(() => fillVoices());

  function saveView() {
    return {
      tab: currentTab,
      folds: $$('[aria-controls][aria-expanded="true"]:not([aria-haspopup])').map((h) => h.getAttribute("aria-controls")),
      anchor: menu?.anchor?.classList.contains("language-button") || doc.activeElement === host && shadow.activeElement?.classList.contains("language-button") ? ".language-button" : ".select-button",
      scroll: $$(".scroller").map((s) => s.scrollTop),
      returnFocus,
    };
  }
  function reopen(saved) {
    build();
    refresh(store.get());
    dialog.showModal();
    root.classList.add("is-open");
    launch.setAttribute("aria-expanded", "true");
    if (saved.tab !== currentTab) selectTab(saved.tab);
    renderTab();
    for (const id of saved.folds) {
      const h = $(`[aria-controls="${id}"]`);
      if (h && h.getAttribute("aria-expanded") !== "true") disclose(h, true, { animate: false });
    }
    placeIndicator();
    $$(".scroller").forEach((s, i) => (s.scrollTop = saved.scroll[i] || 0));
    returnFocus = saved.returnFocus;
    flash(`${S.language.title} · ${languageValue(store.get().language)}`);
    sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: BASE, easing: EASE });
  }
  return {
    aidLayer: $(".aids"),
    saveView,
    focusLanguage: (saved) => $(saved?.anchor || ".select-button")?.focus({ preventScroll: true }),
    reopen,
    sync(state) {
      build();
      refresh(state);
    },
    open,
    close,
    toggle: () => (dialog.open && !closing ? close() : open()),
    get isOpen() {
      return dialog.open;
    },
    setReading(speaking, info = {}) {
      showHide(player, speaking && !reader?.isOpen && info.what !== "sample", { y: 6, enter: false, force: true });
      reader?.setReading(speaking);
      refresh(store.get());
      if (info.stalled) {
        if (trayOpen?.id === "voice") voiceNote(S.trays.voiceStalled);
        else flash(S.trays.voiceStalled);
      }
    },
    setTranslation,
    setMedia,
    setVoice,
    destroy() {
      offVoices?.();
      doc.removeEventListener("keydown", onKey, true);
      doc.removeEventListener("pointerdown", onPress, true);
      doc.removeEventListener("click", onClick, true);
      doc.removeEventListener("focusin", dodge);
      window.removeEventListener("scroll", onScroll);
      darkQuery.removeEventListener?.("change", applyTheme);
    },
  };
}
