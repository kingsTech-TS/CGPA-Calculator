export interface PreparedImage {
  blob: Blob;
  previewUrl: string;
  /** Re-render the image enlarged 2× for a second OCR pass, or null if it's already large. */
  enlarge: (() => Promise<Blob>) | null;
}

const SMALL_IMAGE = 1200; // longest side, in px

/**
 * Resize an image for OCR: slightly enlarge small screenshots (OCR reads tiny text poorly) and shrink
 * huge photos (slow to process). Converts to grayscale, which also helps recognition.
 */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn’t an image.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image format isn’t supported. Try a PNG or JPEG screenshot.");
  }

  const longest = Math.max(bitmap.width, bitmap.height);
  const small = longest < SMALL_IMAGE;
  // 1.5× suits most small screenshots; 2× blurs normal-sized text, so it's kept for a retry when
  // the first read is low-confidence (tiny, light text).
  const scale = small ? 1.5 : Math.min(longest, 3000) / longest;
  const blob = await render(bitmap, scale);
  const enlarge = small ? () => render(bitmap, 2) : null;
  if (!small) bitmap.close();
  return { blob, previewUrl: URL.createObjectURL(file), enlarge };
}

async function render(bitmap: ImageBitmap, scale: number): Promise<Blob> {
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn’t process the image in this browser.");
  ctx.fillStyle = "#fff"; // flatten transparency
  ctx.fillRect(0, 0, w, h);
  ctx.filter = "grayscale(1)";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn’t process the image."))), "image/png"),
  );
}

/** Return the first image file in a clipboard or drag-and-drop payload. */
export function imageFromDataTransfer(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const f = item.getAsFile();
      if (f) return f;
    }
  }
  return Array.from(dt.files ?? []).find((f) => f.type.startsWith("image/")) ?? null;
}
