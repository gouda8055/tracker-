// Gets a photo ready for reading, entirely in the browser.
// The photo is never uploaded or saved: it only lives in memory until reading ends.

const MAX_SIDE = 1600;

/**
 * Fixes the rotation from the camera, shrinks to about 1600px,
 * turns it grey and boosts contrast. Returns a canvas for the OCR engine.
 */
export async function prepareImage(file: Blob): Promise<HTMLCanvasElement> {
  // "from-image" applies the phone's rotation info (EXIF) so text is upright
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't prepare images.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const CONTRAST = 1.4; // >1 = more contrast
  for (let i = 0; i < d.length; i += 4) {
    const grey = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = Math.max(0, Math.min(255, (grey - 128) * CONTRAST + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Wipes a canvas so the picture is gone from memory. */
export function discardCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}
