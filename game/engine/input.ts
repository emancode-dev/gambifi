// Unified input: keyboard (4-way) + on-screen thumbstick. Never intercepts Escape, Tab, or browser shortcuts.

const KEYS: Record<string, "l" | "r" | "u" | "d"> = {
  ArrowLeft: "l", a: "l", A: "l",
  ArrowRight: "r", d: "r", D: "r",
  ArrowUp: "u", w: "u", W: "u",
  ArrowDown: "d", s: "d", S: "d",
};
const ACTION = new Set(["e", "E", "Enter"]);
const ATTACK = new Set([" ", "f", "F", "j", "J"]);
const SWITCH = new Set(["q", "Q"]);
const POTION = new Set(["h", "H"]);

/** Typing in a text box should never move the hero. */
function isTextField(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable;
}

function isInteractive(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return ["BUTTON", "INPUT", "TEXTAREA", "SELECT", "A"].includes(el.tagName);
}

export class Input {
  private held = { l: false, r: false, u: false, d: false };
  touch = { x: 0, y: 0 };
  private actionQ = false;
  private attackQ = false;
  private switchQ = false;
  private potionQ = false;
  attackHeld = false;
  /** True once the player uses keys/stick, used to cancel click-to-walk. */
  manual = false;

  attach(): () => void {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextField(e.target)) return;
      const onControl = isInteractive(e.target);
      const k = KEYS[e.key];
      if (k) {
        this.held[k] = true;
        if (!onControl) e.preventDefault(); // stop page scrolling while playing
        return;
      }
      if (ACTION.has(e.key)) {
        if (onControl && e.key === "Enter") return; // focused buttons handle their own keys
        if (!e.repeat) this.actionQ = true;
        if (!onControl) e.preventDefault();
      } else if (ATTACK.has(e.key)) {
        if (onControl && e.key === " ") return;
        this.attackHeld = true;
        if (!e.repeat) this.attackQ = true;
        if (!onControl) e.preventDefault();
      } else if (SWITCH.has(e.key)) {
        if (!e.repeat) this.switchQ = true;
      } else if (POTION.has(e.key)) {
        if (!e.repeat) this.potionQ = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = KEYS[e.key];
      if (k) this.held[k] = false;
      if (ATTACK.has(e.key)) this.attackHeld = false;
    };
    const blur = () => {
      this.held = { l: false, r: false, u: false, d: false };
      this.touch = { x: 0, y: 0 };
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }

  /** Movement vector, length ≤ 1. */
  get move(): { x: number; y: number } {
    let x = (this.held.r ? 1 : 0) - (this.held.l ? 1 : 0);
    let y = (this.held.d ? 1 : 0) - (this.held.u ? 1 : 0);
    if (x === 0 && y === 0) {
      x = this.touch.x;
      y = this.touch.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) (x /= len), (y /= len);
    return { x, y };
  }
  pressAction() {
    this.actionQ = true;
  }
  takeAction() {
    const a = this.actionQ;
    this.actionQ = false;
    return a;
  }
  pressAttack() {
    this.attackQ = true;
  }
  takeAttack() {
    const a = this.attackQ;
    this.attackQ = false;
    return a;
  }
  pressSwitch() {
    this.switchQ = true;
  }
  takeSwitch() {
    const a = this.switchQ;
    this.switchQ = false;
    return a;
  }
  pressPotion() {
    this.potionQ = true;
  }
  takePotion() {
    const a = this.potionQ;
    this.potionQ = false;
    return a;
  }
  clear() {
    this.actionQ = this.attackQ = this.switchQ = this.potionQ = false;
  }
}
