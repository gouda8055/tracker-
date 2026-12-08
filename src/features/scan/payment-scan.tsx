"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, OctagonX, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading } from "@/components/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { useLookups } from "@/lib/lookups";
import { readImage } from "@/lib/ocr/ocr";
import { parsePayment, type PaymentResult } from "@/lib/ocr/parsePayment";
import { formatINR, todayISO } from "@/lib/format";
import { ExpenseForm } from "@/features/money/expense-form";
import { IncomeForm } from "@/features/money/income-form";
import { cn } from "@/lib/utils";
import { PhotoPicker, RawText, ReadingProgress } from "./photo-picker";

type Review = { result: PaymentResult; text: string; kind: "expense" | "income"; override: boolean };

/** Reads (and deletes) screenshots shared from another app through Android's Share menu. */
async function takeSharedFiles(): Promise<File[]> {
  if (!("caches" in window)) return [];
  const inbox = await caches.open("share-inbox");
  const files: File[] = [];
  for (const req of await inbox.keys()) {
    const res = await inbox.match(req);
    if (res) {
      const blob = await res.blob();
      files.push(new File([blob], "shared", { type: blob.type }));
    }
    await inbox.delete(req);
  }
  await caches.delete("share-inbox");
  return files;
}

function notesFor(r: PaymentResult) {
  return [`Scanned from ${r.app}`, r.upiId && `UPI ID ${r.upiId}`, r.time && `at ${r.time}`].filter(Boolean).join(" · ");
}

export function PaymentScan() {
  const shared = useSearchParams().get("shared");
  const lookups = useLookups();
  const queue = useRef<File[]>([]);
  const [total, setTotal] = useState(0);
  const [position, setPosition] = useState(0); // 1-based number of the screenshot on screen
  const [saved, setSaved] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [done, setDone] = useState(false);

  async function start(files: File[]) {
    queue.current = files;
    setTotal(files.length);
    setPosition(0);
    setSaved(0);
    setDone(false);
    await next(0);
  }

  async function next(currentPosition: number) {
    setReview(null);
    const file = queue.current.shift(); // take it out of the list: nothing keeps it after this
    if (!file) {
      setDone(true);
      setReading(null);
      return;
    }
    setPosition(currentPosition + 1);
    setReading(0);
    try {
      const ocr = await readImage(file, setReading);
      const result = parsePayment(ocr.text);
      setReview({ result, text: ocr.text, kind: result.direction === "income" ? "income" : "expense", override: false });
    } catch (e) {
      console.error(e);
      toast.error("Couldn't read that screenshot. Skipping it.");
      await next(currentPosition + 1);
      return;
    }
    setReading(null);
  }

  // Screenshots shared from PhonePe etc.
  useEffect(() => {
    if (shared === "missing") {
      toast.error("The share didn't arrive. Open Tracker once from your home screen, then try sharing again.");
      return;
    }
    if (shared !== "1") return;
    takeSharedFiles().then((files) => {
      if (files.length) start(files);
      else toast.error("No screenshot arrived from the share. Pick it below instead.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  const onSaved = () => {
    setSaved((s) => s + 1);
    toast.success(total > 1 ? `Saved ${position} of ${total}` : "Saved");
    next(position);
  };

  const r = review?.result;
  const blocked = r && (r.status === "failed" || r.status === "pending") && !review.override;

  return (
    <>
      <PageHeader
        title="Scan payment screenshot"
        description="PhonePe, Google Pay, Paytm or bank app screenshots. Pick one, or many at once."
      />

      {total === 0 || done ? (
        <>
          {done && (
            <Card className="mb-4">
              <p className="flex items-center gap-2 font-medium">
                <CircleCheck className="size-5 text-sage-ink" aria-hidden />
                All done — {saved} of {total} saved.
              </p>
              <Link href="/money" className={cn(buttonVariants({ variant: "outline" }), "mt-3")}>
                Go to Money
              </Link>
            </Card>
          )}
          <PhotoPicker onFiles={start} multiple cameraLabel="Take a photo" galleryLabel="Choose screenshots" />
          <p className="mt-4 text-sm text-muted-foreground">
            Tip (Android): after installing Tracker on your home screen, open a payment in PhonePe, tap <strong>Share</strong>{" "}
            and pick <strong>Tracker</strong>.
          </p>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm font-medium text-muted-foreground" aria-live="polite">
            Screenshot {position} of {total}
          </p>
          {reading !== null && <ReadingProgress pct={reading} />}
          {review && r && (
            <>
              <StatusBanner result={r} />

              <div role="radiogroup" aria-label="Money in or out" className="my-4 grid grid-cols-2 gap-2">
                {(["expense", "income"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={review.kind === k}
                    onClick={() => setReview({ ...review, kind: k })}
                    className={cn(
                      "min-h-11 rounded-lg border px-3 font-medium",
                      review.kind === k ? "border-terracotta bg-terracotta/10 text-terracotta-ink" : "border-line bg-card",
                    )}
                  >
                    {k === "expense" ? "Money out (expense)" : "Money in (income)"}
                  </button>
                ))}
              </div>
              {r.lowConfidence.length > 0 && (
                <p className="mb-4 flex gap-2 rounded-lg border border-amber/50 bg-amber/10 p-3 text-sm">
                  <CircleAlert className="size-5 shrink-0 text-amber-ink" aria-hidden />
                  Couldn&apos;t find: {r.lowConfidence.map(labelFor).join(", ")}. Please fill in or check.
                </p>
              )}

              {blocked ? (
                <Card>
                  <p className="mb-4">
                    This payment didn&apos;t go through, so it isn&apos;t counted as spending. Skip it, or save it only if
                    you&apos;ve checked it was actually paid.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => next(position)}>
                      <SkipForward aria-hidden /> Skip
                    </Button>
                    <Button variant="outline" onClick={() => setReview({ ...review, override: true })}>
                      It was paid — show the form
                    </Button>
                  </div>
                </Card>
              ) : lookups.loading ? (
                <Loading />
              ) : lookups.error ? (
                <ErrorBox message={lookups.error} />
              ) : lookups.data ? (
                <>
                  {review.kind === "expense" ? (
                    <ExpenseForm
                      key={`e-${position}`}
                      lookups={lookups.data}
                      tagIds={[]}
                      prefill={{
                        amount_inr: r.amount ? String(r.amount) : "",
                        date: r.date || todayISO(),
                        vendor: r.counterparty,
                        payment_method: "UPI",
                        upi_ref: r.utr,
                        txn_id: r.txnId,
                        notes: notesFor(r),
                        source: "payment_scan",
                      }}
                      onSaved={onSaved}
                      submitLabel={position < total ? "Save & next" : "Save expense"}
                    />
                  ) : (
                    <IncomeForm
                      key={`i-${position}`}
                      lookups={lookups.data}
                      tagIds={[]}
                      prefill={{
                        amount_inr: r.amount ? String(r.amount) : "",
                        date: r.date || todayISO(),
                        from_name: r.counterparty,
                        method: "UPI",
                        upi_ref: r.utr,
                        txn_id: r.txnId,
                        notes: notesFor(r),
                        source: "payment_scan",
                      }}
                      onSaved={onSaved}
                      submitLabel={position < total ? "Save & next" : "Save income"}
                    />
                  )}
                  <Button variant="outline" className="mt-3 w-full sm:w-auto" onClick={() => next(position)}>
                    <SkipForward aria-hidden /> Skip this one
                  </Button>
                </>
              ) : null}
              <RawText text={review.text} />
            </>
          )}
        </>
      )}
    </>
  );
}

function labelFor(k: PaymentResult["lowConfidence"][number]) {
  return { amount: "amount", counterparty: "who it was paid to/from", date: "date", direction: "money in or out" }[k];
}

function StatusBanner({ result }: { result: PaymentResult }) {
  const amount = result.amount !== null ? formatINR(result.amount) : "amount not found";
  if (result.status === "failed")
    return (
      <p role="alert" className="flex gap-2 rounded-lg border border-brick/40 bg-brick/5 p-3 font-medium text-brick">
        <OctagonX className="size-5 shrink-0" aria-hidden /> Failed payment ({amount}) — not counted as spending.
      </p>
    );
  if (result.status === "pending")
    return (
      <p role="alert" className="flex gap-2 rounded-lg border border-amber/50 bg-amber/10 p-3 font-medium text-amber-ink">
        <CircleAlert className="size-5 shrink-0" aria-hidden /> Pending payment ({amount}) — wait until it succeeds.
      </p>
    );
  return (
    <p className="flex gap-2 rounded-lg border border-line bg-card p-3">
      {result.status === "success" ? (
        <CircleCheck className="size-5 shrink-0 text-sage-ink" aria-hidden />
      ) : (
        <CircleAlert className="size-5 shrink-0 text-amber-ink" aria-hidden />
      )}
      <span>
        <strong className="tabular">{amount}</strong> · {result.app}
        {result.status === "success" ? " · Successful" : " · Status not shown — please check"}
      </span>
    </p>
  );
}
