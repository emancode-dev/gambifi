"use client";

// The Friends panel: set up how others see you, find players who are open to friends, send and answer
// friend requests, invite a friend to play, open a private room, and block or report anyone.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Overlay } from "@/components/game/Overlay";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { useGame } from "@/components/GameProvider";
import { useSocial } from "@/components/social/SocialProvider";
import { DEFAULT_LOOK, type Look } from "@/game/assets/paperdoll";
import { PATHWAYS } from "@/content/pathways";
import { effectiveLook } from "@/lib/state";
import { supabaseConfigured } from "@/lib/supabase/client";
import { inviteToPlay, shareLook, useFriends, type PublicProfile } from "@/lib/social";

type Tab = "online" | "friends" | "requests";
const PLAYABLE = PATHWAYS.filter((p) => p.playable);
const worldName = (id: string | null) => (id === "arena" ? "the Training Arena" : PATHWAYS.find((p) => p.id === id)?.world ?? null);

export function FriendsPanel() {
  const social = useSocial();
  if (!social.friendsOpen) return null;
  return (
    <Overlay title="Friends" onClose={() => social.openFriends(false)} wide>
      {!supabaseConfigured ? (
        <p>Friends need accounts, which aren&apos;t switched on for this copy of Main Quest yet. You can still play everything on your own.</p>
      ) : !social.enabled ? (
        <div className="space-y-3">
          <p>Log in to play with friends, see who&apos;s online, and chat in a private room.</p>
          <Link href="/login" className="pixel-btn pixel-btn-primary" onClick={() => social.openFriends(false)}>
            Log in or create an account
          </Link>
        </div>
      ) : social.profileLoading ? (
        <p className="font-pixel">Loading...</p>
      ) : !social.profile ? (
        <ProfileForm first />
      ) : (
        <Panel />
      )}
    </Overlay>
  );
}

function ProfileForm({ first = false, onDone }: { first?: boolean; onDone?: () => void }) {
  const { state } = useGame();
  const social = useSocial();
  const [name, setName] = useState(social.profile?.display_name ?? "");
  const [open, setOpen] = useState(social.profile?.open_to_friends ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const look = state.avatar ? effectiveLook(state) : DEFAULT_LOOK;

  const save = async () => {
    setBusy(true);
    const err = await social.saveProfile({ display_name: name, look: shareLook(look), open_to_friends: open });
    setBusy(false);
    if (err) setError(err);
    else onDone?.();
  };

  return (
    <div className="space-y-3">
      {first && <p>Pick a name other players will see. Use a nickname, not your real name.</p>}
      <div className="flex items-center gap-3">
        <PixelSprite look={look} size={64} />
        <label className="block flex-1">
          <span className="font-pixel">Display name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} className="mt-1 w-full border-4 border-line bg-panel px-3 py-2 text-base" placeholder="e.g. Star Fox" autoFocus />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="mt-1 h-5 w-5" />
        <span>
          <b>Open to friends.</b> Other signed-in players can see your name, your hero and which world you&apos;re in, and can send you a friend request. Switch it off any time to disappear from the list.
        </span>
      </label>
      <p className="text-xs text-muted">We never share your email, your progress, or anything you told us about how you feel.</p>
      {error && <p className="border-4 border-black bg-[#ffe0e0] p-2 text-sm text-black" role="alert">{error}</p>}
      <button className="pixel-btn pixel-btn-primary w-full justify-center" onClick={save} disabled={busy}>
        {busy ? "Saving..." : first ? "Save and find friends" : "Save"}
      </button>
    </div>
  );
}

function Panel() {
  const social = useSocial();
  const f = useFriends();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("online");
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; name: string } | null>(null);
  const [inviting, setInviting] = useState<{ id: string; name: string } | null>(null);
  const me = social.profile!;
  const onlineIds = new Set(social.online.map((o) => o.user_id));
  const visibleOnline = social.online.filter((o) => o.user_id !== social.userId && !f.hidden.includes(o.user_id));

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(id);
  }, [note]);

  const run = async (p: Promise<string | null>, ok: string) => setNote((await p) ?? ok);

  const invite = async (friendId: string, world: string) => {
    setInviting(null);
    const r = await inviteToPlay(friendId, world);
    if (r.error) return setNote(r.error);
    social.openFriends(false);
    router.push(`/world/${world}?party=${r.party}`);
  };

  if (editing) return <ProfileForm onDone={() => setEditing(false)} />;

  const person = (id: string, p?: { display_name?: string; name?: string; look?: Partial<Look> }) => ({
    name: p?.display_name ?? p?.name ?? "Player",
    look: { ...DEFAULT_LOOK, ...(p?.look ?? {}) } as Look,
    id,
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-line pb-2">
        <p className="text-sm">
          You are <b>{me.display_name}</b> · {me.open_to_friends ? "🟢 open to friends" : "⚪ hidden from the list"}
        </p>
        <button className="pixel-btn min-h-[36px] py-1 text-sm" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1" role="tablist" aria-label="Friends">
        {(
          [
            ["online", `Online (${visibleOnline.length})`],
            ["friends", `Friends (${f.friends.length})`],
            ["requests", `Requests${f.incoming.length ? ` (${f.incoming.length})` : ""}`],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-[44px] border-4 border-black px-1 font-pixel text-xs sm:text-sm ${tab === t ? "bg-[#fcc838] text-black" : "bg-panel"}`}>
            {label}
          </button>
        ))}
      </div>

      {note && <p className="mt-2 border-4 border-black bg-white p-2 text-sm text-black" aria-live="polite">{note}</p>}

      <ul className="mt-3 grid gap-2">
        {tab === "online" &&
          (visibleOnline.length === 0 ? (
            <li className="text-sm">Nobody else is open to friends right now. Check back later!</li>
          ) : (
            visibleOnline.map((o) => {
              const rel = f.relation(o.user_id);
              const p = person(o.user_id, o);
              return (
                <Row key={o.user_id} who={p} sub={worldName(o.world) ? `in ${worldName(o.world)}` : "on the map"} online onMore={() => setMenu(p)}>
                  {rel === "none" && <button className="pixel-btn pixel-btn-gold min-h-[36px] py-1 text-sm" onClick={() => run(f.request(o.user_id), `Friend request sent to ${p.name}.`)}>Add friend</button>}
                  {rel === "outgoing" && <span className="text-xs">Request sent</span>}
                  {rel === "incoming" && <span className="text-xs">Wants to be friends (see Requests)</span>}
                  {rel === "friend" && <span className="text-xs">Friend ✓</span>}
                </Row>
              );
            })
          ))}

        {tab === "friends" &&
          (f.friends.length === 0 ? (
            <li className="text-sm">No friends yet. Find someone in the Online tab and say hello!</li>
          ) : (
            f.friends.map(({ row, other }) => {
              const p = person(other, f.people[other]);
              const live = social.online.find((o) => o.user_id === other);
              return (
                <Row key={row.id} who={p} sub={live ? (worldName(live.world) ? `in ${worldName(live.world)}` : "online") : "offline"} online={onlineIds.has(other)} onMore={() => setMenu(p)}>
                  <button className="pixel-btn pixel-btn-primary min-h-[36px] py-1 text-sm" onClick={() => setInviting(p)}>Invite to play</button>
                  <Link className="pixel-btn min-h-[36px] py-1 text-sm" href={`/chamber?with=${other}`} onClick={() => social.openFriends(false)}>Private room</Link>
                  <Link className="pixel-btn min-h-[36px] py-1 text-sm" href={`/arena?host=${other}`} onClick={() => social.openFriends(false)}>⚔ Train together</Link>
                </Row>
              );
            })
          ))}

        {tab === "requests" && (
          <>
            {f.incoming.length === 0 && f.outgoing.length === 0 && <li className="text-sm">No requests right now.</li>}
            {f.incoming.map((r) => {
              const p = person(r.requester, f.people[r.requester]);
              return (
                <Row key={r.id} who={p} sub="wants to be friends" onMore={() => setMenu(p)}>
                  <button className="pixel-btn pixel-btn-primary min-h-[36px] py-1 text-sm" onClick={() => run(f.accept(r.id), `You and ${p.name} are friends now!`)}>Accept</button>
                  <button className="pixel-btn min-h-[36px] py-1 text-sm" onClick={() => run(f.remove(r.id), "Request declined. They won't be told.")}>Decline</button>
                </Row>
              );
            })}
            {f.outgoing.map((r) => {
              const p = person(r.addressee, f.people[r.addressee]);
              return (
                <Row key={r.id} who={p} sub="request sent">
                  <button className="pixel-btn min-h-[36px] py-1 text-sm" onClick={() => run(f.remove(r.id), "Request cancelled.")}>Cancel</button>
                </Row>
              );
            })}
          </>
        )}
      </ul>

      {inviting && (
        <div className="mt-3 border-4 border-black bg-[#fff8e0] p-3 text-black">
          <p className="font-bold">Invite {inviting.name} to which world?</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {PLAYABLE.map((w) => (
              <button key={w.id} className="pixel-btn justify-center text-sm" onClick={() => invite(inviting.id, w.id)}>
                {w.world}
              </button>
            ))}
          </div>
          <button className="mt-2 text-sm underline" onClick={() => setInviting(null)}>
            Cancel
          </button>
        </div>
      )}

      {menu && <SafetyMenu who={menu} rel={f.relation(menu.id)} friendRow={f.friends.find((x) => x.other === menu.id)?.row.id} onClose={() => setMenu(null)} f={f} setNote={setNote} />}

      <p className="mt-4 text-xs text-muted">Be kind. Never share contact details, addresses or where you go to school. If anyone makes you uncomfortable, block and report them: it only takes a tap.</p>
    </div>
  );
}

function Row({ who, sub, online = false, onMore, children }: { who: { name: string; look: Look }; sub: string; online?: boolean; onMore?: () => void; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-2 border-4 border-black bg-white p-2 text-black">
      <PixelSprite look={who.look} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">
          {online && <span className="mr-1 text-[#46ad55]" aria-label="online">●</span>}
          {who.name}
        </span>
        <span className="block text-xs">{sub}</span>
      </span>
      <span className="flex flex-wrap items-center gap-1">{children}</span>
      {onMore && (
        <button className="min-h-[36px] min-w-[36px] border-4 border-black bg-[#eee2c4] font-pixel" onClick={onMore} aria-label={`More options for ${who.name}`}>
          ⋯
        </button>
      )}
    </li>
  );
}

function SafetyMenu({ who, rel, friendRow, onClose, f, setNote }: { who: { id: string; name: string }; rel: string; friendRow?: string; onClose: () => void; f: ReturnType<typeof useFriends>; setNote: (s: string) => void }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("Unkind words");
  const reasons = ["Unkind words", "Asked for personal details", "Made me feel unsafe", "Spam", "Something else"];
  const done = (msg: string) => (setNote(msg), onClose());

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={`Options for ${who.name}`}>
      <div className="pixel-panel w-full max-w-sm space-y-2 p-4">
        <p className="font-pixel text-lg">{who.name}</p>
        {!reporting ? (
          <>
            {rel === "friend" && friendRow && (
              <button className="pixel-btn w-full justify-center" onClick={async () => done((await f.remove(friendRow)) ?? `You're no longer friends with ${who.name}.`)}>
                Unfriend
              </button>
            )}
            <button className="pixel-btn w-full justify-center" onClick={() => setReporting(true)}>
              🚩 Report
            </button>
            <button className="pixel-btn w-full justify-center" onClick={async () => done((await f.block(who.id)) ?? `${who.name} is blocked. You won't see each other any more.`)}>
              ⛔ Block
            </button>
            <button className="w-full text-sm underline" onClick={onClose}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <p className="text-sm">What happened? A moderator will look at it. {who.name} won&apos;t know who reported them.</p>
            {reasons.map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm">
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /> {r}
              </label>
            ))}
            <button className="pixel-btn pixel-btn-primary w-full justify-center" onClick={async () => done((await f.report(who.id, "profile", reason)) ?? "Thank you. Your report was sent. You can also block them.")}>
              Send report
            </button>
            <button className="w-full text-sm underline" onClick={() => setReporting(false)}>
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export type { PublicProfile };
