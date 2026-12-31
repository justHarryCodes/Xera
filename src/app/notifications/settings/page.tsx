import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/server/auth/dal";
import { getSettings } from "@/server/notifications";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Notification settings" };

export default function SettingsPage() {
  return (
    <div className="container-page max-w-2xl py-6 sm:py-10">
      <Link href="/notifications" className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Notifications
      </Link>
      <h1 className="font-display mt-3 text-xl font-bold sm:text-2xl">Notification settings</h1>
      <Suspense fallback={<div className="mt-5 h-80 animate-pulse border border-line bg-white" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const user = await requireOnboardedUser();
  const settings = await getSettings(user.id);
  const pro = user.role === "ARTISAN" || user.role === "CONTRACTOR";
  const buyer = user.role !== "VENDOR" && user.role !== "ARTISAN";
  const inApp = [
    ...(pro ? [{ key: "opportunities" as const, label: "New jobs near you", hint: "When someone nearby posts a job in your trade" }] : []),
    ...(buyer ? [{ key: "priceAlerts" as const, label: "Price alerts", hint: "Price drops and cheaper options near you on materials you watch" }] : []),
  ];
  const email = [
    { key: "emailMessages" as const, label: "Messages", hint: "At most one email per conversation every 15 minutes" },
    ...(user.role !== "VENDOR" ? [{ key: "emailBookings" as const, label: "Bookings", hint: "Requests, accepts, declines and completed jobs" }] : []),
    ...(user.role !== "CLIENT" ? [{ key: "emailReviews" as const, label: "Reviews", hint: "When someone reviews you" }] : []),
    ...(pro ? [{ key: "emailOpportunities" as const, label: "New jobs near you", hint: "Job posts in your trade and area" }] : []),
    ...(buyer ? [{ key: "emailPrices" as const, label: "Price alerts", hint: "Off by default" }] : []),
  ];
  return <SettingsForm initial={settings} inApp={inApp} email={email} />;
}
