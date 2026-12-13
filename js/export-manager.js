import { paintScene } from "./canvas-manager.js";
import { createDifferenceCanvas, renderDifference } from "./difference-renderer.js";
import { byId, PIXEL_LIMIT, SIDE_LIMIT } from "./utilities.js";

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function buildReport(data) {
  const fields = [
    ["Image A", data.imageA],
    ["Image B", data.imageB],
    ["Comparison date (UTC)", data.date],
    ["View", data.mode],
    ["Alignment", data.alignment],
    ["Comparison dimensions", data.width + " × " + data.height],
    ["Threshold", data.threshold],
    ["Total pixels", data.total],
    ["Changed pixels", data.changed],
    ["Unchanged pixels", data.unchanged],
    ["Changed pixel share", data.changedShare.toFixed(2) + "%"],
    ["Average difference", data.average.toFixed(2)],
    ["Maximum difference", data.max],
  ];
  const rows = fields.map(([name, value]) => "<dt>" + name + "</dt><dd>" + escapeText(value) + "</dd>").join("\n");
  return '<!doctype html><html lang="en"><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>DeadPixel comparison report</title>'
    + '<style>body{font:16px/1.5 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}'
    + 'dl{display:grid;grid-template-columns:minmax(8rem,1fr) 2fr;gap:.35rem 1rem}'
    + 'dt{font-weight:600}dd{margin:0;overflow-wrap:anywhere}</style>'
    + '<main><h1>DeadPixel comparison report</h1><dl>' + rows + '</dl></main></html>';
}

function selectedCanvas({ plan, metadata, images, difference, options }) {
  const canvas = document.createElement("canvas");
  const side = metadata.mode === "side";
  const normalWidth = plan.width * (side ? 2 : 1);
  const scale = Math.min(1, Math.sqrt(PIXEL_LIMIT / (normalWidth * plan.height)), SIDE_LIMIT / normalWidth);
  const panelWidth = Math.max(1, Math.floor(plan.width * scale));
  canvas.width = panelWidth * (side ? 2 : 1);
  canvas.height = Math.max(1, Math.floor(plan.height * scale));
  const context = canvas.getContext("2d");
  const scene = {
    images, plan, difference, opacity: options.opacity, wipe: options.wipe,
    width: panelWidth, height: canvas.height, scale, x: 0, y: 0,
  };
  if (side) {
    paintScene(context, { ...scene, kind: "A" });
    paintScene(context, { ...scene, kind: "B", x: panelWidth });
  } else {
    paintScene(context, { ...scene, kind: metadata.mode });
  }
  return canvas;
}

async function png(canvas) {
  try {
    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed.")), "image/png");
    });
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // A browser can consume the URL after the click handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createExports(snapshot) {
  const buttons = byId("export-actions").querySelectorAll("button");
  const status = byId("export-state");
  let busy = false;

  function refresh() {
    const state = snapshot();
    for (const button of buttons) {
      button.disabled = busy || !state
        || (button.dataset.export === "view" && state.metadata.mode === "difference" && !state.difference);
    }
    if (!state) status.textContent = "";
  }

  for (const button of buttons) {
    button.addEventListener("click", async () => {
      const current = snapshot();
      if (!current || busy) return;
      busy = true;
      refresh();
      status.textContent = "Preparing download…";
      const kind = button.dataset.export;
      try {
        if (kind === "json") {
          download(new Blob([JSON.stringify(current.metadata, null, 2) + "\n"], { type: "application/json" }), "deadpixel-statistics.json");
        } else if (kind === "html") {
          download(new Blob([buildReport(current.metadata)], { type: "text/html;charset=utf-8" }), "deadpixel-report.html");
        } else if (kind === "difference") {
          const pixels = renderDifference(current.scores, { ...current.options, style: "gray" });
          download(await png(createDifferenceCanvas(pixels, current.plan)), "deadpixel-difference.png");
        } else {
          download(await png(selectedCanvas(current)), "deadpixel-" + current.metadata.mode + ".png");
        }
        status.textContent = "Download prepared.";
      } catch (error) {
        status.textContent = "Couldn't export. " + error.message;
      } finally {
        busy = false;
        refresh();
      }
    });
  }

  return { refresh };
}
