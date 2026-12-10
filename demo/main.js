import { createAdapt } from "../src/index.js";
import { translateServiceFromPage } from "./translate-service.js";

const adapt = createAdapt({
  localesUrl: new URL("../src/locales/", import.meta.url).href,
  check: true,
  statementUrl: "#principles",
  translateService: translateServiceFromPage(),
});

window.adapt = adapt;

for (const button of document.querySelectorAll("[data-open-panel]")) {
  button.addEventListener("click", () => adapt.open(button.dataset.openPanel || undefined));
}

const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
for (const kbd of document.querySelectorAll("[data-shortcut]")) {
  kbd.textContent = mac ? "Option + Shift + A" : "Alt + Shift + A";
}

const copied = document.querySelector(".copied");
for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const text = document.getElementById(button.dataset.copy).textContent;
    try {
      await navigator.clipboard.writeText(text);
      copied.textContent = "Copied to the clipboard.";
    } catch {
      copied.textContent = "Couldn't copy. Select the code and copy it instead.";
    }
    setTimeout(() => (copied.textContent = ""), 4000);
  });
}

const ticker = document.querySelector(".ticker");
const tickerButton = document.querySelector("[data-ticker]");
tickerButton.addEventListener("click", () => {
  const paused = ticker.classList.toggle("is-paused");
  tickerButton.textContent = paused ? "Play ticker" : "Pause ticker";
});

const form = document.querySelector("[data-demo-form]");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  form.querySelector(".form-status").textContent = "Thanks. Nothing was sent; this form is only a demo.";
});
