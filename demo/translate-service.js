export function translateServiceFromPage() {
  const tag = document.querySelector("script[data-translate-url]");
  if (!tag) return null;
  const params = new URLSearchParams(location.search);
  return {
    url: params.get("translate-url") || tag.dataset.translateUrl,
    apiKey: tag.dataset.translateKey || "",
    name: tag.dataset.translateName || "LibreTranslate",
    prefer: params.get("translate") === "service" ? "service" : "device",
  };
}
