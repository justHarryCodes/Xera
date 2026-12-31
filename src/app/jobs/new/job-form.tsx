"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { FormState } from "@/app/bookings/actions";
import { ImageUploader } from "@/app/vendor/products/image-uploader";
import type { StateOption } from "@/components/location-picker";
import { MATERIALS_LABEL, MAX_JOB_PHOTOS, START_LABEL, type JobMaterials, type JobStart } from "@/lib/jobs";
import { editJob, postJob } from "../actions";

/** The post's current values, when editing. */
export type JobFormValues = {
  id: string; tradeId: number; title: string; details: string; stateId: number; lgaId: number;
  budgetNaira: number | null; start: JobStart; materials: JobMaterials; siteVisit: boolean; photoKeys: string[];
};

type Props = {
  states: StateOption[];
  trades: { group: string; items: { id: number; name: string }[] }[];
  defaultStateId: number | null;
  defaultLgaId: number | null;
  defaultTradeId: number | null;
  publicBaseUrl: string;
  job?: JobFormValues;
};

/** Post a job, or edit one (same fields). Required fields first, extras after (law 7). */
export function JobForm({ states, trades, defaultStateId, defaultLgaId, defaultTradeId, publicBaseUrl, job }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(job ? editJob.bind(null, job.id) : postJob, undefined);
  const [uploading, setUploading] = useState(false);
  const firstState = job?.stateId ?? defaultStateId;
  const firstLga = job?.lgaId ?? defaultLgaId;
  const [stateId, setStateId] = useState(firstState ? String(firstState) : "");
  const lgas = states.find((s) => String(s.id) === stateId)?.lgas ?? [];
  const err = (k: string) => state?.fieldErrors?.[k] && <p className="mt-1 text-xs text-red-600">{state.fieldErrors[k]}</p>;

  return (
    <form action={action} className="mt-4 space-y-5 border border-line bg-white p-4 sm:p-6">
      <div>
        <label htmlFor="tradeId" className="label">Kind of work</label>
        <select id="tradeId" name="tradeId" required defaultValue={job?.tradeId ?? defaultTradeId ?? ""} className="field">
          <option value="">Choose a trade</option>
          {trades.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.items.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </optgroup>
          ))}
        </select>
        {err("tradeId")}
      </div>
      <div>
        <label htmlFor="title" className="label">Job title</label>
        <input id="title" name="title" required minLength={4} maxLength={80} defaultValue={job?.title} placeholder="e.g. Rewire a 2-bedroom flat" className="field" />
        {err("title")}
      </div>
      <div>
        <label htmlFor="details" className="label">Details</label>
        <textarea id="details" name="details" required minLength={10} maxLength={2000} rows={5} defaultValue={job?.details}
          placeholder="Size of the job, rooms or floors, anything pros should know before quoting."
          className="field h-auto py-3" />
        {err("details")}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="stateId" className="label">State</label>
          <select id="stateId" name="stateId" required value={stateId} onChange={(e) => setStateId(e.target.value)} className="field">
            <option value="">Choose state</option>
            {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {err("stateId")}
        </div>
        <div>
          <label htmlFor="lgaId" className="label">LGA</label>
          <select id="lgaId" name="lgaId" required key={stateId} defaultValue={String(stateId) === String(firstState) && firstLga ? firstLga : ""} className="field" disabled={!stateId}>
            <option value="">Choose LGA</option>
            {lgas.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {err("lgaId")}
        </div>
        <div>
          <label htmlFor="budgetNaira" className="label">Budget (₦, optional)</label>
          <input id="budgetNaira" name="budgetNaira" inputMode="numeric" defaultValue={job?.budgetNaira ?? undefined} placeholder="e.g. 150,000" className="field" />
          {err("budgetNaira")}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="start" className="label">When should it start?</label>
          <select id="start" name="start" defaultValue={job?.start ?? "FLEXIBLE"} className="field">
            {(Object.keys(START_LABEL) as JobStart[]).map((k) => <option key={k} value={k}>{START_LABEL[k]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="materials" className="label">Materials</label>
          <select id="materials" name="materials" defaultValue={job?.materials ?? "DISCUSS"} className="field">
            {(Object.keys(MATERIALS_LABEL) as JobMaterials[]).map((k) => <option key={k} value={k}>{MATERIALS_LABEL[k]}</option>)}
          </select>
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="siteVisit" defaultChecked={job?.siteVisit} className="mt-0.5 h-4 w-4 accent-brand-600" />
        <span><span className="font-semibold">Pros should see the site before quoting</span><br /><span className="text-stone-500">They&apos;ll message you to arrange a visit.</span></span>
      </label>
      <ImageUploader kind="job" name="photoKeys" max={MAX_JOB_PHOTOS} label={`Photos of the site (optional, up to ${MAX_JOB_PHOTOS})`}
        initialKeys={job?.photoKeys ?? []} publicBaseUrl={publicBaseUrl} onBusyChange={setUploading} />
      {err("photoKeys")}

      {state?.error && <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending || uploading} className="btn w-full">
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />} {uploading ? "Uploading photos…" : job ? "Save changes" : "Post job"}
      </button>
      <p className="text-center text-xs text-stone-500">
        {job ? "Pros who already quoted see the updated post." : "Artisans and contractors who do this work in your area get an alert and can send you a quote."}
      </p>
    </form>
  );
}
