import { createStore } from "./store.js";
import { createEngine, FONT_STACKS } from "./engine/index.js";
import { HOST_TAG } from "./engine/pageStyles.js";
import { createPanel } from "./ui/panel.js";
import { createAutofix } from "./engine/autofix.js";
import { icon } from "./ui/icons.js";
import { STRINGS, mergeStrings } from "./strings.js";
import { normalize, canShow, loadPack, replaceDeep, withEnglishKeywords, dirOf } from "./locales.js";
import { SETTINGS, PROFILES, DEFAULTS } from "./settings.js";

export const version = "0.1.0";
export { SETTINGS, PROFILES, DEFAULTS, STRINGS };

const OPTIONS = {
  launcher: "tab",
  position: "end",
  offsetX: 20,
  offsetY: 20,
  theme: "auto",
  shortcut: "alt+shift+a",
  quietShortcut: "alt+shift+q",
  check: false,
  autofix: false,
  dictionary: true,
  translate: true,
  translateService: null,
  translateFallback: true,
  buttonSize: "regular",
  statementUrl: "",
  storageKey: "adapt",
  fonts: {},
  strings: null,
  language: "",
  localesUrl: "",
  locales: null,
  storage: null,
};

const SHARED = Symbol.for("adapt.instance");
let instance = null;

export function createAdapt(options = {}) {
  if (instance) return instance;
  if (globalThis[SHARED]) return globalThis[SHARED];
  const config = { ...OPTIONS, ...options };
  config.fontStacks = { ...FONT_STACKS, ...config.fonts };
  const doc = document;
  const english = structuredClone(STRINGS);
  const strings = mergeStrings(structuredClone(STRINGS), config.strings);
  const localesUrl = config.localesUrl || (script?.src ? new URL("locales/", script.src).href : "");
  const pageDir = () => (getComputedStyle(doc.documentElement).direction === "rtl" ? "rtl" : "ltr");
  let uiLang = "en";
  let langTurn = 0;
  config.dir = config.strings ? "" : "ltr";

  const store = config.storage ? createStore(config.storageKey, config.storage) : createStore(config.storageKey);
  const listeners = new Set();
  let panel = null;
  let host = null;
  let keeper = null;
  const fixer = config.autofix ? createAutofix(doc) : null;

  const engine = createEngine(doc, {
    fonts: config.fonts,
    strings,
    icon,
    dictionary: config.dictionary !== false,
    translate: config.translate !== false,
    translateService: config.translateService,
    translateGoogle: config.translateFallback !== false,
    onReader: (info) => panel?.setReading(info.speaking, info),
    onMedia: (state) => panel?.setMedia?.(state),
    onVoice: (state) => panel?.setVoice?.(state),
    onTranslate: (state) => {
      panel?.setTranslation(state);
      for (const fn of listeners) fn({ ...store.get() }, [], { translation: state });
    },
  });
  const KEEP = ["appearance", "buttonSide", "panelMatches", "paused", "language"];
  const live = (s) => (s.paused ? { ...DEFAULTS, ...Object.fromEntries(KEEP.map((k) => [k, s[k]])) } : s);
  engine.apply(live(store.get()));

  const unsubscribe = store.subscribe((state, changed) => {
    if (!changed || changed.includes("language")) useLanguage();
    engine.apply(live(state), changed);
    panel?.sync(state);
    for (const fn of listeners) fn({ ...state }, changed);
  });

  function raise() {
    if (typeof host.showPopover !== "function") return;
    host.setAttribute("popover", "manual");
    try {
      if (!host.matches(":popover-open")) host.showPopover();
    } catch {
      host.removeAttribute("popover");
    }
  }

  function mount(aids) {
    host = doc.createElement(HOST_TAG);
    host.className = "notranslate";
    host.setAttribute("translate", "no");
    doc.body.append(host);
    raise();
    panel = createPanel({ doc, host, store, engine, strings, config, aids });
    if (!aids) engine.attach(panel.aidLayer);
    panel.sync(store.get());
    let watched = doc.body;
    keeper = new MutationObserver(() => {
      const body = doc.body;
      if (!body) return;
      if (body !== watched) {
        watched = body;
        keeper.observe(body, { childList: true });
      }
      for (const el of body.querySelectorAll(`:scope > ${HOST_TAG}`)) if (el !== host) el.remove();
      if (host.parentNode !== body) {
        body.append(host);
        raise();
        engine.remount();
      }
    });
    keeper.observe(doc.documentElement, { childList: true });
    keeper.observe(doc.body, { childList: true });
  }

  function autoLanguage() {
    const page = normalize(config.language) || normalize(doc.documentElement.getAttribute("lang")) || "en";
    return canShow(page) ? page : "en";
  }

  async function useLanguage() {
    const turn = ++langTurn;
    const auto = autoLanguage();
    const chosen = normalize(store.get().language);
    const code = chosen && canShow(chosen) ? chosen : auto;
    config.autoLanguage = auto;
    if (code === uiLang) return;
    const pack = await loadPack(code, { english, inline: config.locales, url: localesUrl, version }).catch(() => null);
    if (turn !== langTurn || !pack) return;
    uiLang = code;
    replaceDeep(strings, mergeStrings(mergeStrings(structuredClone(STRINGS), withEnglishKeywords(pack, english)), config.strings));
    strings.locale = code;
    config.dir = code === "en" && config.strings ? "" : dirOf(code);
    relabel();
  }

  function relabel() {
    if (!panel) return;
    const wasOpen = panel.isOpen;
    const aids = panel.aidLayer;
    keeper?.disconnect();
    panel.destroy();
    host.remove();
    mount(aids);
    if (!wasOpen) return;
    panel.open("button");
    requestAnimationFrame(() => host.shadowRoot?.querySelector('[data-action="language-open"]')?.focus({ preventScroll: true }));
  }

  const start = () => {
    try {
      fixer?.start();
    } catch (err) {
      console.warn("Adapt could not fix this page.", err);
    }
    try {
      config.autoLanguage = autoLanguage();
      mount();
    } catch (err) {
      console.warn("Adapt could not start on this page.", err);
    }
    useLanguage();
  };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start, { once: true });
  else start();

  instance = {
    version,
    open: (tab) => panel?.open(tab),
    close: () => panel?.close(),
    toggle: () => panel?.toggle(),
    get: () => ({ ...store.get() }),
    fixes: () => fixer?.list() || [],
    set: (patch) => store.set(patch),
    reset: () => store.reset(),
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      keeper?.disconnect();
      fixer?.destroy();
      panel?.destroy();
      engine.destroy();
      unsubscribe();
      store.destroy();
      host?.remove();
      if (globalThis[SHARED] === instance) delete globalThis[SHARED];
      instance = null;
    },
  };
  globalThis[SHARED] = instance;
  return instance;
}

function fromDataset(ds) {
  const out = {};
  const bool = (v) => v !== "false" && v !== "0" && v !== "off";
  if (ds.launcher) out.launcher = ds.launcher;
  if (ds.position) out.position = ds.position;
  if (ds.offsetX) out.offsetX = Number(ds.offsetX);
  if (ds.offsetY) out.offsetY = Number(ds.offsetY);
  if (ds.theme) out.theme = ds.theme;
  if (ds.shortcut !== undefined) out.shortcut = bool(ds.shortcut) ? ds.shortcut : false;
  if (ds.quietShortcut !== undefined) out.quietShortcut = bool(ds.quietShortcut) ? ds.quietShortcut : false;
  if (ds.check !== undefined) out.check = bool(ds.check);
  if (ds.autofix !== undefined) out.autofix = bool(ds.autofix);
  if (ds.dictionary !== undefined) out.dictionary = bool(ds.dictionary);
  if (ds.translate !== undefined) out.translate = bool(ds.translate);
  if (ds.translateFallback !== undefined) out.translateFallback = bool(ds.translateFallback);
  if (ds.translateUrl) out.translateService = { url: ds.translateUrl, apiKey: ds.translateKey || "", name: ds.translateName || "", prefer: ds.translatePrefer || "device" };
  if (ds.buttonSize) out.buttonSize = ds.buttonSize;
  if (ds.statementUrl) out.statementUrl = ds.statementUrl;
  if (ds.storageKey) out.storageKey = ds.storageKey;
  if (ds.language) out.language = ds.language;
  if (ds.localesUrl) out.localesUrl = ds.localesUrl;
  return out;
}

const script = typeof document !== "undefined" ? document.currentScript : null;
if (script && script.dataset.auto !== "false") createAdapt(fromDataset(script.dataset));
