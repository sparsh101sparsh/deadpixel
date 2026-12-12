export function drawImage(context, entry, placement = entry) {
  if (!entry || !placement) return;
  context.drawImage(entry.source, placement.x ?? 0, placement.y ?? 0, placement.width, placement.height);
}

export function resizeCanvas(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const pixelsWide = Math.max(1, Math.round(width * ratio));
  const pixelsHigh = Math.max(1, Math.round(height * ratio));
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

export function paintScene(context, scene) {
  const { images, plan, kind, opacity, wipe, width, height, x, y, scale } = scene;

  function image(key) {
    const entry = images[key];
    const area = plan.placements[key];
    if (!area) return;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.imageSmoothingEnabled = scale < 1 || entry.width !== area.width || entry.height !== area.height;
    drawImage(context, entry, area);
    context.restore();
  }

  if (kind === "difference") {
    if (!scene.difference) return;
    context.save();
    context.imageSmoothingEnabled = scale < 1;
    context.drawImage(scene.difference, x, y, plan.width * scale, plan.height * scale);
    context.restore();
  } else if (kind === "overlay") {
    context.save();
    context.globalAlpha = 1 - opacity;
    if (opacity < 1) image("A");
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = opacity;
    if (opacity > 0) image("B");
    context.restore();
  } else if (kind === "wipe") {
    const divider = width * wipe;
    for (const [key, start, end] of [["A", 0, divider], ["B", divider, width]]) {
      context.save();
      context.beginPath();
      context.rect(start, 0, end - start, height);
      context.clip();
      image(key);
      context.restore();
    }
    if (scene.showDivider && divider > 0 && divider < width) {
      context.fillStyle = "#e5e5e5";
      context.fillRect(divider - 1, 0, 2, height);
      context.fillRect(divider - 5, height / 2 - 15, 10, 30);
    }
  } else {
    image(kind);
  }
}
