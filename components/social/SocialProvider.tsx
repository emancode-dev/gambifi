"use client";

// Keeps the social side of the game alive on every page: your public profile, who's online (when you're
// open to friends), and play invites from friends, which pop up as a little card wherever you are.

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGame } from "@/components/GameProvider";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { DEFAULT_LOOK, type Look } from "@/game/assets/paperdoll";
import { PATHWAYS } from "@/content/pathways";
import { effectiveLook } from "@/lib/state";
import { FriendsPanel } from "@/components/social/FriendsPanel";
import { getSupabase } from "@/lib/supabase/client";
import { answerInvite, shareLook, useInvites, useMyProfile, useOnline, useProfiles, type OnlinePlayer, type PublicProfile } from "@/lib/social";

interface Social {
  enabled: boolean;
  userId: string | null;
  profile: PublicProfile | null;
  profileLoading: boolean;
  saveProfile: ReturnType<typeof useMyProfile>["save"];
  online: OnlinePlayer[];
  friendsOpen: boolean;
  openFriends: (open?: boolean) => void;
}

const Ctx = createContext<Social | null>(null);

export function useSocial() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSocial outside SocialProvider");
  return v;
}

/** The world a page is about, for "Sam is in Market Town". */
function worldFromPath(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("/arena")) return "arena";
  const m = path.match(/^\/(world|quest)\/([a-z_]+)/);
  return m ? m[2] : null;
}

export function SocialProvider({ children }: { children: React.ReactNode }) {
  const { state } = useGame();
  const { user, profile, loading, save } = useMyProfile();
  const path = usePathname();
  const [friendsOpen, setFriendsOpen] = useState(false);
  const world = worldFromPath(path);
  const look: Look = state.avatar ? effectiveLook(state) : DEFAULT_LOOK;

  const share: OnlinePlayer | null = useMemo(
    () => (user && profile?.open_to_friends ? { user_id: user.id, name: profile.display_name, look: shareLook(look), world } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id, profile?.open_to_friends, profile?.display_name, world, JSON.stringify(look)],
  );
  const online = useOnline(share);

  const value: Social = {
    enabled: !!user,
    userId: user?.id ?? null,
    profile,
    profileLoading: loading,
    saveProfile: save,
    online,
    friendsOpen,
    openFriends: (o = true) => setFriendsOpen(o),
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <FriendsPanel />
      {user && <InviteCards />}
    </Ctx.Provider>
  );
}

/** Play invites from friends, shown as a card in the corner of any page. */
function InviteCards() {
  const { invites, reload } = useInvites();
  const router = useRouter();
  const people = useProfiles(invites.map((i) => i.from_user));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [worlds, setWorlds] = useState<Record<string, string>>({});

  useEffect(() => {
    // the party row tells us which world they picked
    let alive = true;
    (async () => {
      const sb = getSupabase();
      if (!sb || !invites.length) return;
      const { data } = await sb.from("parties").select("id, world").in("id", invites.map((i) => i.party_id));
      if (alive) setWorlds(Object.fromEntries(((data as { id: string; world: string }[]) ?? []).map((p) => [p.id, p.world])));
    })();
    return () => {
      alive = false;
    };
  }, [invites]);

  const inv = invites[0];
  if (!inv) return null;
  const from = people[inv.from_user];
  const worldName = PATHWAYS.find((p) => p.id === worlds[inv.party_id])?.world ?? "a world";

  const answer = async (yes: boolean) => {
    setBusy(inv.id);
    setError(null);
    const r = await answerInvite(inv, yes);
    setBusy(null);
    if (r.error) return setError(r.error);
    await reload();
    if (yes && r.world) router.push(`/world/${r.world}?party=${inv.party_id}`);
  };

  return (
    <div className="fixed bottom-3 right-3 z-[70] w-[min(92vw,340px)] border-4 border-black bg-[#fcf0c8] p-3 text-black shadow-[5px_5px_0_#000]" role="alertdialog" aria-label="Play invite" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center gap-2">
        {from && <PixelSprite look={{ ...DEFAULT_LOOK, ...from.look }} size={48} />}
        <p className="text-sm">
          <b>{from?.display_name ?? "A friend"}</b> invited you to play in <b>{worldName}</b>!
        </p>
      </div>
      {error && <p className="mt-1 text-xs text-[#a8105c]">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button className="pixel-btn pixel-btn-primary min-h-[40px] flex-1 justify-center py-1" disabled={!!busy} onClick={() => answer(true)}>
          Join ▶
        </button>
        <button className="pixel-btn min-h-[40px] flex-1 justify-center py-1" disabled={!!busy} onClick={() => answer(false)}>
          Not now
        </button>
      </div>
    </div>
  );
}
