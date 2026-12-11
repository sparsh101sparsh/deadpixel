import { readPixels } from "./image-normalizer.js";

export function compareImages(images, plan, resolve, reject) {
  let worker;
  // Let the loading message paint before extracting two full-sized pixel buffers.
  const frame = requestAnimationFrame(() => {
    try {
      const a = readPixels(images.A, plan, "A");
      const b = readPixels(images.B, plan, "B");
      worker = new Worker(new URL("./comparison-worker.js", import.meta.url), { type: "module" });
      worker.onmessage = event => {
        resolve(event.data);
        worker.terminate();
      };
      worker.onerror = () => {
        reject(new Error("The comparison worker could not finish."));
        worker.terminate();
      };
      worker.postMessage({ a, b }, [a.buffer, b.buffer]);
    } catch (error) {
      reject(error);
      worker?.terminate();
    }
  });

  return {
    stop() {
      cancelAnimationFrame(frame);
      worker?.terminate();
    },
  };
}
