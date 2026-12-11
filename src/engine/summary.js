import { HOST_TAG } from "./pageStyles.js";

export const summarySupported = typeof self !== "undefined" && "Summarizer" in self;

const MAX_CHARS = 24000;
const SKIP = `nav, aside, footer, form, script, style, noscript, template, svg, [hidden], [aria-hidden="true"], [role="banner"], [role="navigation"], [role="complementary"], [role="contentinfo"], body > header, ${HOST_TAG}`;

const BLOCKS = "h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, dt, dd, td, th, pre";

let known = null;
export function summaryAvailable() {
  if (!summarySupported) return Promise.resolve(false);
  known ??= Summarizer.availability({ type: "key-points", format: "plain-text", length: "medium" }).then(
    (a) => a !== "unavailable",
    () => false,
  );
  return known;
}

function pageText(doc) {
  const src = doc.querySelector('main article, [role="main"] article') || doc.querySelector("article") || doc.querySelector('main, [role="main"]') || doc.body;
  const lines = [];
  for (const el of src.querySelectorAll(BLOCKS)) {
    if (el.closest(SKIP) || el.querySelector(BLOCKS) || !el.getClientRects().length) continue;
    const t = (el.innerText || "").replace(/\s+/g, " ").trim();
    if (t) lines.push(t);
  }
  let text = lines.join("\n");
  if ((text.match(/\S+/g) || []).length < 60) text = (src.innerText || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return text.slice(0, MAX_CHARS);
}

export function points(text) {
  return text
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean);
}

export async function summarize(doc, { onStatus = () => {}, onText = () => {}, signal } = {}) {
  const text = pageText(doc);
  if ((text.match(/\S+/g) || []).length < 60) return { error: "short" };
  const lang = (doc.documentElement.lang || navigator.language || "en").toLowerCase().split("-")[0];
  const base = { type: "key-points", format: "plain-text", length: "medium", sharedContext: doc.title ? `A web page titled “${doc.title}”.` : "" };
  let opts = { ...base, expectedInputLanguages: [lang], outputLanguage: lang };
  let ready = "unavailable";
  try {
    ready = await Summarizer.availability(opts);
    if (ready === "unavailable" && lang !== "en") {
      opts = { ...base, expectedInputLanguages: [lang], outputLanguage: "en" };
      ready = await Summarizer.availability(opts);
    }
  } catch {
    ready = "unavailable";
  }
  if (ready === "unavailable") return { error: "unavailable" };
  if (signal?.aborted) return { error: "aborted" };
  let summarizer;
  try {
    if (ready !== "available") onStatus({ status: "downloading", progress: 0 });
    summarizer = await Summarizer.create({
      ...opts,
      signal,
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => onStatus({ status: "downloading", progress: e.loaded }));
      },
    });
  } catch (e) {
    return { error: signal?.aborted ? "aborted" : e?.name === "NotAllowedError" ? "gesture" : "unavailable" };
  }
  try {
    let input = text;
    if (summarizer.inputQuota && summarizer.measureInputUsage) {
      for (let i = 0; i < 6 && (await summarizer.measureInputUsage(input, { signal })) > summarizer.inputQuota; i++) input = input.slice(0, Math.floor(input.length * 0.75));
    }
    onStatus({ status: "writing" });
    let out = "";
    if (summarizer.summarizeStreaming) {
      for await (const chunk of summarizer.summarizeStreaming(input, { signal })) {
        out = chunk.startsWith(out) ? chunk : out + chunk;
        onText(out);
      }
    } else {
      out = await summarizer.summarize(input, { signal });
      onText(out);
    }
    return { text: out };
  } catch {
    return { error: signal?.aborted ? "aborted" : "failed" };
  } finally {
    summarizer.destroy?.();
  }
}
