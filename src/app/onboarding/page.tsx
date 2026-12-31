import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/dal";
import { getStates, getTopCategories, getTrades } from "@/server/lookups";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <p className="eyebrow">Almost there</p>
      <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">Set up your profile</h1>
      <div className="mt-8">
        <Suspense fallback={<div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-white" />)}</div>}>
          <Onboarding />
        </Suspense>
      </div>
    </div>
  );
}

async function Onboarding() {
  const user = await requireUser();
  if (user.role) redirect("/dashboard");

  const [states, trades, categories] = await Promise.all([getStates(), getTrades(), getTopCategories()]);
  return <OnboardingForm states={states} trades={trades} categories={categories} />;
}
