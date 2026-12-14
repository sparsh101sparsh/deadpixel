import assert from "node:assert/strict";
import test from "node:test";
import { measurePixels, summarize } from "../js/comparison-engine.js";
import { renderDifference } from "../js/difference-renderer.js";
import { buildReport } from "../js/export-manager.js";
import { planImages } from "../js/image-normalizer.js";
import { sourcePosition } from "../js/pixel-inspector.js";
import { findRegions, regionPage } from "../js/region-detector.js";
import { normalizePreferences } from "../js/settings-manager.js";

test("scores ignore hidden RGB, include alpha and preserve swap symmetry", () => {
  const a = Uint8Array.of(255, 10, 100, 0, 20, 200, 0, 255, 0, 0, 0, 255);
  const b = Uint8Array.of(20, 90, 230, 0, 20, 220, 0, 255, 0, 0, 0, 128);
  const forward = measurePixels(a, b);
  assert.deepEqual([...forward.scores], [0, 20, 127]);
  assert.deepEqual(measurePixels(b, a), forward);
  assert.deepEqual([...measurePixels(a, a).scores], [0, 0, 0]);
});

test("a score equal to the threshold is unchanged, while the mean uses all scores", () => {
  const a = Uint8Array.of(20, 20, 20, 255, 20, 20, 20, 255);
  const b = Uint8Array.of(30, 20, 20, 255, 50, 20, 20, 255);
  const { histogram } = measurePixels(a, b);
  assert.deepEqual(summarize(histogram, 10), {
    total: 2, changed: 1, unchanged: 1, changedShare: 50, unchangedShare: 50,
    average: 20, max: 30, threshold: 10,
  });
  assert.equal(summarize(histogram, 30).changed, 0);
});

test("normalization preserves geometry in original and fit modes and is symmetric", () => {
  const A = { width: 7, height: 3 };
  const B = { width: 2, height: 5 };
  const original = planImages({ A, B }, "original");
  assert.deepEqual(original.placements.B, { x: 0, y: 0, width: 2, height: 5 });
  assert.deepEqual(planImages({ A, B }, "fit").placements.B, { x: 2, y: 0, width: 2, height: 5 });
  assert.deepEqual(planImages({ A, B }, "resize"), planImages({ B: A, A: B }, "resize"));
  assert.throws(() => planImages({ A: { width: 8192, height: 1 }, B: { width: 1, height: 8192 } }, "original"), /dimensions/);
});

test("source coordinates follow interpolation and identify padding", () => {
  const area = { x: 4, y: 1, width: 10, height: 6 };
  const source = { width: 20, height: 12 };
  assert.deepEqual(sourcePosition(6, 4, area, source), { x: 5, y: 7 });
  assert.equal(sourcePosition(3, 4, area, source), null);
});

test("four-connected regions keep diagonal pixels separate and filter by size", () => {
  const scores = Uint8Array.of(99, 99, 0, 0, 0, 99, 99, 0, 99);
  const all = regionPage(findRegions(scores, 3, 3, 20, 1), 0, 16);
  assert.deepEqual(all.regions, [
    { x: 0, y: 0, width: 2, height: 1, pixels: 2 },
    { x: 2, y: 1, width: 1, height: 2, pixels: 2 },
    { x: 0, y: 2, width: 1, height: 1, pixels: 1 },
  ]);
  assert.equal(regionPage(findRegions(scores, 3, 3, 20, 2), 0, 16).count, 2);
  assert.deepEqual(regionPage(findRegions(scores, 3, 3, 20, 1), 1, 1).regions, [all.regions[1]]);
});

test("region traversal handles a large component and pages past a storage chunk", () => {
  const isolated = Uint8Array.from({ length: 12000 }, (_, i) => i % 2 ? 0 : 200);
  const catalog = findRegions(isolated, isolated.length, 1, 50, 1);
  assert.equal(catalog.count, 6000);
  assert.equal(regionPage(catalog, 256, 16).regions[0].x, 8192);
  const solid = new Uint8Array(10000).fill(240);
  assert.equal(regionPage(findRegions(solid, 100, 100, 0, 1), 0, 16).regions[0].pixels, 10000);
});

test("render styles map measured values without modifying the scores", () => {
  const scores = Uint8Array.of(0, 20, 40, 200);
  const options = { threshold: 20, heat: 100, color: "#ff2200" };
  const layer = renderDifference(scores, { ...options, style: "layer" });
  assert.deepEqual([...layer.slice(4, 12)], [0, 0, 0, 0, 255, 34, 0, 90]);
  const gray = renderDifference(scores, { ...options, style: "gray" });
  assert.deepEqual([...gray.slice(4, 8)], [20, 20, 20, 255]);
  const heat = renderDifference(scores, { ...options, style: "heat" });
  assert.ok(heat[12] > heat[8]);
  assert.deepEqual([...scores], [0, 20, 40, 200]);
});

test("reports escape image names and settings are range checked", () => {
  const hostileName = '<img src=x onerror="alert(1)">';
  const report = buildReport({ imageA: hostileName, changedShare: 10, average: 12 });
  assert.match(report, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.equal(report.includes(hostileName), false);
  assert.deepEqual(normalizePreferences({ threshold: 300, minimum: -1, sync: false, color: "#fff" }), {
    threshold: 255, minimum: 1, color: "#f15b49", heat: 100, opacity: 50, alignment: "original", sync: false,
  });
});
