export const BYTES_LIMIT = 40 * 1024 * 1024;
export const PIXEL_LIMIT = 12 * 1024 * 1024;
export const SIDE_LIMIT = 8192;

export const byId = id => document.getElementById(id);
export const integer = new Intl.NumberFormat();
export const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

export function validateSize(width, height, label) {
  if (width < 1 || height < 1 || width > SIDE_LIMIT || height > SIDE_LIMIT || width * height > PIXEL_LIMIT) {
    throw new Error(label + " exceeds the supported dimensions (8,192 px per side and 12,582,912 total pixels).");
  }
}

export function fileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + " KiB";
  return (bytes / 1024 ** 2).toFixed(1) + " MiB";
}
