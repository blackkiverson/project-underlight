// Makes the close-up figure move. portrait.ts lays the character down as a list of shapes; here that list is caught before
// it is baked, each shape is given to a bone, and the bones are bent. So any gear the figure wears walks, breathes and
// swings with it, and a change to the drawing needs no change here.
import type { ClassId } from '@underlight/shared'
import { Clay } from './clay.ts'
import type { Mat, Opt } from './clay.ts'
import type { Look } from './figures.ts'
import { sculpt } from './portrait.ts'
import type { Sprite } from './sprites.ts'

/** Offsets from standing still. Hands are where they go (outward, down), not how the arm gets there. */
export interface Pose {
  rx: number; ry: number; /** What the right hand holds, turned by this much. */ rw: number; lx: number; ly: number; lw: number
  /** Tilt, turn and nod of the head. */ hd: number; ht: number; hn: number
  /** Hips across and down, and the lean above them. */ px: number; py: number; ln: number
  /** Feet: across and up. */ lfx: number; lfy: number; rfx: number; rfy: number
  /** Breath in the chest, wind in the cloth, and how far a cloak has blown up. */ br: number; wind: number; cape: number
  /** Which way the body faces: 1 as drawn, 0 edge on, -1 mirrored. */ face: number; /** An arm in front of the face. */ over: number; blink: number; /** Flicker of anything that burns. */ fl: number
}
export const REST: Pose = { rx: 0, ry: 0, rw: 0, lx: 0, ly: 0, lw: 0, hd: 0, ht: 0, hn: 0, px: 0, py: 0, ln: 0, lfx: 0, lfy: 0, rfx: 0, rfy: 0, br: 0, wind: 0, cape: 0, face: 1, over: 0, blink: 0, fl: 0 }

/** Half the shoulder width, as portrait.ts builds each class. */
const WIDE: Record<ClassId, number> = { bulwark: 24, duellist: 19, ravager: 25, coinwright: 19, hedgewitch: 18.5, haemancer: 19, wickpriest: 20, stillhand: 21 }
const CX = 78, NECK = 66, MX = 40, MY = 52
/** The canvas a pose is baked on, and where the feet stand on it. */
export const RIG = { w: 236, h: 250, cx: CX + MX, ground: 190 + MY }

type Bone = 'cape' | 'legL' | 'legR' | 'skirt' | 'body' | 'armL' | 'armR' | 'heldL' | 'heldR' | 'head'
interface Op { kind: 0 | 1 | 2; pts: [number, number, number][]; k: number; ang: number; m: Mat; a: Opt; rx: number; ry: number; bone: Bone; /** Drawn after the body: the face, not the hair behind it. */ front: boolean; /** The hand a held thing hangs from. */ ox: number; oy: number }
const hypot = Math.hypot

/** Takes the place of a Clay and writes down what it is told, measured from the base of the throat. */
class Notes {
  ops: Op[] = []; private t = { x: 0, y: 0, k: 1, a: 0 }; private base = { x: 0, y: 0 }; private deep = 0; private held: { x: number; y: number } | null = null; private W: number; private legs = false
  constructor(W: number) { this.W = W }
  at(x: number, y: number, k = 1, a = 0) { this.t = { x, y, k, a }; if (!this.deep) this.base = { x, y }; return this }
  p(x: number, y: number): [number, number] { const { t } = this, c = Math.cos(t.a), s = Math.sin(t.a); return [t.x + (x * c - y * s) * t.k, t.y + (x * s + y * c) * t.k] }
  sub(x: number, y: number, k: number, a: number, f: () => void) {
    const old = this.t, was = this.held, [X, Y] = this.p(x, y); this.deep++; this.t = { x: X, y: Y, k: old.k * k, a: old.a + a }
    if (!this.deep || this.deep === 1) { const lx = X - this.base.x, ly = Y - this.base.y; if (this.torso() && Math.abs(lx) > this.W && ly > 30) this.held = { x: lx, y: ly } }
    f(); this.t = old; this.held = was; this.deep--
  }
  private torso() { return this.base.y > 58 }
  private add(kind: Op['kind'], pts: (readonly [number, number] | readonly [number, number, number])[], m: Mat, a: Opt, rx = 0, ry = 0, rot = 0) {
    const { W } = this, by = this.torso() ? NECK : 47, dy = this.torso() ? 0 : by - NECK
    // the drawing nudges itself down by a pixel to breathe; here the origin is always the same
    const P = pts.map(q => { const [x, y] = this.p(q[0], q[1]); return [x - (this.torso() ? this.base.x : CX), y - this.base.y + dy, q[2] ?? 0] as [number, number, number] })
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]), lo = Math.min(...xs), hi = Math.max(...xs), low = Math.max(...ys), top = Math.min(...ys), mid = (lo + hi) / 2, side = lo > 0 ? 1 : hi < 0 ? -1 : 0, near = side > 0 ? lo : -hi, far = Math.max(-lo, hi)
    let bone: Bone = 'body'
    if (this.held) bone = this.held.x > 0 ? 'heldR' : 'heldL'
    else if (!this.torso()) bone = 'head'
    else if (side && low > 76 && top > 40 && Math.abs(mid) > 7.6 && far < 34) { bone = side > 0 ? 'legR' : 'legL'; this.legs = true }
    else if (!this.legs) bone = 'cape'
    else if (side && near > W - 12 && Math.abs(mid) > W - 5) bone = side > 0 ? 'armR' : 'armL'
    else if (low > 54) bone = 'skirt'
    this.ops.push({ kind, pts: P, k: this.t.k, ang: this.t.a + rot, m, a, rx, ry, bone, front: bone === 'head' && this.legs, ox: this.held?.x ?? 0, oy: this.held?.y ?? 0 })
  }
  tube(pts: readonly (readonly [number, number, number])[], m: Mat, a: Opt = {}) { this.add(0, [...pts], m, a) }
  ell(x: number, y: number, rx: number, ry: number, m: Mat, a: Opt = {}, rot = 0) { this.add(1, [[x, y]], m, a, rx, ry, rot) }
  poly(pts: readonly (readonly [number, number])[], m: Mat, a: Opt = {}) { this.add(2, [...pts], m, a) }
}
const note = (l: Look, f: number) => { const n = new Notes(WIDE[l.cls]); sculpt(n as unknown as Clay, l, f); return n.ops }

type P2 = [number, number]
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ramp = (v: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
const turnBy = (x: number, y: number, a: number): P2 => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c] }

/** Shoulder, elbow and hand for one arm, given where the hand should be. */
function reach(W: number, s: number, x: number, y: number) {
  const S: P2 = [s * (W - 1), 8], E0: P2 = [s * (W + 5), 27], H0: P2 = [s * (W + 8), 48], u = hypot(E0[0] - S[0], E0[1] - S[1]), f = hypot(H0[0] - E0[0], H0[1] - E0[1])
  let dx = H0[0] + s * x - S[0], dy = H0[1] + y - S[1], d = hypot(dx, dy) || 1; const max = u + f - .02, min = Math.abs(u - f) + 4, to = Math.max(min, Math.min(max, d)); dx *= to / d; dy *= to / d; d = to
  const H: P2 = [S[0] + dx, S[1] + dy], along = (u * u - f * f + d * d) / (2 * d), out = Math.sqrt(Math.max(0, u * u - along * along)), nx = -dy / d, ny = dx / d
  // the elbow goes out and down, never into the ribs
  const A: P2 = [S[0] + dx / d * along + nx * out, S[1] + dy / d * along + ny * out], B: P2 = [S[0] + dx / d * along - nx * out, S[1] + dy / d * along - ny * out], E = A[0] * s + A[1] * .25 > B[0] * s + B[1] * .25 ? A : B
  const ua = Math.atan2(E[1] - S[1], E[0] - S[0]) - Math.atan2(E0[1] - S[1], E0[0] - S[0]), fa = Math.atan2(H[1] - E[1], H[0] - E[0]) - Math.atan2(H0[1] - E0[1], H0[0] - E0[0])
  return { S, E0, H0, E, H, ua, fa }
}
type Arm = ReturnType<typeof reach>
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Rig {
  look: Look; private a: Op[]; private shut: Op[]; private W: number; private kept = new Map<string, Sprite>()
  /** How many poses have been baked, and how long the last took. */ baked = 0; cost = 0
  constructor(look: Look) { this.look = look; this.W = WIDE[look.cls]; this.a = note(look, 0); this.shut = note(look, 3).filter(o => o.front) }
  private upper(x: number, y: number, p: Pose): P2 {
    // breath lifts the ribs and shoulders; the lean turns everything above the hips
    const up = 1 - ramp(y, 4, 38); y -= p.br * 1.5 * up; x *= 1 + p.br * .022 * ramp(y, -4, 10) * (1 - ramp(y, 20, 40))
    const [a, b] = turnBy(x, y - 44, p.ln); return [a + p.px, b + 44 + p.py]
  }
  /** Where a hand is, from the middle of the feet, once the pose is struck. */
  hand(p: Pose, s: 1 | -1): P2 { const g = reach(this.W, s, s > 0 ? p.rx : p.lx, s > 0 ? p.ry : p.ly), [x, y] = this.upper(g.H[0], g.H[1], p); return [x * p.face, y + NECK - 190] }
  head(p: Pose): P2 { const [x, y] = this.upper(0, -19, p); return [x * p.face, y + NECK - 190] }
  private bend(o: Op, p: Pose, L: Arm, R: Arm): { pts: [number, number, number][]; ang: number } {
    let ang = o.ang
    const pts = o.pts.map(([x, y, r], i): [number, number, number] => {
      let q: P2 = [x, y]
      switch (o.bone) {
        case 'armL': case 'armR': {
          const g = o.bone === 'armR' ? R : L, w = ramp(y, 3, 13), hi = turnBy(x - g.S[0], y - g.S[1], g.ua * w), u: P2 = [g.S[0] + hi[0], g.S[1] + hi[1]], lo = turnBy(x - g.E0[0], y - g.E0[1], g.fa), v: P2 = [g.E[0] + lo[0], g.E[1] + lo[1]], k = ramp(y, 22, 32)
          q = this.upper(mix(u[0], v[0], k), mix(u[1], v[1], k), p); break }
        case 'heldL': case 'heldR': { const g = o.bone === 'heldR' ? R : L, w = o.bone === 'heldR' ? p.rw : p.lw, [a, b] = turnBy(x - o.ox, y - o.oy, w), j = turnBy(o.ox - g.H0[0], o.oy - g.H0[1], w); q = this.upper(g.H[0] + j[0] + a, g.H[1] + j[1] + b, p); break }
        case 'head': {
          // a turn slides the middle of the face further than its edges, so a flat drawing looks round
          const X = x - 1, side = Math.max(0, 1 - (X / 15) ** 2); let hx = X + p.ht * 3.4 * side; let hy = y + 19 + p.hn * 1.6 * side; if (hy > 14) hx -= p.wind * (hy - 14) * .1; const [a, b] = turnBy(hx, hy - 15, p.hd); hx = a + 1 + p.ht * 1.2; hy = b + 15 - 19 + p.hn
          q = this.upper(hx, hy, p); break }
        case 'legL': case 'legR': {
          const s = o.bone === 'legR' ? 1 : -1, fx = s > 0 ? p.rfx : p.lfx, fy = s > 0 ? p.rfy : p.lfy, k = ramp(y, 44, 112), knee = Math.sin(Math.min(1, Math.max(0, (y - 44) / 68)) * Math.PI)
          q = [x + p.px * (1 - k) + fx * k + knee * (s * p.py * .34 + (fx > 0 ? 1 : fx < 0 ? -1 : s) * fy * .3), y + p.py * (1 - k) - fy * k - knee * fy * .12]; break }
        case 'skirt': { const k = Math.max(0, (y - 34) / 78), side = Math.max(0, Math.min(1, (x / this.W + 1) / 2)); const [a, b] = this.upper(x, Math.min(y, 34), p); q = [mix(a, x + mix(p.lfx, p.rfx, side) * .8, Math.min(1, k)) + p.wind * k * k * 7 + Math.sin(k * 3 + p.fl * .6) * p.wind * k * 1.6, b + Math.max(0, y - 34) * (1 - p.py / 100) - p.cape * k * 16]; q[0] += x * p.cape * k * .25; break }
        case 'cape': {
          const k = Math.max(0, (y - 4) / 110), [a, b] = this.upper(x, Math.min(y, 6), p), wave = Math.sin(k * 5 - p.fl * .5) * k
          const down: P2 = [a - p.px * k * .6 + p.wind * (k * k * 17 + wave * 2.4), b + Math.max(0, y - 6) * (1 - p.py / 118)], up: P2 = [x * (1.1 + k * .8) + p.px + wave * 9 + 4 * k, b - Math.max(0, y - 6) * .95]
          q = [mix(down[0], up[0], p.cape), mix(down[1], up[1], p.cape)]; break }
        default: q = this.upper(x, y, p)
      }
      if (o.m.glow && o.kind === 0 && i) q[0] += Math.sin(p.fl * 1.9 + i * 1.3) * i * .8
      return [q[0] * p.face, q[1], r]
    })
    if (o.kind === 1) ang += o.bone === 'heldR' ? p.rw : o.bone === 'heldL' ? p.lw : o.bone === 'armR' ? (o.pts[0]![1] > 27 ? wrap(R.fa) : wrap(R.ua)) : o.bone === 'armL' ? (o.pts[0]![1] > 27 ? wrap(L.fa) : wrap(L.ua)) : o.bone === 'head' ? p.hd + p.ln : p.ln
    return { pts, ang: p.face < 0 ? -ang : ang }
  }
  /** The figure in a pose. Poses that come round again are kept. */
  draw(p: Pose, keep = false): Sprite {
    const key = keep ? Object.values(p).map(v => Math.round(v * 24)).join() : ''; if (keep) { const s = this.kept.get(key); if (s) return s }
    const t = performance.now(), L = reach(this.W, -1, p.lx, p.ly), R = reach(this.W, 1, p.rx, p.ry), C = new Clay(RIG.w, RIG.h), thin = Math.max(.16, Math.abs(p.face))
    const go = (o: Op) => {
      const { pts, ang } = this.bend(o, p, L, R), k = o.k; C.at(CX + MX, NECK + MY, k); const q = pts.map(([x, y, r]) => [x / k, y / k, r] as [number, number, number])
      if (o.kind === 0) C.tube(thin < .9 ? q.map(([x, y, r]) => [x, y, r * (.45 + thin * .55)] as [number, number, number]) : q, o.m, o.a); else if (o.kind === 1) C.ell(q[0]![0], q[0]![1], o.rx * thin, o.ry, o.m, o.a, ang); else C.poly(q.map(([x, y]) => [x, y] as const), o.m, o.a)
    }
    const over = p.over > .5 ? 'R' : p.over < -.5 ? 'L' : '', late = (o: Op) => over && (o.bone === 'arm' + over || o.bone === 'held' + over)
    for (const o of this.a) if (!late(o) && !(p.blink && o.front)) go(o)
    if (p.blink) for (const o of this.shut) go(o)
    if (over) for (const o of this.a) if (late(o)) go(o)
    const s = C.bake(); this.baked++; this.cost = performance.now() - t; if (keep) { if (this.kept.size > 90) this.kept.clear(); this.kept.set(key, s) } return s
  }
}
