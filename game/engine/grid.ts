// Tile grid helpers shared by the village and the house rooms: collision and click-to-walk pathfinding.

export const T = 16;

export class Grid {
  solid: Uint8Array;
  constructor(public cols: number, public rows: number) {
    this.solid = new Uint8Array(cols * rows);
  }
  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }
  isSolid(x: number, y: number) {
    return !this.inside(x, y) || this.solid[y * this.cols + x] === 1;
  }
  set(x: number, y: number, v = true) {
    if (this.inside(x, y)) this.solid[y * this.cols + x] = v ? 1 : 0;
  }
  fill(x: number, y: number, w: number, h: number, v = true) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v);
  }

  /** Does a box (in pixels) overlap any solid tile? */
  boxHits(x: number, y: number, w: number, h: number) {
    const x0 = Math.floor(x / T);
    const y0 = Math.floor(y / T);
    const x1 = Math.floor((x + w - 0.01) / T);
    const y1 = Math.floor((y + h - 0.01) / T);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (this.isSolid(i, j)) return true;
    return false;
  }

  /** Move a feet-box with wall sliding. Returns the new position. */
  move(px: number, py: number, dx: number, dy: number, hw = 5, hh = 4) {
    let x = px + dx;
    if (this.boxHits(x - hw, py - hh, hw * 2, hh + 1)) x = px;
    let y = py + dy;
    if (this.boxHits(x - hw, y - hh, hw * 2, hh + 1)) y = py;
    return { x, y };
  }

  /** Breadth-first path from tile a to the nearest of the goal tiles. Returns tile centres (excluding start). */
  path(ax: number, ay: number, goals: [number, number][]): [number, number][] | null {
    const goalSet = new Set(goals.filter(([x, y]) => !this.isSolid(x, y)).map(([x, y]) => y * this.cols + x));
    if (!goalSet.size) return null;
    const start = ay * this.cols + ax;
    if (goalSet.has(start)) return [];
    const prev = new Int32Array(this.cols * this.rows).fill(-1);
    prev[start] = start;
    const q = [start];
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi];
      if (goalSet.has(cur)) {
        const out: [number, number][] = [];
        for (let n = cur; n !== start; n = prev[n]) out.push([(n % this.cols) * T + T / 2, Math.floor(n / this.cols) * T + T / 2 + 4]);
        return out.reverse();
      }
      const cx = cur % this.cols;
      const cy = Math.floor(cur / this.cols);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this.isSolid(nx, ny)) continue;
        const ni = ny * this.cols + nx;
        if (prev[ni] !== -1) continue;
        prev[ni] = cur;
        q.push(ni);
      }
    }
    return null;
  }
}

/** Walks a character along a list of waypoints. */
export class Walker {
  waypoints: [number, number][] = [];
  onArrive: (() => void) | null = null;
  set(path: [number, number][], onArrive: (() => void) | null) {
    this.waypoints = path;
    this.onArrive = onArrive;
    if (!path.length && onArrive) {
      this.onArrive = null;
      onArrive();
    }
  }
  cancel() {
    this.waypoints = [];
    this.onArrive = null;
  }
  /** Direction toward the next waypoint (or null when idle). */
  steer(x: number, y: number): { x: number; y: number } | null {
    while (this.waypoints.length) {
      const [wx, wy] = this.waypoints[0];
      const dx = wx - x;
      const dy = wy - y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        this.waypoints.shift();
        if (!this.waypoints.length) {
          const cb = this.onArrive;
          this.onArrive = null;
          cb?.();
          return null;
        }
        continue;
      }
      return { x: dx / d, y: dy / d };
    }
    return null;
  }
}

export function facingFrom(dx: number, dy: number, prev: "down" | "up" | "left" | "right") {
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return prev;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
