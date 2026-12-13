const CHUNK = 4096;
const FIELDS = 5;

export function findRegions(scores, width, height, threshold, minimum) {
  const seen = new Uint8Array(scores.length);
  let queue = new Uint32Array(Math.min(1024, scores.length));
  const chunks = [];
  let count = 0;

  for (let start = 0; start < scores.length; start++) {
    if (seen[start] || scores[start] <= threshold) continue;
    let head = 0;
    let tail = 0;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;

    function add(pixel) {
      if (seen[pixel] || scores[pixel] <= threshold) return;
      seen[pixel] = 1;
      if (tail === queue.length) {
        const bigger = new Uint32Array(Math.min(scores.length, queue.length * 2));
        bigger.set(queue);
        queue = bigger;
      }
      queue[tail++] = pixel;
    }

    add(start);
    while (head < tail) {
      const pixel = queue[head++];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x > 0) add(pixel - 1);
      if (x + 1 < width) add(pixel + 1);
      if (y > 0) add(pixel - width);
      if (y + 1 < height) add(pixel + width);
    }

    if (tail >= minimum) {
      const slot = count % CHUNK;
      if (slot === 0) chunks.push(new Uint32Array(CHUNK * FIELDS));
      chunks[chunks.length - 1].set([left, top, right - left + 1, bottom - top + 1, tail], slot * FIELDS);
      count++;
    }
  }
  return { count, chunks };
}

export function regionPage({ count, chunks }, page, size) {
  const regions = [];
  const start = Math.min(page, Math.max(0, Math.ceil(count / size) - 1)) * size;
  for (let index = start; index < Math.min(start + size, count); index++) {
    const offset = index % CHUNK * FIELDS;
    const [x, y, width, height, pixels] = chunks[Math.floor(index / CHUNK)].subarray(offset, offset + FIELDS);
    regions.push({ x, y, width, height, pixels });
  }
  return { count, start, regions };
}
