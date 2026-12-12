export function renderDifference(scores, options) {
  const { style, threshold } = options;
  const hex = Number.parseInt(options.color.slice(1), 16);
  const highlight = [hex >> 16, (hex >> 8) & 255, hex & 255];
  const palette = new Uint8ClampedArray(256 * 4);

  for (let score = 0; score < 256; score++) {
    const offset = score * 4;
    const changed = score > threshold;
    if (style === "gray") {
      palette.set([score, score, score, 255], offset);
    } else if (style === "heat" && changed) {
      const intensity = Math.min(1, score * options.heat / 25500);
      palette.set([65 + intensity * 190, 32 + intensity * 180, 75 - intensity * 45, 255], offset);
    } else if (changed) {
      palette.set([...highlight, style === "layer" ? Math.max(90, score) : 255], offset);
    } else if (style !== "layer") {
      palette.set([24, 24, 24, 255], offset);
    }
  }

  const pixels = new Uint8ClampedArray(scores.length * 4);
  for (let index = 0; index < scores.length; index++) {
    const tone = scores[index] * 4;
    const offset = index * 4;
    pixels[offset] = palette[tone];
    pixels[offset + 1] = palette[tone + 1];
    pixels[offset + 2] = palette[tone + 2];
    pixels[offset + 3] = palette[tone + 3];
  }
  return pixels;
}

export function createDifferenceCanvas(pixels, plan) {
  const canvas = document.createElement("canvas");
  canvas.width = plan.width;
  canvas.height = plan.height;
  canvas.getContext("2d").putImageData(new ImageData(pixels, plan.width, plan.height), 0, 0);
  return canvas;
}
