"use client";

import { useEffect, useRef, useState } from "react";
import { safeNext } from "@/lib/safe-next";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { PASSWORD_HINT, PASSWORD_MIN } from "@/lib/validation/auth";

/**
 * Sign in (email + password), create an account (email + password, then a one-time code
 * that proves the email), forgot password (code + new password), or Google.
 * The session lives in an httpOnly cookie set by the server; nothing secret is kept here
 * after a step finishes.
 */

type Mode = "signin" | "signup" | "verify" | "forgot" | "reset";

const GOOGLE_ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in isn't available yet. Use your email and password.",
  google_denied: "Google sign-in was cancelled.",
  google_suspended: "This account has been suspended.",
  google_invalid: "Google sign-in didn't work. Please try again.",
};

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}


export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const initial = params.get("mode");

  const [mode, setMode] = useState<Mode>(initial === "signup" ? "signup" : initial === "forgot" ? "forgot" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [signupId, setSignupId] = useState("");
  const [error, setError] = useState<string | null>(GOOGLE_ERRORS[params.get("error") ?? ""] ?? null);
  const [busy, setBusy] = useState(false);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const codeStep = mode === "verify" || mode === "reset";
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));

  useEffect(() => {
    if (!codeStep) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [codeStep]);

  function go(m: Mode) {
    setMode(m);
    setError(null);
    setCode("");
    if (m === "signin" || m === "signup") setPassword("");
  }

  function signedIn(redirectTo: string) {
    // Drop everything typed before leaving.
    setPassword("");
    setCode("");
    setSignupId("");
    router.replace(redirectTo === "/dashboard" && next ? next : redirectTo);
    router.refresh();
  }

  function codeSent(data: { expiresInSeconds?: number; retryAfterSeconds?: number }) {
    setExpiresAt(Date.now() + (data.expiresInSeconds ?? data.retryAfterSeconds ?? 60) * 1000);
    setNow(Date.now());
    setCode("");
  }

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch {
      setError("Couldn't reach Xera. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const message = (data: { error?: string; attemptsLeft?: number }) =>
    data.attemptsLeft ? `${data.error} ${data.attemptsLeft} ${data.attemptsLeft === 1 ? "try" : "tries"} left.` : (data.error ?? "Something went wrong.");

  const signIn = () =>
    run(async () => {
      const { status, data } = await post("/api/auth/login", { email, password });
      if (status === 200) return signedIn(data.redirectTo);
      setError(message(data));
    });

  const startSignUp = () =>
    run(async () => {
      const { status, data } = await post("/api/auth/signup", { email, password });
      if (status === 200) {
        setSignupId(data.signupId);
        setPassword(""); // the server has it (hashed); no need to keep it here
        codeSent(data);
        return setMode("verify");
      }
      setError(message(data));
    });

  const verifySignUp = (value: string) =>
    run(async () => {
      const { status, data } = await post("/api/auth/signup/verify", { email, code: value, signupId });
      if (status === 200) return signedIn(data.redirectTo);
      setCode("");
      if (data.code === "ACCOUNT_EXISTS") go("signin");
      setError(message(data));
    });

  const startReset = () =>
    run(async () => {
      const { status, data } = await post("/api/auth/password/forgot", { email });
      if (status === 200 || data.code === "COOLDOWN") {
        codeSent(data);
        return setMode("reset");
      }
      setError(message(data));
    });

  const finishReset = () =>
    run(async () => {
      const { status, data } = await post("/api/auth/password/reset", { email, code, password });
      if (status === 200) return signedIn(data.redirectTo);
      if (data.code !== "INVALID") setCode("");
      setError(message(data));
    });

  const google = `/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="space-y-5">
      {(mode === "signin" || mode === "signup") && (
        <div role="tablist" aria-label="Sign in or create account" className="grid grid-cols-2 border border-line p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => go(m)}
              className={`h-10 text-sm font-semibold ${mode === m ? "bg-ink text-white" : "text-stone-600 hover:text-ink"}`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      {mode === "signin" && (
        <form onSubmit={(e) => (e.preventDefault(), signIn())} className="space-y-4">
          <EmailField value={email} onChange={setEmail} />
          <PasswordField value={password} onChange={setPassword} autoComplete="current-password" label="Password" />
          <div className="-mt-2 text-right">
            <button type="button" className="text-sm font-medium text-brand-700 hover:underline" onClick={() => go("forgot")}>
              Forgot password?
            </button>
          </div>
          <ErrorBox error={error} />
          <button type="submit" className="btn h-12 w-full" disabled={busy || !email || !password}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}

      {mode === "signup" && (
        <form onSubmit={(e) => (e.preventDefault(), startSignUp())} className="space-y-4">
          <EmailField value={email} onChange={setEmail} />
          <PasswordField value={password} onChange={setPassword} autoComplete="new-password" label="Choose a password" hint={PASSWORD_HINT} />
          <ErrorBox error={error} />
          <button type="submit" className="btn h-12 w-full" disabled={busy || !email || password.length < PASSWORD_MIN}>
            {busy ? "Sending code…" : "Create account"}
          </button>
          <p className="text-xs text-stone-500">We&apos;ll email you a 6-digit code once, to confirm the email is yours.</p>
        </form>
      )}

      {mode === "forgot" && (
        <form onSubmit={(e) => (e.preventDefault(), startReset())} className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Reset your password</h2>
            <p className="mt-1 text-sm text-stone-600">We&apos;ll email you a code if there&apos;s an account for this address.</p>
          </div>
          <EmailField value={email} onChange={setEmail} />
          <ErrorBox error={error} />
          <button type="submit" className="btn h-12 w-full" disabled={busy || !email}>
            {busy ? "Sending code…" : "Email me a code"}
          </button>
          <BackLink onClick={() => go("signin")} />
        </form>
      )}

      {codeStep && (
        <form onSubmit={(e) => (e.preventDefault(), mode === "verify" ? verifySignUp(code) : finishReset())} className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">{mode === "verify" ? "Confirm your email" : "Choose a new password"}</h2>
            <p className="mt-1 text-sm text-stone-600">
              Enter the code we sent to <span className="font-medium text-stone-900">{email}</span>. Check spam if you don&apos;t see it.
            </p>
          </div>
          <div>
            <label htmlFor="code" className="label">6-digit code</label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              autoFocus
              disabled={busy}
              className="field h-14 text-center font-mono text-2xl font-semibold tracking-[0.5em]"
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                if (v.length === 6 && mode === "verify") verifySignUp(v); // also covers paste
              }}
            />
            <p className="mt-1.5 text-xs text-stone-500" aria-live="polite">
              {secondsLeft > 0 ? `Expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}` : "Code expired."}
            </p>
          </div>
          {mode === "reset" && (
            <PasswordField value={password} onChange={setPassword} autoComplete="new-password" label="New password" hint={PASSWORD_HINT} />
          )}
          <ErrorBox error={error} />
          <button
            type="submit"
            className="btn h-12 w-full"
            disabled={busy || code.length !== 6 || (mode === "reset" && password.length < PASSWORD_MIN)}
          >
            {busy ? "Checking…" : mode === "verify" ? "Confirm email" : "Save password and sign in"}
          </button>
          <div className="flex items-center justify-between text-sm">
            <BackLink onClick={() => go(mode === "verify" ? "signup" : "forgot")} label={mode === "verify" ? "Change email" : "Back"} />
            {secondsLeft === 0 && (
              <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => go(mode === "verify" ? "signup" : "forgot")}>
                Get a new code
              </button>
            )}
          </div>
        </form>
      )}

      {(mode === "signin" || mode === "signup") && (
        <>
          <div className="flex items-center gap-3 text-xs text-stone-500">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <a href={google} className="btn-outline flex h-12 w-full items-center justify-center gap-3 border border-line font-semibold hover:bg-sand">
            <GoogleMark /> Continue with Google
          </a>
        </>
      )}
    </div>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="email" className="label">Email address</label>
      <input id="email" type="email" required autoComplete="email" autoFocus className="field" placeholder="you@example.com"
        value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function PasswordField({ value, onChange, autoComplete, label, hint }: {
  value: string; onChange: (v: string) => void; autoComplete: "current-password" | "new-password"; label: string; hint?: string;
}) {
  const [shown, setShown] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label htmlFor={autoComplete} className="label">{label}</label>
      <div className="relative">
        <input id={autoComplete} ref={ref} type={shown ? "text" : "password"} required autoComplete={autoComplete}
          minLength={autoComplete === "new-password" ? PASSWORD_MIN : undefined} maxLength={128}
          className="field pr-12" value={value} onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${autoComplete}-hint` : undefined} />
        <button type="button" onClick={() => { setShown((s) => !s); ref.current?.focus(); }}
          aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-stone-500 hover:text-ink">
          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {hint && <p id={`${autoComplete}-hint`} className="mt-1.5 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>;
}

function BackLink({ onClick, label = "Back to sign in" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="text-sm font-medium text-stone-500 underline-offset-4 hover:text-ink hover:underline">
      {label}
    </button>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
