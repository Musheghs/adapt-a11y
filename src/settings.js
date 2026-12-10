
export const COLORS = ["yellow", "green", "blue", "pink", "purple"];

export const SETTINGS = [
  { key: "textScale", type: "steps", default: 1, steps: [1, 1.1, 1.25, 1.5, 1.75, 2] },
  { key: "font", type: "choice", default: "original", options: ["original", "system", "legible", "dyslexia"] },
  { key: "boldText", type: "switch", default: false },
  { key: "lineHeight", type: "choice", default: "original", options: ["original", "1.5", "1.75", "2"] },
  { key: "spacing", type: "choice", default: "original", options: ["original", "wider", "widest"] },
  { key: "textAlign", type: "choice", default: "original", options: ["original", "left", "center", "right"] },
  { key: "links", type: "choice", default: "off", options: ["off", "underline", "highlight", "outline"] },
  { key: "headings", type: "switch", default: false },
  { key: "measure", type: "switch", default: false },

  { key: "contrast", type: "choice", default: "off", options: ["off", "soft", "dark", "light", "yellow", "cream"] },
  { key: "invert", type: "choice", default: "off", options: ["off", "smart", "classic"] },
  { key: "colorFilters", type: "switch", default: false },
  {
    key: "colorFilter",
    type: "choice",
    default: "deuteranopia",
    options: ["protanopia", "deuteranopia", "tritanopia", "grayscale", "tint"],
    countsAsActive: false,
  },
  { key: "filterIntensity", type: "range", default: 0.75, min: 0.1, max: 1, step: 0.05, countsAsActive: false },
  { key: "tintHue", type: "range", default: 20, min: 0, max: 355, step: 5, countsAsActive: false },
  { key: "paperTint", type: "choice", default: "off", options: ["off", "cream", "peach", "blue", "mint", "gray"] },
  { key: "saturation", type: "range", default: 1, min: 0, max: 2, step: 0.1 },
  { key: "whitePoint", type: "switch", default: false },
  { key: "whitePointIntensity", type: "range", default: 0.5, min: 0.25, max: 1, step: 0.05, countsAsActive: false },

  { key: "readingAid", type: "choice", default: "off", options: ["off", "guide", "mask"] },
  { key: "readingAidColor", type: "choice", default: "yellow", options: COLORS, countsAsActive: false },
  { key: "maskHeight", type: "range", default: 120, min: 60, max: 280, step: 20, countsAsActive: false },
  { key: "maskOpacity", type: "range", default: 0.6, min: 0.3, max: 0.9, step: 0.05, countsAsActive: false },
  { key: "hoverText", type: "switch", default: false },
  { key: "hoverTextSize", type: "range", default: 40, min: 24, max: 72, step: 4, countsAsActive: false },
  { key: "hoverTextTheme", type: "choice", default: "dark", options: ["dark", "light", "yellow", "blue"], countsAsActive: false },
  { key: "hoverTextActivation", type: "choice", default: "hover", options: ["hover", "modifier"], countsAsActive: false },
  { key: "hideImages", type: "switch", default: false },
  { key: "calm", type: "switch", default: false },
  { key: "iconLabels", type: "switch", default: false },
  { key: "readerTheme", type: "choice", default: "light", options: ["light", "sepia", "gray", "dark"], countsAsActive: false },
  { key: "readerFont", type: "choice", default: "system", options: ["system", "serif", "legible", "dyslexia"], countsAsActive: false },
  { key: "readerSize", type: "range", default: 1.125, min: 0.875, max: 2, step: 0.125, countsAsActive: false },

  { key: "speakClick", type: "switch", default: false },
  { key: "speakSelection", type: "switch", default: false },
  { key: "speakFocus", type: "switch", default: false },
  { key: "speechRate", type: "range", default: 1, min: 0.5, max: 2, step: 0.05, countsAsActive: false },
  { key: "speechVoice", type: "text", default: "", countsAsActive: false },
  { key: "highlightSpeech", type: "switch", default: true, countsAsActive: false },
  { key: "highlightMode", type: "choice", default: "both", options: ["words", "sentences", "both"], countsAsActive: false },
  { key: "highlightStyle", type: "choice", default: "background", options: ["background", "underline"], countsAsActive: false },
  { key: "highlightColor", type: "choice", default: "yellow", options: COLORS, countsAsActive: false },

  { key: "captions", type: "switch", default: false },
  { key: "captionSize", type: "range", default: 1.5, min: 1, max: 2.5, step: 0.25, countsAsActive: false },
  { key: "captionStyle", type: "choice", default: "boxed", options: ["boxed", "yellow", "outline", "light"], countsAsActive: false },
  { key: "liveCaptions", type: "switch", default: false, countsAsActive: false },
  { key: "muteSound", type: "switch", default: false },
  { key: "videoSpeed", type: "steps", default: 1, steps: [0.5, 0.75, 1, 1.25, 1.5, 2] },
  { key: "clearDialogue", type: "switch", default: false },
  { key: "monoAudio", type: "switch", default: false },
  { key: "flashGuard", type: "switch", default: false },

  { key: "reduceMotion", type: "switch", default: false },
  { key: "autoplayVideo", type: "switch", default: true },

  { key: "cursorMode", type: "choice", default: "site", options: ["site", "system", "large"] },
  { key: "cursorSize", type: "range", default: 2, min: 1.5, max: 4, step: 0.25, countsAsActive: false },
  { key: "cursorColor", type: "choice", default: "black", options: ["black", "white", "blue", "red", "green", "purple"], countsAsActive: false },
  { key: "bigTargets", type: "switch", default: false },
  { key: "dwellClick", type: "switch", default: false },
  { key: "dwellTime", type: "range", default: 1.5, min: 0.8, max: 3, step: 0.1, countsAsActive: false },

  { key: "focusRing", type: "switch", default: false },
  { key: "keyboardFix", type: "switch", default: false },
  { key: "formHelper", type: "switch", default: false },
  { key: "voiceControl", type: "switch", default: false },
  { key: "imageText", type: "switch", default: false },
  { key: "audioDescriptions", type: "switch", default: false },
  { key: "colorNames", type: "switch", default: false },
  { key: "focusColor", type: "choice", default: "yellow", options: ["yellow", "blue", "pink", "green", "orange"], countsAsActive: false },

  { key: "translateTo", type: "text", default: "" },
  { key: "dictionary", type: "switch", default: false },

  { key: "language", type: "text", default: "", countsAsActive: false },
  { key: "appearance", type: "choice", default: "auto", options: ["auto", "light", "dark"], countsAsActive: false },
  { key: "buttonSide", type: "choice", default: "auto", options: ["auto", "start", "end"], countsAsActive: false },
  { key: "panelMatches", type: "switch", default: false, countsAsActive: false },
  { key: "paused", type: "switch", default: false, countsAsActive: false },
];

const PALETTE = {
  lowVision: { color: "var(--red-9)", fg: "var(--red-9)", bg: "var(--white)", ring: true },
  colorBlind: { color: "var(--blue-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--blue-9), var(--orange-9))" },
  dyslexia: { color: "var(--crimson-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--crimson-9), var(--red-9))" },
  adhd: { color: "var(--orange-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--orange-9), var(--amber-9))" },
  seizure: { color: "var(--purple-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--purple-9), var(--plum-9))" },
  hearing: { color: "var(--teal-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--teal-9), var(--grass-9))" },
  motor: { color: "var(--blue-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--blue-9), var(--cyan-9))" },
  keyboard: { color: "var(--gray-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--gray-9), var(--gray-10))" },
  cognitive: { color: "var(--brown-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--brown-9), var(--amber-9))" },
  blind: { color: "var(--indigo-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--indigo-9), var(--iris-9))" },
  aging: { color: "var(--green-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--green-9), var(--grass-9))" },
  lightSensitivity: { color: "var(--iris-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--iris-9), var(--violet-9))" },
  autism: { color: "var(--jade-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--jade-9), var(--teal-9))" },
  secondLanguage: { color: "var(--pink-9)", fg: "var(--white)", bg: "linear-gradient(135deg, var(--pink-9), var(--crimson-9))" },
};
const tg = (key) => PALETTE[key];

export const PROFILES = [
  { key: "lowVision", icon: "eye", ...tg("lowVision"), set: { textScale: 1.5, font: "legible", boldText: true, focusRing: true, cursorMode: "large", audioDescriptions: true } },
  { key: "adhd", icon: "focus", ...tg("adhd"), set: { readingAid: "mask", calm: true, measure: true, reduceMotion: true, autoplayVideo: false } },
  { key: "lightSensitivity", icon: "sun-dim", ...tg("lightSensitivity"), set: { contrast: "soft", reduceMotion: true, autoplayVideo: false } },
  { key: "secondLanguage", icon: "languages", ...tg("secondLanguage"), set: { dictionary: true, speakSelection: true } },
  { key: "aging", icon: "a-arrow-up", ...tg("aging"), set: { textScale: 1.25, lineHeight: "1.5", focusRing: true, links: "underline", bigTargets: true, iconLabels: true, formHelper: true } },
  { key: "dyslexia", icon: "book-open-text", ...tg("dyslexia"), set: { font: "legible", spacing: "wider", lineHeight: "1.75", textAlign: "left", measure: true, paperTint: "cream", readingAid: "guide" } },
  { key: "hearing", icon: "ear", ...tg("hearing"), set: { captions: true, liveCaptions: true, captionStyle: "boxed", captionSize: 1.5, clearDialogue: true } },
  { key: "colorBlind", icon: "palette", ...tg("colorBlind"), set: { colorFilters: true, colorFilter: "deuteranopia", links: "underline" } },
  { key: "cognitive", icon: "brain", ...tg("cognitive"), set: { textScale: 1.25, spacing: "wider", links: "highlight", calm: true, iconLabels: true, formHelper: true, reduceMotion: true } },
  { key: "motor", icon: "hand", ...tg("motor"), set: { cursorMode: "large", bigTargets: true, focusRing: true, keyboardFix: true, reduceMotion: true } },
  { key: "autism", icon: "waves", ...tg("autism"), set: { saturation: 0.6, calm: true, reduceMotion: true, autoplayVideo: false, muteSound: true } },
  { key: "blind", icon: "headphones", ...tg("blind"), read: true, set: { speakFocus: true, speakSelection: true, speakClick: true, focusRing: true, links: "underline", headings: true, reduceMotion: true, audioDescriptions: true } },
  { key: "keyboard", icon: "keyboard", ...tg("keyboard"), set: { focusRing: true, keyboardFix: true, links: "underline", headings: true } },
  { key: "seizure", icon: "zap-off", ...tg("seizure"), set: { reduceMotion: true, autoplayVideo: false, flashGuard: true, saturation: 0.5 } },
];

export const BY_KEY = Object.fromEntries(SETTINGS.map((s) => [s.key, s]));

export const DEFAULTS = Object.fromEntries(SETTINGS.map((s) => [s.key, s.default]));

export function sanitize(input) {
  const out = { ...DEFAULTS };
  if (!input || typeof input !== "object") return out;
  for (const s of SETTINGS) {
    const v = input[s.key];
    if (v === undefined) continue;
    if (s.type === "switch" && typeof v === "boolean") out[s.key] = v;
    else if (s.type === "choice" && s.options.includes(v)) out[s.key] = v;
    else if (s.type === "steps" && s.steps.includes(v)) out[s.key] = v;
    else if (s.type === "range" && typeof v === "number" && Number.isFinite(v)) {
      const snapped = Math.round((v - s.min) / s.step) * s.step + s.min;
      out[s.key] = Math.min(s.max, Math.max(s.min, Math.round(snapped * 1000) / 1000));
    } else if (s.type === "text" && typeof v === "string" && v.length <= 200) out[s.key] = v;
  }
  return out;
}

export function isActive(key, value) {
  const s = BY_KEY[key];
  return s.countsAsActive !== false && value !== s.default;
}

export function activeCount(state) {
  return SETTINGS.filter((s) => isActive(s.key, state[s.key])).length;
}

export function profileIsOn(profile, state) {
  return Object.entries(profile.set).every(([k, v]) => state[k] === v);
}
