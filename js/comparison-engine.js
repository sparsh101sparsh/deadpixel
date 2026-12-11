export function measurePixels(a, b) {
  const scores = new Uint8Array(a.length / 4);
  const histogram = new Uint32Array(256);
  for (let offset = 0, index = 0; offset < a.length; offset += 4, index++) {
    const alphaA = a[offset + 3];
    // skip hidden rgb drift when both pixels are transparent
    const alphaB = b[offset + 3];
    let difference = Math.abs(alphaA - alphaB);
    for (let channel = offset; channel < offset + 3; channel++) {
      // RGB hidden by transparency contributes only its visible share.
      const colorA = Math.round(a[channel] * alphaA / 255);
      const colorB = Math.round(b[channel] * alphaB / 255);
      difference = Math.max(difference, Math.abs(colorA - colorB));
    }
    scores[index] = difference;
    histogram[difference]++;
  }
  return { scores, histogram };
}

export function summarize(histogram, threshold) {
  let total = 0;
  let changed = 0;
  let weightedSum = 0;
  let max = 0;
  for (let score = 0; score < histogram.length; score++) {
    const count = histogram[score];
    if (!count) continue;
    total += count;
    weightedSum += score * count;
    if (score > threshold) changed += count;
    max = score;
  }
  const unchanged = total - changed;
  return {
    total, changed, unchanged,
    changedShare: total ? changed / total * 100 : 0,
    unchangedShare: total ? unchanged / total * 100 : 0,
    average: total ? weightedSum / total : 0,
    max, threshold,
  };
}
