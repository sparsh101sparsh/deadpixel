import { drawImage, resizeCanvas } from "./canvas-manager.js";
import { clamp } from "./utilities.js";

export function createViewer(root) {
  const views = new Map();
  let images = {};
  let width = 0;
  let height = 0;
  let sync = true;
  let frame = 0;
  let lastView;

  function reset(view) {
    view.x = width / 2;
    view.y = height / 2;
    view.scale = null;
  }

  function zoom(view, w, h) {
    if (view.scale !== null) return view.scale;
    return width && height ? Math.min(Math.max(1, w - 20) / width, Math.max(1, h - 20) / height, 1) : 1;
  }

  function update(view) {
    lastView = view;
    if (sync) {
      for (const other of views.values()) {
        other.x = view.x;
        other.y = view.y;
        other.scale = view.scale;
      }
    }
    schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint() {
    frame = 0;
    for (const view of views.values()) {
      if (view.element.hidden) continue;
      const { context, width: w, height: h } = resizeCanvas(view.canvas);
      const scale = zoom(view, w, h);
      view.output.value = width ? Math.round(scale * 100) + "%" : "";
      if (!width) continue;
      context.save();
      context.translate(w / 2, h / 2);
      context.scale(scale, scale);
      context.translate(-view.x, -view.y);
      context.imageSmoothingEnabled = scale < 1;
      drawImage(context, images[view.key]);
      context.restore();
    }
  }

  for (const element of root.querySelectorAll("[data-view]")) {
    const view = {
      element, key: element.dataset.view, canvas: element.querySelector("canvas"),
      output: element.querySelector(".zoom"), gesture: null,
    };
    views.set(view.key, view);
    reset(view);
    for (const button of element.querySelectorAll("[data-camera]")) {
      button.addEventListener("click", () => {
        if (!width) return;
        const box = view.canvas.getBoundingClientRect();
        const current = zoom(view, box.width, box.height);
        switch (button.dataset.camera) {
          case "in": view.scale = clamp(current * 1.5, 0.005, 32); break;
          case "out": view.scale = clamp(current / 1.5, 0.005, 32); break;
          case "actual": view.scale = 1; break;
          case "fit":
          case "reset": reset(view); break;
        }
        update(view);
      });
    }
    view.canvas.addEventListener("pointerdown", event => {
      if (!width || view.gesture || event.button !== 0) return;
      view.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
      view.canvas.setPointerCapture(event.pointerId);
    });
    view.canvas.addEventListener("pointermove", event => {
      const gesture = view.gesture;
      if (gesture?.id !== event.pointerId) return;
      const box = view.canvas.getBoundingClientRect();
      const scale = zoom(view, box.width, box.height);
      view.x = clamp(view.x - (event.clientX - gesture.x) / scale, 0, width);
      view.y = clamp(view.y - (event.clientY - gesture.y) / scale, 0, height);
      gesture.x = event.clientX;
      gesture.y = event.clientY;
      update(view);
    });
    view.canvas.addEventListener("lostpointercapture", () => { view.gesture = null; });
  }

  new ResizeObserver(schedule).observe(root);

  return {
    setScene(entries) {
      images = { ...entries };
      width = Math.max(entries.A?.width ?? 0, entries.B?.width ?? 0);
      height = Math.max(entries.A?.height ?? 0, entries.B?.height ?? 0);
      for (const view of views.values()) {
        reset(view);
        for (const button of view.element.querySelectorAll("[data-camera]")) button.disabled = !width;
      }
      schedule();
    },
    setSync(enabled) {
      sync = enabled;
      if (sync && lastView) update(lastView);
    },
  };
}
