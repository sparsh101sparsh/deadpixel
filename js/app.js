import { bindSettings } from "./settings-manager.js";
import { createExports } from "./export-manager.js";
import { createHistory } from "./history-manager.js";
import { createRegionPanel } from "./regions-panel.js";
import { createInspector } from "./pixel-inspector.js";
import { compareImages } from "./analysis-job.js";
import { createDifferenceCanvas } from "./difference-renderer.js";
import { summarize } from "./comparison-engine.js";
import { describePlan, planImages } from "./image-normalizer.js";
import { createViewer } from "./comparison-viewer.js";
import { loadImage, paintThumbnail } from "./image-loader.js";
import { byId, fileSize, integer } from "./utilities.js";

const images = { A: null, B: null };
const slots = new Map();
let analysis;
let result;
let stats;
let difference;
let renderTimer;
let renderVersion = 0;
let differenceReady = false;
let currentPlan;
const threshold = byId("threshold");
threshold.addEventListener("input", () => {
  showStatistics();
  scheduleDifference();
  regions.refresh();
});
for (const key of ["style", "color", "heat"]) byId(key).addEventListener("input", scheduleDifference);
const inspector = createInspector();
const viewer = createViewer(byId("viewer"), value => {
  byId("wipe").value = value;
  updateWipe();
}, inspector.inspect);
const regions = createRegionPanel(viewer, region => {
  mode.value = "difference";
  updateMode();
  viewer.focusRegion(region);
});
const alignment = byId("alignment");
const mode = byId("mode");
const history = createHistory(historySnapshot, restoreComparison);
const exports = createExports(exportSnapshot);
const navigation = document.querySelectorAll("[data-page]");

function openPage(name) {
  for (const button of navigation) {
    const selected = button.dataset.page === name;
    button.setAttribute("aria-pressed", String(selected));
    byId(button.dataset.page).hidden = !selected;
  }
  if (name === "history") history.refresh();
  if (name === "settings") settings.refresh();
}

for (const button of navigation) button.addEventListener("click", () => openPage(button.dataset.page));
alignment.addEventListener("change", updateComparison);
mode.addEventListener("change", updateMode);

function updateMode() {
  byId("overlay-controls").hidden = mode.value !== "overlay";
  byId("wipe-controls").hidden = mode.value !== "wipe";
  byId("difference-controls").hidden = mode.value !== "difference";
  byId("combined-title").textContent = mode.selectedOptions[0].textContent;
  viewer.setMode(mode.value);
  exports.refresh();
}

function updateOpacity() {
  const value = Number(byId("opacity").value);
  byId("opacity-value").value = value + "%";
  viewer.setOpacity(value / 100);
}

function updateWipe() {
  const value = Number(byId("wipe").value);
  byId("wipe-value").value = value + "%";
  viewer.setWipe(value / 100);
}

for (const [key, update] of [["opacity", updateOpacity], ["wipe", updateWipe]]) {
  byId(key).addEventListener("input", update);
  byId(key + "-reset").addEventListener("click", () => {
    byId(key).value = 50;
    update();
    if (key === "opacity") settings.persist();
  });
}
const sync = byId("sync");

sync.addEventListener("change", () => viewer.setSync(sync.checked));
byId("swap").addEventListener("click", () => {
  [images.A, images.B] = [images.B, images.A];
  for (const [key, slot] of slots) {
    slot.revision++;
    slot.issue.textContent = "";
    updateSlot(key);
  }
  updateComparison();
});

for (const element of document.querySelectorAll("[data-slot]")) {
  const key = element.dataset.slot;
  const state = {
    input: element.querySelector("input"),
    remove: element.querySelector(".remove"),
    thumb: element.querySelector(".thumb"),
    metadata: element.querySelector(".metadata"),
    issue: element.querySelector(".issue"),
    revision: 0,
  };
  slots.set(key, state);
  state.input.addEventListener("change", () => {
    const file = state.input.files[0];
    state.input.value = "";
    if (file) selectFile(key, file);
  });
  state.remove.addEventListener("click", () => {
    state.revision++;
    state.issue.textContent = "";
    replaceImage(key, null);
  });
  element.addEventListener("dragover", event => {
    event.preventDefault();
    element.classList.add("over");
  });
  element.addEventListener("dragleave", event => {
    if (!element.contains(event.relatedTarget)) element.classList.remove("over");
  });
  element.addEventListener("drop", event => {
    event.preventDefault();
    element.classList.remove("over");
    const files = event.dataTransfer.files;
    if (files.length === 1) selectFile(key, files[0]);
    else state.issue.textContent = "Drop one image at a time.";
  });
}

async function selectFile(key, file) {
  const slot = slots.get(key);
  const revision = ++slot.revision;
  slot.issue.textContent = "Decoding image…";
  try {
    const entry = await loadImage(file);
    if (revision !== slot.revision) {
      entry.source.close?.();
      return;
    }
    slot.issue.textContent = "";
    replaceImage(key, entry);
  } catch (error) {
    if (revision === slot.revision) slot.issue.textContent = error.message;
  }
}

function replaceImage(key, entry) {
  images[key]?.source.close?.();
  images[key] = entry;
  updateSlot(key);
  updateComparison();
}

function updateSlot(key) {
  const slot = slots.get(key);
  const entry = images[key];
  slot.remove.hidden = !entry;
  slot.metadata.textContent = entry
    ? [entry.name, entry.width + " × " + entry.height, entry.format, fileSize(entry.file.size)].join(" · ")
    : "Drop an image here or choose a file.";
  paintThumbnail(slot.thumb, entry);
}

function updateComparison() {
  clearTimeout(renderTimer);
  renderVersion++;
  differenceReady = false;
  releaseDifference();
  currentPlan = null;
  inspector.setComparison(null);
  analysis?.stop();
  analysis = null;
  regions.setComparison(null);
  result = null;
  stats = null;
  history.setReady(false);
  exports.refresh();
  showStatistics();
  byId("analysis-state").textContent = "Choose two images to calculate differences.";
  const ready = Boolean(images.A && images.B);
  byId("swap").disabled = !ready;
  try {
    const plan = planImages(images, alignment.value);
    currentPlan = plan;
    viewer.setScene(images, plan);
    byId("message").textContent = ready
      ? describePlan(plan, alignment.value)
      : "Choose two images to compare.";
    if (ready) {
      byId("analysis-state").textContent = "Comparing pixels…";
      analysis = compareImages(images, plan, value => {
        result = value;
        inspector.setComparison(result, plan, images);
        byId("analysis-state").textContent = "Measured on the full comparison canvas.";
        showStatistics();
        history.setReady(true);
        exports.refresh();
        scheduleDifference();
        regions.setComparison(options => {
          analysis.request("regions", { ...options, threshold: Number(threshold.value), height: plan.height, width: plan.width }, regions.show);
        });
      }, error => {
        const target = result ? "render-state" : "analysis-state";
        byId(target).textContent = error.message;
        regions.setComparison(null);
      });
    }
  } catch (error) {
    viewer.setScene(images, null);
    byId("message").textContent = error.message + " Choose Resize to match or smaller images.";
  }
}

function showStatistics() {
  const limit = Number(threshold.value);
  byId("threshold-value").value = limit;
  inspector.setThreshold(limit);
  byId("stats").hidden = !result;
  if (!result) return;
  stats = summarize(result.histogram, limit);
  for (const [key, value] of Object.entries(stats)) {
    const formatted = key.endsWith("Share") ? value.toFixed(2) + "%"
      : key === "average" ? value.toFixed(2)
      : integer.format(value);
    byId("stat-" + key).textContent = formatted;
  }
}

function releaseDifference() {
  if (difference) difference.width = difference.height = 0;
  difference = null;
  viewer.setDifference(null);
  byId("render-state").textContent = "";
}

function renderOptions() {
  return {
    style: byId("style").value,
    color: byId("color").value,
    heat: Number(byId("heat").value),
    threshold: Number(threshold.value),
  };
}

function scheduleDifference() {
  clearTimeout(renderTimer);
  byId("heat-value").value = byId("heat").value + "%";
  if (!result) return;
  const version = ++renderVersion;
  differenceReady = false;
  exports.refresh();
  byId("render-state").textContent = "Rendering…";
  renderTimer = setTimeout(() => {
    analysis.request("render", renderOptions(), pixels => {
      if (version !== renderVersion) return;
      releaseDifference();
      difference = createDifferenceCanvas(pixels, currentPlan);
      viewer.setDifference(difference);
      differenceReady = true;
      exports.refresh();
    });
  }, 90);
}

function historySnapshot() {
  if (!stats) return null;
  return {
    names: [images.A.name, images.B.name],
    files: [images.A.file, images.B.file],
    alignment: alignment.value,
    mode: mode.value,
    width: currentPlan.width,
    height: currentPlan.height,
    stats: { ...stats },
    appearance: {
      ...renderOptions(),
      minimum: Number(byId("minimum").value),
      opacity: Number(byId("opacity").value),
      wipe: Number(byId("wipe").value),
      sync: sync.checked,
    },
  };
}

function exportSnapshot() {
  if (!stats) return null;
  const metadata = {
    imageA: images.A.name, imageB: images.B.name,
    date: new Date().toISOString(),
    mode: mode.value, alignment: alignment.value,
    width: currentPlan.width, height: currentPlan.height,
    ...stats,
  };
  return {
    metadata,
    images,
    plan: currentPlan,
    difference: differenceReady ? difference : null,
    scores: result.scores,
    options: { ...renderOptions(), opacity: Number(byId("opacity").value) / 100, wipe: Number(byId("wipe").value) / 100 },
  };
}

async function restoreComparison(record) {
  const revisions = [...slots.values()].map(slot => slot.revision);
  const decoded = await Promise.allSettled(record.files.map((file, index) => {
    return loadImage(new File([file], record.names[index], { type: file.type, lastModified: file.lastModified }));
  }));
  const failure = decoded.find(item => item.status === "rejected");
  const superseded = [...slots.values()].some((slot, index) => slot.revision !== revisions[index]);
  if (failure || superseded) {
    for (const item of decoded) if (item.status === "fulfilled") item.value.source.close?.();
    throw new Error(superseded ? "The current uploads changed during restore." : failure.reason.message);
  }

  for (const [index, key] of ["A", "B"].entries()) {
    images[key]?.source.close?.();
    images[key] = decoded[index].value;
    const slot = slots.get(key);
    slot.revision++;
    slot.issue.textContent = "";
    updateSlot(key);
  }
  alignment.value = record.alignment;
  mode.value = record.mode;
  for (const key of ["threshold", "style", "color", "heat", "opacity", "wipe", "minimum"]) {
    byId(key).value = record.appearance[key];
  }
  sync.checked = record.appearance.sync;
  viewer.setSync(sync.checked);
  openPage("compare");
  updateMode();
  updateOpacity();
  updateWipe();
  updateComparison();
}

const settings = bindSettings(changed => {
  if (changed.has("sync")) viewer.setSync(sync.checked);
  if (changed.has("opacity")) updateOpacity();
  if (changed.has("alignment")) {
    updateComparison();
    return;
  }
  if (changed.has("threshold")) showStatistics();
  if (["threshold", "color", "heat"].some(key => changed.has(key))) scheduleDifference();
  if (changed.has("threshold") || changed.has("minimum")) regions.refresh();
});
updateOpacity();
viewer.setSync(sync.checked);

updateComparison();
