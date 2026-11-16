"use client";

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { SceneBackdrop, type Backdrop } from "@/components/ui/SceneBackdrop";
import { useState } from "react";
import { useGame } from "@/components/GameProvider";
import { signOut, useAuth } from "@/lib/auth";
import { useSocial } from "@/components/social/SocialProvider";

const LINKS = [
  { href: "/hub", label: "Map" },
  { href: "/shop", label: "Shop" },
  { href: "/chamber", label: "Chamber" },
  { href: "/toolkit", label: "Skills" },
  { href: "/journey", label: "Journey" },
  { href: "/settings", label: "Settings" },
];

export function TopBar() {
  const { state } = useGame();
  const { user, configured } = useAuth();
  const [open, setOpen] = useState(false);
  const social = useSocial();
  const gems = (
    <span className="border-4 border-black bg-[#fcbc3c] px-2 py-1 font-pixel text-sm text-black" aria-label={`${state.rewards.crystals} gems`} title="gems">
      ◆ {state.rewards.crystals}
    </span>
  );
  return (
    <header className="border-b-4 border-black bg-[#d82800] shadow-[0_4px_0_rgb(0_0_0/0.35)]" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="flex items-center gap-2" aria-label="Main Quest, home">
          <Logo size={28} />
          <span className="title-outline font-pixel text-xl sm:text-2xl">Main Quest</span>
        </Link>
        <nav aria-label="Main" className="hidden flex-wrap items-center gap-1 font-pixel text-sm lg:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="px-2 py-2 text-white underline-offset-4 hover:underline">
              {l.label}
            </Link>
          ))}
          <button className="px-2 py-2 text-white underline-offset-4 hover:underline" onClick={() => social.openFriends()}>
            Friends
          </button>
          <Link href="/support" className="ml-1 border-4 border-black bg-white px-2 py-1 text-black">
            Support
          </Link>
          {configured &&
            (user ? (
              <button className="ml-1 border-4 border-black bg-white px-2 py-1 text-black" onClick={() => signOut()} title={user.email ?? ""}>
                Log out
              </button>
            ) : (
              <Link href="/login" className="ml-1 border-4 border-black bg-white px-2 py-1 text-black">
                Log in
              </Link>
            ))}
          <span className="ml-2">{gems}</span>
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          {gems}
          <button className="min-h-[40px] min-w-[44px] border-4 border-black bg-white font-pixel text-black" aria-expanded={open} aria-controls="main-menu" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <nav id="main-menu" aria-label="Main" className="grid grid-cols-2 gap-1 border-t-4 border-black bg-[#b82000] px-4 py-3 font-pixel lg:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="py-2 text-white" onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <button className="py-2 text-left text-white" onClick={() => (social.openFriends(), setOpen(false))}>
            Friends
          </button>
          <Link href="/support" className="py-2 text-white">
            Support
          </Link>
          {configured &&
            (user ? (
              <button className="col-span-2 border-4 border-black bg-white py-2 text-black" onClick={() => (signOut(), setOpen(false))}>
                Log out ({user.email})
              </button>
            ) : (
              <Link href="/login" className="col-span-2 border-4 border-black bg-white py-2 text-center text-black">
                Log in
              </Link>
            ))}
        </nav>
      )}
    </header>
  );
}

/**
 * A page in the game's own world: live game scenery behind (the village by default, or the shop, the
 * library or the lounge), and the page itself on a wooden-framed parchment board.
 */
export function PageShell({ children, wide = false, backdrop = "village", board = true }: { children: React.ReactNode; wide?: boolean; backdrop?: Backdrop; board?: boolean }) {
  return (
    <>
      <SceneBackdrop kind={backdrop} />
      <div className="relative z-10">
        <TopBar />
      </div>
      <main id="main" className={`relative z-10 mx-auto px-3 py-6 sm:px-4 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        {board ? <div className="game-board">{children}</div> : children}
      </main>
    </>
  );
}
