const SCRIPTS = ["https://translate.google.com/translate_a/element.js"];

let policy = null;
try {
  policy =
    globalThis.trustedTypes?.createPolicy?.("adapt", {
      createHTML: (s) => s,
      createScriptURL: (s) => {
        if (SCRIPTS.some((u) => s.startsWith(u))) return s;
        throw new TypeError("Adapt only loads its own translation script");
      },
    }) || null;
} catch {
  policy = null;
}

export const trusted = (html) => (policy ? policy.createHTML(html) : html);
export const trustedScript = (url) => (policy ? policy.createScriptURL(url) : url);
