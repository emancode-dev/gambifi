# Main Quest

A pixel-art adventure for practising emotional-wellness skills, built from the *Main Quest GDD v1.0*.
**Not** a diagnostic tool, medical device, or substitute for professional care.

This is the **prototype / first build** the GDD recommends:

- Landing page with clear positioning and a safety notice.
- Experience selection (multi-select, "not sure", "something else", skip). No diagnostic labels; the results page suggests one manageable starting world, which the player can change.
- Character creator with our own layered pixel hero (paper-doll style), plus comfort settings. Boots, armour, dyes, capes and hats from the shop show on the hero.
- World map hub with all ten worlds. Worlds 1 to 3 are playable; worlds 4 to 10 show "Coming soon" (`playable` in `content/pathways.ts`) while their quests are rebuilt.
- **Three playable worlds, five quests each** (`QUESTS_PER_WORLD` in `content/catalogue.ts`). Worlds unlock in order (plus the one chosen at onboarding). Every world has its own way to travel between its quests: the village road, market streets, castle grounds, frozen ice lakes, islands by raft, a hedge maze, jungle walkways, torch-lit caves, lava bridges, and flower bridges between garden islands (`game/scenes/layouts.ts`). Art is the CC0 Ninja Adventure pack, recoloured per world, with weather and lighting.
- **Story quests (full screen on any device), each a different kind of adventure:** a repair, cooking at a kitchen table, a jigsaw, a hidden-object crate, looking after a pet, healing a friend, spotting whose story doesn't fit, a friendly sword fight in the room, chasing a thief, and a dark room you light with a torch. No two quests in a world play the same way (`npm run validate` checks this). Worlds 1 to 3 are hand-written in `content/scenarios/`. Optional ⏱ timer mode.
- **Action:** 8 hearts; a different set of creatures in each world. The hero visibly holds and swings the sword, draws the bow or raises the staff (Space/F to attack, Q to switch, H for a potion). Running out of hearts means fainting and restarting at the world entrance, quests, gems and gear are never lost.
- **Toolkit Shop:** a live preview of your hero that turns and walks; pick anything to try it on before buying. Boots, armour, weapons, spells, boats, potions, and style items (dyes, hair tints, capes, hats) you can wear or take off.
- **Play with friends:** switch on "Open to friends" (👥 Friends), see who's online, send and accept friend requests, invite a friend to a world, see each other walk and chat, and follow each other into houses: the player who goes in first leads, and the friend's moves, sword swings and puzzle answers count too.
- **Discussion Chamber** (`/chamber`): a room, not a chat box. Players walk around a Lounge, Victory Hall and Tips Corner as their heroes, with speech bubbles; friends get a private room. Rules screen, contact-detail and word filter, rate limit, report (auto-hide after 3 reports) and block. Needs human moderation before any public launch.
- Safety: an always-visible **Pause / Skip / Exit** bar, Esc to pause (it never intercepts navigation), and a "This is feeling like too much" stop that offers grounding and support links.
- Non-punitive progression: skipping opens the next quest, nothing is ever subtracted, and replays are for practice.
- Toolkit (Skill Cards, saved plans, goals) and Journey (practice summary plus *opt-in* self-reported check-ins shown as raw trends, not scores).
- Controls and accessibility: keyboard (A/D or arrows, W/Space jump, E act, Esc pause); on touch screens, a Shadow-Fight-style thumbstick (drag on the left half) plus round Jump/Action buttons. Houses and Objects lists let you play everything without walking. Reduced motion, high contrast, and text scaling are supported.
- Data: local-first (`localStorage`). Optional Supabase magic-link sign-in and opt-in cloud sync. Export as JSON. Delete everything, both local and cloud.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

The app runs fully without Supabase. Progress stays in the browser.

## Optional: Supabase

1. Create a Supabase project. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The service-role key is **not** needed.
2. Apply `supabase/migrations/20261114000000_init.sql`. This enables RLS on every table, gives content tables read-only access, and limits player tables to `auth.uid() = user_id`.
3. Run `npm run seed:generate` to regenerate `supabase/seed.sql` from `content/`, then run the seed.
4. In Supabase Auth, add redirect URLs: `http://localhost:3000/auth/callback`, your Vercel preview pattern, and the production domain.
5. For the Chamber and friends, also apply `20261115000000_chamber.sql`, `20261116000000_social.sql`, `20261117000000_party_leader_fix.sql` and `20261118000000_arena.sql` (the Training Arena's duels). The second adds public profiles (name, look, "open to friends" only), friendships, blocks, reports, parties and invites, all behind RLS, plus Realtime Authorization policies so party and private-room channels can only be joined by their members. Live rooms use private Realtime channels (`config: { private: true }`).

Check-ins are **never synced** in this build. The `check_ins` table and the `purge_old_check_ins()` retention helper are ready for Release 1.2, after consent wording and a retention policy are agreed. Deleting the auth user itself needs a trusted server task, which isn't implemented yet. "Delete everything" removes all of the player's rows and signs them out.

## Deploy to Vercel

Import the repo, choose the Next.js preset, and add the two `NEXT_PUBLIC_SUPABASE_*` variables if you're using cloud sync. Then update the Supabase redirect URLs.

## Project layout

```
app/                  routes: onboarding, character, hub, world/[worldId], quest/[questId], toolkit, journey, settings, support, auth/callback
components/game/      GameStage (canvas + touch controls), VillageGame, HouseGame, PauseMenu
game/engine/types.ts  quest engine schema (steps, intensity gating)
game/assets/          paperdoll.ts (our hero), chibi.ts (canvas side), sprites.ts (villagers)
game/render/          tiles.ts (terrain + buildings), actors.ts, props.ts (story machines), interior.ts, icons.ts
content/              pathways, quest catalogue, scenarios/ (hand-written stories), chamber.ts (Chamber rooms), rooms/ (legacy + generator)
public/art/           sprites from the Ninja Adventure pack (CC0), copied by scripts/copy-art.mts
lib/                  local state, Supabase clients + sync, social.ts (friends), room-net.ts (live rooms)
supabase/             migration + generated seed
```

## Adding a world

Write `content/scenarios/<pathwayId>.ts` as five `RoomDef` stories, each built around a different activity, (see `scenarios/social_interaction.ts`): props, items, steps, a finale and its key. Register it in `WRITTEN` in `content/quests/index.ts`, then run `npm run validate`, which checks every quest can be finished at every intensity, everything is reachable, and nothing overlaps.

To refresh the art from the pack, unzip it into `assets-src/ninja/` and run `npm run art`.

## Before any public release (from the GDD)

- Have a clinical advisory reviewer approve all quest wording, intensity, and safety behaviour. Everything in `content/` is a **draft**.
- Build a professionally verified, region-aware crisis directory. The Support page currently gives generic guidance only.
- Get a jurisdiction-specific privacy/legal review. Don't claim compliance until it's done.
- Run RLS tests with two users, plus an accessibility audit (screen readers, keyboard, contrast).

## Credits

Art: the Ninja Adventure Asset Pack by Pixel-boy and AAA (CC0), recoloured and combined with our own hero, machines and icons. Sound effects and music are adapted from Pixel Quest by StarKnightt (MIT). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), which also lists the reviewed repositories whose licences did not allow reuse.
