// Other players in a scene (a friend in your world): they glide to where the network says they are,
// show a name tag, and can have a speech bubble for a few seconds.

import { drawChar, type Dir, type Look } from "@/game/assets/chibi";
import type { Label, Remote } from "@/game/scenes/room";

export class RemoteCrowd {
  remotes = new Map<string, Remote>();
  bubbles = new Map<string, { text: string; until: number }>();
  private t = 0;

  set(r: { id: string; name: string; look: Look; x: number; y: number; dir: Dir }) {
    const cur = this.remotes.get(r.id);
    if (!cur) this.remotes.set(r.id, { ...r, tx: r.x, ty: r.y, walkT: 0, moving: false, seen: this.t });
    else Object.assign(cur, { name: r.name, look: r.look, tx: r.x, ty: r.y, dir: r.dir, seen: this.t });
  }
  remove(id: string) {
    this.remotes.delete(id);
  }
  say(id: string, text: string) {
    this.bubbles.set(id, { text, until: this.t + Math.min(9, 4 + text.length / 12) });
  }

  update(dt: number) {
    this.t += dt;
    for (const r of this.remotes.values()) {
      const dx = r.tx - r.x;
      const dy = r.ty - r.y;
      const d = Math.hypot(dx, dy);
      if (d > 120) (r.x = r.tx), (r.y = r.ty);
      else if (d > 0.5) {
        const step = Math.min(d, Math.max(70, d * 6) * dt);
        r.x += (dx / d) * step;
        r.y += (dy / d) * step;
      }
      r.moving = d > 1;
      r.walkT = r.moving ? r.walkT + dt : 0;
    }
  }

  labels(me: { id: string; name: string; x: number; y: number } | null): Label[] {
    const b = (id: string) => {
      const x = this.bubbles.get(id);
      return x && x.until > this.t ? x.text : null;
    };
    const out: Label[] = [];
    if (me?.name) out.push({ id: me.id, x: me.x, y: me.y - 26, name: me.name, bubble: b(me.id), me: true });
    for (const r of this.remotes.values()) out.push({ id: r.id, x: r.x, y: r.y - 26, name: r.name, bubble: b(r.id), me: false });
    return out;
  }

  /** Depth-sorted draw entries for the scene's list. */
  entries(c: CanvasRenderingContext2D, cx: number, cy: number, still: boolean): { y: number; draw: () => void }[] {
    return [...this.remotes.values()].map((o) => ({
      y: o.y,
      draw: () => drawChar(c, o.look, o.x - cx, o.y - cy, o.dir, o.moving && !still ? [1, 0, 2, 0][Math.floor(o.walkT * 8) % 4] : 0),
    }));
  }
}
