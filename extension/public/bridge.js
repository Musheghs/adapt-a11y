if (!globalThis.adaptBridge) {
  globalThis.adaptBridge = true;

  const TO_PAGE = "adapt-extension:page";
  const TO_BRIDGE = "adapt-extension:bridge";
  const SETTINGS = "settings";
  const OFF = "offSites";
  const MAX = 4000;
  const host = location.hostname;
  const SITE = `site:${host}`;

  let loaded = null;
  let queued = false;
  let pending = null;
  let timer = 0;
  let written = "";

  const toPage = (message) => document.dispatchEvent(new CustomEvent(TO_PAGE, { detail: JSON.stringify(message) }));
  function init() {
    if (!loaded) return;
    toPage({ type: "init", settings: loaded.settings, off: loaded.off });
    if (queued) {
      queued = false;
      toPage({ type: "toggle" });
    }
  }

  chrome.storage.sync.get(host ? [SETTINGS, OFF, SITE] : [SETTINGS, OFF]).then(
    (data) => {
      const own = !!host && SITE in data;
      loaded = { settings: (own ? data[SITE] : data[SETTINGS]) ?? null, global: data[SETTINGS] ?? null, own, off: (data[OFF] || []).includes(host) };
      init();
    },
    () => {
      loaded = { settings: null, global: null, own: false, off: false };
      init();
    },
  );

  const key = () => (loaded?.own ? SITE : SETTINGS);

  function flush() {
    timer = 0;
    const value = pending;
    pending = null;
    written = JSON.stringify(loaded?.own ? value || {} : value);
    const done = loaded?.own ? chrome.storage.sync.set({ [SITE]: value || {} }) : value ? chrome.storage.sync.set({ [SETTINGS]: value }) : chrome.storage.sync.remove(SETTINGS);
    done.catch(() => {});
  }

  function use(settings) {
    if (!loaded) return;
    loaded.settings = settings;
    written = "";
    toPage({ type: "changed", settings });
  }

  document.addEventListener(TO_BRIDGE, (e) => {
    if (typeof e.detail !== "string" || e.detail.length > MAX) return;
    let message;
    try {
      message = JSON.parse(e.detail);
    } catch {
      return;
    }
    if (!message || typeof message !== "object") return;
    if (message.type === "hello") init();
    else if (message.type === "save") {
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      const value = message.settings;
      if (value !== null && (typeof value !== "object" || Array.isArray(value))) return;
      pending = value;
      if (loaded) {
        loaded.settings = value;
        if (!loaded.own) loaded.global = value;
      }
      clearTimeout(timer);
      timer = setTimeout(flush, 300);
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !loaded) return;
    if (changes[SETTINGS]) loaded.global = changes[SETTINGS].newValue ?? null;
    if (host && changes[SITE]) {
      const own = changes[SITE].newValue !== undefined;
      if (own !== loaded.own) {
        loaded.own = own;
        clearTimeout(timer);
        timer = 0;
        pending = null;
        use(own ? changes[SITE].newValue : loaded.global);
        return;
      }
    }
    const mine = changes[key()];
    if (mine && !timer) {
      const value = mine.newValue ?? null;
      if (JSON.stringify(value) !== written) use(value);
    }
    if (changes[OFF]) {
      const off = (changes[OFF].newValue || []).includes(host);
      if (loaded && off !== loaded.off) {
        loaded.off = off;
        toPage({ type: off ? "off" : "on" });
      }
    }
  });

  async function setOff(off) {
    const list = new Set((await chrome.storage.sync.get(OFF))[OFF] || []);
    if (off) list.add(host);
    else list.delete(host);
    await chrome.storage.sync.set({ [OFF]: [...list] });
  }

  async function setOwn(own) {
    if (!loaded || own === loaded.own) return;
    if (timer) {
      clearTimeout(timer);
      flush();
    }
    loaded.own = own;
    if (own) {
      written = JSON.stringify(loaded.settings || {});
      await chrome.storage.sync.set({ [SITE]: loaded.settings || {} });
    } else {
      await chrome.storage.sync.remove(SITE);
      use(loaded.global);
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type === "toggle") {
      if (loaded) toPage({ type: "toggle" });
      else queued = true;
    } else if (message?.type === "status") reply(host ? { off: !!loaded?.off, own: !!loaded?.own } : null);
    else if (message?.type === "site" && host) setOff(!!message.off).catch(() => {});
    else if (message?.type === "own" && host) setOwn(!!message.own).catch(() => {});
  });
}
