import { createAdapt } from "../src/index.js";

const TO_PAGE = "adapt-extension:page";
const TO_BRIDGE = "adapt-extension:bridge";
const RUNNING = Symbol.for("adapt.extension");

if (!globalThis[RUNNING]) {
  globalThis[RUNNING] = true;

  const dispatch = EventTarget.prototype.dispatchEvent;
  const Custom = CustomEvent;
  const stringify = JSON.stringify;
  const parse = JSON.parse;

  const send = (message) => dispatch.call(document, new Custom(TO_BRIDGE, { detail: stringify(message) }));

  let adapt = null;
  let saved = null;
  let onChange = null;

  const storage = {
    load: () => saved,
    save(diff) {
      saved = diff;
      send({ type: "save", settings: diff });
    },
    watch(fn) {
      onChange = fn;
      return () => {
        onChange = null;
      };
    },
  };

  function start() {
    if (adapt) return;
    if (globalThis[Symbol.for("adapt.instance")] || document.querySelector("adapt-widget")) return;
    adapt = createAdapt({ storage, storageKey: "adapt-extension", check: true });
  }

  function stop() {
    adapt?.destroy();
    adapt = null;
  }

  document.addEventListener(TO_PAGE, (e) => {
    let message;
    try {
      message = parse(e.detail);
    } catch {
      return;
    }
    if (!message || typeof message !== "object") return;
    if (message.type === "init") {
      saved = message.settings ?? null;
      if (!message.off) start();
    } else if (message.type === "changed") {
      saved = message.settings ?? null;
      onChange?.();
    } else if (message.type === "toggle") {
      start();
      adapt?.toggle();
    } else if (message.type === "off") stop();
    else if (message.type === "on") start();
  });

  send({ type: "hello" });
}
