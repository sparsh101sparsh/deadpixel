import { BYTES_LIMIT, validateSize } from "./utilities.js";

function readHeader(bytes) {
  const header = new DataView(bytes.buffer);
  const tag = (offset, count) => String.fromCharCode(...bytes.slice(offset, offset + count));

  if (bytes.length >= 24 && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a) {
    validateSize(header.getUint32(16), header.getUint32(20), "PNG");
    return "PNG";
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "JPEG";
  if (tag(0, 4) === "RIFF" && tag(8, 4) === "WEBP") return "WebP";
  if (bytes.length >= 26 && tag(0, 2) === "BM") {
    const core = header.getUint32(14, true) === 12;
    const width = core ? header.getUint16(18, true) : header.getInt32(18, true);
    const height = core ? header.getUint16(20, true) : Math.abs(header.getInt32(22, true));
    validateSize(width, height, "BMP");
    return "BMP";
  }
  throw new Error("Choose a valid PNG, JPEG, WebP or BMP image.");
}

async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error("This image is damaged or its format is unsupported by this browser.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadImage(file) {
  if (file.size > BYTES_LIMIT) throw new Error("The file is larger than 40 MiB.");
  const format = readHeader(new Uint8Array(await file.slice(0, 32).arrayBuffer()));
  const source = await decodeImage(file);
  const width = source.naturalWidth ?? source.width;
  const height = source.naturalHeight ?? source.height;
  try {
    validateSize(width, height, "Image");
  } catch (error) {
    source.close?.();
    throw error;
  }
  return { file, source, name: file.name, format, width, height };
}

export function paintThumbnail(canvas, entry) {
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (!entry) return;
  const scale = Math.min(canvas.width / entry.width, canvas.height / entry.height);
  const width = entry.width * scale;
  const height = entry.height * scale;
  context.drawImage(entry.source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}
