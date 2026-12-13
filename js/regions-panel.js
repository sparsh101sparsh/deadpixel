import { byId, clamp, integer, PIXEL_LIMIT } from "./utilities.js";

const PAGE_SIZE = 16;

export function createRegionPanel(viewer, focus) {
  const minimum = byId("minimum");
  const previous = byId("regions-prev");
  const next = byId("regions-next");
  const status = byId("regions-state");
  const list = byId("region-list");
  let request;
  let timer;
  let page = 0;
  let version = 0;

  function load() {
    clearTimeout(timer);
    const generation = ++version;
    list.replaceChildren();
    viewer.setRegions([]);
    previous.disabled = next.disabled = true;
    if (!request) {
      status.textContent = "Choose two images to find regions.";
      return;
    }
    status.textContent = "Finding regions…";
    const value = clamp(Math.floor(minimum.valueAsNumber || 1), 1, PIXEL_LIMIT);
    timer = setTimeout(() => request({ minimum: value, size: PAGE_SIZE, page, generation }), 120);
  }

  minimum.addEventListener("input", () => { page = 0; load(); });
  minimum.addEventListener("change", () => {
    minimum.value = clamp(Math.floor(minimum.valueAsNumber || 1), 1, PIXEL_LIMIT);
  });
  previous.addEventListener("click", () => { page--; load(); });
  next.addEventListener("click", () => { page++; load(); });

  return {
    setComparison(run) { request = run; page = 0; load(); },
    refresh() { page = 0; load(); },
    show(value, options) {
      if (options.generation !== version) return;
      const { count, start, regions } = value;
      const end = start + regions.length;
      status.textContent = count
        ? integer.format(start + 1) + "-" + integer.format(end) + " of " + integer.format(count) + " regions"
        : "No regions meet the current settings.";
      previous.disabled = start === 0;
      next.disabled = end >= count;
      list.start = start + 1;
      viewer.setRegions(regions);

      const buttons = [];
      for (const region of regions) {
        const row = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-pressed", "false");
        button.textContent = integer.format(region.pixels) + " px · " + region.width + " × " + region.height
          + " · (" + region.x + ", " + region.y + ")";
        button.addEventListener("click", () => {
          for (const other of buttons) other.setAttribute("aria-pressed", String(button === other));
          viewer.setRegions(regions, region);
          focus(region);
        });
        buttons.push(button);
        row.append(button);
        list.append(row);
      }
    },
  };
}
  