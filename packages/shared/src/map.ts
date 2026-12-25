import { between, int, pick, rnd } from './profile.ts'
import type { Rng } from './profile.ts'
import { DEBTORS, dungeonOf, NPCS } from './content.ts'
import type { DebtorId, Fate, NpcAction } from './content.ts'
import type { Lode } from './wild.ts'

/** solid: 0 walkable, 1 wall (blocks sight), 2 low obstacle (blocks movement only) */
export interface Prop { kind: string; x: number; y: number; w: number; h: number; v: number; /** Houses: how far the building is turned, whose it is, and how it looks. */ a?: number; owner?: DebtorId; mood?: 'dark' | 'lit' | 'shut'; /** The Guild Hall, where the bank is. */ hall?: boolean }
/** A crowd: where it stands, and room for each member. */
export interface Pack { x: number; y: number; spots: [number, number][] }
export interface GameMap {
  kind: 'city' | 'dungeon' | 'wild'; w: number; h: number; solid: Uint8Array; ground: Uint8Array
  props: Prop[]; start: [number, number]; exit: [number, number]; packs: Pack[]; /** Somewhere quiet, for whoever is being held here. */ cell: [number, number]; /** Where there is something to dig, before anyone has. */ lodes?: Lode[]
}
export const GROUND = { grass: 0, dirt: 1, cobble: 2, water: 3, floor: 4, moss: 5, rune: 6 } as const
export const solidAt = (m: GameMap, x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y)
  return i < 0 || j < 0 || i >= m.w || j >= m.h ? 1 : m.solid[j * m.w + i]!
}

export function makeDungeon(r: Rng, depth: number): GameMap {
  const w = 76, h = 60
  const m: GameMap = { kind: 'dungeon', w, h, solid: new Uint8Array(w * h).fill(1), ground: new Uint8Array(w * h).fill(GROUND.floor), props: [], start: [0, 0], exit: [0, 0], packs: [], cell: [0, 0] }
  const rooms: { x: number; y: number; w: number; h: number }[] = []
  for (let t = 0; t < 500 && rooms.length < 9; t++) {
    const rw = int(r, 11, 18), rh = int(r, 9, 13), x = int(r, 2, w - rw - 3), y = int(r, 3, h - rh - 3)
    if (rooms.some(o => x < o.x + o.w + 2 && o.x < x + rw + 2 && y < o.y + o.h + 3 && o.y < y + rh + 3)) continue
    rooms.push({ x, y, w: rw, h: rh })
  }
  const mid = (o: typeof rooms[number]): [number, number] => [Math.floor(o.x + o.w / 2), Math.floor(o.y + o.h / 2)]
  const dig = (x: number, y: number) => { if (x > 0 && y > 1 && x < w - 1 && y < h - 1) m.solid[y * w + x] = 0 }
  for (const o of rooms) {
    const cut = int(r, 0, 4) // clipped corners, so rooms do not read as plain boxes
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const cx = Math.min(x, o.w - 1 - x), cy = Math.min(y, o.h - 1 - y)
      if (cx + cy >= cut) dig(o.x + x, o.y + y)
    }
  }
  const corridor = (a: typeof rooms[number], b: typeof rooms[number]) => {
    let [x, y] = mid(a); const [tx, ty] = mid(b), wide = () => { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) dig(x + a, y + b) }
    const xFirst = rnd(r) < .5
    const goX = () => { while (x !== tx) { x += Math.sign(tx - x); wide() } }
    const goY = () => { while (y !== ty) { y += Math.sign(ty - y); wide() } }
    wide(); if (xFirst) { goX(); goY() } else { goY(); goX() }
  }
  for (let i = 1; i < rooms.length; i++) {
    const [x, y] = mid(rooms[i]!)
    const near = rooms.slice(0, i).sort((a, b) => Math.hypot(mid(a)[0] - x, mid(a)[1] - y) - Math.hypot(mid(b)[0] - x, mid(b)[1] - y))[0]!
    corridor(near, rooms[i]!)
  }
  if (rooms.length > 4) corridor(rooms[rooms.length - 1]!, rooms[1]!)
  const [sx, sy] = mid(rooms[0]!)
  m.start = [sx + .5, sy + .5]
  const dist = flow(m, sx, sy, 999)
  const far = rooms.slice(1).sort((a, b) => dist[mid(b)[1] * w + mid(b)[0]]! - dist[mid(a)[1] * w + mid(a)[0]]!)[0]!
  m.exit = [mid(far)[0] + .5, mid(far)[1] + .5]
  const quiet = rooms.slice(1).filter(o => o !== far).sort((a, b) => a.w * a.h - b.w * b.h)[0] ?? far
  m.cell = [mid(quiet)[0] + .5, mid(quiet)[1] + .5]
  m.props.push({ kind: 'stairs', x: m.exit[0], y: m.exit[1], w: 2, h: 2, v: 0 })
  for (const o of rooms) {
    const [cx, cy] = mid(o)
    for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (!m.solid[y * w + x] && rnd(r) < .16) m.ground[y * w + x] = GROUND.moss
    // props sit against the edges, away from the centre lines corridors use
    for (const [px, py] of [[o.x + 1, o.y + 1], [o.x + o.w - 2, o.y + 1], [o.x + 1, o.y + o.h - 2], [o.x + o.w - 2, o.y + o.h - 2], [o.x + 4, o.y + 1], [o.x + o.w - 5, o.y + 1]] as const) {
      if (m.solid[py * w + px] || Math.abs(px - cx) < 2 || Math.abs(py - cy) < 2 || rnd(r) < .3) continue
      const kind = pick(r, ['lamp', 'lamp', 'pillar', 'statue', 'crystal', 'urn', 'candles'])
      m.props.push({ kind, x: px + .5, y: py + .5, w: 1, h: 1, v: int(r, 0, 3) })
      m.solid[py * w + px] = 2
    }
    for (let i = 0; i < 6; i++) m.props.push({ kind: pick(r, [['bones', 'flowers', 'shrooms', 'rubble'], ['papers', 'papers', 'flowers', 'rubble'], ['rubble', 'bones', 'rubble', 'flowers'], ['petals', 'petals', 'shrooms', 'flowers']][dungeonOf(depth)]!), x: between(r, o.x + 1, o.x + o.w - 1), y: between(r, o.y + 1, o.y + o.h - 1), w: 1, h: 1, v: int(r, 0, 3) })
    if (rnd(r) < .5) m.props.push({ kind: 'beam', x: cx + .5 + between(r, -1.5, 1.5), y: cy + .5, w: 1, h: 1, v: int(r, 0, 3) })
    if (o === rooms[0]) continue
    // crowds, not a sprinkling: one to a room, two or three in the big halls, with open floor between them
    const crowds = o.w * o.h > 170 ? int(r, 2, 3) : o.w * o.h > 125 ? 2 : 1, size = 6 + Math.min(4, Math.floor(depth / 4))
    for (let k = 0; k < crowds; k++) {
      const px = between(r, o.x + 2.5, o.x + o.w - 2.5), py = between(r, o.y + 2.5, o.y + o.h - 2.5), pack: Pack = { x: px, y: py, spots: [] }
      for (let i = 0; i < size; i++) for (let t = 0; t < 20; t++) { const a = rnd(r) * 6.283, q = Math.sqrt(rnd(r)) * 2.6, x = px + Math.cos(a) * q, y = py + Math.sin(a) * q; if (!solidAt(m, x, y) && !solidAt(m, x + .4, y) && !solidAt(m, x - .4, y)) { pack.spots.push([x, y]); break } }
      if (pack.spots.length && !(o === quiet && k)) m.packs.push(pack)
    }
  }
  return m
}

/** Breadth-first distance from a tile. Shared by enemy pathing and tests. */
export function flow(m: GameMap, sx: number, sy: number, limit = 24): Int16Array {
  const d = new Int16Array(m.w * m.h).fill(-1), q = [sy * m.w + sx]
  d[q[0]!] = 0
  for (let i = 0; i < q.length; i++) {
    const c = q[i]!; if (d[c]! >= limit) continue
    for (const n of [c - 1, c + 1, c - m.w, c + m.w]) if (n >= 0 && n < d.length && d[n] === -1 && !m.solid[n]) { d[n] = d[c]! + 1; q.push(n) }
  }
  return d
}

/** Inside a house turned by its angle, with a little to spare. */
export const inHouse = (p: Prop, x: number, y: number, pad = 0) => { const dx = x - p.x, dy = y - p.y, c = Math.cos(p.a ?? 0), s = Math.sin(p.a ?? 0); return Math.abs(dx * c + dy * s) < p.w / 2 + pad && Math.abs(-dx * s + dy * c) < p.h / 2 + pad }
/** The way out to open country, at the end of the east road. */ export const CITY_GATE: [number, number] = [60, 28]
export type Folk = Partial<Record<DebtorId, Fate>>
/** Where the townspeople stand, in the order of NPCS. */
const SPOTS: [number, number][] = [[33.6, 12.6], [46.4, 14.4], [16.5, 16.5], [10.5, 28.4], [28.4, 13.2]]
/** Where people live once they have been freed. */
const HOMES: Record<DebtorId, [number, number]> = { maren: [48.6, 36.4], orr: [15.5, 38.8], pell: [26, 36], wenna: [9.8, 36.8], ilse: [28.5, 47.5], corin: [35.5, 42.6] }
/** Is somebody who does this within arm's reach? Only people you freed yourself will deal with you. */
export const serves = (folk: Folk, x: number, y: number, what: NpcAction): boolean => {
  const near = ([a, b]: [number, number]) => Math.hypot(a - x, b - y) < 3
  return NPCS.some((n, i) => n.actions.includes(what) && near(SPOTS[i]!)) || DEBTORS.some(d => folk[d.id] === 'freed' && d.actions.includes(what) && near(HOMES[d.id]))
}
/** A shared town is the same for everyone, so each screen adds the people and the lit windows its own player earned. */
export function ownTown(m: GameMap, folk: Folk): void {
  for (const p of m.props) if (p.owner) p.mood = folk[p.owner] === 'freed' ? 'lit' : folk[p.owner] === 'taken' ? 'shut' : 'dark'
  DEBTORS.forEach((d, i) => { const v = NPCS.length + i; if (folk[d.id] === 'freed' && !m.props.some(p => p.kind === 'npc' && p.v === v)) m.props.push({ kind: 'npc', x: HOMES[d.id][0], y: HOMES[d.id][1], w: 1, h: 1, v }) })
}
export function makeCity(folk: Folk = {}): GameMap {
  const w = 64, h = 52, r: Rng = { s: 77 }
  const m: GameMap = { kind: 'city', w, h, solid: new Uint8Array(w * h), ground: new Uint8Array(w * h), props: [], start: [32, 29.6], exit: [32, 26.6], packs: [], cell: [0, 0] }
  const block = (x: number, y: number, bw: number, bh: number, v = 2) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (i >= 0 && j >= 0 && i < w && j < h) m.solid[j * w + i] = v }
  const path = (pts: [number, number][], g: number, half: number) => {
    for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1]!, [x1, y1] = pts[k]!, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (a * a + b * b <= half * half + .6) { const q = Math.floor(y + b) * w + Math.floor(x + a); if (q >= 0 && q < m.ground.length) m.ground[q] = g } } }
  }
  // lanes that wander, the way they do when the houses came first
  path([[32, 26], [24, 29], [16, 27], [8, 31], [2, 30]], GROUND.dirt, 1.8); path([[32, 26], [42, 28], [51, 25], [62, 28]], GROUND.dirt, 1.8); path([[32, 30], [29, 36], [32, 42], [29, 50]], GROUND.dirt, 1.8)
  path([[16, 27], [13, 20], [17, 14], [26, 12], [33, 14], [42, 12], [50, 15], [51, 25]], GROUND.dirt, 1.6); path([[32, 25], [33, 14]], GROUND.dirt, 2); path([[29, 36], [20, 39], [12, 37]], GROUND.dirt, 1.4); path([[32, 41], [42, 40], [48, 36]], GROUND.dirt, 1.4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (Math.hypot((x + .5 - 32) / 1.25, y + .5 - 25.5) < 7) m.ground[y * w + x] = GROUND.cobble
    if (Math.hypot((x - 54) / 1.7, y - 40) < 4) { m.ground[y * w + x] = GROUND.water; m.solid[y * w + x] = 2 }
  }
  // The Shaft: a well into the dark, with the city's great lamp hung over it.
  m.props.push({ kind: 'shaft', x: 32, y: 25.6, w: 6, h: 3, v: 0 }); block(29, 22, 6, 4)
  // centre x, centre y, length, depth, turn, look, and whose it is
  const houses: [number, number, number, number, number, number, DebtorId?][] = [
    [9.5, 13.5, 7, 5, -.5, 0], [20.5, 8, 7, 5, .3, 1], [31, 7.2, 11.5, 6.6, -.06, 2], [43, 7, 7, 5, .42, 3], [54.5, 11.5, 7.4, 5, -.48, 0], [22, 20, 6, 4.6, .55, 3], [6.5, 23, 6.6, 4.8, .3, 2], [42.5, 20, 6.4, 4.8, -.5, 1], [58, 20, 7, 5, .4, 3],
    [12, 43, 7.4, 5, .5, 1, 'orr'], [23.5, 45.5, 6.4, 4.8, -.42, 0, 'ilse'], [22.5, 33.6, 5.6, 4.2, .4, 2, 'pell'], [38.5, 35, 6, 4.6, -.45, 0], [38, 46.5, 7, 5, .36, 3, 'corin'], [5.5, 36.5, 6, 4.6, -.4, 3, 'wenna'], [47.5, 32.2, 6.4, 4.6, .28, 2, 'maren']]
  for (const [x, y, bw, bh, a, v, owner] of houses) {
    const p: Prop = { kind: 'house', x, y, w: bw, h: bh, v, a, mood: owner ? (folk[owner] === 'freed' ? 'lit' : folk[owner] === 'taken' ? 'shut' : 'dark') : 'lit', ...(owner ? { owner } : {}), ...(bw > 10 ? { hall: true } : {}) }; m.props.push(p)
    for (let j = Math.floor(y - 6); j < y + 6; j++) for (let i = Math.floor(x - 7); i < x + 7; i++) if (i >= 0 && j >= 0 && i < w && j < h && inHouse(p, i + .5, j + .5, .15)) m.solid[j * w + i] = 1
  }
  NPCS.forEach((_, i) => m.props.push({ kind: 'npc', x: SPOTS[i]![0], y: SPOTS[i]![1], w: 1, h: 1, v: i }))
  m.props.push({ kind: 'arch', x: CITY_GATE[0], y: CITY_GATE[1] - .6, w: 3, h: 1, v: 1 })
  DEBTORS.forEach((d, i) => { if (folk[d.id] === 'freed') m.props.push({ kind: 'npc', x: HOMES[d.id][0], y: HOMES[d.id][1], w: 1, h: 1, v: NPCS.length + i }) })
  const single = (kind: string, x: number, y: number, v = 0, solid = true) => { m.props.push({ kind, x: x + .5, y: y + .9, w: 1, h: 1, v }); if (solid) block(x, y, 1, 1) }
  single('forge', 49, 13); single('anvil', 47, 13); single('stall', 38, 29); single('stall', 25, 30, 1); single('cart', 40, 23); single('cart', 24, 24, 1); single('bench', 27, 28); single('bench', 36, 28)
  if (folk.maren === 'freed') { single('stall', 50, 35, 1); single('table', 46, 36); single('pot', 45, 35) }
  if (folk.orr === 'freed') { single('stall', 17, 38); single('lanterns', 13, 38); single('lanterns', 17, 41, 1) }
  if (folk.pell === 'freed') { single('chalk', 27, 37, 0, false); single('pot', 25, 36, 2); single('bench', 28, 35) }
  // lived-in clutter against the walls, always leaving doorways clear
  const near = (x: number, y: number, q: number) => m.props.some(p => p.kind === 'npc' && Math.hypot(p.x - x, p.y - y) < q)
  for (const p of m.props.filter(q => q.kind === 'house')) {
    const c = Math.cos(p.a!), s = Math.sin(p.a!), at = (f: number, d: number): [number, number] => [Math.floor(p.x + f * c - d * s), Math.floor(p.y + f * s + d * c)]
    for (const [f, d, kinds] of [[-p.w / 2 + .8, p.h / 2 + .8, ['barrel', 'crate', 'crates']], [p.w / 2 - .6, p.h / 2 + .8, ['logs', 'barrel', 'pot']], [p.w / 2 + .8, 0, ['bush', 'rock', 'crate']], [-p.w / 2 - .8, .6, ['bush', 'rock', 'rock']], [-p.w / 2 - .8, -1.4, ['bush', 'rock']], [p.w / 2 + .8, -1.6, ['rock', 'bush']]] as const) {
      const [x, y] = at(f, d); if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || m.solid[y * w + x] || near(x + .5, y + .5, 2) || (m.ground[y * w + x] !== GROUND.grass && f > 0 === d > 0 && rnd(r) < .4)) continue
      single(pick(r, kinds), x, y, int(r, 0, 3))
    }
  }
  for (let x = 45; x < 62; x++) if (x < 50 || x > 52) single('fence', x, 46)
  const lamps: [number, number, DebtorId?][] = [[26, 19], [38, 18], [26, 29], [37, 31], [18, 24], [47, 23], [35, 11], [14, 35, 'orr'], [20, 41, 'orr'], [27, 40, 'orr'], [44, 35, 'maren'], [25, 38, 'pell']]
  for (const [x, y, o] of lamps) if (!m.solid[y * w + x]) single('streetlamp', x, y, o && folk[o] !== 'freed' ? 1 : 0)
  const free = (x: number, y: number) => m.ground[y * w + x] === GROUND.grass && !m.solid[y * w + x] && !m.props.some(p => (p.kind === 'npc' && Math.hypot(p.x - x, p.y - y) < 2.5) || (p.kind === 'arch' && Math.hypot(p.x - x, p.y - y) < 4.2) || (p.kind === 'house' && inHouse(p, x + .5, y + .5, 1.2)))
  for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) {
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y)
    if (!free(x, y)) continue
    const c = rnd(r)
    const hides = m.props.some(p => p.kind === 'house' && Math.abs(p.x - x) < p.w / 2 && y > p.y && y - p.y < 7)
    if (!hides && (edge < 4 ? c < .46 : c < .05)) single('tree', x, y, pick(r, [0, 0, 0, 1, 1, 1, 3, 3, 3, 2, 4]))
    else if (c < .15 || (edge < 5 && c < .7)) single('bush', x, y, int(r, 0, 4))
    else if (c > .78) single('flowers', x, y, int(r, 0, 3), false)
  }
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) m.solid[y * w + x] = 1
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) m.solid[y * w + x] = 1
  return m
}
