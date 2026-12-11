export const PACK_LANGS = ["ar", "bg", "bn", "cs", "da", "de", "el", "es", "fa", "fi", "fr", "he", "hi", "hr", "hu", "hy", "id", "it", "ja", "kn", "ko", "lt", "mr", "nl", "no", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "ta", "te", "th", "tr", "uk", "vi", "zh", "zh-Hant"];
export const DEVICE_ONLY = [];
const RTL = new Set(["ar", "he", "fa", "ur", "yi", "ps", "sd", "ug", "dv", "ckb"]);
const UNTRANSLATED = ["check", "voice.commands", "voice.numbers"];

export const dirOf = (code) => (RTL.has(code) ? "rtl" : "ltr");

export function normalize(code) {
  const c = String(code || "").trim();
  if (!c) return "";
  if (/^zh[-_](hant|tw|hk|mo)/i.test(c)) return "zh-Hant";
  if (/^n[bn]([-_]|$)/i.test(c)) return "no";
  return c.split(/[-_]/)[0].toLowerCase();
}

const NATIVE = { en: "English", ar: "العربية", de: "Deutsch", es: "Español", fr: "Français", he: "עברית", hi: "हिन्दी", hy: "Հայերեն", it: "Italiano", ja: "日本語", ko: "한국어", nl: "Nederlands", pt: "Português", ru: "Русский", tr: "Türkçe", zh: "中文", fa: "فارسی", th: "ไทย", uk: "Українська", pl: "Polski", cs: "Čeština", sv: "Svenska", da: "Dansk", no: "Norsk", fi: "Suomi", ro: "Română", hu: "Magyar", el: "Ελληνικά", bg: "Български", vi: "Tiếng Việt", id: "Bahasa Indonesia", "zh-Hant": "中文（繁體）", hr: "Hrvatski", sk: "Slovenčina", sl: "Slovenščina", lt: "Lietuvių", bn: "বাংলা", mr: "मराठी", ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ" };

export function nativeName(code) {
  if (NATIVE[code]) return NATIVE[code];
  try {
    const n = new Intl.DisplayNames([code], { type: "language" }).of(code) || code;
    return n.charAt(0).toLocaleUpperCase(code) + n.slice(1);
  } catch {
    return code;
  }
}

export const deviceTranslates = () => typeof self !== "undefined" && typeof self.Translator?.create === "function";

export function canShow(code) {
  return code === "en" || PACK_LANGS.includes(code) || (deviceTranslates() && DEVICE_ONLY.includes(code));
}

function flatten(obj, path = "", out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const p = path ? `${path}.${k}` : k;
    if (UNTRANSLATED.some((u) => p === u || p.startsWith(`${u}.`))) continue;
    if (typeof v === "string") out.push([p, v]);
    else if (v && typeof v === "object") flatten(v, p, out);
  }
  return out;
}

function put(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) o[k] = value;
    else o = o[k] ??= /^\d+$/.test(keys[i + 1]) ? [] : {};
  });
}

export function withEnglishKeywords(pack, english) {
  if (!pack?.tiles) return pack;
  const tiles = {};
  for (const [k, v] of Object.entries(pack.tiles)) tiles[k] = v?.keywords && english.tiles?.[k]?.keywords ? { ...v, keywords: `${v.keywords} ${english.tiles[k].keywords}` } : v;
  return { ...pack, tiles };
}

async function fromDevice(code, english) {
  if (!deviceTranslates()) return null;
  const t = await self.Translator.create({ sourceLanguage: "en", targetLanguage: code === "zh-Hant" ? "zh-Hant" : code });
  const items = flatten(english);
  const out = {};
  for (let i = 0; i < items.length; i += 24) {
    await Promise.all(
      items.slice(i, i + 24).map(async ([path, text]) => {
        const keep = [];
        const sent = text.replace(/\{\w+\}/g, (m) => `{${keep.push(m) - 1}}`);
        let back = text;
        try {
          const r = await t.translate(sent);
          if (r && keep.every((_, n) => r.includes(`{${n}}`))) back = r.replace(/\{(\d+)\}/g, (m, n) => keep[n] ?? m);
        } catch {}
        put(out, path, back);
      }),
    );
  }
  t.destroy?.();
  return out;
}

export async function loadPack(code, { english, inline, url, version }) {
  if (code === "en") return {};
  if (inline?.[code]) return inline[code];
  const key = `adapt-ui-${code}-${version}`;
  try {
    const cached = localStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  let pack = null;
  if (PACK_LANGS.includes(code) && url) {
    try {
      const res = await fetch(new URL(`${code}.json`, url), { credentials: "omit" });
      if (res.ok) pack = await res.json();
    } catch {}
  }
  if (!pack && !PACK_LANGS.includes(code)) pack = await fromDevice(code, english).catch(() => null);
  if (pack) {
    try {
      localStorage.setItem(key, JSON.stringify(pack));
    } catch {}
  }
  return pack;
}

export function replaceDeep(target, source) {
  for (const k of Object.keys(target)) if (!(k in source)) delete target[k];
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === "object" && !Array.isArray(v) && target[k] && typeof target[k] === "object" && !Array.isArray(target[k])) replaceDeep(target[k], v);
    else target[k] = Array.isArray(v) ? [...v] : v && typeof v === "object" ? structuredClone(v) : v;
  }
  return target;
}
