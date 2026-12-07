import { trusted } from "./trusted.js";

const I = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const SIMULATE = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const SHIFT = {
  protanopia: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  deuteranopia: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  tritanopia: [
    [1, 0, 0.7],
    [0, 1, 0.7],
    [0, 0, 0],
  ],
};

const mul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((sum, a, k) => sum + a * B[k][j], 0)));
const add = (A, B) => A.map((row, i) => row.map((a, j) => a + B[i][j]));
const sub = (A, B) => A.map((row, i) => row.map((a, j) => a - B[i][j]));
const scale = (A, t) => A.map((row) => row.map((a) => a * t));

function hueToRgb(h) {
  const l = 0.65;
  const s = 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

export function filterMatrix(type, intensity, hue) {
  const t = Math.max(0, Math.min(1, intensity));
  if (SIMULATE[type]) return add(I, scale(mul(SHIFT[type], sub(I, SIMULATE[type])), t));
  if (type === "tint") {
    const [r, g, b] = hueToRgb(hue);
    return [
      [1 - t + t * r, 0, 0],
      [0, 1 - t + t * g, 0],
      [0, 0, 1 - t + t * b],
    ];
  }
  return null;
}

export function toFeValues(m) {
  const f = (n) => Math.round(n * 10000) / 10000;
  return `${m.map((row) => `${row.map(f).join(" ")} 0 0`).join("  ")}  0 0 0 1 0`;
}

export const FILTER_ID = "adapt-color-filter";

export function createFilterDefs(doc) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("data-adapt", "filters");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  for (const [k, v] of [["position", "absolute"], ["width", "0"], ["height", "0"], ["overflow", "hidden"], ["pointer-events", "none"]]) svg.style.setProperty(k, v);
  svg.innerHTML = trusted(`<filter id="${FILTER_ID}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${toFeValues(I)}"/></filter>`);
  const matrix = svg.querySelector("feColorMatrix");
  return {
    el: svg,
    set(m) {
      matrix.setAttribute("values", toFeValues(m));
    },
  };
}
