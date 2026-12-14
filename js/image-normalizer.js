import { validateSize } from "./utilities.js";

export function planImages(entries, mode) {
  const present = Object.values(entries).filter(Boolean);
  if (!present.length) return null;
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
    resize: "Both images use the smaller width and height. Different aspect ratios may stretch. Interpolation and aspect ratio changes can affect results.",
  };
  return plan.width + " × " + plan.height + " comparison pixels. " + note[mode];
}

export function readPixels(entry, plan, key) {
  const canvas = document.createElement("canvas");
  canvas.width = plan.width;
  canvas.height = plan.height;
  try {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const { x, y, width, height } = plan.placements[key];
    context.drawImage(entry.source, x, y, width, height);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
