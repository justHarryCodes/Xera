import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeCheck, LockKeyhole, MailCheck } from "lucide-react";
import { Logo } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const POINTS = [
  { icon: MailCheck, title: "Your email, confirmed once", text: "A one-time code proves the email is yours when you sign up. Then it's just your password." },
  { icon: LockKeyhole, title: "Passwords locked away", text: "Stored only as a strong one-way hash, never readable, even by us." },
  { icon: BadgeCheck, title: "One account, one role", text: "Hire, or get hired: client, contractor, artisan or vendor." },
];

export default function LoginPage() {
  return (
    <div className="container-page grid min-h-[calc(100dvh-5rem)] items-center gap-10 py-8 lg:grid-cols-2 lg:py-12">
      <aside className="relative hidden h-full min-h-[34rem] overflow-hidden rounded-[2rem] bg-ink p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-brand-600/50 blur-3xl" />
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative mt-auto">
          <h2 className="font-display text-4xl leading-tight font-bold">
            Find the right hands
            <br />
            <span className="text-brand-400">for every build.</span>
          </h2>
          <ul className="mt-8 space-y-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <p.icon className="h-5 w-5 text-brand-400" />
                </span>
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm text-stone-400">{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="mx-auto w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <p className="eyebrow">Welcome</p>
          <h1 className="font-display mt-2 text-3xl font-bold">Sign in to Xera</h1>
          <p className="mt-2 text-stone-600">
            Use your email and password, or your Google account.
          </p>
          <div className="mt-8">
            {/* useSearchParams() reads the request, so it streams behind a boundary */}
            <Suspense fallback={<div className="h-72 animate-pulse bg-sand" />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
