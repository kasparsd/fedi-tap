// Makes a picked image small enough for the server, in the browser: it is drawn on a canvas and saved
// again, smaller each time, until it fits. A saved canvas carries none of the file's metadata (the camera's
// location among it), and the picture is drawn the right way up.

// Safari on iPhone draws no canvas larger than about this many pixels.
const MOST_PIXELS = 16_000_000;
const TRIES = 8;

/** Whether resizing keeps what the picture is: a GIF would stop moving. */
export const canResize = (file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type);

/**
 * The share of each side to keep so that a picture of `bytes` at `scale` should come under `maxBytes`: its
 * size goes roughly with its area, and a little is taken off so one more try is rarely needed.
 */
export const smallerScale = (scale, bytes, maxBytes) =>
  scale * Math.min(0.9, Math.sqrt(maxBytes / bytes) * 0.95);

const encode = (canvas, type) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, type === "image/jpeg" ? 0.85 : undefined));

/**
 * `file` as a new File of at most `maxBytes`: a JPEG stays a JPEG, anything else becomes a PNG, which
 * keeps transparency. Throws when the browser can't read the picture or it won't fit.
 */
export async function resizeImage(file, maxBytes) {
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, Math.sqrt(MOST_PIXELS / (bitmap.width * bitmap.height)));
    for (let tries = 0; tries < TRIES; tries += 1) {
      canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
      canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await encode(canvas, type);
      if (!blob) break;
      if (blob.size <= maxBytes) {
        const name = type === file.type ? file.name : `${file.name.replace(/\.[^.]*$/, "")}.png`;
        return new File([blob], name, { type });
      }
      scale = smallerScale(scale, blob.size, maxBytes);
    }
    throw new Error("The image didn’t get small enough.");
  } finally {
    bitmap.close();
  }
}
