import { measurePixels } from "./comparison-engine.js";
import { renderDifference } from "./difference-renderer.js";

import { findRegions, regionPage } from "./region-detector.js";

let scores;
let cachedRegions;
let cachedThreshold;
let cachedMinimum;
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
  } else if (data.kind === "regions") {
    const { width, height, threshold, minimum, page, size } = data.options;
    if (threshold !== cachedThreshold || minimum !== cachedMinimum) {
      cachedRegions = null;
      cachedRegions = findRegions(scores, width, height, threshold, minimum);
      cachedThreshold = threshold;
      cachedMinimum = minimum;
    }
    const value = regionPage(cachedRegions, page, size);
    self.postMessage({ kind: "regions", value });
  }
};
