import { byId } from "./utilities.js";

export function sourcePosition(x, y, area, entry) {
  const localX = x - area.x;
  const localY = y - area.y;
  if (localX < 0 || localY < 0 || localX >= area.width || localY >= area.height) return null;
  return {
    x: Math.min(entry.width - 1, Math.floor((localX + .5) * entry.width / area.width)),
    y: Math.min(entry.height - 1, Math.floor((localY + .5) * entry.height / area.height)),
  };
}

export function createInspector() {
  const form = byId("pixel-form");
  const inputX = byId("pixel-x");
  const inputY = byId("pixel-y");
  const readout = byId("pixel-readout");
  const note = byId("pixel-note");
  let data, plan, images, position;
  let threshold = 0;

  function sample(buffer, offset, key, x, y) {
    const values = buffer.subarray(offset, offset + 4);
    const source = sourcePosition(x, y, plan.placements[key], images[key]);
    const coordinates = source ? "source ≈ " + source.x + ", " + source.y : "transparent padding";
    return "RGBA(" + [...values].join(", ") + ") · " + coordinates;
  }

  function inspect(x, y, force = false) {
    if (!data || x < 0 || y < 0 || x >= plan.width || y >= plan.height) return;
    if (!force && position?.x === x && position.y === y) return;
    position = { x, y };
    const index = y * plan.width + x;
    const score = data.scores[index];
    byId("pixel-position").textContent = x + ", " + y;
    byId("pixel-a").textContent = sample(data.a, index * 4, "A", x, y);
    byId("pixel-b").textContent = sample(data.b, index * 4, "B", x, y);
    byId("pixel-score").textContent = score + " · " + (score > threshold ? "Changed" : "Unchanged");
    readout.hidden = false;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    inspect(inputX.valueAsNumber, inputY.valueAsNumber, true);
  });

  return {
    inspect,
    setThreshold(value) {
      threshold = value;
      if (position) inspect(position.x, position.y, true);
    },
    setComparison(next, geometry, entries) {
      data = next;
      plan = geometry;
      images = entries;
      position = null;
      readout.hidden = true;
      form.querySelector("button").disabled = !data;
      inputX.disabled = inputY.disabled = !data;
      inputX.value = inputY.value = "";
      inputX.max = plan ? plan.width - 1 : "";
      inputY.max = plan ? plan.height - 1 : "";
      note.textContent = data
        ? "Hover over the canvas or enter a coordinate. After scaling, the source position is approximate."
        : "Choose two images to inspect individual pixels.";
    },
  };
}
