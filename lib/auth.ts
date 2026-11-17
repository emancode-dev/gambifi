"use client";

// Sign-in state for the whole app (Supabase Auth). Works in local-only mode too: when Supabase isn't
// configured, `configured` is false and the game simply keeps progress on this device.

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      setLoading(false);
    });
    const { data } = sb.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  return { user, loading, configured: supabaseConfigured };
}

const redirect = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

/** Friendlier words for Supabase's error messages. */
function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "That email and password don't match. Check them, or use an email link instead.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. We sent you a link when you signed up.";
  if (m.includes("already registered") || m.includes("already been registered")) return "There's already an account with that email. Try signing in.";
  if (m.includes("password should be")) return "Please use a password with at least 8 characters.";
  if (m.includes("email rate limit")) return "We've sent too many emails in the last hour. Please try again a bit later.";
  if (m.includes("rate limit")) return "Too many tries in a row. Please wait a minute and try again.";
  // Supabase's built-in mailer only sends to the project team until the site sets up its own email (SMTP)
  if (m.includes("not authorized") || m.includes("sending confirmation") || m.includes("sending magic link") || m.includes("error sending"))
    return "We couldn't send the email to that address right now. Please try again later, or play without an account for now.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "New accounts can't be made right now. You can still play without one.";
  return msg;
}

export async function signInWithPassword(email: string, password: string) {
  const sb = getSupabase();
  if (!sb) return { error: "Sign-in isn't available here." };
  const { error } = await sb.auth.signInWithPassword({ email, password });
  return { error: error ? friendly(error.message) : null };
}

export async function signUp(email: string, password: string, next = "/hub") {
  const sb = getSupabase();
  if (!sb) return { error: "Sign-in isn't available here.", needsConfirm: false };
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect(next) } });
  return { error: error ? friendly(error.message) : null, needsConfirm: !error && !data.session };
}

export async function sendMagicLink(email: string, next = "/hub") {
  const sb = getSupabase();
  if (!sb) return { error: "Sign-in isn't available here." };
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect(next) } });
  return { error: error ? friendly(error.message) : null };
}

export async function signOut() {
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}
