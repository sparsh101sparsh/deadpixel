import { createViewer } from "./comparison-viewer.js";
import { loadImage, paintThumbnail } from "./image-loader.js";
import { byId, fileSize } from "./utilities.js";

const images = { A: null, B: null };
const slots = new Map();
const viewer = createViewer(byId("viewer"));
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
  viewer.setScene(images);
  const ready = Boolean(images.A && images.B);
  byId("swap").disabled = !ready;
  byId("message").textContent = ready
    ? "Drag a canvas to pan. Use 1:1 for actual size."
    : "Choose two images to compare.";
}

updateComparison();
