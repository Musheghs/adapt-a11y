const constructable = (() => {
  try {
    new CSSStyleSheet().replaceSync("");
    return true;
  } catch {
    return false;
  }
})();

export const layers = typeof CSSLayerBlockRule === "function";

export function nonceOf(doc) {
  for (const el of doc.querySelectorAll("style[nonce], link[nonce], script[nonce]")) if (el.nonce) return el.nonce;
  return "";
}

export function createSheet(scope, css = "", name = "") {
  const doc = scope.ownerDocument || scope;
  if (constructable && "adoptedStyleSheets" in scope) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    const ensure = () => {
      if (!scope.adoptedStyleSheets.includes(sheet)) scope.adoptedStyleSheets = [...scope.adoptedStyleSheets, sheet];
    };
    ensure();
    return {
      set: (text) => sheet.replaceSync(text),
      restore(text) {
        sheet.replaceSync(text);
        scope.adoptedStyleSheets = [sheet];
      },
      ensure,
      remove: () => {
        scope.adoptedStyleSheets = scope.adoptedStyleSheets.filter((s) => s !== sheet);
      },
    };
  }
  const el = doc.createElement("style");
  if (name) el.setAttribute("data-adapt", name);
  const nonce = nonceOf(doc);
  if (nonce) el.nonce = nonce;
  el.textContent = css;
  const parent = () => (scope.nodeType === 9 ? scope.head || scope.documentElement : scope);
  parent().append(el);
  return {
    set: (text) => {
      el.textContent = text;
    },
    restore(text) {
      el.textContent = text;
      if (!el.isConnected) parent().append(el);
    },
    ensure: () => {
      if (!el.isConnected) parent().append(el);
    },
    remove: () => el.remove(),
  };
}

export function hydrate(root) {
  const list = root.querySelectorAll("[data-style]");
  const els = root.nodeType === 1 && root.hasAttribute("data-style") ? [root, ...list] : list;
  for (const el of els) {
    for (const part of el.getAttribute("data-style").split(";")) {
      const i = part.indexOf(":");
      if (i > 0) el.style.setProperty(part.slice(0, i).trim(), part.slice(i + 1).trim());
    }
  }
}
