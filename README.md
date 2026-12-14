# DeadPixel
a browser tool that compares two images pixel by pixel, marks changed regions, and lets you inspect exact rgba differences without uploading anything.

![DeadPixel side by side image comparison](screenshots/side-by-side.png)
two 640x400 ui captures loaded into the side by side viewer with threshold 12 and synchronized zoom.

> runs completely in the browser using canvas and a web worker so images never leave your machine


# Motive
- wanted a fast visual diff tool for checking ui screenshots and generated assets locally without installing heavy desktop apps
- needed something that shows both broad changes and exact rgba values at a single pixel coordinate
- wanted to practice pure browser apis like canvas imagedata, web workers, and indexeddb without any bundler or framework


# How to Run/Test
## Run & Build locally
1. clone the repository and enter the folder:
```
git clone https://github.com/sparsh101sparsh/deadpixel.git
cd deadpixel
```
2. start any static file server from the project root because es modules and web workers require http instead of file urls:
```
python3 -m http.server 8080
```
3. open `http://localhost:8080` in a modern browser.
4. run the unit test suite with node 20 or newer:
```
node --test tests/deadpixel.test.mjs
```
### Note
> - no npm install or build step is needed
> - uploaded images are limited to 40 mb per file and 8192 px per side so browser memory stays safe
> - all 8 unit tests cover pixel scoring, geometry normalization, 4-connected region grouping, rendering styles, report escaping, and settings validation
## Flow
1. drop or pick image a and image b in the top slots, then pick an alignment mode (`original`, `fit`, or `resize`) and threshold.
2. switch between side by side, overlay, wipe, and difference views to spot changes, or click any box in the changed regions list to zoom straight to it.
![DeadPixel heatmap difference view](screenshots/difference-heat.png)
3. hover or type x/y coordinates in the pixel inspector to read exact rgba samples and source coordinates, then export pngs, json stats, or an html report.
![DeadPixel pixel statistics, changed regions, and pixel inspector](screenshots/regions-inspector.png)


# Features
### Implementation of Image Normalization & Worker Diffing
Header Validation : checks png, jpeg, webp, and bmp magic bytes before decoding and enforces size and megapixel caps
Geometry Planner : aligns mismatched image sizes using original top-left placement, centered fit padding, or resized dimensions
Worker Pipeline : sends copied pixel buffers to a background worker and cancels stale jobs when sliders or alignment settings change
Alpha-Aware Scoring : scales rgb channels by alpha before taking the max channel delta so invisible transparent pixels do not create fake noise
### Implementation of Region Detection & Pixel Inspection
Iterative Flood Fill : groups 4-connected changed pixels above the threshold using a growing uint32 queue and 4096-region typed chunks
Region Pagination : renders 16 region boxes per page on the canvas and lets you jump the camera to any selected region
Pixel Inspector : converts comparison coordinates back to source image coordinates and reads rgba values from both slots
## Viewer & Export Features
- four comparison modes -> side by side, opacity overlay, draggable wipe divider, and four difference styles (highlight, heatmap, grayscale, transparent layer)
- synchronized camera -> shared pan, wheel zoom, fit, 1:1, and reset controls across viewports
- local history & defaults -> saves sessions to indexeddb with optional original image storage and persists defaults in localstorage
- static exports -> downloads difference pngs, current view pngs, json summaries, and escaped html reports
## Project Files
index.html -> main workspace layout for compare, history, and settings tabs
css/ -> modular dark theme stylesheets for layout, controls, and canvas viewports
js/app.js -> state wiring across image slots, worker runs, history, settings, and exports
js/image-loader.js -> magic-byte header validation, decoding, and thumbnail rendering
js/image-normalizer.js -> alignment math, pixel extraction, and source coordinate mapping
js/comparison-engine.js -> alpha-weighted pixel scoring and histogram summary math
js/region-detector.js -> iterative 4-connected flood fill and chunked region pagination
js/comparison-worker.js -> background worker running measurement and region detection
js/comparison-viewer.js -> pan/zoom camera, wipe/overlay compositing, and region box drawing
js/difference-renderer.js -> highlight, heatmap, grayscale, and transparent layer rendering
js/pixel-inspector.js -> hover/coordinate rgba sampling and source pixel lookup
js/history-manager.js -> saved session list and restore flow backed by indexeddb
js/export-manager.js -> png, json, and html report generation
js/settings-manager.js -> preference persistence and range clamping
tests/deadpixel.test.mjs -> 8 node unit tests for core comparison, geometry, region, and export logic


# The Challenges I Faced
- transparent pixels often hold arbitrary rgb bytes behind alpha zero, so comparing raw rgb values directly produced noisy false diffs until i scaled each rgb channel by its alpha share
- recursive flood fill hits call stack limits quickly on large changed areas, so i switched to an iterative bfs queue backed by typed arrays and fixed 4096-entry chunks
- fitting or resizing mismatched images shifts where pixels land, so the pixel inspector had to invert the alignment offset and scale ratio to report source coordinates
- dragging the threshold slider rapidly queued overlapping work, so i added a sequence id in the job wrapper to drop stale worker results


# Future Versions
- perceptual delta-e color distance option alongside max channel delta
- keyboard shortcuts for toggling views, nudging the wipe divider, and stepping through regions
- drag-and-drop folder batching for comparing multiple screenshot pairs in one run


## Resources
https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
https://developer.mozilla.org/en-US/docs/Web/API/ImageData
https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API
https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API


# AI Use
- used to learn and simplify canvas coordinate mapping and web worker message handling
- used some code snippets from mdn for indexeddb transactions and canvas pixel buffers


# Some Example Diff Math
```
let difference = Math.abs(alphaA - alphaB);
for (let channel = offset; channel < offset + 3; channel++) {
  const colorA = Math.round(a[channel] * alphaA / 255);
  const colorB = Math.round(b[channel] * alphaB / 255);
  difference = Math.max(difference, Math.abs(colorA - colorB));
}
```
# Some Example Region Flood Fill
```
while (head < tail) {
  const pixel = queue[head++];
  const x = pixel % width;
  const y = Math.floor(pixel / width);
  if (x > 0) add(pixel - 1);
  if (x + 1 < width) add(pixel + 1);
  if (y > 0) add(pixel - width);
  if (y + 1 < height) add(pixel + width);
}
```
