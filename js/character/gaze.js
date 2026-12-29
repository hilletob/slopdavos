// js/character/gaze.js
// Where somebody on the move looks: the way they go, into a bend before the body is round it. Who spins looks over the shoulder
// ahead of the turn until the way on comes into sight, holds on to it as the body turns under the head, and goes round again.
// How far the turn will go (180, 360 …) decides over which shoulder; who rides on backwards looks back over theirs.
// Only the head's turn about the plumb line; standing, or over in a somersault, the pose's own look stays. No three.js.
const PI2 = Math.PI * 2, clamp = (x, m) => Math.max(-m, Math.min(m, x)), wrap = (a) => a - Math.round(a / PI2) * PI2, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const NECK = 1.3; // rad a head turns from where the chest faces, at most

export class Gaze {
  constructor(seed = 0.3) { this.t = seed * 50; this.clear(); }
  clear() { this.off = 0; this.front = null; this.way = null; this.bend = 0; this.busy = 0; this.most = 0; this.side = 1; this.led = false; }

  /**
   * How much further to turn the head (rad, + left) than the pose has it. v: [x, z] m/s; chest, head: where they face (rad off
   * +z); spin: rad/s; upright 0 … 1;
   * toTurn: rad they will still turn before they land, null: nobody knows; riding: on skis or a board, also backwards
   */
  step(dt, { v, chest, head, spin = 0, upright = 1, toTurn = null, riding = false }) {
    this.t += dt;
    const own = wrap(head - chest), speed = Math.hypot(v[0], v[1]), fast = ease((speed - 1.8) / 3), way = Math.atan2(v[0], v[1]), turning = ease((Math.abs(spin) - 1.8) / 1.6);
    if (fast > 0 && this.way !== null) this.bend += (clamp(wrap(way - this.way) / dt, 4) - this.bend) * (1 - Math.exp(-dt / 0.14)); else this.bend = 0;
    this.way = fast > 0 ? way : null;
    // (how they look ahead when nothing turns: straight on skis, over the shoulder on a board)
    this.front = this.front === null ? own : this.front + (own - this.front) * (1 - Math.exp(-dt * 3 * (1 - turning)));
    this.busy = Math.max(turning, this.busy - dt * 0.6);
    this.most = Math.max(Math.abs(spin), this.most * Math.exp(-dt * 0.8));
    let to = 0;
    if (fast > 0) {
      let on = wrap(way - chest);
      const s = Math.sign(spin);
      if (turning > 0.3 && on * s < -(toTurn === null ? 0.4 + Math.max(0, -this.front * s) : 0.12)) { // gone past
        // (round to it the other way if it comes into sight there first; not when the turn runs out, that is the landing)
        const past = toTurn === null ? 0 : Math.abs(toTurn) - on * s;
        this.led = toTurn === null ? Math.abs(spin) > 0.88 * this.most : past > (this.led ? 2.4 : 2.75);
        if (this.led) on += s * PI2;
      } else if (Math.abs(on) > 2.3 && on * this.side < 0) on += this.side * PI2; // (straight behind: over the shoulder they look over already)
      // (carried along facing elsewhere, in a train say, one does not stare ahead)
      const near = riding ? 1 : Math.max(this.busy, 1 - ease((Math.abs(wrap(on - own)) - 0.8) / 0.4));
      const about = 0.17 * Math.tanh(2.6 * (0.6 * Math.sin(this.t * 0.71) + 0.5 * Math.sin(this.t * 1.13 + 2))) * (1 - turning);
      to = (clamp(on + clamp(this.bend * 0.5, 0.65) * (1 - turning) + about, NECK) - own) * fast * near * upright * 0.9;
    }
    this.off += clamp((to - this.off) * (1 - Math.exp(-dt * (7 + 17 * this.busy))), 11 * dt);
    const now = clamp(own + this.off, Math.max(NECK, Math.abs(own)));
    if (Math.abs(now) > 0.3) this.side = Math.sign(now);
    return now - own;
  }
}
