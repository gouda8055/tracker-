"use client";

// Reads text from an image with Tesseract.js. It runs in a web worker
// (a background thread), so the page stays responsive. Everything is local:
// the engine files are served from /tesseract by this app.

import type { Worker } from "tesseract.js";
import { discardCanvas, prepareImage } from "./image";

export type OcrLine = { text: string; confidence: number; height: number };
export type OcrResult = { text: string; confidence: number; lines: OcrLine[] };

let workerPromise: Promise<Worker> | null = null;
let progressListener: ((pct: number) => void) | null = null;

function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      return createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract",
        gzip: true,
        logger: (m) => {
          if (m.status === "recognizing text") progressListener?.(Math.round(m.progress * 100));
        },
      });
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

/**
 * Prepares the photo, reads it, then throws the picture away.
 * onProgress gets 0–100. Only the text comes back.
 */
export async function readImage(file: Blob, onProgress?: (pct: number) => void): Promise<OcrResult> {
  onProgress?.(0);
  let canvas: HTMLCanvasElement | null = await prepareImage(file);
  try {
    const worker = await getWorker();
    progressListener = onProgress ?? null;
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
    const lines: OcrLine[] = [];
    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) {
          const text = line.text.replace(/\s+/g, " ").trim();
          if (text) lines.push({ text, confidence: line.confidence, height: line.bbox.y1 - line.bbox.y0 });
        }
      }
    }
    onProgress?.(100);
    return { text: data.text, confidence: data.confidence, lines };
  } finally {
    progressListener = null;
    discardCanvas(canvas);
    canvas = null;
  }
}
