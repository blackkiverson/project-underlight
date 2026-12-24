// Shows a dungeon standing at an angle, like the houses in the city. Only the picture turns: the rules never know.
import { solidAt } from '@underlight/shared'
import type { GameEvent, GameMap, World } from '@underlight/shared'

/** How far the dungeon is turned, in radians. City houses sit between .22 and .55. */
export const ANGLE = .46
const C = Math.cos(ANGLE), S = Math.sin(ANGLE)
export const spin = (x: number, y: number): [number, number] => [x * C - y * S, x * S + y * C]
export const unspin = (x: number, y: number): [number, number] => [x * C + y * S, -x * S + y * C]
export interface Turn { w: number; h: number; /** Added after turning, so nothing lands left of zero. */ off: number; map: GameMap; to: (x: number, y: number) => [number, number]; from: (x: number, y: number) => [number, number] }

const made = new WeakMap<GameMap, Turn>()
export function turnOf(m: GameMap): Turn {
  let t = made.get(m); if (t) return t
  const off = m.h * S, w = Math.ceil(m.w * C + m.h * S), h = Math.ceil(m.w * S + m.h * C)
  const to = (x: number, y: number): [number, number] => { const q = spin(x, y); return [q[0] + off, q[1]] }, from = (x: number, y: number) => unspin(x - off, y)
  const solid = new Uint8Array(w * h), ground = new Uint8Array(w * h).fill(m.ground[0]!)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = from(x + .5, y + .5); solid[y * w + x] = solidAt(m, a, b) }
  t = { w, h, off, to, from, map: { ...m, w, h, solid, ground, props: m.props.map(p => { const [x, y] = to(p.x, p.y); return { ...p, x, y } }), start: to(...m.start), exit: to(...m.exit), cell: to(...m.cell), packs: [] } }
  made.set(m, t); return t
}
/** A copy of everything that is drawn, moved to where it appears. */
export function turnWorld(w: World, t: Turn): World {
  const at = <O extends { x: number; y: number }>(o: O, up = 0): O => { const [x, y] = t.to(o.x, o.y + up); return { ...o, x, y: y - up } }
  return { ...w, map: t.map,
    players: Object.fromEntries(Object.entries(w.players).map(([k, p]) => { const q = at(p);[q.fx, q.fy] = spin(p.fx, p.fy);[q.dvx, q.dvy] = spin(p.dvx, p.dvy); return [k, q] })),
    enemies: w.enemies.map(e => { const q = at(e);[q.dx, q.dy] = spin(e.dx, e.dy); return q }),
    shots: w.shots.map(s => { const q = at(s, .3);[q.vx, q.vy] = spin(s.vx, s.vy); return q }),
    hazards: w.hazards.map(h => { const q = at(h); if (h.from) q.from = t.to(...h.from); return q }),
    bursts: w.bursts.map(b => { const q = at(b);[q.sx, q.sy] = t.to(b.sx, b.sy); return q }), zones: w.zones.map(z => at(z)), drops: w.drops.map(d => at(d)) }
}
export function turnEvent(e: GameEvent, t: Turn): GameEvent {
  if (!('x' in e)) return e
  const up = e.t === 'dmg' ? 1 : 0, [x, y] = t.to(e.x, e.y + up), q = { ...e, x, y: y - up }
  if (q.t === 'fx')[q.ax, q.ay] = spin(q.ax, q.ay)
  return q
}
