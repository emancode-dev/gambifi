"use client";

import { InstallAppButton } from "@/components/ui/InstallApp";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { PageShell } from "@/components/ui/TopBar";
import { SettingsForm } from "@/components/SettingsForm";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { deleteRemoteData } from "@/lib/supabase/sync";

export default function SettingsPage() {
  const { state, ready, update, reset, syncError } = useGame();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    sb?.auth.getUser().then(({ data }) => setUserEmail(data.user?.email ?? null));
  }, []);

  if (!ready) return null;

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "quest-within-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const deleteAll = async () => {
    const sb = getSupabase();
    if (sb) {
      const err = await deleteRemoteData(sb);
      if (err) {
        setMsg(`Could not delete cloud data: ${err}. Local data was not removed; please try again.`);
        return;
      }
      await sb.auth.signOut();
    }
    reset();
    router.push("/");
  };

  const signIn = async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setMsg(error ? error.message : "Check your email for a sign-in link.");
  };

  return (
    <PageShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title-outline font-pixel text-4xl">Settings</h1>
        <InstallAppButton className="pixel-btn pixel-btn-gold" />
      </div>

      <section className="pixel-panel mt-5 p-4">
        <h2 className="mb-3 font-pixel text-xl">Comfort & accessibility</h2>
        <SettingsForm />
        <Link href="/character" className="pixel-btn mt-4">
          Edit character
        </Link>
      </section>

      <section className="pixel-panel mt-5 space-y-3 p-4">
        <h2 className="font-pixel text-xl">Cloud sync (optional)</h2>
        {!supabaseConfigured ? (
          <p className="text-sm text-muted">Cloud sync isn&apos;t set up on this server. Your progress is saved on this device only.</p>
        ) : userEmail ? (
          <>
            <p className="text-sm">Signed in as {userEmail}.</p>
            <ToggleRow
              label="Sync progress to my account"
              desc="Saves your character, chosen worlds, quest progress and skills so you can continue on another device. Check-in answers are never synced in this version."
              checked={state.consents.cloudSync}
              onChange={(v) => update((s) => ({ ...s, consents: { ...s.consents, cloudSync: v } }))}
            />
            {syncError && <p className="text-sm text-accent">{syncError}</p>}
            <button className="pixel-btn" onClick={() => getSupabase()?.auth.signOut().then(() => setUserEmail(null))}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <p className="text-sm">Sign in with a one-time email link to keep progress across devices. You can keep playing without an account.</p>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="email">
                Email
              </label>
              <input id="email" type="email" autoComplete="email" className="min-w-0 flex-1 border-4 border-line bg-panel px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              <button className="pixel-btn" disabled={!email.includes("@")} onClick={signIn}>
                Send link
              </button>
            </div>
          </>
        )}
      </section>

      <section className="pixel-panel mt-5 space-y-3 p-4">
        <h2 className="font-pixel text-xl">Your data</h2>
        <p className="text-sm">
          Main Quest stores only what the game needs: your character, chosen worlds, progress, skills, plans, and optional
          check-ins. Reflections are choices from a list, no free text is collected. Nothing is sold or used for ads.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="pixel-btn" onClick={exportData}>
            Download my data
          </button>
          {state.checkIns.length > 0 && (
            <button className="pixel-btn" onClick={() => update((s) => ({ ...s, checkIns: [] }))}>
              Delete check-ins
            </button>
          )}
          {!confirmDelete ? (
            <button className="pixel-btn" onClick={() => setConfirmDelete(true)}>
              Delete everything…
            </button>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm">This removes all progress on this device{userEmail ? " and in your cloud account" : ""}. It can&apos;t be undone.</span>
              <button className="pixel-btn pixel-btn-primary" onClick={deleteAll}>
                Yes, delete
              </button>
              <button className="pixel-btn" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </span>
          )}
        </div>
        {msg && (
          <p className="text-sm" aria-live="polite">
            {msg}
          </p>
        )}
      </section>
    </PageShell>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-bold">{label}</p>
        <p className="text-sm text-muted">{desc}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="chip min-w-20 font-pixel">
        {checked ? "On" : "Off"}
      </button>
    </div>
  );
}
