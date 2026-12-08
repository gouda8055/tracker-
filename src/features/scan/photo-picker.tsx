"use client";

import { useRef } from "react";
import { Camera, ImagePlus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/bits";
import { Progress } from "@/components/ui/progress";

/** "Take photo" + "Choose from gallery" buttons. Files go straight to onFiles. */
export function PhotoPicker({
  onFiles,
  multiple = false,
  cameraLabel = "Take a photo",
  galleryLabel = "Choose from gallery",
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  cameraLabel?: string;
  galleryLabel?: string;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = ""; // forget the selection right away
    if (files.length) onFiles(files);
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="flex-1" onClick={() => cameraRef.current?.click()}>
          <Camera aria-hidden /> {cameraLabel}
        </Button>
        <Button size="lg" variant="outline" className="flex-1" onClick={() => galleryRef.current?.click()}>
          <ImagePlus aria-hidden /> {galleryLabel}
        </Button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={handle} />
      <input ref={galleryRef} type="file" accept="image/*" multiple={multiple} className="sr-only" tabIndex={-1} aria-hidden onChange={handle} />
      <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="size-5 shrink-0 text-sage-ink" aria-hidden />
        The picture is read on this phone and then thrown away. It is never uploaded or saved — only the text you approve is kept.
      </p>
    </Card>
  );
}

/** "Reading… 45%" bar. */
export function ReadingProgress({ pct, label = "Reading the text" }: { pct: number; label?: string }) {
  return (
    <Card>
      <p className="mb-3 font-medium" aria-live="polite">
        {label}… {pct}%
      </p>
      <Progress value={pct} aria-label={label} />
      <p className="mt-3 text-sm text-muted-foreground">
        The first scan takes longer while the reader downloads (about 4 MB, once).
      </p>
    </Card>
  );
}

/** The raw text, folded away under the form, for copying anything the scan missed. */
export function RawText({ text }: { text: string }) {
  return (
    <details className="mt-6 rounded-xl border border-line bg-card p-4">
      <summary className="min-h-11 cursor-pointer content-center font-medium">Text the scan read</summary>
      <pre className="mt-2 text-sm whitespace-pre-wrap text-muted-foreground">{text.trim() || "(nothing readable)"}</pre>
    </details>
  );
}
