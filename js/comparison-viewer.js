import { paintScene, resizeCanvas } from "./canvas-manager.js";
import { clamp } from "./utilities.js";

export function createViewer(root, moveWipe, inspect) {
  const views = new Map();
  let images = {};
  let plan;
  let mode = "side";
  let difference;
  let opacity = .5;
  let wipe = .5;
  let width = 0;
  let height = 0;
  let sync = true;
  let frame = 0;
  let lastView;
  let cursorFrame = 0;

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
      paintScene(context, {
        images, plan, difference, kind: view.key === "combined" ? mode : view.key, opacity, wipe,
        width: w, height: h, scale, x: w / 2 - view.x * scale, y: h / 2 - view.y * scale,
        showDivider: true,
      });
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
      const box = view.canvas.getBoundingClientRect();
      const divider = view.key === "combined" && mode === "wipe" &&
        Math.abs(event.clientX - box.left - box.width * wipe) < 20;
      view.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, divider };
      view.canvas.setPointerCapture(event.pointerId);
    });
    view.canvas.addEventListener("pointermove", event => {
      const gesture = view.gesture;
      const box = view.canvas.getBoundingClientRect();
      const scale = zoom(view, box.width, box.height);
      if (!gesture && width) {
        const x = Math.floor(view.x + (event.clientX - box.left - box.width / 2) / scale);
        const y = Math.floor(view.y + (event.clientY - box.top - box.height / 2) / scale);
        cancelAnimationFrame(cursorFrame);
        cursorFrame = requestAnimationFrame(() => inspect(x, y));
        return;
      }
      if (gesture?.id !== event.pointerId) return;
      if (gesture.divider) {
        moveWipe(Math.round(100 * clamp((event.clientX - box.left) / box.width, 0, 1)));
        return;
      }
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
    setScene(entries, nextPlan) {
      cancelAnimationFrame(cursorFrame);
      images = { ...entries };
      plan = nextPlan;
      width = plan?.width ?? 0;
      height = plan?.height ?? 0;
      for (const view of views.values()) {
        reset(view);
        for (const button of view.element.querySelectorAll("[data-camera]")) button.disabled = !width;
      }
      schedule();
    },
    setMode(value) {
      mode = value;
      for (const view of views.values()) view.element.hidden = (view.key === "combined") === (mode === "side");
      schedule();
    },
    setDifference(canvas) { difference = canvas; schedule(); },
    setOpacity(value) { opacity = value; schedule(); },
    setWipe(value) { wipe = value; schedule(); },
    setSync(enabled) {
      sync = enabled;
      if (sync && lastView) update(lastView);
    },
  };
}
