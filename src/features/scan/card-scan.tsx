"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useLookups } from "@/lib/lookups";
import { readImage } from "@/lib/ocr/ocr";
import { parseCard, type CardResult } from "@/lib/ocr/parseCard";
import { ContactForm } from "@/features/contacts/contact-form";
import { PhotoPicker, RawText, ReadingProgress } from "./photo-picker";

type Stage = { kind: "pick" } | { kind: "reading"; pct: number } | { kind: "review"; result: CardResult; text: string; n: number };

export function CardScan() {
  const eventId = useSearchParams().get("event") ?? "";
  const lookups = useLookups();
  const [stage, setStage] = useState<Stage>({ kind: "pick" });

  async function onFiles(files: File[]) {
    setStage({ kind: "reading", pct: 0 });
    try {
      const ocr = await readImage(files[0], (pct) => setStage({ kind: "reading", pct }));
      // The photo is no longer referenced from here on — only text remains.
      setStage({ kind: "review", result: parseCard(ocr.lines), text: ocr.text, n: Date.now() });
    } catch (e) {
      console.error(e);
      toast.error("Couldn't read that photo. Try again in good light, with the card filling the frame.");
      setStage({ kind: "pick" });
    }
  }

  return (
    <>
      <PageHeader
        title="Scan business card"
        description="Hold the card flat, in good light, filling the frame."
        actions={
          stage.kind === "review" ? (
            <Button variant="outline" onClick={() => setStage({ kind: "pick" })}>
              <RotateCcw aria-hidden /> Scan another
            </Button>
          ) : undefined
        }
      />
      {stage.kind === "pick" && <PhotoPicker onFiles={onFiles} cameraLabel="Photograph card" />}
      {stage.kind === "reading" && <ReadingProgress pct={stage.pct} />}
      {stage.kind === "review" && (
        <>
          <p className="mb-4 rounded-lg border border-amber/50 bg-amber/10 p-3 text-sm">
            Check every field before saving. Boxes outlined in amber are ones the scan wasn&apos;t sure about.
          </p>
          {lookups.loading && <Loading />}
          {lookups.error && <ErrorBox message={lookups.error} />}
          {lookups.data && (
            <ContactForm
              key={stage.n}
              lookups={lookups.data}
              prefill={{ ...stage.result.fields, met_at_event_id: eventId, source: "card_scan" }}
              lowConfidence={stage.result.lowConfidence}
            />
          )}
          <RawText text={stage.text} />
        </>
      )}
    </>
  );
}
