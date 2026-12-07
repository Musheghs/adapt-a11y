import { buildPageCss, buildTransitionCss, NAMESPACES, IGNORE, CONTRAST_THEMES, FOCUS_COLORS, CURSOR_COLORS, CAPTION_STYLES, INVERT, cursors } from "./pageStyles.js";
import { createTextScale } from "./textScale.js";
import { createMotion } from "./motion.js";
import { createReadingAid } from "./readingAid.js";
import { createReader } from "./speech.js";
import { createHoverText } from "./hoverText.js";
import { createFilterDefs, filterMatrix, FILTER_ID } from "./colorFilters.js";
import { createMedia, liveCaptionsSupported } from "./media.js";
import { createDwell } from "./dwell.js";
import { createTranslator } from "./translate.js";
import { createDictionary } from "./dictionary.js";
import { createCalm } from "./calm.js";
import { createIconLabels } from "./labels.js";
import { createKeyboard } from "./keyboard.js";
import { createForms } from "./forms.js";
import { createImageText } from "./images.js";
import { createColorNames } from "./colors.js";
import { createVoice, voiceSupported } from "./voice.js";
import { summarySupported, summarize, summaryAvailable } from "./summary.js";
import { createSheet, layers, nonceOf } from "./sheet.js";

const FOLLOWER = '[class*="cursor" i], [id*="cursor" i], [class*="pointer-follow" i], [class*="mouse-follow" i], [class*="follower" i]';

export const FONT_STACKS = {
  system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  legible: '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", Verdana, Tahoma, "Segoe UI", system-ui, sans-serif',
  dyslexia: '"OpenDyslexic", "Lexend", "Comic Sans MS", "Comic Neue", Verdana, sans-serif',
};

const TINTS = { cream: "#fbf1dc", peach: "#fde7da", blue: "#e2ecf8", mint: "#e1f3e8", gray: "#ececec" };

function freeZoom(doc) {
  const meta = doc.querySelector('meta[name="viewport"]');
  const before = meta?.getAttribute("content");
  if (!meta || !before) return null;
  const parts = before
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/^user-scalable\s*=\s*(no|0)$/i.test(p) && !/^maximum-scale\s*=/i.test(p));
  const after = parts.join(", ");
  if (after === before) return null;
  meta.setAttribute("content", after);
  return { restore: () => meta.isConnected && meta.setAttribute("content", before) };
}

export function createEngine(doc, { fonts = {}, onReader = () => {}, onTranslate = () => {}, onMedia = () => {}, onVoice = () => {}, strings, icon, dictionary: allowDictionary = true, translate: allowTranslate = true, translateService = null, translateGoogle = true } = {}) {
  const root = doc.documentElement;
  const stacks = { ...FONT_STACKS, ...fonts };

  const layered = (css) => (layers ? `@layer adapt {\n${css}\n}` : css);
  let ignoring = !!doc.querySelector(IGNORE);
  const pageCss = () => (layers ? NAMESPACES + layered(buildPageCss(true, ignoring)) : buildPageCss(false, true)) + buildTransitionCss();
  const pageSheet = createSheet(doc, pageCss(), "page");
  const sizeSheet = createSheet(doc, "", "text-sizes");
  let layerOrder = null;

  function siteUsesLayers() {
    for (const sheet of doc.styleSheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const r of rules) if (r instanceof CSSLayerBlockRule || r instanceof CSSLayerStatementRule || (r instanceof CSSImportRule && r.layerName != null)) return true;
    }
    return false;
  }

  function orderLayers() {
    if (!layers || (layerOrder && layerOrder.isConnected) || !siteUsesLayers()) return;
    layerOrder = doc.createElement("style");
    layerOrder.setAttribute("data-adapt", "layer-order");
    layerOrder.textContent = "@layer adapt;";
    const nonce = nonceOf(doc);
    if (nonce) layerOrder.nonce = nonce;
    (doc.head || root).prepend(layerOrder);
  }

  let text = null;
  let motion = null;
  let aid = null;
  let reader = null;
  let hover = null;
  let defs = null;
  let media = null;
  let dwell = null;
  let translator = null;
  let dictionary = null;
  let calmer = null;
  let labels = null;
  let keys = null;
  let forms = null;
  let pictures = null;
  let colorNames = null;
  let voice = null;
  let viewport = null;
  let followerTimer = 0;
  let last = null;
  let lastInvert = "off";

  const flag = (name, on, value = "") =>
    on ? root.setAttribute(`data-adapt-${name}`, value) : root.removeAttribute(`data-adapt-${name}`);
  const vars = (entries) => {
    for (const [k, v] of Object.entries(entries)) {
      if (v === null) root.style.removeProperty(k);
      else root.style.setProperty(k, v);
    }
  };

  function canvasColor() {
    const saved = ["data-adapt-contrast", "data-adapt-invert", "data-adapt-filter"].map((a) => [a, root.getAttribute(a)]);
    saved.forEach(([a]) => root.removeAttribute(a));
    let color = "#fff";
    for (const el of [doc.body, root]) {
      if (!el) continue;
      const bg = getComputedStyle(el).backgroundColor;
      if (bg && !/rgba?\(0, 0, 0, 0\)|transparent/.test(bg)) {
        color = bg;
        break;
      }
    }
    saved.forEach(([a, v]) => v !== null && root.setAttribute(a, v));
    return color;
  }

  function applyFilter(s) {
    const parts = [];
    if (s.invert !== "off") parts.push(INVERT);
    if (s.colorFilters) {
      if (s.colorFilter === "grayscale") parts.push(`grayscale(${s.filterIntensity})`);
      else if (defs) {
        defs.set(filterMatrix(s.colorFilter, s.filterIntensity, s.tintHue));
        parts.push(`url(#${FILTER_ID})`);
      }
    }
    if (s.saturation !== 1) parts.push(`saturate(${s.saturation})`);
    if (s.whitePoint) parts.push(`brightness(${(1 - 0.4 * s.whitePointIntensity).toFixed(3)})`);
    flag("filter", parts.length > 0);
    vars({ "--adapt-filter": parts.length ? parts.join(" ") : null });
  }

  const FLOW = ["textScale", "font", "lineHeight", "spacing", "textAlign", "measure", "bigTargets", "iconLabels", "calm"];
  const PAINT = ["paperTint", "boldText", "links", "headings", "contrast", "invert", "colorFilters", "colorFilter", "whitePoint", "hideImages"];
  const COLOR = ["contrast", "invert", "colorFilters", "colorFilter", "whitePoint"];
  const differs = (keys, a, b) => keys.some((k) => a[k] !== b[k]);
  const calm = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let crossing = null;

  function pageColor() {
    for (const el of [doc.body, root]) {
      const bg = el && getComputedStyle(el).backgroundColor;
      if (bg && !/rgba?\(0, 0, 0, 0\)|transparent/.test(bg)) return bg;
    }
    return "#ffffff";
  }

  function cross(paint, kind, k = 1) {
    root.style.setProperty("--adapt-vt-bg", pageColor());
    root.style.setProperty("--adapt-vt-k", String(k));
    root.setAttribute("data-adapt-crossing", kind);
    const done = () => {
      if (crossing !== t) return;
      crossing = null;
      root.removeAttribute("data-adapt-crossing");
      root.style.removeProperty("--adapt-vt-bg");
      root.style.removeProperty("--adapt-vt-k");
    };
    const t = doc.startViewTransition(paint);
    crossing = t;
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    t.finished.then(done, done);
  }

  function apply(s) {
    pageSheet.ensure();
    sizeSheet.ensure();
    orderLayers();
    if (!ignoring && doc.querySelector(IGNORE)) {
      ignoring = true;
      pageSheet.set(pageCss());
    }
    const prev = last;
    last = s;
    const flows = !!prev && differs(FLOW, prev, s);
    const moves = !!prev && (flows || differs(PAINT, prev, s));
    const sizeOnly = flows && !differs(["font", "lineHeight", "spacing", "textAlign", ...PAINT], prev, s);
    if (moves && text && calm() && doc.startViewTransition) cross(() => s === last && paint(s), sizeOnly ? "zoom" : flows && !differs(COLOR, prev, s) ? "settle" : "dissolve", s.textScale / prev.textScale);
    else paint(s);
    if (!text) return;
    hover.configure({ ...s, fontFamily: s.font !== "original" ? stacks[s.font] : "" });
    aid.configure(s);
    motion.setReduce(s.reduceMotion);
    motion.setAutoplay(s.autoplayVideo);
    reader.configure(s);
    media.configure(s);
    dwell.configure(s);
    dictionary?.configure({ ...s, dictionary: allowDictionary && s.dictionary });
    translator.setTarget(allowTranslate ? s.translateTo : "");
    calmer.configure(s);
    labels.configure(s);
    keys.configure(s);
    forms?.configure(s);
    pictures?.configure(s);
    colorNames?.configure(s);
    voice?.configure(s);
    markFollowers(s.cursorMode !== "site");
  }

  function paint(s) {
    flag("bold", s.boldText);
    flag("font", s.font !== "original", s.font);
    vars({ "--adapt-font-family": s.font !== "original" ? stacks[s.font] : null });
    flag("lh", s.lineHeight !== "original", s.lineHeight);
    flag("spacing", s.spacing !== "original", s.spacing);
    flag("align", s.textAlign !== "original", s.textAlign);
    flag("links", s.links !== "off", s.links);
    flag("headings", s.headings);
    flag("images", s.hideImages);
    flag("measure", s.measure);
    flag("targets", s.bigTargets);
    flag("labels", s.iconLabels);
    flag("calm", s.calm);
    flag("tint", s.paperTint !== "off", s.paperTint);
    vars({ "--adapt-tint": TINTS[s.paperTint] ?? null });

    const theme = CONTRAST_THEMES[s.contrast];
    vars({
      "--adapt-hc-scheme": theme?.scheme ?? null,
      "--adapt-hc-bg": theme?.bg ?? null,
      "--adapt-hc-fg": theme?.fg ?? null,
      "--adapt-hc-muted": theme?.muted ?? null,
      "--adapt-hc-link": theme?.link ?? null,
      "--adapt-hc-border": theme?.border ?? null,
    });
    flag("contrast", !!theme, s.contrast);
    if (s.invert !== "off" && lastInvert === "off") vars({ "--adapt-canvas": canvasColor() });
    if (s.invert === "off") vars({ "--adapt-canvas": null });
    lastInvert = s.invert;
    flag("invert", s.invert !== "off", s.invert);
    applyFilter(s);

    if (s.cursorMode === "large") {
      const [fill, stroke] = CURSOR_COLORS[s.cursorColor] || CURSOR_COLORS.black;
      const c = cursors(fill, stroke, s.cursorSize);
      vars({ "--adapt-cursor-arrow": c.arrow, "--adapt-cursor-hand": c.hand, "--adapt-cursor-text": c.text });
    } else vars({ "--adapt-cursor-arrow": null, "--adapt-cursor-hand": null, "--adapt-cursor-text": null });
    flag("cursor", s.cursorMode !== "site", s.cursorMode);
    const [fa, fb] = FOCUS_COLORS[s.focusColor] || FOCUS_COLORS.yellow;
    vars({ "--adapt-focus-a": s.focusRing ? fa : null, "--adapt-focus-b": s.focusRing ? fb : null });
    flag("focus", s.focusRing);

    flag("motion", s.reduceMotion);
    flag("speak", s.speakClick && !!reader?.supported);
    flag("hl-style", s.highlightStyle === "underline", "underline");

    const cue = CAPTION_STYLES[s.captionStyle] || CAPTION_STYLES.boxed;
    vars({
      "--adapt-cue-size": s.captions ? `${Math.round(s.captionSize * 100)}%` : null,
      "--adapt-cue-fg": s.captions ? cue.fg : null,
      "--adapt-cue-bg": s.captions ? cue.bg : null,
      "--adapt-cue-shadow": s.captions ? cue.shadow : null,
    });
    flag("cue", s.captions);

    text?.set(s.textScale);
  }

  let followersOn = false;
  function markFollowers(on) {
    if (on === followersOn) return;
    followersOn = on;
    clearTimeout(followerTimer);
    const scan = () => {
      doc.querySelectorAll("[data-adapt-follower]").forEach((el) => el.removeAttribute("data-adapt-follower"));
      if (!followersOn) return;
      for (const el of doc.body.querySelectorAll(FOLLOWER)) {
        const cs = getComputedStyle(el);
        if ((cs.position === "fixed" || cs.position === "absolute") && cs.pointerEvents === "none") el.setAttribute("data-adapt-follower", "");
      }
    };
    scan();
    if (on) followerTimer = setTimeout(scan, 1500);
  }

  return {
    apply,
    attach(layer) {
      defs = createFilterDefs(doc);
      doc.body.append(defs.el);
      text = createTextScale(doc, (css) => sizeSheet.set(layered(css)));
      motion = createMotion(doc);
      aid = createReadingAid(doc, layer);
      hover = createHoverText(doc, layer);
      reader = createReader(doc, { onChange: onReader });
      media = createMedia(doc, layer, { S: strings, onState: onMedia });
      dwell = createDwell(doc, layer);
      translator = createTranslator(doc, { onState: onTranslate, service: translateService, google: translateGoogle });
      if (allowDictionary && strings && icon) dictionary = createDictionary(doc, layer, { S: strings, icon, reader });
      calmer = createCalm(doc);
      labels = createIconLabels(doc);
      keys = createKeyboard(doc, { S: strings });
      if (strings && icon) forms = createForms(doc, layer, { S: strings, icon });
      if (strings) {
        pictures = createImageText(doc, layer, { S: strings });
        colorNames = createColorNames(doc, layer, { S: strings });
        voice = createVoice(doc, layer, { S: strings, onState: onVoice });
      }
      viewport = freeZoom(doc);
      if (last) apply(last);
    },
    remount() {
      if (defs && !defs.el.isConnected) doc.body?.append(defs.el);
      pageSheet.ensure();
      sizeSheet.ensure();
    },
    get translator() {
      return translator;
    },
    get dictionaryAllowed() {
      return allowDictionary;
    },
    get reader() {
      return reader;
    },
    get summarySupported() {
      return summarySupported;
    },
    summarize: (options) => summarize(doc, options),
    summaryAvailable,
    get voiceSupported() {
      return voiceSupported && !!strings;
    },
    get formsSupported() {
      return !!(strings && icon);
    },
    get liveCaptionsSupported() {
      return liveCaptionsSupported;
    },
    get mediaState() {
      return media?.state || null;
    },
    get readerSupported() {
      return !!reader?.supported;
    },
    stopReading: () => reader?.stop(),
    pauseMedia: () => media?.pauseAll(),
    transcripts: () => (media ? media.transcripts() : Promise.resolve([])),
    destroy() {
      text?.destroy();
      motion?.destroy();
      aid?.destroy();
      reader?.destroy();
      hover?.destroy();
      media?.destroy();
      dwell?.destroy();
      translator?.destroy();
      dictionary?.destroy();
      calmer?.destroy();
      labels?.destroy();
      keys?.destroy();
      forms?.destroy();
      pictures?.destroy();
      colorNames?.destroy();
      voice?.destroy();
      viewport?.restore();
      markFollowers(false);
      crossing?.skipTransition?.();
      defs?.el.remove();
      pageSheet.remove();
      sizeSheet.remove();
      layerOrder?.remove();
      [...root.attributes].filter((a) => a.name.startsWith("data-adapt-")).forEach((a) => root.removeAttribute(a.name));
      [...root.style]
        .filter((p) => p.startsWith("--adapt-"))
        .forEach((p) => root.style.removeProperty(p));
    },
  };
}
