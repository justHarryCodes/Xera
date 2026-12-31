"use client";

import { useActionState, useState } from "react";
import { Check, Flag, LoaderCircle, Share2 } from "lucide-react";
import type { FormState } from "@/app/bookings/actions";
import { REPORT_REASON_LABEL, type ReportReason } from "@/lib/jobs";
import { todayInLagos } from "@/lib/validation/engagement";
import { reportJobAction, sendQuoteAction } from "../actions";

/** Native share sheet where there is one (phones), else WhatsApp and copy link. */
export function ShareJob({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `${title} — job on Xera`;
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: text, url }); } catch { /* closed the sheet */ }
      return;
    }
    setOpen((o) => !o);
  }
  return (
    <div className="relative">
      <button type="button" onClick={share} aria-expanded={open} className="btn-outline btn-sm"><Share2 className="h-4 w-4" /> Share</button>
      {open && (
        <div className="absolute left-0 z-10 mt-1 w-52 border border-line bg-white p-1 text-sm shadow-lg">
          <a href={`https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`} target="_blank" rel="noopener noreferrer" className="block px-3 py-2 hover:bg-sand">Share on WhatsApp</a>
          <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-sand"
            onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
            {copied ? <><Check className="h-4 w-4 text-emerald-600" /> Link copied</> : "Copy link"}
          </button>
        </div>
      )}
    </div>
  );
}

export function ReportJob({ jobId, reported }: { jobId: string; reported: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(reportJobAction.bind(null, jobId), undefined);
  if (state?.ok || reported) return <p className="inline-flex items-center gap-1.5 text-xs text-stone-500"><Flag className="h-3.5 w-3.5" /> Reported. Thanks, we&apos;ll review it.</p>;
  return (
    <details className="text-sm">
      <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-red-700"><Flag className="h-3.5 w-3.5" /> Report this job</summary>
      <form action={action} className="mt-2 space-y-2 border border-line bg-white p-3">
        <fieldset className="space-y-1.5">
          <legend className="label">What&apos;s wrong?</legend>
          {(Object.keys(REPORT_REASON_LABEL) as ReportReason[]).map((r) => (
            <label key={r} className="flex items-center gap-2"><input type="radio" name="reason" value={r} required className="accent-brand-600" /> {REPORT_REASON_LABEL[r]}</label>
          ))}
        </fieldset>
        <textarea name="note" maxLength={500} rows={2} placeholder="Anything else we should know (optional)" aria-label="More detail" className="field h-auto py-2" />
        {state?.error && <p role="alert" className="text-xs text-red-600">{state.error}</p>}
        <button disabled={pending} className="btn-outline btn-sm">{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Send report</button>
      </form>
    </details>
  );
}

/** Send or update a quote. Price, start date, and what's included. */
export function QuoteForm({ jobId, existing, budgetHint }: { jobId: string; existing: { priceNaira: number; startDate: string; note: string } | null; budgetHint: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendQuoteAction.bind(null, jobId), undefined);
  const err = (k: string) => state?.fieldErrors?.[k] && <p className="mt-1 text-xs text-red-600">{state.fieldErrors[k]}</p>;
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="priceNaira" className="label">Your price (₦)</label>
          <input id="priceNaira" name="priceNaira" inputMode="numeric" required defaultValue={existing?.priceNaira} placeholder={budgetHint ?? "e.g. 250,000"} className="field" />
          {err("priceNaira")}
        </div>
        <div>
          <label htmlFor="startDate" className="label">You can start on</label>
          <input id="startDate" name="startDate" type="date" required min={todayInLagos()} defaultValue={existing?.startDate} className="field" />
          {err("startDate")}
        </div>
      </div>
      <div>
        <label htmlFor="note" className="label">What&apos;s included</label>
        <textarea id="note" name="note" required minLength={10} maxLength={1000} rows={3} defaultValue={existing?.note}
          placeholder="Labour, materials, how many days, team size, anything the price doesn't cover." className="field h-auto py-3" />
        {err("note")}
      </div>
      {state?.error && <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{existing ? "Quote updated." : "Quote sent. You'll get a notification when the customer decides."}</p>}
      <button disabled={pending} className="btn w-full sm:w-auto">{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} {existing ? "Update quote" : "Send quote"}</button>
    </form>
  );
}
