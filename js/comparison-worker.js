import { measurePixels } from "./comparison-engine.js";

self.onmessage = ({ data }) => {
  const { a, b } = data;
  const { scores, histogram } = measurePixels(a, b);
  self.postMessage({ a, b, scores, histogram }, [a.buffer, b.buffer, scores.buffer, histogram.buffer]);
};
