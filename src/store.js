import { DEFAULTS, sanitize } from "./settings.js";

function fromSystem() {
  const q = (m) => typeof matchMedia === "function" && matchMedia(m).matches;
  const seed = {};
  if (q("(prefers-reduced-motion: reduce)")) seed.reduceMotion = true;
  if (q("(prefers-contrast: more)") && !q("(forced-colors: active)")) seed.contrast = q("(prefers-color-scheme: dark)") ? "dark" : "light";
  return seed;
}

function local(key) {
  return {
    load() {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    },
    save(diff) {
      if (diff) localStorage.setItem(key, JSON.stringify(diff));
      else localStorage.removeItem(key);
    },
    watch(fn) {
      const on = (e) => {
        if (e.key === key || e.key === null) fn();
      };
      window.addEventListener("storage", on);
      return () => window.removeEventListener("storage", on);
    },
  };
}

export function createStore(storageKey, backend = local(storageKey)) {
  let state = read();
  const listeners = new Set();

  function read() {
    try {
      return sanitize(backend.load() ?? fromSystem());
    } catch {
      return { ...DEFAULTS };
    }
  }

  function write() {
    try {
      const diff = Object.fromEntries(Object.entries(state).filter(([k, v]) => v !== DEFAULTS[k]));
      backend.save(Object.keys(diff).length ? diff : null);
    } catch {
    }
  }

  function emit(changed) {
    if (!changed.length) return;
    for (const fn of listeners) fn(state, changed);
  }

  function set(patch) {
    const next = sanitize({ ...state, ...patch });
    const changed = Object.keys(next).filter((k) => next[k] !== state[k]);
    state = next;
    write();
    emit(changed);
  }

  const unwatch = backend.watch?.(() => {
    const next = read();
    const changed = Object.keys(next).filter((k) => next[k] !== state[k]);
    state = next;
    emit(changed);
  });

  return {
    get: () => state,
    set,
    reset: () => set({ ...DEFAULTS }),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      unwatch?.();
      listeners.clear();
    },
  };
}
