const CAN_SPRING = typeof CSS !== "undefined" && CSS.supports?.("animation-timing-function", "linear(0, 1)");

export function spring(omega, ms, fallback = "cubic-bezier(0.4, 0, 0.2, 1)") {
  if (!CAN_SPRING) return fallback;
  const at = (t) => 1 - (1 + omega * t) * Math.exp(-omega * t);
  const end = at(ms / 1000);
  const steps = 56;
  const points = [];
  for (let i = 0; i <= steps; i++) points.push((at((i / steps) * (ms / 1000)) / end).toFixed(4));
  points[steps] = "1";
  return `linear(${points.join(", ")})`;
}
