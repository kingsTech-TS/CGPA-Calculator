/** Below this mean word confidence (0–100), a small image is read again at a larger size. */
const RETRY_BELOW = 88;

/**
 * In-browser OCR with tesseract.js. The engine (~2 MB) and English data (~10 MB) download
 * from the jsDelivr CDN on first use and are cached by the browser afterwards.
 *
 * `enlarge`, if given, provides a bigger render of the image for a second pass when the first read
 * is low-confidence (tiny or faint text); the more confident read wins.
 */
export async function readTextFromImage(
  image: Blob,
  onProgress?: (fraction: number) => void,
  enlarge?: (() => Promise<Blob>) | null,
): Promise<string> {
  const { createWorker, PSM } = await import("tesseract.js");
  let pass = 0;
  const worker = await createWorker("eng", 1, {
    logger: (m: { status: string; progress: number }) => {
      // Model download/initialisation is the first 30%, the first pass to 80%, a retry the rest.
      if (m.status === "recognizing text") {
        onProgress?.(pass === 0 ? 0.3 + m.progress * 0.5 : 0.8 + m.progress * 0.2);
      } else if (m.status.includes("load")) onProgress?.(Math.min(0.3, m.progress * 0.3));
    },
  });
  try {
    // SINGLE_COLUMN reads bordered tables row by row (the default SINGLE_BLOCK garbles them), and
    // preserving runs of spaces keeps table columns visibly separated in the text.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: "1" });
    const first = (await worker.recognize(image)).data;
    if (!enlarge || first.confidence >= RETRY_BELOW) return first.text;

    pass = 1;
    const second = (await worker.recognize(await enlarge())).data;
    return second.confidence > first.confidence ? second.text : first.text;
  } finally {
    await worker.terminate();
  }
}
