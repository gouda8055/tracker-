"use client";

import Papa from "papaparse";
import { spreadsheetSafe } from "@/lib/safe";

/** Makes the browser download a file made in the page (nothing is uploaded). */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads rows as a CSV file that opens in Excel (with ₹ and Indian characters intact). */
export function downloadCsv(rows: Record<string, unknown>[], fileName: string) {
  // Text that starts with = + - @ is made harmless so Excel won't run it as a formula
  const safeRows = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, spreadsheetSafe(v)])));
  const csv = Papa.unparse(safeRows);
  // The "﻿" mark tells Excel the file is UTF-8
  downloadBlob(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), fileName);
}
