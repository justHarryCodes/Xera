"use client";

import { useActionState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import type { NotificationSettingsShape } from "@/server/notifications";
import { saveSettingsAction } from "../actions";

type Row = { key: keyof NotificationSettingsShape; label: string; hint: string };

export function SettingsForm({ initial, inApp, email }: { initial: NotificationSettingsShape; inApp: Row[]; email: Row[] }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  const section = (title: string, rows: Row[]) =>
    rows.length > 0 && (
      <fieldset className="border border-line bg-white">
        <legend className="sr-only">{title}</legend>
        <p className="border-b border-line px-4 py-2.5 text-xs font-semibold tracking-wide text-stone-500 uppercase">{title}</p>
        {rows.map((r) => (
          <label key={r.key} className="flex cursor-pointer items-center justify-between gap-4 border-b border-line px-4 py-3 last:border-0">
            <span>
              <span className="block text-sm font-medium">{r.label}</span>
              <span className="block text-xs text-stone-500">{r.hint}</span>
            </span>
            <input type="checkbox" name={r.key} defaultChecked={initial[r.key]} className="h-5 w-5 shrink-0 accent-brand-600" />
          </label>
        ))}
      </fieldset>
    );
  return (
    <form action={action} className="mt-5 space-y-4">
      {section("Alerts in Xera", inApp)}
      {section("Also send by email", email)}
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn">{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Save</button>
        {state?.saved && !pending && <span className="inline-flex items-center gap-1 text-sm text-emerald-700"><Check className="h-4 w-4" /> Saved</span>}
      </div>
    </form>
  );
}
