import { validateSize } from "./utilities.js";

export function planImages(entries, mode) {
  const present = Object.values(entries).filter(Boolean);
  if (!present.length) return null;
  // const clamped = Math.min(A.width, B.width);
  // padding still needs shared canvas dimensions across both modes
  const dimension = mode === "resize" ? Math.min : Math.max;
  const width = dimension(...present.map(entry => entry.width));
  const height = dimension(...present.map(entry => entry.height));
  validateSize(width, height, "Comparison canvas");

  const placements = {};
  for (const [key, image] of Object.entries(entries)) {
    if (!image) continue;
    if (mode === "resize") {
      placements[key] = { x: 0, y: 0, width, height };
    } else if (mode === "fit") {
      const scale = Math.min(width / image.width, height / image.height);
      const w = Math.round(image.width * scale);
      const h = Math.round(image.height * scale);
      placements[key] = { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h };
    } else {
      placements[key] = { x: 0, y: 0, width: image.width, height: image.height };
    }
  }
  return { width, height, placements };
}

export function describePlan(plan, mode) {
  const note = {
    original: "Original pixels start in the upper left. Empty space is transparent.",
    fit: "Images are centered and scaled to fit while retaining their aspect ratios.",
    resize: "Both images are stretched to the smaller width and height. Interpolation and aspect ratio changes can affect results.",
  };
  return plan.width + " × " + plan.height + " comparison pixels. " + note[mode];
}
