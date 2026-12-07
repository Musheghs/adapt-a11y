import { HOST_TAG } from "./pageStyles.js";
import { trustedScript } from "./trusted.js";

const DEVICE_LANGS = [
  "ar", "bg", "bn", "cs", "da", "de", "el", "en", "es", "fi", "fr", "he", "hi", "hr", "hu", "id", "it", "ja", "kn", "ko",
  "lt", "mr", "nl", "no", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "ta", "te", "th", "tr", "uk", "vi", "zh", "zh-Hant",
];

const WORLD_LANGS = [
  "af", "ak", "am", "ar", "as", "ay", "az", "be", "bg", "bho", "bm", "bn", "bs", "ca", "ceb", "ckb", "co", "cs", "cy", "da",
  "de", "doi", "dv", "ee", "el", "en", "eo", "es", "et", "eu", "fa", "fi", "fil", "fr", "fy", "ga", "gd", "gl", "gn", "gom",
  "gu", "ha", "haw", "he", "hi", "hmn", "hr", "ht", "hu", "hy", "id", "ig", "ilo", "is", "it", "ja", "jv", "ka", "kk", "km",
  "kn", "ko", "kri", "ku", "ky", "la", "lb", "lg", "ln", "lo", "lt", "lus", "lv", "mai", "mg", "mi", "mk", "ml", "mn", "mr",
  "ms", "mt", "my", "ne", "nl", "no", "nso", "ny", "om", "or", "pa", "pl", "ps", "pt", "qu", "ro", "ru", "rw", "sa", "sd",
  "si", "sk", "sl", "sm", "sn", "so", "sq", "sr", "st", "su", "sv", "sw", "ta", "te", "tg", "th", "ti", "tk", "tr", "ts",
  "tt", "ug", "uk", "ur", "uz", "vi", "xh", "yi", "yo", "zh", "zh-Hant", "zu",
];

const SKIP = [
  "script", "style", "noscript", "template", "code", "pre", "kbd", "samp", "var", "textarea", "select", "option",
  "svg", "math", "iframe", "[translate='no']", ".notranslate", "[data-adapt-ignore]", HOST_TAG,
  "[contenteditable='']", "[contenteditable='true']",
].join(", ");
const ATTRS = ["alt", "title", "placeholder", "aria-label", "aria-description"];
const NOTHING = /^[\s\d\p{P}\p{S}\p{Emoji_Presentation}]*$|^\p{L}$/u;
const BATCH_ITEMS = 80;
const BATCH_CHARS = 4000;
const PARALLEL = 6;
const GOOGLE_CODES = { zh: "zh-CN", "zh-Hant": "zh-TW", he: "iw", fil: "tl", jv: "jw" };

const within = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

const until = (test, ms, step = 100) =>
  new Promise((resolve, reject) => {
    const start = Date.now();
    const poll = () => (test() ? resolve() : Date.now() - start > ms ? reject(new Error("timeout")) : setTimeout(poll, step));
    poll();
  });

export const base = (lang) => {
  const l = String(lang || "").trim();
  if (/^zh[-_](hant|tw|hk|mo)/i.test(l)) return "zh-Hant";
  return l.split(/[-_]/)[0].toLowerCase();
};

function makeService(cfg) {
  if (!cfg) return null;
  if (typeof cfg === "function") cfg = { translate: cfg };
  const prefer = cfg.prefer === "service" || cfg.prefer === true;
  if (typeof cfg.translate === "function") {
    const langs = Array.isArray(cfg.languages) ? cfg.languages.map(base) : null;
    return { name: cfg.name || "", prefer, translate: cfg.translate, check: async () => langs };
  }
  if (!cfg.url) return null;
  const url = String(cfg.url).replace(/\/+$/, "");
  const post = (path, body) =>
    fetch(`${url}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body: JSON.stringify(body),
    });
  return {
    name: cfg.name || "LibreTranslate",
    prefer,
    async translate(texts, from, to) {
      const res = await post("/translate", { q: texts, source: from || "auto", target: to, format: "text", api_key: cfg.apiKey || undefined });
      if (!res.ok) throw new Error(`translate ${res.status}`);
      const data = await res.json();
      return Array.isArray(data.translatedText) ? data.translatedText : [data.translatedText];
    },
    async check() {
      const res = await within(fetch(`${url}/languages`, { credentials: "omit", referrerPolicy: "no-referrer" }), 3000);
      if (!res.ok) throw new Error(`languages ${res.status}`);
      return [...new Set((await res.json()).map((l) => base(l.code)))];
    },
  };
}

function google(doc) {
  const root = doc.documentElement;
  const combo = () => doc.querySelector("select.goog-te-combo");
  const translated = () => root.classList.contains("translated-ltr") || root.classList.contains("translated-rtl");
  let loading = null;

  function load(from) {
    loading ??= new Promise((resolve, reject) => {
      const holder = doc.createElement("div");
      holder.id = "adapt-google-translate";
      holder.hidden = true;
      doc.body.append(holder);
      window.adaptGoogleTranslate = () => {
        new window.google.translate.TranslateElement({ pageLanguage: from || "auto", autoDisplay: false }, holder.id);
        until(combo, 8000, 50).then(() => resolve(combo()), reject);
      };
      const script = doc.createElement("script");
      script.src = trustedScript("https://translate.google.com/translate_a/element.js?cb=adaptGoogleTranslate");
      script.onerror = () => reject(new Error("google"));
      doc.head.append(script);
    }).catch((err) => {
      loading = null;
      throw err;
    });
    return loading;
  }

  function pick(select, value) {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  return {
    async translate(to, from) {
      const select = await within(load(from), 10000);
      pick(select, GOOGLE_CODES[to] || to);
      await until(translated, 15000);
    },
    restore() {
      if (!translated()) return;
      const frame = doc.querySelector("iframe.goog-te-banner-frame, iframe[id$='.container']");
      const button = frame?.contentDocument?.querySelector("[id$='.restore']");
      if (button) button.click();
      else if (combo()) pick(combo(), "");
      root.classList.remove("translated-ltr", "translated-rtl");
    },
  };
}

export function createTranslator(doc, { onState = () => {}, service: serviceConfig = null, google: allowGoogle = true } = {}) {
  const api = typeof self !== "undefined" ? self.Translator : undefined;
  const detector = typeof self !== "undefined" ? self.LanguageDetector : undefined;
  const service = makeService(serviceConfig);
  const web = allowGoogle ? google(doc) : null;
  const root = doc.documentElement;

  const texts = new Map();
  const attrs = new Map();
  const memo = new Map();
  const translators = new Map();
  let deviceWorks = typeof api?.create === "function";
  let serviceUp = !!service;
  let serviceLangs = null;
  let originalLang = null;
  let target = "";
  let route = "";
  let session = 0;
  let observer = null;
  let pending = new Set();
  let flushTimer = 0;
  let state = { status: "idle", route: "", target: "", source: "", progress: 0 };

  function set(patch) {
    state = { ...state, ...patch, route };
    onState({ ...state });
  }

  let sourceGuess;
  async function sourceLanguage() {
    const declared = originalLang ?? root.getAttribute("lang");
    if (declared) return base(declared);
    if (sourceGuess !== undefined) return sourceGuess;
    sourceGuess = null;
    if (typeof detector?.create !== "function") return null;
    try {
      const d = await within(detector.create(), 3000);
      const sample = (doc.querySelector("main, [role='main']") || doc.body).innerText.slice(0, 2000);
      const [best] = await within(d.detect(sample), 3000);
      if (best && best.confidence > 0.5 && best.detectedLanguage !== "und") sourceGuess = base(best.detectedLanguage);
    } catch {
      sourceGuess = null;
    }
    return sourceGuess;
  }

  let probing = null;
  function probe() {
    const device = deviceWorks
      ? within(api.availability({ sourceLanguage: "en", targetLanguage: "es" }), 4000).catch(() => (deviceWorks = false))
      : null;
    const remote = service
      ? service.check().then(
          (langs) => (serviceLangs = langs),
          () => (serviceUp = false),
        )
      : null;
    probing ??= Promise.all([device, remote]).then(() => set({}));
    return probing;
  }

  async function pickRoute(from, to) {
    const serviceHas = serviceUp && (!serviceLangs || serviceLangs.includes(to));
    if (service?.prefer && serviceHas) return { route: "service" };
    if (deviceWorks) {
      try {
        const avail = await within(api.availability({ sourceLanguage: from || base(navigator.language || "en"), targetLanguage: to }), 5000);
        if (avail !== "unavailable") return { route: "device", avail };
      } catch {
        deviceWorks = false;
      }
    }
    if (serviceHas) return { route: "service" };
    if (web) return { route: "google" };
    return { route: "" };
  }

  async function translatorFor(from, to, id) {
    const key = `${from}>${to}`;
    if (translators.has(key)) return translators.get(key);
    const t = await api.create({
      sourceLanguage: from,
      targetLanguage: to,
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => id === session && set({ status: "downloading", progress: e.loaded ?? 0 }));
      },
    });
    translators.set(key, t);
    return t;
  }

  const skipped = (el) => !el || !!el.closest(SKIP);

  function collect(scope, nodes, elements) {
    const walker = doc.createTreeWalker(scope, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    if (scope.nodeType === Node.ELEMENT_NODE && !skipped(scope)) elements.push(scope);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.ELEMENT_NODE) elements.push(n);
      else if (!NOTHING.test(texts.get(n) ?? n.data)) nodes.push(n);
    }
  }

  function inView(node) {
    const r = (node.nodeType === Node.TEXT_NODE ? node.parentElement : node)?.getBoundingClientRect?.();
    return !!r && r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
  }

  const split = (text) => /^(\s*)([\s\S]*?)(\s*)$/.exec(text);

  function units(nodes, elements) {
    const list = [];
    for (const n of nodes) {
      const original = texts.get(n) ?? n.data;
      list.push({
        original,
        apply(out) {
          if (!n.isConnected) return;
          if (!texts.has(n)) texts.set(n, original);
          if (n.data !== out) n.data = out;
        },
      });
    }
    for (const el of elements) {
      for (const a of ATTRS) {
        const saved = attrs.get(el)?.[a];
        const original = saved ?? el.getAttribute(a);
        if (!original || NOTHING.test(original)) continue;
        list.push({
          original,
          apply(out) {
            if (saved === undefined && !attrs.get(el)?.[a]) attrs.set(el, { ...attrs.get(el), [a]: original });
            el.setAttribute(a, out);
          },
        });
      }
    }
    return list;
  }

  async function run(scopes, id, to, how, report = true) {
    const from = await sourceLanguage();
    const nodes = [];
    const elements = [];
    for (const s of scopes) collect(s, nodes, elements);
    nodes.sort((a, b) => Number(inView(b)) - Number(inView(a)));
    const byCore = new Map();
    for (const u of units(nodes, elements)) {
      const core = split(u.original)[2];
      if (!core || NOTHING.test(core)) continue;
      if (!byCore.has(core)) byCore.set(core, []);
      byCore.get(core).push(u);
    }
    const apply = (core) => {
      const out = memo.get(`${to}|${core}`);
      if (out === undefined) return;
      for (const u of byCore.get(core)) {
        const [, lead, , trail] = split(u.original);
        u.apply(lead + out + trail);
      }
    };
    const cores = [...byCore.keys()];
    let done = 0;
    const progress = (n) => report && set({ status: "translating", progress: (done += n) / (cores.length || 1) });
    if (report) set({ status: "translating", progress: 0, source: from || "" });
    cores.forEach(apply);
    const todo = cores.filter((core) => !memo.has(`${to}|${core}`));

    if (how === "device") {
      const t = await translatorFor(from || base(navigator.language || "en"), to, id);
      let next = 0;
      const worker = async () => {
        while (next < todo.length && id === session) {
          const core = todo[next++];
          try {
            memo.set(`${to}|${core}`, await t.translate(core));
          } catch {
            continue;
          }
          if (id !== session) return;
          apply(core);
          progress(1);
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      return;
    }

    const batches = [];
    let batch = [];
    let size = 0;
    for (const core of todo) {
      if (batch.length && (batch.length >= BATCH_ITEMS || size + core.length > BATCH_CHARS)) {
        batches.push(batch);
        batch = [];
        size = 0;
      }
      batch.push(core);
      size += core.length;
    }
    if (batch.length) batches.push(batch);
    let next = 0;
    const send = async () => {
      while (next < batches.length && id === session) {
        const b = batches[next++];
        const out = await service.translate(b, from, to);
        if (id !== session) return;
        b.forEach((core, i) => {
          if (typeof out?.[i] !== "string") return;
          memo.set(`${to}|${core}`, out[i]);
          apply(core);
        });
        progress(b.length);
      }
    };
    await Promise.all([send(), send()]);
  }

  function watch(how) {
    observer?.disconnect();
    observer = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType === Node.TEXT_NODE ? !skipped(n.parentElement) : n.nodeType === Node.ELEMENT_NODE && !skipped(n)) pending.add(n);
        }
      }
      if (pending.size && !flushTimer) flushTimer = setTimeout(() => flush(how), 250);
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  }

  function flush(how) {
    flushTimer = 0;
    const scopes = [...pending].filter((n) => n.isConnected);
    pending = new Set();
    if (target && scopes.length) run(scopes, session, target, how, false).catch(() => {});
  }

  function restore() {
    observer?.disconnect();
    observer = null;
    clearTimeout(flushTimer);
    flushTimer = 0;
    pending = new Set();
    for (const [n, original] of texts) if (n.isConnected && n.data !== original) n.data = original;
    for (const [el, saved] of attrs) for (const [a, v] of Object.entries(saved)) el.setAttribute(a, v);
    texts.clear();
    attrs.clear();
    web?.restore();
    if (originalLang !== null) {
      if (originalLang) root.setAttribute("lang", originalLang);
      else root.removeAttribute("lang");
      originalLang = null;
    }
  }

  async function setTarget(to) {
    to = to || "";
    if (to === target && state.status !== "error") return;
    const id = ++session;
    target = to;
    restore();
    if (!to) {
      route = "";
      set({ status: "idle", target: "", progress: 0 });
      return;
    }
    set({ status: "checking", target: to, progress: 0 });
    try {
      await probe();
      const from = await sourceLanguage();
      if (id !== session) return;
      if (from === to) return set({ status: "same", source: from });
      const pick = await pickRoute(from, to);
      if (id !== session) return;
      route = pick.route;
      if (!route) return set({ status: "unavailable", source: from || "" });
      originalLang = root.getAttribute("lang") || "";
      if (route === "google") {
        set({ status: "translating", progress: 0, source: from || "" });
        await web.translate(to, from);
      } else {
        if (pick.avail && pick.avail !== "available") set({ status: "downloading", progress: 0, source: from || "" });
        await run([doc.body], id, to, route);
        if (id !== session) return;
        watch(route);
      }
      if (id !== session) return;
      root.setAttribute("lang", to);
      set({ status: "done", progress: 1 });
    } catch {
      if (id === session) set({ status: "error", progress: 0 });
    }
  }

  return {
    get state() {
      return { ...state };
    },
    get serviceName() {
      return service?.name || "";
    },
    get usesGoogle() {
      return !!web;
    },
    get onDevice() {
      return deviceWorks;
    },
    get available() {
      return deviceWorks || serviceUp || !!web;
    },
    get languages() {
      return [...new Set([...(deviceWorks ? DEVICE_LANGS : []), ...(serviceUp ? serviceLangs || DEVICE_LANGS : []), ...(web ? WORLD_LANGS : [])])];
    },
    probe,
    sourceLanguage,
    setTarget,
    retry() {
      const to = target;
      target = "";
      return setTarget(to);
    },
    destroy() {
      session++;
      restore();
      for (const t of translators.values()) t.destroy?.();
      translators.clear();
    },
  };
}
