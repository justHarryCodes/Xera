"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { requestBooking, type FormState } from "@/app/bookings/actions";
import type { StateOption } from "@/components/location-picker";

type Props = {
  providerId: string;
  providerName: string;
  states: StateOption[];
  today: string;
  defaultStateId: number | null;
  defaultLgaId: number | null;
};

export function BookingForm({ providerId, providerName, states, today, defaultStateId, defaultLgaId }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestBooking, undefined);
  const [stateId, setStateId] = useState(defaultStateId ? String(defaultStateId) : "");
  const lgas = states.find((s) => String(s.id) === stateId)?.lgas ?? [];
  const err = (k: string) => state?.fieldErrors?.[k] && <p className="mt-1 text-xs text-red-600">{state.fieldErrors[k]}</p>;

  return (
    <form action={action} className="mt-4 space-y-5 border border-line bg-white p-4 sm:p-6">
      <input type="hidden" name="providerId" value={providerId} />
      <div>
        <label htmlFor="title" className="label">What do you need done?</label>
        <input id="title" name="title" required minLength={4} maxLength={80} placeholder="e.g. Tile a 3-bedroom flat" className="field" />
        {err("title")}
      </div>
      <div>
        <label htmlFor="details" className="label">Details</label>
        <textarea id="details" name="details" required minLength={10} maxLength={2000} rows={5}
          placeholder="Size of the job, materials you have, anything they should know."
          className="field h-auto py-3" />
        {err("details")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="preferredDate" className="label">Preferred start date</label>
          <input id="preferredDate" name="preferredDate" type="date" required min={today} defaultValue={today} className="field" />
          {err("preferredDate")}
        </div>
        <div>
          <label htmlFor="budgetNaira" className="label">Budget (₦, optional)</label>
          <input id="budgetNaira" name="budgetNaira" inputMode="numeric" placeholder="e.g. 150,000" className="field" />
          {err("budgetNaira")}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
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
          <select id="lgaId" name="lgaId" required key={stateId} defaultValue={String(stateId) === String(defaultStateId) && defaultLgaId ? defaultLgaId : ""} className="field" disabled={!stateId}>
            <option value="">Choose LGA</option>
            {lgas.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {err("lgaId")}
        </div>
      </div>
      <div>
        <label htmlFor="address" className="label">Street address (optional)</label>
        <input id="address" name="address" maxLength={200} placeholder="Shared with them only, to plan the visit" className="field" />
      </div>
      {state?.error && <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn w-full">
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Send request to {providerName}
      </button>
      <p className="text-center text-xs text-stone-500">No payment now. You agree the price with them directly.</p>
    </form>
  );
}
