import { between, int, pick, rnd } from './profile.ts'
import type { Rng } from './profile.ts'
import { DEBTORS, NPCS } from './content.ts'
import { biomeOf } from './biomes.ts'
import type { BiomeId } from './biomes.ts'
import type { DebtorId, Fate, NpcAction } from './content.ts'
import type { Lode } from './wild.ts'

/** solid: 0 walkable, 1 wall (blocks sight), 2 low obstacle (blocks movement only) */
export interface Prop { kind: string; x: number; y: number; w: number; h: number; v: number; /** Houses: how far the building is turned, whose it is, and how it looks. */ a?: number; /** Which roof and plaster it has. */ c?: number; owner?: DebtorId; mood?: 'dark' | 'lit' | 'shut'; /** The Guild Hall, where the bank is. */ hall?: boolean }
/** A crowd: where it stands, and room for each member. */
export interface Pack { x: number; y: number; spots: [number, number][] }
export interface GameMap {
  kind: 'city' | 'dungeon' | 'wild'; w: number; h: number; solid: Uint8Array; ground: Uint8Array
  props: Prop[]; start: [number, number]; exit: [number, number]; packs: Pack[]; /** The room with the way down in it, where the fight is. */ hall?: { x: number; y: number; w: number; h: number }; /** Somewhere quiet, for whoever is being held here. */ cell: [number, number]; /** Where there is something to dig, before anyone has. */ lodes?: Lode[]
}
export const GROUND = { grass: 0, dirt: 1, cobble: 2, water: 3, floor: 4, moss: 5, rune: 6, /** The way between rooms: carpet, trail or flagstones. */ path: 7, /** Lava, ink, deep water or nothing at all: low, and always solid. */ pit: 8, /** Flower beds in town. */ bed: 9 } as const
export const solidAt = (m: GameMap, x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y)
  return i < 0 || j < 0 || i >= m.w || j >= m.h ? 1 : m.solid[j * m.w + i]!
}

/** How a floor is dug. */
interface Plan { /** cut: halls with clipped corners. hall: square and grand. round: chapter houses. cave: whatever the rock allowed. */ shape: 'cut' | 'hall' | 'round' | 'cave'; /** Corridors that wander. */ wind?: true; /** Holes nobody can cross: pools, or a river through the room with a way over it. */ pit?: 'pool' | 'river' | 'hole'; /** Things that stand in ranks. */ rank?: string; /** The one great thing a room is built around. */ grand: string }
const PLAN: Record<BiomeId, Plan> = {
  stair: { shape: 'cut', pit: 'pool', grand: 'saint' }, web: { shape: 'cave', wind: true, grand: 'broodweb' }, hoar: { shape: 'cut', rank: 'tomb', grand: 'kingtomb' },
  counting: { shape: 'hall', rank: 'pillar', grand: 'vault' }, graves: { shape: 'cut', rank: 'grave', grand: 'crypt' }, ledger: { shape: 'round', pit: 'pool', grand: 'greatbook' },
  kiln: { shape: 'cut', grand: 'greatkiln' }, glass: { shape: 'cave', grand: 'greatglass' }, furnace: { shape: 'cut', pit: 'river', grand: 'crucible' },
  orchard: { shape: 'cave', grand: 'mothertree' }, wicked: { shape: 'cave', wind: true, grand: 'hangtree' }, rot: { shape: 'cave', wind: true, pit: 'pool', grand: 'crownshroom' },
  silence: { shape: 'cave', wind: true, pit: 'river', grand: 'icegiant' }, starless: { shape: 'round', pit: 'hole', grand: 'skyglass' }, throne: { shape: 'hall', rank: 'pillar', grand: 'palethrone' },
  glowcap: { shape: 'cave', wind: true, pit: 'pool', grand: 'mothercap' }, dunes: { shape: 'cave', wind: true, pit: 'pool', grand: 'sunking' }, mire: { shape: 'cave', wind: true, pit: 'pool', grand: 'oldmangrove' },
  pit: { shape: 'hall', rank: 'cage', pit: 'hole', grand: 'judgeseat' }, gate: { shape: 'hall', rank: 'cloudpillar', pit: 'hole', grand: 'greatgate' }, choir: { shape: 'round', pit: 'hole', grand: 'greatorgan' },
}
export const GRAND: string[] = Object.values(PLAN).map(p => p.grand)
// whole-number hashing and plain sums only, so a browser and the server dig exactly the same floor
const grain = (x: number, y: number, s: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const lumps = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (grain(i, j, s) * (1 - u) + grain(i + 1, j, s) * u) * (1 - v) + (grain(i, j + 1, s) * (1 - u) + grain(i + 1, j + 1, s) * u) * v }

export function makeDungeon(r: Rng, depth: number): GameMap {
  const w = 76, h = 60, B = biomeOf(depth), plan = PLAN[B.id], salt = int(r, 1, 1e6), at = (x: number, y: number) => y * w + x
  const m: GameMap = { kind: 'dungeon', w, h, solid: new Uint8Array(w * h).fill(1), ground: new Uint8Array(w * h).fill(GROUND.floor), props: [], start: [0, 0], exit: [0, 0], packs: [], cell: [0, 0] }
  const rooms: { x: number; y: number; w: number; h: number }[] = []
  // The boss's hall comes first, tucked into a corner so that no way to anywhere else has to pass through it.
  const aw = int(r, 21, 24), ah = int(r, 15, 17), far = { x: rnd(r) < .5 ? int(r, 3, 4) : w - aw - int(r, 3, 4), y: rnd(r) < .5 ? int(r, 5, 6) : h - ah - int(r, 3, 4), w: aw, h: ah }
  for (let t = 0; t < 900 && rooms.length < 9; t++) {
    const rw = int(r, 11, 18), rh = int(r, 9, 13), x = int(r, 2, w - rw - 3), y = int(r, 3, h - rh - 3)
    if (x < far.x + aw + 6 && far.x < x + rw + 6 && y < far.y + ah + 6 && far.y < y + rh + 6) continue
    if (rooms.some(o => x < o.x + o.w + 2 && o.x < x + rw + 2 && y < o.y + o.h + 3 && o.y < y + rh + 3)) continue
    rooms.push({ x, y, w: rw, h: rh })
  }
  const mid = (o: typeof rooms[number]): [number, number] => [Math.floor(o.x + o.w / 2), Math.floor(o.y + o.h / 2)]
  const [ax, ay] = mid(far), off = (o: typeof far) => Math.hypot(mid(o)[0] - ax, mid(o)[1] - ay)
  const dig = (x: number, y: number) => { if (x > 0 && y > 1 && x < w - 1 && y < h - 1) m.solid[at(x, y)] = 0 }
  for (const o of rooms) {
    const cut = plan.shape === 'cut' ? int(r, 1, 4) : 0 // clipped corners, so rooms do not read as plain boxes
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const cx = Math.min(x, o.w - 1 - x), cy = Math.min(y, o.h - 1 - y), nx = ((x + .5) / o.w * 2 - 1) ** 2, ny = ((y + .5) / o.h * 2 - 1) ** 2
      if (plan.shape === 'round' ? nx * nx * .55 + ny * ny * .55 + (nx + ny) * .45 < 1 : plan.shape === 'cave' ? nx * nx + ny * ny < .62 + lumps((o.x + x) / 2.6, (o.y + y) / 2.6, salt) * .95 : cx + cy >= cut) dig(o.x + x, o.y + y)
    }
  }
  // open to the edges, and only the corners say what sort of place it is
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) { const cx = Math.min(x, aw - 1 - x), cy = Math.min(y, ah - 1 - y); if (cx + cy >= (plan.shape === 'hall' ? 0 : plan.shape === 'round' ? 4 : plan.shape === 'cut' ? 2 : 2 + Math.floor(lumps((far.x + x) / 3, (far.y + y) / 3, salt) * 3))) dig(far.x + x, far.y + y) }
  // Where people walk. Nothing solid may ever stand here, which is what keeps every floor in one piece.
  const lane = new Uint8Array(w * h), /** Kept open so the thing worth looking at can be seen. */ bare = new Uint8Array(w * h)
  const corridor = (a: typeof rooms[number], b: typeof rooms[number]) => {
    let [x, y] = mid(a); const [tx, ty] = mid(b), bend = int(r, 0, 999)
    // a winding way strays a tile to either side of the straight one, one step at a time
    const wide = (ox = 0, oy = 0) => { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = x + a + ox, j = y + b + oy; dig(i, j); if (i > 0 && j > 1 && i < w - 1 && j < h - 1) lane[at(i, j)] = 1 } }
    const stray = (k: number, left: number) => plan.wind && left > 1 ? Math.floor(lumps(k / 4, bend, salt + 7) * 2.99) - 1 : 0
    // round the boss's hall, never through it: one of the two ways always is
    const crosses = (cx: number, cy: number) => [[x, y, cx, cy], [cx, cy, tx, ty]].some(([a, b, c, d]) => Math.min(a!, c!) < far.x + aw + 3 && Math.max(a!, c!) > far.x - 4 && Math.min(b!, d!) < far.y + ah + 3 && Math.max(b!, d!) > far.y - 4)
    const xFirst = crosses(tx, y) ? false : crosses(x, ty) ? true : rnd(r) < .5
    const goX = () => { let was = 0; while (x !== tx) { x += Math.sign(tx - x); const s = Math.sign(stray(x, Math.abs(tx - x)) - was) + was; wide(0, was); wide(0, was = s) } wide(0, 0) }
    const goY = () => { let was = 0; while (y !== ty) { y += Math.sign(ty - y); const s = Math.sign(stray(y, Math.abs(ty - y)) - was) + was; wide(was, 0); wide(was = s, 0) } wide(0, 0) }
    wide(); if (xFirst) { goX(); goY() } else { goY(); goX() }
  }
  for (let i = 1; i < rooms.length; i++) {
    const [x, y] = mid(rooms[i]!)
    const near = rooms.slice(0, i).sort((a, b) => Math.hypot(mid(a)[0] - x, mid(a)[1] - y) - Math.hypot(mid(b)[0] - x, mid(b)[1] - y))[0]!
    corridor(near, rooms[i]!)
  }
  if (rooms.length > 4) corridor(rooms[rooms.length - 1]!, rooms[1]!)
  { // one doorway, straight in from the nearest room
    const [nx, ny] = mid(rooms.reduce((a, o) => off(o) < off(a) ? o : a)), side = nx < far.x ? -1 : nx >= far.x + aw ? 1 : 0, walk = (x0: number, y0: number, x1: number, y1: number) => { for (let y = Math.min(y0, y1) - 1; y <= Math.max(y0, y1) + 1; y++) for (let x = Math.min(x0, x1) - 1; x <= Math.max(x0, x1) + 1; x++) { dig(x, y); lane[at(x, y)] = 1 } }
    if (side) { const gx = side < 0 ? far.x - 4 : far.x + aw + 3; walk(nx, ny, gx, ny); walk(gx, ny, gx, ay); walk(gx, ay, side < 0 ? far.x + 2 : far.x + aw - 3, ay) }
    else { const up = ny < far.y, gy = up ? far.y - 4 : far.y + ah + 3; walk(nx, ny, nx, gy); walk(nx, gy, ax, gy); walk(ax, gy, ax, up ? far.y + 2 : far.y + ah - 3) }
  }
  // people arrive as far from it as there is to walk
  { const long = flow(m, ax, ay, 9999), n = (o: typeof far) => long[mid(o)[1] * w + mid(o)[0]]!, home = rooms.reduce((a, o, i) => n(o) > n(rooms[a]!) ? i : a, 0); [rooms[0], rooms[home]] = [rooms[home]!, rooms[0]!] }
  rooms.push(far)
  const [sx, sy] = mid(rooms[0]!)
  m.start = [sx + .5, sy + .5]
  const dist = flow(m, sx, sy, 999)
  for (let i = 0; i < dist.length; i++) { if (dist[i]! < 0) m.solid[i] = 1; if (lane[i]) m.ground[i] = GROUND.path } // a hollow nobody can reach is rock
  m.hall = { x: far.x, y: far.y, w: far.w, h: far.h }
  m.exit = [mid(far)[0] + .5, mid(far)[1] + .5]
  const quiet = rooms.slice(1).filter(o => o !== far).sort((a, b) => a.w * a.h - b.w * b.h)[0] ?? far
  m.cell = [mid(quiet)[0] + .5, mid(quiet)[1] + .5]
  m.props.push({ kind: 'stairs', x: m.exit[0], y: m.exit[1], w: 2, h: 2, v: 0 })
  /** Make tiles solid, unless that would leave any floor out of reach. */
  const block = (tiles: number[]): boolean => {
    if (tiles.some(i => m.solid[i] || lane[i])) return false
    for (const i of tiles) m.solid[i] = 2
    const d = flow(m, sx, sy, 9999); for (let i = 0; i < d.length; i++) if (!m.solid[i] && d[i]! < 0) { for (const t of tiles) m.solid[t] = 0; return false }
    return true
  }
  const clear = (x: number, y: number, q: number) => { for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (solidAt(m, x + a, y + b)) return false; return true }
  // the hall: a great picture on the floor, the same things facing each other across it, and nothing in the middle
  m.props.push({ kind: 'mark', x: m.exit[0], y: m.exit[1], w: 14, h: 11, v: int(r, 0, 3) }, { kind: 'beam', x: m.exit[0], y: m.exit[1], w: 1, h: 1, v: int(r, 0, 3) })
  { const lights = B.stands.filter(k => ['lamp', 'brazier', 'glowstalk', 'candles', 'crystal', 'eggs', 'icespike'].includes(k)), heavy = B.stands.filter(k => !lights.includes(k) && k !== 'webpost'), a = lights.length ? pick(r, lights) : pick(r, heavy), b = pick(r, heavy), rest = heavy.filter(k => k !== b), c = rest.length ? pick(r, rest) : b
    for (const [k, dx, dy] of [[a, 2, 1], [b, 1, 4], [c, 6, 1]] as const) { const v = int(r, 0, 3); for (const x of [far.x + dx, far.x + aw - 1 - dx]) for (const y of dx > 5 ? [far.y + dy] : [far.y + dy, far.y + ah - 1 - dy]) /* nothing tall across the near side, where it would hide the fight */ if (block([at(x, y)])) m.props.push({ kind: k, x: x + .5, y: y + .5, w: 1, h: 1, v: k === 'ribcage' && x > m.exit[0] ? v ^ 1 : v }) }
    for (let i = 0; i < 22; i++) { const x = between(r, far.x + 1, far.x + aw - 1), y = between(r, far.y + 1, far.y + ah - 1), v = int(r, 0, 3), k = pick(r, B.litter); if ((Math.abs(x - m.exit[0]) > aw * .33 || Math.abs(y - m.exit[1]) > ah * .32) && !solidAt(m, x, y) && !solidAt(m, x, y - .6)) m.props.push({ kind: k, x, y, w: 1, h: 1, v }) }
    for (let y = far.y; y < far.y + ah; y++) for (let x = far.x; x < far.x + aw; x++) if (!m.solid[at(x, y)] && !lane[at(x, y)] && Math.min(x - far.x, far.x + aw - 1 - x, y - far.y, far.y + ah - 1 - y) < 3 && lumps(x / 2.2, y / 2.2, salt + 3) > .6) m.ground[at(x, y)] = GROUND.moss }
  for (const o of rooms) {
    if (o === far) continue
    const [cx, cy] = mid(o), own = o === quiet || o === rooms[0]
    for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (!m.solid[at(x, y)] && m.ground[at(x, y)] === GROUND.floor && lumps(x / 2.2, y / 2.2, salt + 3) > .68) m.ground[at(x, y)] = GROUND.moss
    const great = rooms.indexOf(o) % 2 === 0, drawn = !own && (!great || rnd(r) < .6); if (drawn) for (let y = cy - 2; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) bare[at(x, y)] = 1
    // in every other room, so that it stays worth finding, the great thing stands against the back wall, as near the middle as the ways in allow
    if (great) for (const gx of [cx, cx - 4, cx + 4, cx - 5, cx + 5]) {
      let gy = o.y; while (gy < cy && m.solid[at(gx, gy)]) gy++
      if (gy > cy - 3 || ![-2, -1, 0, 1, 2].every(a => !m.solid[at(gx + a, gy + 1)]) || !block([-1, 0, 1].map(a => at(gx + a, gy)))) continue
      m.props.push({ kind: plan.grand, x: gx + .5, y: gy + .9, w: 3, h: 1, v: int(r, 0, 3) }); for (let y = gy - 1; y < gy + 5; y++) for (let x = gx - 3; x <= gx + 3; x++) bare[at(x, y)] = 1
      break
    }
    // holes in the floor
    if (plan.pit && !own) {
      const lay = (tiles: number[]) => { const t = [...new Set(tiles)].filter(i => !lane[i] && !m.solid[i] && (plan.pit === 'river' || !bare[i])); if (t.length > 2 && block(t)) { for (const i of t) m.ground[i] = GROUND.pit; return true } return false }
      if (plan.pit === 'river') for (let t = 0; t < 6; t++) {
        const x0 = int(r, o.x + 3, o.x + o.w - 5), gap = int(r, o.y + 2, o.y + o.h - 4), run = (from: number) => { const l: number[] = []; for (let y = o.y; y < o.y + o.h; y++) { const x = x0 + Math.floor(lumps(y / 3, t, salt + 5) * 2.99) - 1; if (y >= from && y < from + 3) continue; l.push(at(x, y), at(x + 1, y)) } return l }
        if (Math.abs(x0 - cx) > 2 && (lay(run(-9)) || lay(run(gap)))) break
      } else for (let t = 0, n = 0; t < 8 && n < 2; t++) {
        const px = between(r, o.x + 3, o.x + o.w - 3), py = between(r, o.y + 3, o.y + o.h - 3), rx = between(r, 1.3, 2.3), ry = between(r, 1, 1.6), l: number[] = []
        for (let y = o.y + 2; y < o.y + o.h - 2; y++) for (let x = o.x + 2; x < o.x + o.w - 2; x++) { const a = Math.abs(x + .5 - px) / rx, b = Math.abs(y + .5 - py) / ry; if (plan.pit === 'hole' ? a < 1 && b < 1 : a * a + b * b < 1) l.push(at(x, y)) }
        if (l.every(i => clear(i % w, Math.floor(i / w), 1)) && lay(l)) n++
      }
    }
    const stand = (kind: string, px: number, py: number) => { if (!bare[at(px, py)] && block([at(px, py)])) m.props.push({ kind, x: px + .5, y: py + .5, w: 1, h: 1, v: int(r, 0, 3) }) }
    // ranks of the same thing, with room to run between them
    if (plan.rank && !own) for (let y = o.y + 2; y < o.y + o.h - 1; y += plan.shape === 'hall' ? o.h - 5 : 3) for (let x = o.x + 2; x < o.x + o.w - 1; x += plan.shape === 'hall' ? 5 : 3) if (rnd(r) < (plan.shape === 'hall' ? .8 : plan.rank === 'grave' ? .62 : .36) && clear(x, y, 1)) stand(plan.rank, x, y)
    // props sit against the edges, away from the lines corridors use
    for (const [px, py] of [[o.x + 1, o.y + 1], [o.x + o.w - 2, o.y + 1], [o.x + 1, o.y + o.h - 2], [o.x + o.w - 2, o.y + o.h - 2], [o.x + 4, o.y + 1], [o.x + o.w - 5, o.y + 1], [o.x + 1, cy - 3], [o.x + o.w - 2, cy + 3]] as const) {
      if (rnd(r) < .22) continue
      // walls are not always straight: come inwards until there is floor to stand on
      let x = px, y = py; for (let t = 0; t < 4 && m.solid[at(x, y)] === 1; t++) { x += Math.sign(cx - x); if (m.solid[at(x, y)] === 1) y += Math.sign(cy - y) }
      if (Math.abs(x - cx) > 1 || Math.abs(y - cy) > 1) stand(pick(r, B.stands), x, y)
    }
    for (let i = 0; i < 9; i++) { const kind = pick(r, B.litter), x = between(r, o.x + 1, o.x + o.w - 1), y = between(r, o.y + 1, o.y + o.h - 1), v = int(r, 0, 3); if (!solidAt(m, x, y) && !solidAt(m, x, y - .6) && !((drawn || own) && Math.abs(x - cx - .5) < 2.8 && Math.abs(y - cy - .5) < 2.4)) m.props.push({ kind, x, y, w: 1, h: 1, v }) }
    if (drawn) m.props.push({ kind: 'mark', x: cx + .5, y: cy + .5, w: 5, h: 4, v: int(r, 0, 3) })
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
/** The way out to open country, at the end of the east road. */ export const CITY_GATE: [number, number] = [59.5, 23.9]
export type Folk = Partial<Record<DebtorId, Fate>>
/** The middle of the Great Fountain, which is also the way down. */ export const FOUNTAIN: [number, number] = [32, 24.2]
/** Where the townspeople stand, in the order of NPCS. */
const SPOTS: [number, number][] = [[34.6, 16.4], [49.6, 16.6], [18.9, 24], [7.5, 24], [28.2, 16.4]]
/** Where people live once they have been freed. */
const HOMES: Record<DebtorId, [number, number]> = { maren: [48.4, 38], orr: [18.4, 38], pell: [26.4, 38], wenna: [7.2, 38], ilse: [18, 51], corin: [40.6, 51] }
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
/** The buildings, by the number in `v`. */
export const BUILD = { timber: 0, stone: 1, shop: 2, tower: 3, cottage: 4, gable: 5, hall: 6, smithy: 7, vault: 8, chapel: 9 } as const
export function makeCity(folk: Folk = {}): GameMap {
  const w = 64, h = 60, r: Rng = { s: 77 }, G = GROUND, B = BUILD
  const m: GameMap = { kind: 'city', w, h, solid: new Uint8Array(w * h), ground: new Uint8Array(w * h), props: [], start: [32, 28.6], exit: [32, 26.3], packs: [], cell: [0, 0] }
  const block = (x: number, y: number, bw: number, bh: number, v = 2) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (i >= 0 && j >= 0 && i < w && j < h) m.solid[j * w + i] = v }
  const lay = (x: number, y: number, bw: number, bh: number, g: number) => { for (let j = y; j < y + bh; j++) m.ground.fill(g, j * w + x, j * w + x + bw) }
  const pool = (cx: number, cy: number, rx: number, ry: number) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry) < 1) { m.ground[y * w + x] = G.water; m.solid[y * w + x] = 2 } }
  // Straight streets on a grid, all four of the main ones meeting at the fountain.
  lay(2, 15, 53, 4, G.dirt); lay(58, 13, 3, 10, G.dirt); lay(2, 37, 60, 4, G.dirt); lay(2, 50, 42, 4, G.dirt); lay(10, 15, 3, 39, G.dirt); lay(51, 15, 3, 25, G.dirt)
  lay(43, 27, 8, 4, G.cobble); lay(22, 17, 20, 15, G.cobble); lay(25, 15, 14, 4, G.cobble); lay(25, 41, 14, 9, G.cobble); lay(1, 23, 21, 4, G.dirt); lay(42, 23, 21, 4, G.dirt); lay(30, 32, 4, 9, G.dirt); lay(14, 28, 7, 1, G.dirt); lay(17, 27, 2, 5, G.dirt); lay(18, 41, 2, 4, G.dirt); lay(14, 44, 10, 2, G.dirt)
  pool(5.6, 29.8, 3.2, 1.9); pool(53.6, 46.4, 8.2, 4.6); lay(46, 41, 2, 4, G.dirt); block(46, 41, 2, 4, 0)
  const [fx, fy] = FOUNTAIN; m.props.push({ kind: 'shaft', x: fx, y: fy, w: 7, h: 4, v: 0 }); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot((x + .5 - fx) / 3.75, (y + .5 - fy) / 2.25) < 1) m.solid[y * w + x] = 2
  // left edge, the line its front stands on, length, depth, which building, which colours, and whose it is
  const houses: [number, number, number, number, number, number, DebtorId?][] = [
    [3, 15, 6, 5, B.gable, 0], [12, 15, 7, 5, B.timber, 1], [20, 15, 5, 4, B.tower, 1], [26, 15, 12, 5, B.hall, 1], [40, 15, 6, 5, B.timber, 2], [47, 15, 7, 5, B.smithy, 3],
    [3, 23, 6, 4, B.chapel, 1], [14, 23, 7, 4, B.vault, 1], [43, 23, 7, 4, B.shop, 0],
    [3, 37, 6, 4, B.cottage, 0, 'wenna'], [14, 37, 7, 4, B.shop, 1, 'orr'], [23, 37, 5, 4, B.gable, 2, 'pell'], [36, 37, 6, 4, B.timber, 0], [44, 37, 6, 4, B.cottage, 1, 'maren'], [55, 37, 6, 4, B.stone, 1],
    [3, 50, 6, 5, B.timber, 3], [14, 50, 6, 4, B.gable, 3, 'ilse'], [22, 50, 6, 4, B.stone, 0], [36, 50, 7, 4, B.timber, 1, 'corin']]
  for (const [x, y, bw, bh, v, c, owner] of houses) {
    m.props.push({ kind: 'house', x: x + bw / 2, y: y - bh / 2, w: bw, h: bh, v, c, a: 0, mood: owner ? (folk[owner] === 'freed' ? 'lit' : folk[owner] === 'taken' ? 'shut' : 'dark') : 'lit', ...(owner ? { owner } : {}), ...(v === B.hall ? { hall: true } : {}) })
    block(x, y - bh, bw, bh, 1)
  }
  NPCS.forEach((_, i) => m.props.push({ kind: 'npc', x: SPOTS[i]![0], y: SPOTS[i]![1], w: 1, h: 1, v: i }))
  m.props.push({ kind: 'arch', x: CITY_GATE[0], y: 23, w: 5, h: 1, v: 1 }); block(57, 22, 1, 1); block(61, 22, 1, 1)
  DEBTORS.forEach((d, i) => { if (folk[d.id] === 'freed') m.props.push({ kind: 'npc', x: HOMES[d.id][0], y: HOMES[d.id][1], w: 1, h: 1, v: NPCS.length + i }) })
  const put = (kind: string, x: number, y: number, v = 0, bw = 1, bh = 1, solid = true) => { m.props.push({ kind, x: x + bw / 2, y: y + bh - .1, w: bw, h: bh, v }); if (solid) block(x, y, bw, bh) }
  const all = (kind: string, spots: readonly (readonly [number, number, number?])[], bw = 1, bh = 1, solid = true) => { for (const [x, y, v = 0] of spots) put(kind, x, y, v, bw, bh, solid) }
  // carved stones: four round the fountain, the rest where the town forgot why
  all('runestone', [[25, 19, 0], [38, 19, 1], [25, 28, 2], [38, 28, 3], [1, 24, 4], [27, 42, 1], [36, 42, 2], [55, 21, 0], [62, 28, 3], [21, 47, 5], [9, 33, 3]])
  // the market and the plaza
  all('stall', [[22, 20, 0], [40, 20, 1], [22, 30, 2], [44, 28, 3], [47, 28, 0], [27, 30, 1]], 2); put('kiosk', 39, 30, 0, 3, 2); put('fountain', 30, 44, 0, 4, 2)
  all('cart', [[35, 19, 0], [49, 30, 1], [15, 40, 2]], 2); all('bench', [[27, 18], [28, 47], [34, 47], [15, 30], [19, 30], [21, 27], [41, 27]]); all('forge', [[47, 15]]); all('anvil', [[51, 15]])
  all('crates', [[24, 20], [46, 28, 1], [26, 31, 2], [48, 15]]); all('barrel', [[42, 20], [49, 28, 1], [24, 30], [52, 15, 1], [53, 15]]); all('sacks', [[43, 28], [29, 30, 1], [49, 27, 1]]); all('board', [[44, 23], [21, 20, 1]])
  all('planter', [[28, 15], [35, 15, 1], [26, 15, 2], [37, 15, 3], [29, 32, 1], [34, 32, 2], [25, 41, 2], [38, 41], [25, 47, 1], [22, 17, 1], [41, 17, 2]]); all('pot', [[14, 23], [20, 23, 1], [3, 23, 2], [8, 23, 2], [43, 23, 3], [38, 37, 1], [36, 37], [55, 37, 2], [60, 37, 2], [3, 15, 1], [12, 15], [18, 15, 3], [40, 15, 2], [45, 15, 1], [22, 50, 1], [27, 50, 3], [3, 50, 2], [8, 50, 1]])
  // the lake where the ferry ties up
  put('boat', 49, 43, 0, 2, 1); all('post', [[45, 41], [48, 41]]); all('reeds', [[46, 47], [47, 49, 1], [59, 43, 2], [60, 48], [51, 42, 1], [57, 42, 1], [3, 31], [8, 29, 1]])
  if (folk.maren === 'freed') { put('stall', 50, 37, 1); put('table', 46, 37); put('pot', 45, 37) }
  if (folk.orr === 'freed') { put('lanterns', 15, 37); put('lanterns', 20, 37, 1); put('crates', 14, 37, 1) }
  if (folk.pell === 'freed') { put('chalk', 27, 38, 0, 1, 1, false); put('pot', 23, 37, 2); put('bench', 28, 37) }
  // clipped hedges round the pocket gardens, with a way in on every side
  const hedge = (x0: number, y0: number, x1: number, y1: number, gaps: readonly (readonly [number, number])[]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x === x0 || x === x1 || y === y0 || y === y1) && !m.solid[y * w + x] && !gaps.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) put('hedge', x, y) }
  hedge(13, 27, 21, 31, [[17, 27], [18, 27], [13, 28], [21, 28], [17, 31], [18, 31]]); hedge(13, 41, 24, 47, [[18, 41], [19, 41], [24, 44], [24, 45], [13, 44], [13, 45]])
  for (const p of m.props) if (p.kind === 'hedge') { const has = (a: number, b: number) => m.props.some(q => q.kind === 'hedge' && q.x === p.x + a && q.y === p.y + b); p.v = (has(-1, 0) ? 1 : 0) | (has(1, 0) ? 2 : 0) | (has(0, -1) ? 4 : 0) | (has(0, 1) ? 8 : 0) }
  for (const [x, y, bw, bh] of [[14, 29, 3, 2], [19, 29, 2, 2], [14, 42, 4, 2], [20, 42, 4, 2], [14, 46, 5, 1], [26, 32, 3, 1], [35, 32, 3, 1], [55, 28, 4, 1]] as const) for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (!m.solid[j * w + i]) m.ground[j * w + i] = G.bed
  all('tree', [[14, 30, 4], [20, 30, 1], [15, 43, 4], [22, 43, 0], [16, 46, 1], [13, 33, 0], [35, 36, 3], [29, 36, 3], [22, 33, 3], [42, 34, 3], [51, 34, 3], [19, 14, 3], [25, 13, 3], [38, 13, 3], [39, 12, 0], [46, 13, 3], [55, 16, 1], [56, 19, 2], [62, 18, 0], [57, 12, 3], [61, 12, 3], [10, 13, 0], [21, 22, 3], [50, 22, 3], [42, 22, 3], [13, 22, 3], [9, 28, 0], [35, 47, 1], [28, 49, 3], [35, 49, 3], [21, 49, 3], [44, 47, 4], [22, 36, 3], [21, 36, 3], [43, 36, 3], [54, 36, 3], [44, 50, 0]])
  const lamps: [number, number, DebtorId?][] = [[29, 19], [34, 19], [29, 31], [34, 31], [13, 19], [50, 19], [22, 22], [41, 22], [13, 36, 'orr'], [21, 40, 'orr'], [22, 41, 'orr'], [50, 36, 'maren'], [28, 36, 'pell'], [54, 27], [9, 22], [29, 40], [34, 40], [9, 49], [29, 49], [43, 49], [9, 36, 'wenna'], [20, 49, 'ilse'], [35, 50, 'corin']]
  for (const [x, y, o] of lamps) if (!m.solid[y * w + x]) put('streetlamp', x, y, o && folk[o] !== 'freed' ? 1 : 0)
  // Things that must stay clear whoever is home, so that the trees are the same for every player.
  const busy = [...SPOTS, ...Object.values(HOMES)], near = (x: number, y: number, q: number) => busy.some(([a, b]) => Math.hypot(a - x - .5, b - y - .5) < q)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const g = m.ground[y * w + x], c = rnd(r), k = int(r, 0, 9); if (m.solid[y * w + x] || near(x, y, 2)) continue
    if (g === G.bed) { put('flowers', x, y, k % 4, 1, 1, false); continue }
    if (g !== G.grass) continue
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y), front = m.props.some(p => p.kind === 'house' && x >= p.x - p.w / 2 - 1 && x < p.x + p.w / 2 + 1 && y >= p.y + p.h / 2 && y < p.y + p.h / 2 + 5), gate = (Math.abs(y - CITY_GATE[1]) < 5 && x > 54) || (y > 27 && y < 34 && x > 41 && x < 52)
    const beside = m.props.some(p => p.kind === 'house' && Math.abs(x + .5 - p.x) < p.w / 2 + 3 && y >= p.y - p.h / 2 && y < p.y + p.h / 2)
    if (!front && !gate && beside) { if (c < .34) put('tree', x, y, 3); else if (c < .7) put('bush', x, y, k % 5); continue }
    if (!front && !gate && c < (edge < 3 ? .5 : y < 9 ? .4 : .16)) put('tree', x, y, [0, 0, 0, 1, 1, 2, 2, 3, 3, 4][k]!)
    else if (c < (edge < 5 || y < 9 ? .8 : .42)) put('bush', x, y, k % 5)
    else if (c > .62) put('flowers', x, y, k % 4, 1, 1, false)
  }
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) m.solid[y * w + x] = 1
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) m.solid[y * w + x] = 1
  return m
}
