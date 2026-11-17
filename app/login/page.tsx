"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { ChamberBackdrop } from "@/components/ui/ChamberBackdrop";
import { sendMagicLink, signInWithPassword, signOut, signUp, useAuth } from "@/lib/auth";

type Mode = "signin" | "signup" | "link";

function LoginForm() {
  const { state, update } = useGame();
  const { user, loading, configured } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [sync, setSync] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") === "link" ? "That sign-in link has expired or was already used. Please ask for a new one." : null);
  const [sent, setSent] = useState<string | null>(null);

  const next = state.onboarded && state.avatar ? "/hub" : "/onboarding";
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passOk = password.length >= 8;

  useEffect(() => setError(null), [mode]);

  const afterSignIn = () => {
    if (sync) update((s) => ({ ...s, consents: { ...s.consents, cloudSync: true } }));
    router.push(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOk) return setError("Please enter a valid email address.");
    if (mode !== "link" && !passOk) return setError("Passwords need at least 8 characters.");
    setBusy(true);
    setError(null);
    if (mode === "signin") {
      const r = await signInWithPassword(email.trim(), password);
      setBusy(false);
      if (r.error) return setError(r.error);
      afterSignIn();
    } else if (mode === "signup") {
      const r = await signUp(email.trim(), password, next);
      setBusy(false);
      if (r.error) return setError(r.error);
      if (sync) update((s) => ({ ...s, consents: { ...s.consents, cloudSync: true } }));
      if (r.needsConfirm) setSent(`We sent a confirmation link to ${email.trim()}. Open it to finish creating your account.`);
      else afterSignIn();
    } else {
      const r = await sendMagicLink(email.trim(), next);
      setBusy(false);
      if (r.error) return setError(r.error);
      setSent(`We sent a sign-in link to ${email.trim()}. Open it on this device to sign in.`);
    }
  };

  if (!configured) {
    return (
      <div className="pixel-panel space-y-3 p-5">
        <h1 className="title-outline font-pixel text-3xl">Accounts</h1>
        <p>Sign-in isn&apos;t switched on for this copy of Main Quest yet. You can still play everything: your progress is saved on this device.</p>
        <p className="text-sm text-muted">For whoever runs this site: add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example and the README) to turn on accounts and cloud saves.</p>
        <Link href={next} className="pixel-btn pixel-btn-primary w-full justify-center">
          Play without an account
        </Link>
      </div>
    );
  }

  if (loading) return <p className="text-center font-pixel">Checking...</p>;

  if (user) {
    return (
      <div className="pixel-panel space-y-4 p-5 text-center">
        <h1 className="title-outline font-pixel text-3xl">You&apos;re signed in</h1>
        <p>
          Signed in as <b className="break-all">{user.email}</b>.
        </p>
        <div className="grid gap-2">
          <Link href={next} className="pixel-btn pixel-btn-primary justify-center">
            Continue playing
          </Link>
          <Link href="/settings" className="pixel-btn justify-center">
            Account and cloud saves
          </Link>
          <button className="pixel-btn justify-center" onClick={() => signOut().then(() => router.refresh())}>
            Log out
          </button>
          {/* signed in already, but wants another account: log out and open the new-account form */}
          <button className="text-sm underline" onClick={() => signOut().then(() => setMode("signup"))}>
            Create a different account
          </button>
        </div>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="pixel-panel space-y-3 p-5 text-center" role="status">
        <p className="font-pixel text-4xl">✉</p>
        <h1 className="title-outline font-pixel text-3xl">Check your email</h1>
        <p>{sent}</p>
        <p className="text-sm text-muted">Nothing there? Check your spam folder, or wait a minute and try again.</p>
        <button className="pixel-btn justify-center" onClick={() => setSent(null)}>
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="pixel-panel p-5">
      <h1 className="title-outline font-pixel text-3xl">{mode === "signup" ? "Create an account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-muted">An account saves your progress to the cloud, so you can play on any device. It&apos;s optional.</p>

      <div className="mt-4 grid grid-cols-3 gap-1" role="tablist" aria-label="How to sign in">
        {(
          [
            ["signin", "Sign in"],
            ["signup", "New account"],
            ["link", "Email link"],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`min-h-[44px] border-4 border-black px-1 font-pixel text-xs sm:text-sm ${mode === m ? "bg-[#fcc838] text-black" : "bg-panel"}`}>
            {label}
          </button>
        ))}
      </div>

      <form className="mt-4 space-y-3" onSubmit={submit} noValidate>
        <label className="block">
          <span className="font-pixel">Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full border-4 border-line bg-panel px-3 py-3 text-base"
            placeholder="you@example.com"
            aria-invalid={!!email && !emailOk}
          />
        </label>
        {mode !== "link" && (
          <label className="block">
            <span className="font-pixel">Password</span>
            <span className="mt-1 flex">
              <input
                type={show ? "text" : "password"}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border-4 border-r-0 border-line bg-panel px-3 py-3 text-base"
                placeholder={mode === "signup" ? "At least 8 characters" : ""}
              />
              <button type="button" className="border-4 border-line bg-panel px-3 font-pixel text-xs" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
                {show ? "Hide" : "Show"}
              </button>
            </span>
            {mode === "signup" && <span className={`mt-1 block text-xs ${passOk ? "text-[#46ad55]" : "text-muted"}`}>{passOk ? "✓ Long enough" : "Use 8 or more characters."}</span>}
          </label>
        )}
        {mode !== "signin" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} className="mt-1 h-5 w-5" />
            <span>Save my game progress to the cloud. (Self-reported check-ins always stay on this device.)</span>
          </label>
        )}
        {error && (
          <p className="border-4 border-black bg-[#ffe0e0] p-2 text-sm text-black" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="pixel-btn pixel-btn-primary w-full justify-center py-3">
          {busy ? "One moment..." : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Email me a sign-in link"}
        </button>
      </form>

      <div className="mt-4 space-y-1 text-center text-sm">
        {mode === "signin" && (
          <p>
            Forgot your password?{" "}
            <button className="underline" onClick={() => setMode("link")}>
              Get an email link instead
            </button>
          </p>
        )}
        <p>
          <Link href={next} className="underline">
            Play without an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      {/* the Chamber's lounge, full of players, behind the sign-in card */}
      <ChamberBackdrop />
      <div className="relative z-10">
        <SiteHeader />
      </div>
      <main id="main" className="relative z-10 mx-auto flex max-w-md flex-col gap-4 px-4 py-6 sm:py-10">
        <p className="mx-auto w-fit border-4 border-black bg-[#fcc838] px-3 py-1 text-center font-pixel text-sm text-black shadow-[3px_3px_0_#000]">
          👥 Your squad is in the Chamber. Jump in!
        </p>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
        <p className="border-2 border-black bg-white/90 px-2 py-1 text-center text-xs text-black">
          We only use your email to sign you in. See <Link href="/support" className="underline">Support</Link> if you need help.
        </p>
      </main>
    </>
  );
}
