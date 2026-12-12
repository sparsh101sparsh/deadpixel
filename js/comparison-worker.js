import { measurePixels } from "./comparison-engine.js";
import { renderDifference } from "./difference-renderer.js";

let scores;
self.onmessage = ({ data }) => {
  if (data.kind === "measure") {
    const { a, b } = data;
    const measured = measurePixels(a, b);
    scores = measured.scores;
    const samples = scores.slice();
    self.postMessage({
      kind: "measure",
      value: { a, b, scores: samples, histogram: measured.histogram },
    }, [a.buffer, b.buffer, samples.buffer, measured.histogram.buffer]);
  } else if (data.kind === "render") {
    const value = renderDifference(scores, data.options);
    self.postMessage({ kind: "render", value }, [value.buffer]);
  }
};
