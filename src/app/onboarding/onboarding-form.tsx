"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Hammer, Home, LocateFixed, Store } from "lucide-react";
import type { Option, StateOption } from "@/server/lookups";
import { completeOnboarding, type OnboardingState } from "./actions";

type Role = "CLIENT" | "CONTRACTOR" | "ARTISAN" | "VENDOR";

const ROLES: { value: Role; label: string; title: string; text: string; icon: typeof Home }[] = [
  { value: "CLIENT", label: "Client", title: "I want to hire", text: "Find artisans, contractors and materials for my home or project.", icon: Home },
  { value: "CONTRACTOR", label: "Contractor", title: "I'm a contractor", text: "I run building projects and hire artisans and buy materials.", icon: Building2 },
  { value: "ARTISAN", label: "Artisan", title: "I'm an artisan", text: "I have a trade, like tiling, POP, plumbing or electrical, and want jobs.", icon: Hammer },
  { value: "VENDOR", label: "Vendor", title: "I sell materials", text: "I sell building or finishing materials from a shop or warehouse.", icon: Store },
];

type Props = { states: StateOption[]; trades: Option[]; categories: Option[] };

export function OnboardingForm({ states, trades, categories }: Props) {
  const [role, setRole] = useState<Role | null>(null);
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});

  if (!role) {
    return (
      <div>
        <h2 className="font-display text-2xl font-bold">How will you use Xera?</h2>
        <p className="mt-1 text-stone-600">Pick one. It can&apos;t be changed later.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setRole(r.value)}
              className="card card-hover group flex flex-col p-5 text-left"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-ink ring-1 ring-line transition group-hover:bg-brand-600 group-hover:text-white">
                <r.icon className="h-6 w-6" />
              </span>
              <span className="font-display mt-4 text-lg font-bold">{r.title}</span>
              <span className="mt-1 text-sm text-stone-600">{r.text}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition sm:opacity-0 sm:group-hover:opacity-100">
                Continue <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const err = state.fieldErrors ?? {};
  const roleInfo = ROLES.find((r) => r.value === role)!;

  return (
    <form
      // Submit manually: a plain `action={...}` makes React reset the form,
      // wiping what the user typed when validation fails.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-6"
    >
      <input type="hidden" name="role" value={role} />

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3">
        <span className="flex items-center gap-3 text-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
            <roleInfo.icon className="h-4 w-4" />
          </span>
          <span>
            Signing up as <b>{roleInfo.label}</b>
          </span>
        </span>
        <button type="button" className="btn-ghost btn-sm text-brand-700" onClick={() => setRole(null)}>
          <ArrowLeft className="h-4 w-4" /> Change
        </button>
      </div>

      <Section title="About you">
        <Field label="Full name" error={err.fullName}>
          <input name="fullName" className="field" autoComplete="name" required />
        </Field>
        <Field label="Phone number" error={err.phone}>
          <input name="phone" className="field" type="tel" autoComplete="tel" placeholder="0803 123 4567" required />
        </Field>
        <LocationFields states={states} errors={err} />
      </Section>

      {role === "CONTRACTOR" && (
        <Section title="Your company">
          <Field label="Company name" error={err.companyName}>
            <input name="companyName" className="field" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CAC number (optional)" error={err.cacNumber}>
              <input name="cacNumber" className="field" placeholder="RC 1234567" />
            </Field>
            <Field label="Years of experience" error={err.yearsExperience}>
              <input name="yearsExperience" className="field" type="number" min={0} max={70} />
            </Field>
          </div>
          <CheckboxGroup name="tradeIds" label="Services you offer" options={trades} error={err.tradeIds} />
          <CheckboxGroup
            name="serviceStateIds"
            label="Other states you take jobs in (your own state is included)"
            options={states.map((s) => ({ id: s.id, name: s.name, group: null }))}
            error={err.serviceStateIds}
          />
          <UseMyLocation hint="Your office or yard. Clients nearby will see how far you are." />
        </Section>
      )}

      {role === "ARTISAN" && <ArtisanFields trades={trades} errors={err} />}

      {role === "VENDOR" && (
        <Section title="Your business">
          <Field label="Business name" error={err.businessName}>
            <input name="businessName" className="field" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business type" error={err.businessType}>
              <select name="businessType" className="field" defaultValue="RETAILER">
                <option value="RETAILER">Retailer</option>
                <option value="WHOLESALER">Wholesaler / distributor</option>
                <option value="MANUFACTURER">Manufacturer</option>
              </select>
            </Field>
            <Field label="CAC number (optional)" error={err.cacNumber}>
              <input name="cacNumber" className="field" placeholder="RC 1234567" />
            </Field>
          </div>
          <CheckboxGroup name="categoryIds" label="What do you sell?" options={categories} error={err.categoryIds} />

          <h3 className="pt-2 font-medium">Your first store</h3>
          <Field label="Store name" error={err.storeName}>
            <input name="storeName" className="field" placeholder="Main branch" required />
          </Field>
          <Field label="Store address" error={err.storeAddress}>
            <input name="storeAddress" className="field" placeholder="12 Trade Fair Complex, Ojo" required />
          </Field>
          <DeliveryFields errors={err} />
          <UseMyLocation hint="Stand at your store when you tap this, so buyers nearby can find it." />
        </Section>
      )}

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{state.error}</p>
      )}

      <button type="submit" className="btn h-13 w-full text-base" disabled={pending}>
        {pending ? "Saving…" : "Finish setup"}
      </button>
    </form>
  );
}

function ArtisanFields({ trades, errors }: { trades: Option[]; errors: Record<string, string> }) {
  const [rateType, setRateType] = useState("NEGOTIABLE");
  return (
    <Section title="Your trade">
      <Field label="Main trade" error={errors.primaryTradeId}>
        <select name="primaryTradeId" className="field" required defaultValue="">
          <option value="" disabled>Select your main trade</option>
          <TradeOptions trades={trades} />
        </select>
      </Field>
      <CheckboxGroup name="skillIds" label="Other skills (optional)" options={trades} error={errors.skillIds} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Years of experience" error={errors.yearsExperience}>
          <input name="yearsExperience" className="field" type="number" min={0} max={70} />
        </Field>
        <Field label="How far will you travel for a job? (km)" error={errors.serviceRadiusKm}>
          <input name="serviceRadiusKm" className="field" type="number" min={1} max={200} defaultValue={15} required />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How do you charge?" error={errors.rateType}>
          <select name="rateType" className="field" value={rateType} onChange={(e) => setRateType(e.target.value)}>
            <option value="NEGOTIABLE">Negotiable</option>
            <option value="DAILY">Per day</option>
            <option value="PER_JOB">Per job (starting from)</option>
          </select>
        </Field>
        {rateType !== "NEGOTIABLE" && (
          <Field label="Rate (₦)" error={errors.rateNaira}>
            <input name="rateNaira" className="field" type="number" min={500} step={500} placeholder="15000" />
          </Field>
        )}
      </div>
      <UseMyLocation hint="Your base or workshop. Clients within your travel distance will find you." />
    </Section>
  );
}

function DeliveryFields({ errors }: { errors: Record<string, string> }) {
  const [delivers, setDelivers] = useState(false);
  return (
    <div className="grid items-end gap-4 sm:grid-cols-2">
      <label className="flex items-center gap-2 py-2.5 text-sm">
        <input type="checkbox" name="offersDelivery" checked={delivers} onChange={(e) => setDelivers(e.target.checked)} />
        We deliver
      </label>
      {delivers && (
        <Field label="Delivery distance (km)" error={errors.deliveryRadiusKm}>
          <input name="deliveryRadiusKm" className="field" type="number" min={1} max={500} defaultValue={20} />
        </Field>
      )}
    </div>
  );
}

function LocationFields({ states, errors }: { states: StateOption[]; errors: Record<string, string> }) {
  const [stateId, setStateId] = useState("");
  const lgas = useMemo(() => states.find((s) => String(s.id) === stateId)?.lgas ?? [], [states, stateId]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="State" error={errors.stateId}>
        <select name="stateId" className="field" required value={stateId} onChange={(e) => setStateId(e.target.value)}>
          <option value="" disabled>Select state</option>
          {states.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </Field>
      <Field label="LGA" error={errors.lgaId}>
        <select name="lgaId" className="field" required defaultValue="" key={stateId} disabled={!lgas.length}>
          <option value="" disabled>{stateId && !lgas.length ? "No LGAs loaded yet" : "Select LGA"}</option>
          {lgas.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

function UseMyLocation({ hint }: { hint?: string }) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function locate() {
    if (!navigator.geolocation) return setStatus("Your browser can't share location.");
    setStatus("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ lat: p.coords.latitude, lng: p.coords.longitude });
        setStatus("Location saved ✓");
      },
      () => setStatus("Couldn't get your location. We'll use your LGA instead."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  return (
    <div className="rounded-2xl border border-dashed border-line bg-sand/60 p-4">
      <input type="hidden" name="lat" value={coords?.lat ?? ""} />
      <input type="hidden" name="lng" value={coords?.lng ?? ""} />
      <button type="button" className="btn-outline btn-sm" onClick={locate}>
        <LocateFixed className="h-4 w-4 text-brand-600" /> Use my current location
      </button>
      <p className="mt-2 text-sm text-stone-600">{status ?? hint ?? "Optional. Without it we use the centre of your LGA."}</p>
    </div>
  );
}

function TradeOptions({ trades }: { trades: Option[] }) {
  const groups = groupBy(trades, (t) => t.group ?? "Other");
  return [...groups].map(([group, items]) => (
    <optgroup key={group} label={group}>
      {items.map((t) => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
    </optgroup>
  ));
}

function CheckboxGroup({ name, label, options, error }: { name: string; label: string; options: Option[]; error?: string }) {
  const groups = groupBy(options, (o) => o.group ?? "");
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="max-h-80 space-y-4 overflow-y-auto rounded-2xl border border-line bg-sand/50 p-3">
        {[...groups].map(([group, items]) => (
          <div key={group}>
            {group && <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{group}</div>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {items.map((o) => (
                <label
                  key={o.id}
                  className="group flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-sm transition select-none hover:border-stone-300 has-checked:border-brand-400 has-checked:bg-brand-50 has-checked:text-brand-800 has-focus-visible:ring-2 has-focus-visible:ring-brand-400"
                >
                  <input type="checkbox" name={name} value={o.id} className="peer sr-only" />
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-stone-300 bg-white text-white transition peer-checked:border-brand-600 peer-checked:bg-brand-600">
                    <Check className="h-3 w-3" strokeWidth={3.5} />
                  </span>
                  <span className="leading-tight">{o.name}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  // Wrapping the input in its <label> ties them together for screen readers and taps.
  return (
    <div>
      <label className="block">
        <span className="label">{label}</span>
        {children}
      </label>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

/** Like Map.groupBy, which older Android browsers lack. */
function groupBy<T>(items: T[], key: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}
