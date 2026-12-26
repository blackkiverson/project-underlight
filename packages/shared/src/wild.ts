// The Unlit Reach: open country beyond the lamp's light. What grows there, what can be dug out of it, and what it makes.
import { AFFIXES, BASES, CLASSES, SLOT_AFFIXES } from './content.ts'
import type { BaseItem, EnemyId, Slot, StatKey } from './content.ts'
import { flow, GROUND, solidAt } from './map.ts'
import type { GameMap, Pack } from './map.ts'
import { between, canUse, int, pick, rnd, rollItem, STASH_MAX } from './profile.ts'
import type { Item, Profile, Rng } from './profile.ts'

export const WILD_NAME = 'The Unlit Reach'
export type MatId = 'iron' | 'wood' | 'glass' | 'dusk' | 'relic' | 'herb' | 'salt'
export type Mats = Partial<Record<MatId, number>>
/** `from`: how far out it starts to appear, 0 at the gate to 1 at the far edge. */
export const MATS: Record<MatId, { name: string; source: string; colour: string; from: number; weight: number; dig: number; about: string }> = {
  iron: { name: 'Bog Iron', source: 'iron seam', colour: '#c98a5e', from: 0, weight: 5, dig: 1, about: 'The body of almost everything.' },
  wood: { name: 'Heartwood', source: 'fallen giant', colour: '#8fbf6a', from: 0, weight: 5, dig: 1, about: 'Set into an item, it gives life.' },
  glass: { name: 'Stormglass', source: 'stormglass', colour: '#7fd4f0', from: .25, weight: 3, dig: 1.4, about: 'Set into an item, it gives elemental power.' },
  dusk: { name: 'Duskstone', source: 'duskstone', colour: '#b58be8', from: .5, weight: 3, dig: 1.6, about: 'Set into an item, it gives raw damage.' },
  herb: { name: 'Lampwort', source: 'lampwort', colour: '#ffd978', from: 0, weight: 7, dig: .8, about: 'Goes into every draught.' },
  salt: { name: 'Grave Salt', source: 'salt crust', colour: '#e6e2f0', from: .2, weight: 4, dig: 1, about: 'For oils and salves.' },
  relic: { name: 'Relic Shard', source: 'old cairn', colour: '#f2c14e', from: .4, weight: 1, dig: 2.4, about: 'Three make an item Storied at least.' },
}
export const MAT_IDS = Object.keys(MATS) as MatId[]
export const WILD: EnemyId[] = ['gorsehog', 'dimmoth', 'fenlight', 'peatman'], WILD_BOSS: EnemyId = 'hollowhart'
/** Things nobody goes looking for. One falls out of the sky; the others were there all along. */
export const TERRORS: EnemyId[] = ['ashwyrm', 'tarnmaw', 'lodeback']
/** What each leaves in every bag. */
export const SPOILS: Partial<Record<EnemyId, Partial<Record<'iron' | 'wood' | 'glass' | 'dusk' | 'relic' | 'herb' | 'salt', number>>>> = { hollowhart: { relic: 3 }, ashwyrm: { relic: 4, glass: 6, dusk: 6 }, tarnmaw: { relic: 2, herb: 8, salt: 8 }, lodeback: { relic: 2, iron: 14, glass: 5, dusk: 5 } }
/** Something to dig. Each strike takes one from `left`. */
export interface Lode { id: number; kind: MatId; x: number; y: number; left: number }

/** How deep this place feels at a given distance out. The edge is always a match for the deepest you have been. */
export const wildDepth = (reach: number, out: number) => 1 + (Math.max(4, reach) - 1) * Math.max(0, Math.min(1, out))
const GATE_X = 5, HART_X = 82
export const outAt = (x: number) => Math.max(0, Math.min(1, (x - GATE_X - 4) / (HART_X - GATE_X - 4)))

export function makeWild(r: Rng): GameMap {
  const w = 92, h = 72, gy = int(r, 28, 44), hy = int(r, 20, 52)
  const m: GameMap = { kind: 'wild', w, h, solid: new Uint8Array(w * h), ground: new Uint8Array(w * h), props: [], start: [GATE_X + 2.5, gy + .5], exit: [GATE_X, gy + .5], packs: [], cell: [HART_X, hy], lodes: [] }
  const at = (x: number, y: number) => Math.floor(y) * w + Math.floor(x), inside = (x: number, y: number) => x >= 2 && y >= 2 && x < w - 2 && y < h - 2
  // tarns first, so the paths can cross them as causeways
  for (let i = 0; i < 6; i++) { const cx = between(r, 18, 74), cy = between(r, 8, h - 8), rx = between(r, 3, 6), ry = between(r, 2, 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry) + (rnd(r) - .5) * .12 < 1) { m.ground[y * w + x] = GROUND.water; m.solid[y * w + x] = 2 } }
  const clear = (x: number, y: number, q: number, g: number) => { for (let b = -Math.ceil(q); b <= q; b++) for (let a = -Math.ceil(q); a <= q; a++) if (a * a + b * b <= q * q + .5 && inside(x + a, y + b)) { m.solid[at(x + a, y + b)] = 0; m.ground[at(x + a, y + b)] = g } }
  const road = (x0: number, y0: number, x1: number, y1: number, q: number) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2), bend = between(r, -7, 7), wob = rnd(r) * 6; for (let i = 0; i <= n; i++) { const k = i / n; clear(x0 + (x1 - x0) * k, Math.max(4, Math.min(h - 5, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * bend + Math.sin(k * 9 + wob) * 1.2 * Math.sin(k * Math.PI))), q, GROUND.dirt) } }
  // one road out to the stones, and two that wander off it
  const up = int(r, 9, 17), low = int(r, h - 18, h - 10)
  road(GATE_X, gy, 44, 36, 1.5); road(44, 36, HART_X, hy, 1.5); road(24, gy, 56, up, 1.1); road(56, up, HART_X, hy, 1.1); road(24, gy, 50, low, 1.1); road(50, low, HART_X, hy, 1.1)
  clear(GATE_X + 1, gy, 3.5, GROUND.dirt); clear(HART_X, hy, 6.5, GROUND.cobble)
  const put = (kind: string, x: number, y: number, v = 0, solid = true) => { m.props.push({ kind, x: x + .5, y: y + .9, w: 1, h: 1, v }); if (solid) m.solid[y * w + x] = 2 }
  m.props.push({ kind: 'arch', x: GATE_X, y: gy, w: 5, h: 1, v: 0 }); for (const x of [2, 7]) m.solid[(gy - 1) * w + x] = 2
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .35, x = Math.floor(HART_X + Math.cos(a) * 6), y = Math.floor(hy + Math.sin(a) * 5); if (inside(x, y)) put('menhir', x, y, i % 3) }
  // woods gather in drifts, thick at the borders
  const seeds = Array.from({ length: 15 }, () => [between(r, 10, 86), between(r, 4, h - 4), between(r, 3, 7)] as const)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, edge = Math.min(x, y, w - 1 - x, h - 1 - y); if (edge < 2) m.solid[i] = 1
    if (m.ground[i] !== GROUND.grass || m.solid[i] === 2) continue
    const thick = Math.max(edge < 4 ? .5 : 0, ...seeds.map(([a, b, q]) => .3 * (1 - Math.hypot(x - a, y - b) / q))), c = rnd(r), open = edge > 0 && y > 0,
      zone = Math.min(3, Math.floor(outAt(x) * 3.9)), wet = [i - 1, i + 1, i - w, i + w].some(n => m.ground[n] === GROUND.water)
    // green woods by the gate, wind-bent pines on the moor, drowned trees in the bog, and only the dead ones past that
    // nothing tall just in front of the gate, so it can be seen from the road
    if (open && c < thick && x < 9 && y >= gy && y < gy + 6) put('bush', x, y, pick(r, [0, 5, 7]), edge >= 2)
    else if (open && c < thick) put('tree', x, y, pick(r, [[8, 8, 8, 0, 2, 7], [5, 5, 5, 8, 8, 6], [6, 6, 9, 9, 5, 8], [6, 6, 6, 7, 7, 5]][zone]!), edge >= 2)
    else if (wet && c > .74) put('reeds', x, y, zone < 2 ? 1 : 0, false)
    else if (c < .034 && edge > 2) { const kind = pick(r, [['bush', 'bush', 'rock'], ['bush', 'bush', 'rock'], ['bush', 'stump', 'rock'], ['rock', 'rock', 'stump']][zone]!); put(kind, x, y, kind === 'bush' ? pick(r, [[0, 5, 7], [5, 5, 7], [6, 7, 7], [6, 5, 5]][zone]!) : int(r, 0, 3)) }
    else if (c > .89 && edge > 2) put('flowers', x, y, pick(r, [[1, 4, 5], [4, 4, 7], [5, 5, 4], [4, 5, 6]][zone]!), false)
  }
  // only ground that can be walked to is worth anything
  const d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), walk = (x: number, y: number) => inside(x, y) && d[at(x, y)]! >= 0, far = (x: number, y: number, xs: readonly (readonly [number, number])[], q: number) => xs.every(o => Math.hypot(o[0] - x, o[1] - y) > q)
  const dug: [number, number][] = []
  for (let t = 0; t < 4000 && dug.length < 46; t++) {
    const x = int(r, 9, w - 6), y = int(r, 4, h - 5); if (!walk(x, y) || m.ground[y * w + x] !== GROUND.grass || !far(x, y, dug, 5) || Math.hypot(x - HART_X, y - hy) < 8) continue
    // never in a gap one tile wide, so digging sites cannot close a way through
    if ([-1, 0, 1].some(b => [-1, 0, 1].some(a => !walk(x + a, y + b)))) continue
    const out = outAt(x), kinds = MAT_IDS.filter(k => out >= MATS[k].from).flatMap(k => Array<MatId>(MATS[k].weight).fill(k)); dug.push([x, y])
    m.lodes!.push({ id: m.lodes!.length + 1, kind: pick(r, kinds), x: x + .5, y: y + .6, left: int(r, 2, 4) }); m.solid[y * w + x] = 2
  }
  // what somebody built out here before the city did, never in the way
  for (let t = 0, n = 0; t < 900 && n < 17; t++) {
    const x = int(r, 12, w - 8), y = int(r, 5, h - 6); if (!walk(x, y) || m.ground[y * w + x] !== GROUND.grass || m.solid[y * w + x] || !far(x, y, dug, 3) || Math.hypot(x - HART_X, y - hy) < 8 || Math.hypot(x - m.start[0], y - m.start[1]) < 6 || m.props.some(p => (p.kind === 'ruin' || p.kind === 'runestone') && Math.hypot(p.x - x, p.y - y) < 7)) continue
    if ([-2, -1, 0, 1, 2].some(b => [-2, -1, 0, 1, 2].some(a => !walk(x + a, y + b) || m.solid[at(x + a, y + b)]))) continue
    if (n++ % 2) { put('runestone', x, y, int(r, 0, 5)); continue }
    put('ruin', x, y, int(r, 0, 3)); m.solid[y * w + x - 1] = 2; m.solid[y * w + x + 1] = 2; m.props[m.props.length - 1]!.w = 2
  }
  const camps: [number, number][] = []
  for (let t = 0; t < 4000 && camps.length < 17; t++) {
    // half of them camp on something worth having
    const near = rnd(r) < .5 ? pick(r, dug) : null, x = near ? near[0] + between(r, -2.5, 2.5) : between(r, 14, w - 6), y = near ? near[1] + between(r, -2.5, 2.5) : between(r, 5, h - 5)
    if (x < 17 || !walk(x, y) || !far(x, y, camps, 9) || Math.hypot(x - HART_X, y - hy) < 10) continue
    const pack: Pack = { x, y, spots: [] }, size = 5 + Math.round(outAt(x) * 4); for (let i = 0; i < size; i++) for (let k = 0; k < 20; k++) { const a = rnd(r) * 6.283, q = Math.sqrt(rnd(r)) * 2.6, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; if (walk(px, py) && !solidAt(m, px + .4, py) && !solidAt(m, px - .4, py)) { pack.spots.push([px, py]); break } }
    if (pack.spots.length > 3) { camps.push([x, y]); m.packs.push(pack) }
  }
  return m
}

// ---- making things
export const craftable = (p: Profile): BaseItem[] => BASES.filter(b => canUse(p.cls, { name: b.name, slot: b.slot } as Item) && (!b.weight || CLASSES[p.cls].trained.armour.includes(b.weight)))
/** What a stone does depends on where it is set: the first of these that the slot can carry. */
const SETS: Record<'wood' | 'glass' | 'dusk', StatKey[]> = { wood: ['hp', 'regen', 'armour', 'leech'], glass: ['elePct', 'focus', 'area'], dusk: ['dmgPct', 'crit', 'cdr', 'speed'] }
export type Stone = keyof typeof SETS
export const STONES = Object.keys(SETS) as Stone[]
export const stoneStat = (slot: Slot, s: Stone): StatKey => SETS[s].find(k => SLOT_AFFIXES[slot].includes(k) && AFFIXES.some(a => a[0] === k))!
export function craftCost(b: BaseItem, stone: Stone | null, fine: boolean): Mats {
  const c: Mats = b.slot === 'weapon' || b.slot === 'body' ? { iron: 8, wood: 4 } : b.slot === 'off' ? { iron: 4, wood: 6 } : b.slot === 'ring' || b.slot === 'charm' ? { iron: 3, glass: 2 } : { iron: 5, wood: 2 }
  if (stone) c[stone] = (c[stone] ?? 0) + 4; if (fine) c.relic = 3
  return c
}
export const canCraft = (p: Profile, c: Mats, bag: Item[] = p.stash, most = STASH_MAX) => bag.length < most && MAT_IDS.every(k => (p.mats[k] ?? 0) >= (c[k] ?? 0))
/** Make one. It goes straight to the vault, unless another bag is given. */
export function craft(p: Profile, r: Rng, name: string, stone: Stone | null, fine: boolean, bag: Item[] = p.stash, most = STASH_MAX): Item | null {
  const b = craftable(p).find(q => q.name === name); if (!b) return null
  const cost = craftCost(b, stone, fine); if (!canCraft(p, cost, bag, most)) return null
  for (const k of MAT_IDS) if (cost[k]) p.mats[k] = p.mats[k]! - cost[k]!
  const it = rollItem(r, Math.max(1, p.deepest * 2 - 1), 40, fine ? 2 : 1, p.cls, b, stone ? stoneStat(b.slot, stone) : undefined)
  bag.unshift(it); return it
}
