import { readPixels } from "./image-normalizer.js";

export function compareImages(images, plan, resolve, reject) {
  let worker;
  let running;
  let ready = false;
  let stopped = false;
  const pending = new Map();

  function pump() {
    if (running || !ready || stopped || !pending.size) return;
    running = pending.values().next().value;
    pending.delete(running.kind);
    worker.postMessage({ kind: running.kind, options: running.options });
  }

  function fail(error) {
    stop();
    reject(error);
  }

  function stop() {
    stopped = true;
    cancelAnimationFrame(frame);
    pending.clear();
    running = null;
    worker?.terminate();
  }

  // Yield before extracting the full-sized pixel buffers.
  const frame = requestAnimationFrame(() => {
    try {
      const a = readPixels(images.A, plan, "A");
      const b = readPixels(images.B, plan, "B");
      worker = new Worker(new URL("./comparison-worker.js", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => {
        try {
          if (data.kind === "measure") {
            ready = true;
            resolve(data.value);
          } else {
            const completed = running;
            running = null;
            if (!pending.has(data.kind)) completed.callback(data.value, completed.options);
            pump();
          }
        } catch (error) {
          fail(error);
        }
      };
      worker.onerror = () => fail(new Error("The comparison worker could not finish."));
      worker.postMessage({ kind: "measure", a, b }, [a.buffer, b.buffer]);
    } catch (error) {
      fail(error);
    }
  });

  return {
    stop,
    request(kind, options, callback) {
      if (stopped) return;
      pending.set(kind, { kind, options, callback });
      pump();
    },
  };
}
