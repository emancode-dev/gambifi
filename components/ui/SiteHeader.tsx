"use client";

import Link from "next/link";
import { useState } from "react";
import { useGame } from "@/components/GameProvider";
import { signOut, useAuth } from "@/lib/auth";
import { Logo } from "@/components/ui/Logo";

/** Header for the landing and account pages: section links, play button, and log in / log out. */
export function SiteHeader({ sections = false }: { sections?: boolean }) {
  const { state, ready } = useGame();
  const { user, configured } = useAuth();
  const [open, setOpen] = useState(false);
  const playHref = ready && state.onboarded && state.avatar ? "/hub" : "/onboarding";
  const links = sections
    ? [
        ["#features", "Features"],
        ["#worlds", "Worlds"],
        ["#safety", "Safety"],
      ]
    : [];

  const authButton = !configured ? null : user ? (
    <button className="min-h-[40px] border-4 border-black bg-white px-3 font-pixel text-sm text-black" onClick={() => signOut()}>
      Log out
    </button>
  ) : (
    <Link href="/login" className="flex min-h-[40px] items-center border-4 border-black bg-white px-3 font-pixel text-sm text-black">
      Log in
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b-4 border-black bg-[#d82800] shadow-[0_4px_0_rgb(0_0_0/0.35)]" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2" aria-label="Main Quest, home">
          <Logo size={30} />
          <span className="title-outline whitespace-nowrap font-pixel text-lg max-[300px]:sr-only min-[400px]:text-xl sm:text-2xl">Main Quest</span>
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-1 font-pixel text-sm md:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="px-2 py-2 text-white underline-offset-4 hover:underline">
              {label}
            </a>
          ))}
          {user && <span className="max-w-[160px] truncate px-2 text-xs text-white/85" title={user.email ?? ""}>{user.email}</span>}
          {authButton}
          <Link href={playHref} className="ml-1 flex min-h-[40px] items-center border-4 border-black bg-[#fcc838] px-3 text-black">
            Play ▶
          </Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <Link href={playHref} className="flex min-h-[40px] items-center whitespace-nowrap border-4 border-black bg-[#fcc838] px-3 font-pixel text-sm text-black">
            Play ▶
          </Link>
          <button className="min-h-[40px] min-w-[44px] border-4 border-black bg-white font-pixel text-black" aria-expanded={open} aria-controls="site-menu" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Site" className="grid gap-1 border-t-4 border-black bg-[#b82000] px-4 py-3 font-pixel md:hidden">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="py-2 text-white">
              {label}
            </a>
          ))}
          <Link href="/support" className="py-2 text-white">
            Support
          </Link>
          {configured &&
            (user ? (
              <>
                <span className="truncate py-1 text-xs text-white/85">Signed in as {user.email}</span>
                <button className="border-4 border-black bg-white py-2 text-black" onClick={() => (signOut(), setOpen(false))}>
                  Log out
                </button>
              </>
            ) : (
              <Link href="/login" className="border-4 border-black bg-white py-2 text-center text-black">
                Log in or create an account
              </Link>
            ))}
        </nav>
      )}
    </header>
  );
}
