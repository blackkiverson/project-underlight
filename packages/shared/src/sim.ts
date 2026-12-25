// Authoritative simulation. step(world, inputs, dt) is the only thing that moves the world on,
// so the same file can run in the browser today and on a room server later.
import { CLASSES, DEBTORS, DUNGEONS, dungeonOf, ENEMIES, GRUDGE_NAMES, MASTER, OVERDUE, ROSTER, SCALE, SHIELD, WICK } from './content.ts'
import type { AttackKind, BuffId, DebtorId, Element, EnemyAttack, EnemyDef, EnemyId, Skill, SkyStyle, Slot } from './content.ts'
import { baseOf, derive, gainXp, rnd, between, int, pick, rollItem, STASH_MAX, xpFor } from './profile.ts'
import type { Item, Profile, Rng, Stats } from './profile.ts'
import type { Bank } from './bank.ts'
import { flow, makeCity, makeDungeon, solidAt } from './map.ts'
import type { GameMap } from './map.ts'
import { makeWild, MAT_IDS, MATS, outAt, WILD, WILD_BOSS, wildDepth } from './wild.ts'
import type { Lode, MatId, Mats } from './wild.ts'

export interface Input { mx: number; my: number; ax: number; ay: number; use: [boolean, boolean, boolean, boolean]; dodge: boolean; /** Holding the shield up. */ block: boolean; recall: boolean; interact: boolean; /** Id of a dropped item to pick up, or 0. */ take: number }
export const noInput = (): Input => ({ mx: 0, my: 0, ax: 0, ay: 1, use: [false, false, false, false], dodge: false, block: false, recall: false, interact: false, take: 0 })

export interface Player {
  /** What Orr has out for you, and your strongbox at the bank. Only filled in where you can reach them. */ shelf: Item[] | null; bank: Bank | null
  id: string; p: Profile; s: Stats; x: number; y: number; fx: number; fy: number; hp: number; focus: number
  cds: number[]; buffs: Record<BuffId, number>; swing: number; swingSkill: number; aim: number; barrier: number; barrierT: number; combo: number;
  /** Held attacks: time held, next pulse, stored blood (0-100), enemies being drained, beam length. */
  channel: number; pulse: number; blood: number; drain: number[]; beam: number;
  /** Wickpriest: candle left (1 full, 0 out), and seconds until it can be relit. */
  wick: number; gutter: number; moving: boolean
  dash: number; dvx: number; dvy: number; dashSkill: Skill | null; dashHit: Set<number>; iframes: number; dodgeCd: number
  recall: number; hurt: number; dead: boolean; pack: Item[]; purse: number; /** Gathered on this trip, and lost with it. */ sack: Mats; /** What is being dug, and for how long. */ dig: { id: number; t: number } | null; tile: number; field: Int16Array | null
  /** Carrying Pell's debt: 20% less life until home. */ burden: boolean; /** Ignore dropped items below this rarity. */ filter: number; /** The "Not Yet" keystone has been spent on this floor. */ spared: boolean; /** Seconds left held by roots. A dash breaks it. */ snared: number
  /** Seconds before the chain starts over. */ comboT: number; /** Length and look of the current swing. */ swingMax: number; act: string
  /** Shield: stamina left, pause before it returns, seconds it is broken for, whether it is up, for how long, and how long since it was. */
  stam: number; stamWait: number; guardDown: number; block: boolean; blockT: number; lowered: number
  /** In the air, on the way to a landing. */ air: { t: number; total: number; sx: number; sy: number; x: number; y: number; skill: Skill } | null
  /** Leaping between enemies: strikes left, time to the next. */ blitz: { left: number; next: number; skill: Skill; hits: Record<number, number> } | null
}
export interface Enemy { /** The level this place gave it, before the people here raised it. */ base: number;
  id: number; kind: EnemyId; level: number; overdue: boolean; x: number; y: number; hp: number; maxHp: number; dmg: number; r: number; speed: number
  state: 'idle' | 'chase' | 'windup' | 'charge' | 'hold' | 'recover'; t: number; /** Held attacks: time to the next pulse, and how far each beam reaches. */ pulse: number; reach: number[]; /** Set if this is the one that took your things. */ title: string; /** Full length of the current windup. */ wind: number; /** Split off or summoned: smaller, no loot. */ minion: boolean; /** Gold it has taken. */ loot: number; /** Comes for you from anywhere on the floor. */ hunting: boolean; cd: number; atk: number; dx: number; dy: number
  stun: number; slow: number; hexes: Hex[]; flash: number; moving: boolean; hit: Set<string>; warned: boolean
}
export interface Hex { t: number; next: number; power: number; element: Element; owner: string }
export interface Zone { x: number; y: number; r: number; life: number; max: number; next: number; rate: number; owner: string; element: Element; power: number; heal: number; slow: boolean; follow: boolean; style: 'bog' | 'vigil' | 'hands' | 'thorns' | 'crater'; finale?: Skill['finale']; hex?: Skill['hex'] }
/** Something on its way: a lobbed pod, a thrown mass of blood, a tide being drawn in. Lands when t reaches 0. */
/** Ground that hurts players: marked for `delay`, then burning for `life`. `once` means a single blast. */
export interface Hazard { x: number; y: number; r: number; delay: number; wait: number; life: number; next: number; once: boolean; dmg: number; level: number; element: Element; name: string; overdue: boolean
  /** Thrown from here, if it was thrown. */ from: [number, number] | null; /** Pieces it breaks into when it lands. */ shards: number; style: 'pool' | 'spike' | 'burst' | 'glass' | 'root'; /** Seconds it holds whoever it catches. */ root?: number }
/** A crack running along the ground, striking each enemy once. */
export interface Wave { x: number; y: number; dx: number; dy: number; left: number; next: number; r: number; power: number; stun: number; push: number; element: Element; owner: string; hits: Set<number> }
export interface Burst { stun?: number; push?: number; after?: Skill['after']; style: 'blood' | 'seed' | 'tide' | SkyStyle; t: number; total: number; sx: number; sy: number; x: number; y: number; r: number; power: number; element: Element; owner: string; hex?: Skill['hex'] }
export interface Shot { /** Turns after the nearest player, this many radians a second. */ seek?: number; look?: EnemyAttack['look']; bounce?: number; returns?: boolean; back?: boolean; hex: Skill['hex']; x: number; y: number; vx: number; vy: number; life: number; r: number; element: Element; mine: boolean; owner: string; dmg: number; power: number; gamble: number; level: number; overdue: boolean; hits: Set<number> }
export interface Drop { id: number; x: number; y: number; gold: number; item: Item | null; t: number; /** Whose it is. Nobody else can see it or take it. Things put down on purpose have no owner. */ who?: string }
export const mayTake = (pl: Player, d: Drop) => !d.who || d.who === pl.id
/** `by`: the player whose own action caused it, if one did. */
export type GameEvent = { by?: string } & (
  | { t: 'dmg'; x: number; y: number; n: number; crit: boolean; mark: 'weak' | 'resist' | ''; mine: boolean; /** Your screen already showed this landing. */ told?: boolean } | { t: 'touch'; x: number; y: number; element: Element }
  | { t: 'fx'; kind: 'cone' | 'nova' | 'dash' | 'burst' | 'blood' | 'seed' | 'tide' | SkyStyle; style?: string; x: number; y: number; ax: number; ay: number; r: number; arc: number; element: Element }
  | { t: 'say'; who: string; text: string; tone: 'plain' | 'good' | 'bad' }
  | { t: 'heal'; x: number; y: number; n: number } | { t: 'parry'; x: number; y: number }
  | { t: 'block'; x: number; y: number; perfect: boolean } | { t: 'broken'; x: number; y: number } | { t: 'rift'; x: number; y: number; r: number; element: Element; first: boolean } | { t: 'boil'; x: number; y: number } | { t: 'slam'; x: number; y: number; r: number } | { t: 'impact'; big: boolean } | { t: 'fall'; x: number; y: number; style: SkyStyle }
  | { t: 'gutter'; x: number; y: number } | { t: 'boom'; x: number; y: number; r: number; element: Element ; style?: Hazard['style'] }
  | { t: 'ting'; x: number; y: number } | { t: 'snared'; x: number; y: number } | { t: 'stalk'; x: number; y: number }
  | { t: 'level'; who: string } | { t: 'overdue'; name: string } | { t: 'nearmiss'; x: number; y: number }
  | { t: 'dug'; x: number; y: number; kind: MatId; n: number } | { t: 'chip'; x: number; y: number; kind: MatId }
  | { t: 'dead'; who: string; overdue: boolean; lost: Item[]; gold: number; mats?: Mats; by: string }
  | { t: 'home'; who: string; items: number; gold: number; mats: number; /** Left on foot, so no gate stays open. */ walked?: boolean } | { t: 'descend' } | { t: 'debtor'; id: DebtorId } | { t: 'beam'; x: number; y: number } | { t: 'returned'; name: string } | { t: 'pickup'; item: Item | null } | { t: 'swing' })

export interface World { seed: number; depth: number; map: GameMap; rng: Rng; time: number; players: Record<string, Player>; enemies: Enemy[]; shots: Shot[]; zones: Zone[]; bursts: Burst[]; waves: Wave[]; hazards: Hazard[]; drops: Drop[]; events: GameEvent[]; nextId: number; /** Online: creatures left on the whole floor, not only those near you. */ left?: number
  /** How many creatures the floor began with. They hold ids 1 to this. */ born: number; /** Who is being held here. */ debtor: DebtorId | null; /** Open country. `depth` is then how hard its far edge is. */ wild?: boolean; lodes: Lode[]; /** Several people live in this one, on a server: it grows back, and nobody can take it home with them. */ shared?: boolean; /** How much stronger the world is for the people in it. */ crowd?: { levels: number; hp: number; dmg: number }; camps?: Camp[]; /** Where a creature stood on this player's screen when they acted. Only a server knows. */ past?: (who: string, e: Enemy) => readonly [number, number] | null }
/** Creatures that belong together, and how long they have all been gone. */
export interface Camp { x: number; y: number; ids: number[]; gone: number; rest: number; settle: () => number[] }

export function makePlayer(id: string, p: Profile): Player {
  const s = derive(p)
  return { id, p, s, x: 0, y: 0, fx: 0, fy: 1, hp: s.maxHp, focus: s.maxFocus, cds: [0, 0, 0, 0], buffs: { guard: 0, rage: 0, lucky: 0, parry: 0 }, swing: 0, swingSkill: 0, aim: 0, barrier: 0, barrierT: 0, combo: 0, channel: 0, pulse: 0, blood: 0, drain: [], beam: 0, wick: 1, gutter: 0, moving: false,
    dash: 0, dvx: 0, dvy: 0, dashSkill: null, dashHit: new Set(), iframes: 0, dodgeCd: 0, recall: 0, hurt: 0, dead: false, pack: [], purse: 0, sack: {}, dig: null, tile: -1, field: null, burden: false, filter: 0, spared: false, snared: 0,
    comboT: 0, swingMax: .2, act: 'a', stam: 100, stamWait: 0, guardDown: 0, block: false, blockT: 0, lowered: 9, air: null, blitz: null, shelf: null, bank: null }
}
/** Stamina of the shield being carried, or 0 with no shield. Better shields hold longer. */
export function stamMax(p: Profile): number { const o = p.gear.off; return o?.name.endsWith('Door Shield') ? 100 + o.rarity * 20 + o.forged * 8 : 0 }
/** Call after gear, web or guild changes. */
export function refresh(pl: Player): void { pl.s = derive(pl.p); if (pl.burden) pl.s.maxHp = Math.max(1, Math.round(pl.s.maxHp * .8)); pl.hp = Math.min(pl.hp, pl.s.maxHp); pl.focus = Math.min(pl.focus, pl.s.maxFocus) }

export function makeWorld(depth: number, seed: number, players: Player[], wild = false): World {
  const rng: Rng = { s: seed }
  const map = depth === 0 ? makeCity(players[0]?.p.folk) : wild ? makeWild(rng) : makeDungeon(rng, depth)
  const w: World = { seed, depth, map, rng, time: 0, players: {}, enemies: [], shots: [], zones: [], bursts: [], waves: [], hazards: [], drops: [], events: [], nextId: 1, born: 0, debtor: null, lodes: (map.lodes ?? []).map(o => ({ ...o })), ...(wild ? { wild } : {}) }
  players.forEach((pl, i) => arrive(w, pl, i))
  if (wild) { settleWild(w); if (players.length) temper(w, players, true); return w }
  if (depth > 0) {
    const overdraft = players.some(pl => pl.s.keys.has('overdraft'))
    const chance = overdueChance(depth) * (overdraft ? 3 : 1)
    const at = (depth - 1) % (DUNGEONS.length * 3) + 1, who = DEBTORS.find(d => d.floor === at); if (who && !players[0]?.p.folk[who.id]) w.debtor = who.id
    const pool = ROSTER[dungeonOf(depth)]!.filter(k => ENEMIES[k].minDepth <= depth), swarm = pool.filter(k => ENEMIES[k].swarm), rest = pool.filter(k => !ENEMIES[k].swarm).flatMap(k => Array<EnemyId>(ENEMIES[k].weight).fill(k))
    const level = 1 + (depth - 1) * 2
    for (const pack of map.packs) {
      if (w.debtor && Math.hypot(pack.x - map.cell[0], pack.y - map.cell[1]) < 6) continue // leave them some peace
      const lead = pick(rng, rest), second = pick(rng, rest), crowd = pick(rng, swarm), leaders = 1 + (rnd(rng) < .5 ? 1 : 0) + (depth > 6 ? 1 : 0)
      pack.spots.forEach(([x, y], i) => spawn(w, i < leaders ? (i % 2 ? second : lead) : crowd, x, y, level + int(rng, 0, 1), rnd(rng) < chance))
    }
    if (depth % 3 === 0) spawn(w, MASTER[dungeonOf(depth)]!, map.exit[0], map.exit[1] - 1, depth * 2, false)
    w.born = w.nextId - 1
    const g = players[0]?.p.grudge
    if (g?.depth === depth) { const e = spawn(w, g.kind, map.exit[0] + 1.6, map.exit[1] + 1, level, true); e.title = g.name; if (solidAt(map, e.x, e.y)) { e.x = map.exit[0]; e.y = map.exit[1] } }
    if (players.length) temper(w, players, true)
  }
  return w
}
/** Everything that lives out there. The further from the gate, the worse it gets. */
function settleWild(w: World): void {
  const swarm = WILD.filter(k => ENEMIES[k].swarm), rest = WILD.filter(k => !ENEMIES[k].swarm).flatMap(k => Array<EnemyId>(ENEMIES[k].weight).fill(k)), levelAt = (x: number) => Math.round(1 + (wildDepth(w.depth, outAt(x)) - 1) * 2)
  const camp = (x: number, y: number, rest: number, settle: () => number[]) => w.camps!.push({ x, y, ids: settle(), gone: 0, rest, settle }); w.camps = []
  for (const pack of w.map.packs) camp(pack.x, pack.y, 180, () => { const lead = pick(w.rng, rest), second = pick(w.rng, rest), crowd = pick(w.rng, swarm), leaders = 1 + (outAt(pack.x) > .4 ? 1 : 0) + (outAt(pack.x) > .75 ? 1 : 0); return pack.spots.map(([x, y], i) => spawn(w, i < leaders ? (i % 2 ? second : lead) : crowd, x, y, levelAt(pack.x) + int(w.rng, 0, 1), false).id) })
  camp(w.map.cell[0], w.map.cell[1], 600, () => [spawn(w, WILD_BOSS, w.map.cell[0], w.map.cell[1], Math.max(8, w.depth * 2), false).id]); w.born = w.nextId - 1
}
/** Put creatures near a point back where this player saw them, so a fair hit counts however far away they live.
 * Returns the way back: anything that pushed a creature meanwhile is kept. */
function asSeen(w: World, who: string, x: number, y: number, range: number): () => void {
  if (!w.past) return nothing
  const moved: [Enemy, number, number, number, number][] = []
  for (const e of w.enemies) { if (Math.hypot(e.x - x, e.y - y) > range) continue; const p = w.past(who, e); if (p) { moved.push([e, e.x, e.y, p[0], p[1]]); e.x = p[0]; e.y = p[1] } }
  return () => { for (const [e, nx, ny, px, py] of moved) { const dx = e.x - px, dy = e.y - py; e.x = nx; e.y = ny; if (dx || dy) move(w.map, e, dx, dy, Math.min(.45, e.r * .8)) } }
}
const nothing = () => {}
/** Out of everyone's sight, so nothing appears or changes in front of them. */
const unseen = (w: World, x: number, y: number) => Object.values(w.players).every(p => Math.hypot(p.x - x, p.y - y) > 27)
/** One second passing on a shared Reach: what was killed or dug out comes back, once nobody is there to see it. */
export function regrow(w: World, idle: Map<number, number>): void {
  const alive = new Set(w.enemies.map(e => e.id))
  for (const c of w.camps ?? []) {
    if (c.ids.some(id => alive.has(id))) { c.gone = 0; continue }
    if (++c.gone >= c.rest && unseen(w, c.x, c.y)) { c.gone = 0; c.ids = c.settle() }
  }
  for (const o of w.lodes) {
    if (o.left > 0) { idle.delete(o.id); continue }
    const t = (idle.get(o.id) ?? 0) + 1; idle.set(o.id, t); if (t >= 240 && unseen(w, o.x, o.y)) { o.left = w.map.lodes!.find(q => q.id === o.id)!.left; idle.delete(o.id) }
  }
}
/** How much stronger the world is for these people. A floor expects a certain level: past it, creatures follow
 * most of the way up. Each extra person adds to their life and to how hard they hit. */
export function challenge(depth: number, players: Player[]): { levels: number; hp: number; dmg: number } {
  const n = Math.max(1, players.length), lv = players.map(p => p.p.level), low = Math.min(...lv)
  // a strong friend must not make the place deadly for someone new
  const party = lv.length ? Math.min(low + 6, lv.reduce((a, b) => a + b) / n) : 1, over = party - (1 + (depth - 1) * SCALE.expect) - 1
  return { levels: Math.max(0, Math.round(over * SCALE.follow)), hp: 1 + SCALE.crowdHp * (n - 1), dmg: 1 + SCALE.crowdDmg * (n - 1) }
}
/** Match creatures to whoever is here now. Ones already met, or in sight, stay as they are unless `all`. */
export function temper(w: World, players: Player[], all = false): void {
  const c = challenge(w.wild ? 1 : w.depth, players); w.crowd = c
  for (const e of w.enemies) {
    if (e.minion || (!all && (e.hp < e.maxHp || e.warned || !unseen(w, e.x, e.y)))) continue
    // out in the Reach the far edge already matches how deep you have been, so only the near side needs lifting
    const deep = w.wild ? Math.max(0, c.levels - (e.base - 1)) : c.levels, q = might(e.kind, e.base + deep, e.overdue)
    e.level = q.level; e.hp = e.maxHp = Math.round(q.hp * c.hp); e.dmg = q.dmg * c.dmg
  }
}
/** Put a player at the start of a floor, ready to move. */
export function arrive(w: World, pl: Player, i = 0): void {
  pl.x = w.map.start[0] + (i % 3) * .7; pl.y = w.map.start[1] + Math.floor(i / 3) * .7; pl.tile = -1
  pl.recall = 0; pl.dig = null; pl.channel = 0; pl.blood = 0; pl.drain = []; pl.dash = 0; pl.dashSkill = null; pl.air = null; pl.blitz = null; pl.block = false; pl.stam = stamMax(pl.p); pl.guardDown = 0; pl.snared = 0; pl.spared = false; w.players[pl.id] = pl
}
export const overdueChance = (depth: number) => Math.min(OVERDUE.maxChance, OVERDUE.baseChance + OVERDUE.perDepth * (depth - 1))

/** Life and damage for a creature of this level. */
function might(kind: EnemyId, level: number, overdue: boolean): { level: number; hp: number; dmg: number } {
  const d = ENEMIES[kind], floor = level - 1
  if (overdue) level += OVERDUE.levels + Math.round(level * OVERDUE.levelShare)
  const up = level - 1
  return { level, hp: Math.round(d.hp * (1 + SCALE.hp * up) * (1 + SCALE.hpCurve * up) * (overdue ? OVERDUE.hpMult * (1 + OVERDUE.hpGrow * floor) : 1)), dmg: d.dmg * (1 + SCALE.dmg * up) * (1 + SCALE.dmgCurve * up) * (overdue ? OVERDUE.dmgMult * (1 + OVERDUE.dmgGrow * floor) : 1) }
}
export function spawn(w: World, kind: EnemyId, x: number, y: number, level: number, overdue: boolean): Enemy {
  const d = ENEMIES[kind], base = level, q = might(kind, level, overdue), hp = Math.round(q.hp * (w.crowd?.hp ?? 1)); level = q.level
  const e: Enemy = { base, id: w.nextId++, kind, level, overdue, x, y, hp, maxHp: hp, dmg: q.dmg * (w.crowd?.dmg ?? 1), r: d.r * (overdue ? 1.5 : 1), speed: d.speed * (overdue ? OVERDUE.speedMult : 1),
    state: 'idle', t: 0, wind: 1, pulse: 0, reach: [], title: '', minion: false, loot: 0, hunting: false, cd: between(w.rng, .3, 1), atk: 0, dx: 0, dy: 1, stun: 0, slow: 0, hexes: [], flash: 0, moving: false, hit: new Set(), warned: false }
  w.enemies.push(e)
  return e
}

export function sight(m: GameMap, x0: number, y0: number, x1: number, y1: number): boolean {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4)
  for (let i = 1; i < n; i++) if (solidAt(m, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) === 1) return false
  return true
}
function move(m: GameMap, o: { x: number; y: number }, dx: number, dy: number, r: number): boolean {
  const open = (x: number, y: number) => !solidAt(m, x - r, y - r) && !solidAt(m, x + r, y - r) && !solidAt(m, x - r, y + r) && !solidAt(m, x + r, y + r)
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .3))
  let clear = true
  for (let i = 0; i < steps; i++) {
    if (open(o.x + dx / steps, o.y)) o.x += dx / steps; else clear = false
    if (open(o.x, o.y + dy / steps)) o.y += dy / steps; else clear = false
  }
  return clear
}
const luckOf = (pl: Player) => pl.s.luck + (pl.buffs.lucky > 0 ? 100 : 0)

export function resistance(d: EnemyDef, el: Element): number { return d.weak.includes(el) ? 1.6 : d.resist.includes(el) ? .55 : 1 }

function hitEnemy(w: World, pl: Player, e: Enemy, power: number, el: Element, stun = 0, leech = 0): void {
  if (e.hp <= 0) return
  const s = pl.s, d = ENEMIES[e.kind]
  if (s.keys.has('kindled')) el = 'fire'
  let n = s.power * power * (1 + (s.dmgPct + (el === 'phys' ? 0 : s.elePct)) / 100) * between(w.rng, .9, 1.1)
  if (pl.buffs.rage > 0) n *= 1.6
  if (e.hexes.length) n *= 1.25
  if (pl.p.cls === 'haemancer') n *= 1.5 - .5 * Math.max(0, pl.hp) / s.maxHp
  if (s.keys.has('glass')) n *= 1.6
  if (s.keys.has('kindled')) n *= 1.2
  if (s.keys.has('bloodprice')) n *= 1.25
  if (s.keys.has('coldfire') && el !== 'phys') n *= 1.5
  if (s.keys.has('avalanche')) n *= 1 + Math.min(.6, s.armour / 1500)
  if (s.keys.has('crowdfed')) n *= 1 + Math.min(.6, .06 * w.enemies.filter(o => o.hp > 0 && Math.hypot(o.x - pl.x, o.y - pl.y) < 4).length)
  if (s.keys.has('longarm')) n *= .85
  if (s.keys.has('coinflip')) n *= rnd(w.rng) < .5 ? .4 : 2
  const crit = !s.keys.has('coldfire') && rnd(w.rng) * 100 < s.crit + luckOf(pl) * .12
  if (crit) n *= 1 + s.critMult / 100
  let res = resistance(d, el)
  if (d.guards && e.stun <= 0 && e.state !== 'windup' && e.state !== 'recover' && e.state !== 'hold') { const gx = pl.x - e.x, gy = pl.y - e.y; if ((gx * e.dx + gy * e.dy) / (Math.hypot(gx, gy) || 1) > .25) res *= .3 }
  n = Math.max(1, Math.round(n * res))
  const dealt = Math.min(n, e.hp)
  e.hp -= n; e.flash = .12
  if (s.keys.has('executioner') && !d.boss && e.hp > 0 && e.hp < e.maxHp * .15) e.hp = 0
  if (e.state === 'idle') wake(w, e)
  if (stun && !d.boss) { e.stun = Math.max(e.stun, e.overdue ? stun * OVERDUE.stunMult : stun); if (!e.overdue && (e.state === 'windup' || e.state === 'charge' || e.state === 'hold')) { e.state = 'recover'; e.t = .2 } }
  if (s.leech + leech) pl.hp = Math.min(s.maxHp, pl.hp + dealt * (s.leech + leech) / 100)
  w.events.push({ t: 'dmg', x: e.x, y: e.y - e.r * 2, n, crit, mark: res > 1 ? 'weak' : res < 1 ? 'resist' : '', mine: true })
  if (e.hp <= 0) slay(w, pl, e)
}

/** Rouse an enemy, and deeper down everyone standing near it. */
function wake(w: World, e: Enemy): void {
  e.state = 'chase'
  if (w.depth >= SCALE.alertDepth) for (const o of w.enemies) if (o.state === 'idle' && Math.hypot(o.x - e.x, o.y - e.y) < SCALE.alertRange && sight(w.map, e.x, e.y, o.x, o.y)) o.state = 'chase'
}
const pace = (e: Enemy) => Math.max(SCALE.minPace, 1 - SCALE.haste * (e.level - 1))

/** What a skill costs in life, or 0 if this character pays with focus. */
export function lifeCost(pl: Player, sk: Skill): number {
  return pl.p.cls === 'haemancer' ? pl.s.maxHp * sk.cost / 100 : pl.s.keys.has('bloodprice') ? sk.cost * .6 : 0
}
export const paysInBlood = (pl: Player) => pl.p.cls === 'haemancer' || pl.s.keys.has('bloodprice')
export const canPay = (pl: Player, sk: Skill) => paysInBlood(pl) ? !sk.cost || pl.hp > lifeCost(pl, sk) + 1 : pl.focus >= sk.cost
function addHex(e: Enemy, h: NonNullable<Skill['hex']>, element: Element, owner: string): void {
  // one hex per strength and caster: recasting refreshes it instead of stacking without limit
  const old = e.hexes.find(x => x.owner === owner && x.power === h.power)
  if (old) old.t = h.secs; else e.hexes.push({ t: h.secs, next: .5, power: h.power, element, owner })
}
function mend(w: World, by: Player, to: Player, part: number): void {
  const n = to.s.maxHp * part, over = to.hp + n - to.s.maxHp
  to.hp = Math.min(to.s.maxHp, to.hp + n)
  if (over > 0 && by.p.cls === 'wickpriest') { to.barrier = Math.max(to.barrier, Math.min(to.s.maxHp * .25, to.barrier + over)); to.barrierT = Math.max(to.barrierT, 5) }
  if (over < n) w.events.push({ t: 'heal', x: to.x, y: to.y - 1, n: Math.round(n - Math.max(0, over)) })
}
const alliesNear = (w: World, x: number, y: number, r: number) => Object.values(w.players).filter(p => !p.dead && Math.hypot(p.x - x, p.y - y) <= r + .3)

const hazard = (w: World, e: Enemy, x: number, y: number, r: number, dmg: number, element: Element, delay: number, life: number, extra: Partial<Hazard> = {}): void => { w.hazards.push({ x, y, r, delay, wait: delay, life, next: 0, once: life === 0, dmg, level: e.level, element, name: ENEMIES[e.kind].name, overdue: e.overdue, from: null, shards: 0, style: life ? 'pool' : 'burst', ...extra }) }
/** A lesser copy: from a split, or called by a boss. Worth a little experience and no loot. */
function minion(w: World, from: Enemy, kind: EnemyId, x: number, y: number, size: number): void {
  const at = solidAt(w.map, x, y) ? from : { x, y }, m = spawn(w, kind, at.x, at.y, from.overdue ? Math.max(1, from.level - OVERDUE.levels) : from.level, false)
  m.minion = true; m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp * size)); m.r *= .75; m.state = 'chase'; m.cd = .6
}

function slay(w: World, killer: Player, e: Enemy): void {
  const d = ENEMIES[e.kind]
  if (d.splits && !e.minion) for (const s of [-1, 1]) minion(w, e, e.kind, e.x + s * .5, e.y + .1, .4)
  if (d.explodes) hazard(w, e, e.x, e.y, e.overdue ? 2.6 : e.minion ? 1.2 : 1.6, e.dmg * 1.3, 'fire', .65, 0)
  w.events.push({ t: 'fx', kind: 'burst', x: e.x, y: e.y, ax: 0, ay: 0, r: e.r * 2.5, arc: 0, element: d.attacks[0]!.element })
  for (const pl of Object.values(w.players)) {
    if (pl.dead) continue
    // little to learn from things far below you
    const stale = Math.max(.1, Math.min(1, 1 - (pl.p.level - e.level - 1) * .12))
    const ups = gainXp(pl.p, stale * d.xp * (1 + .22 * (e.level - 1)) * (e.overdue ? OVERDUE.xpMult : 1) * (e.minion ? .2 : 1))
    pl.p.standing += e.overdue ? 20 : d.boss ? 12 : 1
    if (e.overdue) pl.p.overdueSlain++
    const b = pl.p.bounty
    if (b && b.enemy === e.kind && b.done < b.need && ++b.done === b.need) w.events.push({ t: 'say', who: pl.id, text: 'Bounty complete. Odile is holding your pay.', tone: 'good' })
    if (ups) { refresh(pl); pl.hp = pl.s.maxHp; pl.focus = pl.s.maxFocus; w.events.push({ t: 'level', who: pl.id }) }
  }
  if (killer.s.keys.has('pyre')) { w.events.push({ t: 'boom', x: e.x, y: e.y, r: 1.8, element: 'fire' }); for (const o of w.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < 1.8 + o.r) { const n = Math.max(1, Math.round(Math.min(e.maxHp * .12, killer.s.power * 2) * resistance(ENEMIES[o.kind], 'fire'))); o.hp = Math.max(1, o.hp - n); o.flash = .12; w.events.push({ t: 'dmg', x: o.x, y: o.y - o.r * 2, n, crit: false, mark: '', mine: true }) } }
  const drop = (gold: number, item: Item | null, who?: string) => w.drops.push({ id: w.nextId++, x: e.x + between(w.rng, -.5, .5), y: e.y + between(w.rng, -.4, .4), gold, item, t: 0, ...(who ? { who } : {}) })
  if (e.loot) drop(e.loot, null)
  if (e.title) for (const pl of Object.values(w.players)) if (pl.p.grudge?.name === e.title) { for (const it of pl.p.grudge.gear) drop(0, it, pl.id); pl.p.grudge = null; w.events.push({ t: 'returned', name: e.title }) }
  if (e.kind === WILD_BOSS) for (const pl of Object.values(w.players)) if (!pl.dead) { pl.sack.relic = (pl.sack.relic ?? 0) + 3; w.events.push({ t: 'dug', x: pl.x, y: pl.y, kind: 'relic', n: 3 }) }
  if (e.minion) return
  // everyone near enough rolls for themselves, whoever struck last: their own luck, their own class, their own things. Being down does not cost you your share.
  const rich = e.overdue || d.boss, all = Object.values(w.players), more = 1 + Math.min(SCALE.crowdLootMax, SCALE.crowdLoot * (all.length - 1))
  for (const pl of all) {
    if (pl !== killer && Math.hypot(pl.x - e.x, pl.y - e.y) > SCALE.lootRange) continue
    const luck = luckOf(pl), greed = pl.s.keys.has('usury') ? 2 : 1, find = (floor: 0 | 2 | 3) => drop(0, rollItem(w.rng, e.level, luck, floor, pl.p.cls), pl.id)
    const gold = int(w.rng, 2, 5) * (1 + e.level * .4) * (rich ? 10 : 1) * (pl.p.guild === 'ledger' ? 1.2 : 1) * greed
    if (rich || rnd(w.rng) < (d.swarm ? .16 : .5)) drop(Math.round(gold), null, pl.id)
    if (rich) { find(3); find(2); find(2) }
    else if (rnd(w.rng) < (d.swarm ? .022 : .12) * more * (1 + luck / 160) * (greed > 1 ? 1.5 : 1)) find(0)
  }
}

function hurt(w: World, pl: Player, raw: number, level: number, by: Enemy | null, name: string, overdue: boolean, from: [number, number] | null = by ? [by.x, by.y] : null): void {
  if (pl.dead || pl.iframes > 0) return
  if (pl.buffs.parry > 0) {
    w.events.push({ t: 'parry', x: pl.x, y: pl.y })
    if (by && by.hp > 0) {
      const dx = by.x - pl.x, dy = by.y - pl.y, q = Math.hypot(dx, dy) || 1
      hitEnemy(w, pl, by, 2.6, 'phys', .8)
      if (!ENEMIES[by.kind].boss) move(w.map, by, dx / q, dy / q, Math.min(.45, by.r * .8))
    }
    return
  }
  let n = raw * (overdue && pl.p.folk.ilse === 'freed' ? .85 : 1) * (pl.s.keys.has('usury') ? 1.2 : 1) * (1 - pl.s.armour / (pl.s.armour + 60 + 10 * level))
  let reflect = pl.s.thorns / 100
  if (pl.buffs.guard > 0) { n *= .3; reflect += .6 }
  n = Math.max(1, Math.round(n))
  if (pl.block && from) {
    const dx = from[0] - pl.x, dy = from[1] - pl.y
    if ((dx * pl.fx + dy * pl.fy) / (Math.hypot(dx, dy) || 1) > SHIELD.arc) {
      pl.recall = 0
      if (pl.blockT < SHIELD.perfect) { pl.buffs.guard = 1.5; if (by && by.hp > 0 && !ENEMIES[by.kind].boss) { by.stun = Math.max(by.stun, by.overdue ? .35 : 1); if (!by.overdue) { by.state = 'recover'; by.t = .2 } } w.events.push({ t: 'block', x: pl.x + pl.fx * .5, y: pl.y + pl.fy * .5, perfect: true }); return }
      const cost = (SHIELD.base + SHIELD.share * n / pl.s.maxHp) * (overdue ? 1.4 : 1) * (pl.p.cls === 'bulwark' ? .7 : 1)
      pl.stamWait = SHIELD.wait
      if (cost <= pl.stam) { pl.stam -= cost; w.events.push({ t: 'block', x: pl.x + pl.fx * .5, y: pl.y + pl.fy * .5, perfect: false }); return }
      n = Math.max(1, Math.round(n * (1 - pl.stam / cost))); pl.stam = 0; pl.guardDown = SHIELD.broken; pl.block = false; w.events.push({ t: 'broken', x: pl.x, y: pl.y })
    }
  }
  if (pl.barrier > 0) { const took = Math.min(pl.barrier, n); pl.barrier -= took; n = Math.round(n - took) }
  if (n > 0 && n >= pl.hp && rnd(w.rng) < Math.min(.5, luckOf(pl) / 250)) {
    pl.hp = Math.max(1, pl.hp); pl.iframes = .8
    w.events.push({ t: 'nearmiss', x: pl.x, y: pl.y })
    return
  }
  if (n >= pl.hp && pl.s.keys.has('secondwind') && !pl.spared) { pl.spared = true; pl.hp = Math.round(pl.s.maxHp * .35); pl.iframes = 1.2; w.events.push({ t: 'nearmiss', x: pl.x, y: pl.y }); return }
  pl.hp -= n; pl.hurt = n ? .2 : 0; pl.recall = 0
  w.events.push({ t: 'dmg', x: pl.x, y: pl.y - 1, n, crit: false, mark: '', mine: false })
  if (by && n > 0 && ENEMIES[by.kind].steals && pl.purse > 0) { const took = Math.min(pl.purse, Math.max(5, Math.round(pl.purse * .12))); pl.purse -= took; by.loot += took; w.events.push({ t: 'say', who: pl.id, text: `The ${ENEMIES[by.kind].name} took ${took} gold.`, tone: 'bad' }) }
  if (by && reflect > 0 && by.hp > 0) {
    const back = Math.max(1, Math.round(raw * reflect)); by.hp -= back; by.flash = .12
    w.events.push({ t: 'dmg', x: by.x, y: by.y - by.r * 2, n: back, crit: false, mark: '', mine: true })
    if (by.hp <= 0) slay(w, pl, by)
  }
  if (pl.hp <= 0) die(w, pl, name, overdue)
}

/** An ordinary death costs the run's haul. An Overdue death costs the haul, worn gear and carried gold. The vault is never touched. */
export function die(w: World, pl: Player, by: string, overdue: boolean): void {
  pl.dead = true; pl.hp = 0; pl.burden = false
  pl.snared = 0
  // you wake one floor back from where you fell, unless you were only visiting
  if (!w.wild && w.depth >= pl.p.floor) pl.p.floor = Math.max(1, w.depth - 1)
  const lost = [...pl.pack], gold = pl.purse, mats = pl.sack
  pl.pack = []; pl.purse = 0; pl.sack = {}; pl.dig = null
  if (overdue) {
    pl.p.overdueLosses++
    for (const k of Object.keys(pl.p.gear) as (keyof Profile['gear'])[]) {
      if (k === 'weapon' && pl.p.guild === 'unburied') continue
      lost.push(pl.p.gear[k]!); delete pl.p.gear[k]
    }
  }
  const killer = overdue ? w.enemies.filter(e => e.overdue && ENEMIES[e.kind].name === by).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0] : undefined
  if (killer) { const old = pl.p.grudge; pl.p.grudge = { kind: killer.kind, level: killer.level, depth: w.depth, name: killer.title || pick(w.rng, GRUDGE_NAMES.filter(n => n !== old?.name)), gear: [...lost, ...(old?.gear ?? [])].slice(0, 40) } }
  refresh(pl)
  w.events.push({ t: 'dead', who: pl.id, overdue, lost, gold, mats, by })
}
/** Handing over what was gathered at a shared gate. The pack stays on your back: there is no vault out there. */
export function unload(pl: Player): { items: number; gold: number; mats: number } { const pack = pl.pack; pl.pack = []; const out = bankHaul(pl); pl.pack = pack; return out }
export function bankHaul(pl: Player): { items: number; gold: number; mats: number } {
  let mats = 0; for (const k of MAT_IDS) { const n = pl.sack[k] ?? 0; if (n) { pl.p.mats[k] = (pl.p.mats[k] ?? 0) + n; mats += n } } pl.sack = {}; pl.dig = null
  const room = Math.max(0, STASH_MAX - pl.p.stash.length)
  const out = { items: Math.min(room, pl.pack.length), gold: pl.purse, mats }
  pl.p.stash.unshift(...pl.pack.slice(0, room)); pl.p.gold += pl.purse
  pl.pack = pl.pack.slice(room); pl.purse = 0; pl.burden = false
  return out
}
export const PACK_MAX = 20
/** Put something down at your feet. */
export function dropItem(w: World, pl: Player, from: Item[], id: string): boolean {
  const i = from.findIndex(x => x.id === id); if (i < 0) return false
  w.drops.push({ id: w.nextId++, x: pl.x + between(w.rng, -.5, .5), y: pl.y + between(w.rng, .1, .5), gold: 0, item: from.splice(i, 1)[0]!, t: 0 }); return true
}
/** What pressing the interact key would do from here. Items first, then people, then the stairs. */
export function reachable(w: World, pl: Player): { kind: 'item'; drop: Drop } | { kind: 'debtor'; id: DebtorId } | { kind: 'lode'; lode: Lode } | { kind: 'exit' } | null {
  const d = w.drops.filter(q => q.item && mayTake(pl, q) && q.item.rarity >= pl.filter && Math.hypot(q.x - pl.x, q.y - pl.y) < 1.5).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0]
  if (d) return { kind: 'item', drop: d }
  if (w.debtor && Math.hypot(w.map.cell[0] - pl.x, w.map.cell[1] - pl.y) < 2) return { kind: 'debtor', id: w.debtor }
  const o = w.lodes.filter(q => q.left > 0 && Math.hypot(q.x - pl.x, q.y - pl.y) < 1.7).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0]; if (o) return { kind: 'lode', lode: o }
  return Math.hypot(pl.x - w.map.exit[0], pl.y - w.map.exit[1]) < 1.8 ? { kind: 'exit' } : null
}
function take(w: World, pl: Player, d: Drop): void {
  if (!d.item) return
  if (!w.depth && pl.p.stash.length < STASH_MAX) { pl.p.stash.unshift(d.item); d.t = -1; w.events.push({ t: 'pickup', item: d.item }); return }
  if (pl.pack.length >= PACK_MAX) { w.events.push({ t: 'say', who: pl.id, text: 'Your pack is full. Drop something, or open a gate home.', tone: 'bad' }); return }
  pl.pack.push(d.item); d.t = -1; w.events.push({ t: 'pickup', item: d.item })
}
/** Digging takes a moment of standing still. A blow, a step or a swing stops it, but not what is already in the sack. */
function mine(w: World, pl: Player, inp: Input, dt: number): void {
  const d = pl.dig!, o = w.lodes.find(q => q.id === d.id)
  if (!o || o.left <= 0 || pl.moving || pl.dash > 0 || pl.hurt > 0 || pl.block || inp.use.some(Boolean) || pl.recall > 0) { pl.dig = null; return }
  const need = MATS[o.kind].dig, was = Math.floor(d.t / .34); d.t += dt; if (Math.floor(d.t / .34) > was) w.events.push({ t: 'chip', x: o.x, y: o.y, kind: o.kind })
  if (d.t < need) return
  const n = (o.kind === 'relic' ? 1 : int(w.rng, 1, 2)) + (rnd(w.rng) * 260 < luckOf(pl) ? 1 : 0); pl.sack[o.kind] = (pl.sack[o.kind] ?? 0) + n; w.events.push({ t: 'dug', x: o.x, y: o.y, kind: o.kind, n })
  if (--o.left > 0) d.t = 0; else pl.dig = null
}
export const freeCost = (p: Profile) => 60 + p.level * 25
/** The best thing you have on, apart from your weapon. What the orchard asks for. */
export const keepsake = (p: Profile): Slot | null => (Object.keys(p.gear) as Slot[]).filter(k => k !== 'weapon' && p.gear[k]).sort((a, b) => { const v = (i: Item) => i.rarity * 6 + i.ilvl; return v(p.gear[b]!) - v(p.gear[a]!) })[0] ?? null
export const canFree = (pl: Player, id: DebtorId) => id === 'orr' ? pl.p.gold + pl.purse >= freeCost(pl.p) : id === 'wenna' ? !!keepsake(pl.p) : true
/** The one decision nobody makes for you. */
export function settle(w: World, pl: Player, id: DebtorId, free: boolean): boolean {
  if (w.debtor !== id || pl.p.folk[id] || (free && !canFree(pl, id))) return false
  pl.p.folk[id] = free ? 'freed' : 'taken'; w.debtor = null
  if (free) {
    if (id === 'maren') for (const e of w.enemies) { e.state = 'chase'; e.hunting = true }
    if (id === 'orr') { let c = freeCost(pl.p); const own = Math.min(pl.purse, c); pl.purse -= own; c -= own; pl.p.gold -= c }
    if (id === 'pell') pl.burden = true
    if (id === 'wenna') delete pl.p.gear[keepsake(pl.p)!]
    if (id === 'ilse') { const e = spawn(w, 'rootwarden', w.map.exit[0], w.map.exit[1], 1 + (w.depth - 1) * 2, true); e.state = 'chase'; e.hunting = true; e.warned = true; pl.tile = -1; w.events.push({ t: 'overdue', name: ENEMIES.rootwarden.name }) }
    if (id === 'corin') pl.p.points -= 2
    pl.p.standing += 15
  } else {
    const put = (gold: number, item: Item | null) => w.drops.push({ id: w.nextId++, x: w.map.cell[0] + .6, y: w.map.cell[1] + .8, gold, item, t: 0, who: pl.id })
    if (id === 'maren') put(0, rollItem(w.rng, Math.max(1, w.depth * 2), 60, 3, pl.p.cls)); if (id === 'orr') put(300 + pl.p.level * 60, null); if (id === 'pell') pl.p.points += 3
    if (id === 'wenna') { gainXp(pl.p, xpFor(pl.p.level) - pl.p.xp); w.events.push({ t: 'level', who: pl.id }) }
    if (id === 'ilse') for (let i = 0; i < 2; i++) put(0, rollItem(w.rng, Math.max(1, w.depth * 2), 60, 3, pl.p.cls))
    if (id === 'corin') pl.p.points += 5
  }
  refresh(pl); return true
}
export function revive(pl: Player): void { pl.burden = false; refresh(pl); pl.dead = false; pl.hp = pl.s.maxHp; pl.focus = pl.s.maxFocus; pl.cds = [0, 0, 0, 0]; pl.buffs = { guard: 0, rage: 0, lucky: 0, parry: 0 }; pl.barrier = 0; pl.combo = 0; pl.wick = 1; pl.gutter = 0; pl.channel = 0; pl.blood = 0; pl.drain = []; pl.recall = 0; pl.dash = 0; pl.dashSkill = null; pl.swing = 0; pl.air = null; pl.blitz = null; pl.block = false; pl.stam = stamMax(pl.p); pl.guardDown = 0 }

/** Where the player is pointing, no further than `range` and never past a wall. */
function aimPoint(w: World, pl: Player, range: number): [number, number] {
  const far = Math.min(range, pl.aim)
  let x = pl.x, y = pl.y
  for (let q = .25; q <= far; q += .25) { if (solidAt(w.map, pl.x + pl.fx * q, pl.y + pl.fy * q) === 1) break; x = pl.x + pl.fx * q; y = pl.y + pl.fy * q }
  return [x, y]
}

/** Basic attacks that are held down rather than clicked. */
function hold(w: World, pl: Player, held: boolean, dt: number): void {
  const sk = CLASSES[pl.p.cls].skills[0], s = pl.s, area = 1 + s.area / 100
  if (sk.kind !== 'gather' && sk.kind !== 'beam') return
  if (sk.kind === 'beam') {
    if (pl.gutter > 0) { held = false; if ((pl.gutter -= dt) <= 0) { pl.gutter = 0; pl.wick = .4 } }
    else if (held) { if ((pl.wick -= dt / WICK.burn) <= 0) { pl.wick = 0; pl.gutter = WICK.gutter; held = false; w.events.push({ t: 'gutter', x: pl.x, y: pl.y }) } }
    else pl.wick = Math.min(1, pl.wick + dt / WICK.regrow * (1 + s.cdr / 100))
  }
  if (held && pl.cds[0]! > 0 && !pl.channel) return
  if (held) { if (!pl.channel) pl.pulse = 0; pl.channel += dt; pl.pulse -= dt; pl.recall = 0 }
  if (sk.kind === 'beam') {
    if (!held) { if (pl.channel) pl.cds[0] = sk.cd; pl.channel = 0; pl.beam = 0; return }
    let len = 0
    while (len < sk.range && solidAt(w.map, pl.x + pl.fx * (len + .15), pl.y + pl.fy * (len + .15)) !== 1) len += .15
    pl.beam = len
    if (pl.pulse > 0) return
    pl.pulse += .15
    const on = (x: number, y: number, r: number) => { const dx = x - pl.x, dy = y - pl.y, along = dx * pl.fx + dy * pl.fy; return along > -.2 && along < len + r && Math.abs(dx * pl.fy - dy * pl.fx) < r + .3 * area }
    for (const e of [...w.enemies]) if (e.hp > 0 && on(e.x, e.y, e.r)) hitEnemy(w, pl, e, sk.power * (1 + Math.min(1, pl.channel / 2) * .8), sk.element as Element)
    for (const a of Object.values(w.players)) if (a !== pl && !a.dead && on(a.x, a.y, .3)) mend(w, pl, a, .004)
    return
  }
  if (held && pl.blood < 100) {
    if (pl.pulse > 0) return
    pl.pulse += .25
    const near = w.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - pl.x, e.y - pl.y) < 5.5 && sight(w.map, pl.x, pl.y, e.x, e.y)).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y)).slice(0, 5)
    pl.drain = near.map(e => e.id)
    pl.blood = Math.min(100, pl.blood + 5 + near.length * 5)
    if (near.length) for (const e of near) hitEnemy(w, pl, e, .2, 'phys')
    else if (pl.hp > s.maxHp * .1) pl.hp -= s.maxHp * .01
    return
  }
  if (pl.blood > 0) {
    const [x, y] = aimPoint(w, pl, sk.range), q = pl.blood / 100, t = .12 + Math.hypot(x - pl.x, y - pl.y) * .03
    w.bursts.push({ style: 'blood', t, total: t, sx: pl.x, sy: pl.y, x, y, r: (1 + q * (sk.radius! - 1)) * area, power: .3 + q * (sk.power - .3), element: s.keys.has('kindled') ? 'fire' : 'phys', owner: pl.id })
    pl.swing = .2; pl.swingSkill = 0; pl.cds[0] = sk.cd; w.events.push({ t: 'swing' })
  }
  pl.channel = 0; pl.blood = 0; pl.drain = []
}

/** Everything around a point is struck and thrown back. */
function slam(w: World, pl: Player, x: number, y: number, r: number, power: number, el: Element, stun = 0, push = 0): number {
  let n = 0
  for (const e of [...w.enemies]) { const dx = e.x - x, dy = e.y - y, q = Math.hypot(dx, dy); if (e.hp <= 0 || q > r + e.r || !sight(w.map, x, y, e.x, e.y)) continue; n++; hitEnemy(w, pl, e, power, el, stun); shove(w, e, dx, dy, push) }
  return n
}
const shove = (w: World, e: Enemy, dx: number, dy: number, push: number): void => { const q = Math.hypot(dx, dy) || 1; if (push && !ENEMIES[e.kind].boss) move(w.map, e, dx / q * push * (e.overdue ? .3 : 1), dy / q * push * (e.overdue ? .3 : 1), Math.min(.45, e.r * .8)) }
const crack = (w: World, pl: Player, x: number, y: number, a: number, left: number, r: number, power: number, el: Element, stun: number, push: number): void => { w.waves.push({ x, y, dx: Math.cos(a), dy: Math.sin(a), left, next: 0, r, power, stun, push, element: el, owner: pl.id, hits: new Set() }) }
/** Something falling from above. It is marked on the ground from `total` seconds out. */
const drop = (w: World, pl: Player, style: SkyStyle, x: number, y: number, r: number, power: number, el: Element, t: number, total: number, extra: Partial<Burst> = {}): void => { w.bursts.push({ style, t, total, sx: x, sy: y, x, y, r, power, element: el, owner: pl.id, ...extra }); if (style !== 'coin') w.events.push({ t: 'fall', x, y, style }) }
/** Enemies a lightning step could reach, least struck first, then nearest. */
const marks = (w: World, pl: Player, range: number, hits: Record<number, number> = {}) => w.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - pl.x, e.y - pl.y) < range && sight(w.map, pl.x, pl.y, e.x, e.y)).sort((a, b) => (hits[a.id] ?? 0) - (hits[b.id] ?? 0) || Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))

function cast(w: World, pl: Player, i: number): void {
  const base = CLASSES[pl.p.cls].skills[i]!, s = pl.s, step = base.chain ? pl.combo % base.chain.length : 0, blow = base.chain?.[step], last = !!blow && step === base.chain!.length - 1, sk: Skill = { ...base, ...blow }, held = baseOf(pl.p.gear.weapon)
  if (!i && held?.reach && sk.kind === 'cone') { sk.range += held.reach; if (held.element) { sk.arc = (sk.arc ?? 1) * .75; if (last) sk.quake = 4.5 } }
  if (held?.element && sk.element === 'phys') sk.element = held.element
  if (pl.cds[i]! > 0 || pl.dash > 0 || sk.kind === 'gather' || sk.kind === 'beam') return
  if (!canPay(pl, sk)) return
  if (sk.kind === 'blitz' && !marks(w, pl, sk.range).length) return
  if (paysInBlood(pl)) pl.hp -= lifeCost(pl, sk); else pl.focus -= sk.cost
  pl.cds[i] = i && s.keys.has('echo') && rnd(w.rng) < .25 ? .25 : sk.cd * (1 - s.cdr / 100); pl.swing = pl.swingMax = last ? .34 : sk.kind === 'sky' ? .45 : .2; pl.swingSkill = i; pl.act = blow?.pose ?? (sk.kind === 'sky' ? 'c' : sk.kind === 'wave' ? 'o' : 'a'); pl.recall = 0
  if (blow && !base.chainHit) { pl.combo = (step + 1) % base.chain!.length; pl.comboT = sk.cd + .9 }
  if (sk.lunge) move(w.map, pl, pl.fx * sk.lunge, pl.fy * sk.lunge, .28)
  const area = 1 + s.area / 100, el = sk.element === 'random' ? pick(w.rng, ['phys', 'fire', 'frost', 'storm', 'radiant', 'void'] as const) : sk.element
  const gamble = sk.gamble ? (rnd(w.rng) < .5 + Math.min(.2, luckOf(pl) / 700) ? 2 : .5) : 1
  if (sk.gamble) w.events.push({ t: 'say', who: pl.id, text: gamble > 1 ? 'Heads.' : 'Tails.', tone: gamble > 1 ? 'good' : 'bad' })
  w.events.push({ t: 'swing' })
  const fx = (kind: 'cone' | 'nova' | 'dash', r: number) => w.events.push({ t: 'fx', kind, x: pl.x, y: pl.y, ax: pl.fx, ay: pl.fy, r, arc: sk.arc ?? 0, style: pl.p.cls + i + (blow ? 'abcd'[step] : ''), element: s.keys.has('kindled') ? 'fire' : el })
  if (sk.kind === 'cone') {
    fx('cone', sk.range * area)
    let landed = false
    for (const e of [...w.enemies]) {
      const dx = e.x - pl.x, dy = e.y - pl.y, dist = Math.hypot(dx, dy)
      if (dist > sk.range * area + e.r || (dist > .6 && Math.acos(Math.min(1, Math.max(-1, (dx * pl.fx + dy * pl.fy) / dist))) > sk.arc! / 2 + e.r / dist) || !sight(w.map, pl.x, pl.y, e.x, e.y)) continue
      landed = true
      hitEnemy(w, pl, e, sk.power, el, sk.stun, sk.leech)
      if (sk.hex) addHex(e, sk.hex, el, pl.id)
      shove(w, e, dx, dy, sk.push ?? .25)
    }
    if (landed && base.chainHit) pl.combo = (pl.combo + 1) % base.chain!.length
    if (landed && last) w.events.push({ t: 'impact', big: false })
    if (sk.quake) crack(w, pl, pl.x + pl.fx, pl.y + pl.fy, Math.atan2(pl.fy, pl.fx), sk.quake, .6, sk.power * .35, s.keys.has('kindled') ? 'fire' : el, 0, .2)
  } else if (sk.kind === 'nova') {
    fx('nova', sk.range * area)
    if (sk.heal) for (const a of alliesNear(w, pl.x, pl.y, sk.range * area)) mend(w, pl, a, sk.heal)
    for (const e of [...w.enemies]) if ((!sk.onlyHexed || e.hexes.length) && Math.hypot(e.x - pl.x, e.y - pl.y) <= sk.range * area + e.r && sight(w.map, pl.x, pl.y, e.x, e.y)) { if (sk.onlyHexed) w.events.push({ t: 'boil', x: e.x, y: e.y }); hitEnemy(w, pl, e, sk.power * gamble, el, sk.stun) }
  } else if (sk.kind === 'dash') {
    const far = sk.slam ? Math.max(1.6, Math.min(sk.range, pl.aim)) : sk.range, secs = sk.slam ? .38 : .2
    if (!sk.slam) fx('dash', far)
    pl.dash = secs; pl.iframes = secs + .05; pl.dvx = pl.fx * far / secs; pl.dvy = pl.fy * far / secs; pl.swing = 0; pl.dashSkill = sk; pl.dashHit = new Set()
  } else if (sk.kind === 'shot') {
    const n = sk.count ?? 1, a0 = Math.atan2(pl.fy, pl.fx)
    for (let k = 0; k < n; k++) {
      const a = a0 + (k - (n - 1) / 2) * .2
      w.shots.push({ bounce: sk.bounce, returns: sk.returns, hex: sk.hex, x: pl.x, y: pl.y, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life: sk.range / 12, r: .22 * area, element: s.keys.has('kindled') ? 'fire' : el, mine: true, owner: pl.id, dmg: 0, power: sk.power * gamble, gamble, level: 0, overdue: false, hits: new Set() })
    }
  } else if (sk.kind === 'zone') {
    const [x, y] = sk.follow ? [pl.x, pl.y] : aimPoint(w, pl, sk.range)
    w.zones.push({ x, y, r: sk.radius! * area, life: sk.dur!, max: sk.dur!, next: 0, rate: sk.rate ?? .5, owner: pl.id, element: s.keys.has('kindled') ? 'fire' : el, power: sk.power, heal: sk.heal ?? 0, slow: !!sk.slow, follow: !!sk.follow, finale: sk.finale, style: sk.follow ? 'hands' : sk.heal ? 'vigil' : 'bog' })
  } else if (sk.kind === 'lob') {
    const [x0, y0] = aimPoint(w, pl, sk.range), n = sk.count ?? 1
    for (let k = 0; k < n; k++) { const a = k * 6.283 / n + pl.aim, q = n > 1 ? 1.15 : 0, wall = q && solidAt(w.map, x0 + Math.cos(a) * q, y0 + Math.sin(a) * q) === 1, x = wall ? x0 : x0 + Math.cos(a) * q, y = wall ? y0 : y0 + Math.sin(a) * q, t = .2 + k * .07 + Math.hypot(x - pl.x, y - pl.y) * .05
    w.bursts.push({ style: 'seed', t, total: t, sx: pl.x, sy: pl.y, x, y, r: sk.radius! * area, power: sk.power, element: s.keys.has('kindled') ? 'fire' : el, owner: pl.id, hex: sk.hex }) }
  } else if (sk.kind === 'wave') {
    crack(w, pl, pl.x + pl.fx * .5, pl.y + pl.fy * .5, Math.atan2(pl.fy, pl.fx), sk.range, sk.radius! * area, sk.power, s.keys.has('kindled') ? 'fire' : el, sk.stun ?? 0, sk.push ?? 0)
  } else if (sk.kind === 'sky') {
    const [x, y] = aimPoint(w, pl, sk.range), hot = s.keys.has('kindled') ? 'fire' : el, R = sk.rain, t = sk.delay!
    if (R) for (let k = 0; k < R.n; k++) { const a = rnd(w.rng) * 6.283, q = Math.sqrt(rnd(w.rng)) * (sk.radius! + .5), cx = x + Math.cos(a) * q, cy = y + Math.sin(a) * q, ok = solidAt(w.map, cx, cy) !== 1; drop(w, pl, 'coin', ok ? cx : x, ok ? cy : y, R.r * area, R.power * gamble, hot, .4 + k * .11, .4) }
    drop(w, pl, sk.sky!, x, y, sk.radius! * area, sk.power * gamble, hot, t, R ? .5 : t, { stun: sk.stun, push: sk.push, after: sk.after })
  } else if (sk.kind === 'leap') {
    const [x, y] = aimPoint(w, pl, sk.range); pl.air = { t: .6, total: .6, sx: pl.x, sy: pl.y, x, y, skill: sk }; pl.iframes = .75; pl.swing = 0; pl.snared = 0
  } else if (sk.kind === 'blitz') {
    pl.blitz = { left: sk.count!, next: 0, skill: sk, hits: {} }; pl.iframes = .3; pl.snared = 0
  } else if (sk.kind === 'tide') {
    w.bursts.push({ style: 'tide', t: .6, total: .6, sx: pl.x, sy: pl.y, x: pl.x, y: pl.y, r: sk.range * area, power: sk.power, element: s.keys.has('kindled') ? 'fire' : el, owner: pl.id })
  } else if (sk.kind === 'ward') {
    fx('nova', Math.max(1.3, sk.range * area))
    for (const a of sk.range ? alliesNear(w, pl.x, pl.y, sk.range * area) : [pl]) { a.barrier = Math.max(a.barrier, a.s.maxHp * sk.barrier!); a.barrierT = sk.dur! }
  } else {
    pl.buffs[sk.buff!] = sk.dur!
    if (sk.buff === 'rage') pl.hp = Math.max(1, pl.hp - s.maxHp * .15)
    fx('nova', 1.2)
  }
}

export function step(w: World, inputs: Record<string, Input>, dt: number): void {
  w.time += dt
  const players = Object.values(w.players)
  for (const pl of players) {
    if (pl.dead) continue
    const undo = asSeen(w, pl.id, pl.x, pl.y, 16), mark = w.events.length, own = !pl.blitz, inp = inputs[pl.id] ?? noInput(), s = pl.s, tick = (v: number) => Math.max(0, v - dt)
    pl.cds = pl.cds.map(tick); pl.swing = tick(pl.swing); pl.iframes = tick(pl.iframes); pl.hurt = tick(pl.hurt); pl.dodgeCd = tick(pl.dodgeCd); pl.snared = tick(pl.snared); pl.guardDown = tick(pl.guardDown); pl.stamWait = tick(pl.stamWait)
    if (pl.comboT > 0 && (pl.comboT = tick(pl.comboT)) === 0) pl.combo = 0
    const full = stamMax(pl.p), up = inp.block && full > 0 && w.depth > 0 && pl.guardDown <= 0 && pl.swing <= 0 && pl.dash <= 0 && !pl.air && !pl.blitz && !pl.channel
    if (up) { if (!pl.block) pl.blockT = pl.lowered > SHIELD.rest ? 0 : 1; else pl.blockT += dt; pl.lowered = 0; pl.recall = 0 } else pl.lowered += dt
    if (inp.block && !pl.block && !full && w.depth && pl.lowered > 3) { pl.lowered = 0; w.events.push({ t: 'say', who: pl.id, text: 'You need a shield in your other hand to block.', tone: 'plain' }) }
    pl.block = up; if (pl.stamWait <= 0 && !up) pl.stam = pl.stam + SHIELD.regen * dt * (pl.p.cls === 'bulwark' ? 1.3 : 1); pl.stam = Math.min(full, pl.stam)
    pl.barrierT = tick(pl.barrierT); if (pl.barrierT === 0) pl.barrier = 0
    for (const b of ['guard', 'rage', 'lucky', 'parry'] as const) pl.buffs[b] = tick(pl.buffs[b])
    pl.focus = Math.min(s.maxFocus, pl.focus + s.focusRegen * dt)
    pl.hp = Math.min(s.maxHp, pl.hp + s.regen * dt * (w.depth ? 1 : 20))
    const al = Math.hypot(inp.ax, inp.ay)
    pl.aim = al
    if (al > .01 && pl.dash <= 0 && !pl.air && !pl.blitz) { pl.fx = inp.ax / al; pl.fy = inp.ay / al }
    const ml = Math.hypot(inp.mx, inp.my)
    pl.moving = ml > .1
    if (pl.air) {
      const a = pl.air, sk = a.skill; a.t -= dt; pl.iframes = Math.max(pl.iframes, .1)
      const q = 1 - Math.max(0, a.t) / a.total; pl.x = a.sx + (a.x - a.sx) * q; pl.y = a.sy + (a.y - a.sy) * q
      if (a.t <= 0) {
        const el = s.keys.has('kindled') ? 'fire' : sk.element as Element, r = sk.radius! * (1 + s.area / 100), a0 = Math.atan2(pl.fy, pl.fx); pl.air = null; pl.iframes = .2; pl.swing = pl.swingMax = .3; pl.act = 'o'
        slam(w, pl, pl.x, pl.y, r, sk.power, el, sk.stun, .8); w.events.push({ t: 'slam', x: pl.x, y: pl.y, r }, { t: 'impact', big: true })
        for (let i = 0; i < sk.count!; i++) crack(w, pl, pl.x, pl.y, a0 + i / sk.count! * 6.283, 5, .6, 1.1, el, 0, .3)
      }
    } else if (pl.blitz) {
      const b = pl.blitz; pl.iframes = Math.max(pl.iframes, .2)
      if ((b.next -= dt) <= 0) {
        b.next += .1; const e = b.left > 0 ? marks(w, pl, b.skill.range, b.hits)[0] : undefined
        if (e) {
          b.left--; b.hits[e.id] = (b.hits[e.id] ?? 0) + 1
          // come out on the far side, or as near to it as the walls allow
          const x = pl.x, y = pl.y, dx = e.x - x, dy = e.y - y, q = Math.hypot(dx, dy) || 1; move(w.map, pl, dx / q * (q + e.r + .5), dy / q * (q + e.r + .5), .28)
          const mx = pl.x - x, my = pl.y - y, l = Math.hypot(mx, my) || 1; pl.fx = dx / q; pl.fy = dy / q; pl.swing = pl.swingMax = .1; pl.act = b.left % 2 ? 'a' : 'f'
          w.events.push({ t: 'fx', kind: 'dash', style: 'blitz', x, y, ax: mx / l, ay: my / l, r: l, arc: 0, element: s.keys.has('kindled') ? 'fire' : 'storm' }, { t: 'swing' }); hitEnemy(w, pl, e, b.skill.power, b.skill.element as Element, .25)
        } else { pl.blitz = null; pl.iframes = .35; w.events.push({ t: 'fx', kind: 'nova', x: pl.x, y: pl.y, ax: 0, ay: 0, r: 2, arc: 0, element: s.keys.has('kindled') ? 'fire' : 'storm' }, { t: 'impact', big: true }); slam(w, pl, pl.x, pl.y, 2, .8, 'storm', .4, .5) }
      }
    } else if (pl.dash > 0) {
      move(w.map, pl, pl.dvx * dt, pl.dvy * dt, .28); pl.dash = tick(pl.dash)
      if (pl.dashSkill) for (const e of [...w.enemies]) if (!pl.dashHit.has(e.id) && Math.hypot(e.x - pl.x, e.y - pl.y) < e.r + .9) { pl.dashHit.add(e.id); hitEnemy(w, pl, e, pl.dashSkill.power, pl.dashSkill.element as Element, .4) }
      if (pl.dash === 0) {
        const q = pl.dashSkill?.slam; if (q) { const r = q.r * (1 + s.area / 100); pl.swing = pl.swingMax = .3; pl.act = 'o'; w.events.push({ t: 'slam', x: pl.x, y: pl.y, r }, { t: 'swing' }); if (slam(w, pl, pl.x, pl.y, r, q.power, pl.dashSkill!.element as Element, q.stun, .5)) w.events.push({ t: 'impact', big: false }) }
        pl.dashSkill = null
      }
    } else {
      if (inp.dodge && pl.dodgeCd <= 0 && !s.keys.has('immovable') && !pl.air && !pl.blitz) {
        const dx = ml > .1 ? inp.mx / ml : pl.fx, dy = ml > .1 ? inp.my / ml : pl.fy
        pl.dash = .2; pl.dvx = dx * 13; pl.dvy = dy * 13; pl.iframes = .28; pl.dodgeCd = .9; pl.recall = 0; pl.snared = 0
      } else if (pl.moving && pl.snared <= 0) {
        const v = 4.6 * (1 + Math.max(-40, s.speed) / 100) * (pl.block ? .45 : pl.swing > 0 || pl.channel > 0 ? .55 : 1) * dt / Math.max(1, ml)
        move(w.map, pl, inp.mx * v, inp.my * v, .28); pl.recall = 0
      }
      if (w.depth) for (let i = 3; i >= 0; i--) if (inp.use[i] && !pl.air && !pl.blitz && !(pl.block && !i)) cast(w, pl, i)
      if (w.depth) hold(w, pl, inp.use[0] && !pl.block, dt)
    }
    if (w.depth) {
      if (inp.recall && pl.recall === 0) pl.recall = .001
      if (pl.recall > 0 && (pl.recall += dt) > 2.5) { pl.recall = 0; w.events.push({ t: 'home', who: pl.id, ...bankHaul(pl) }) }
      if (inp.take) { const d = w.drops.find(q => q.id === inp.take && q.t >= .3 && mayTake(pl, q)); if (d && Math.hypot(d.x - pl.x, d.y - pl.y) < 3.5) take(w, pl, d); else if (d) w.events.push({ t: 'say', who: pl.id, text: 'Too far away.', tone: 'plain' }) }
      if (inp.interact) {
        const at = reachable(w, pl), boss = w.enemies.find(e => ENEMIES[e.kind].boss)
        if (at?.kind === 'item') take(w, pl, at.drop); else if (at?.kind === 'debtor') w.events.push({ t: 'debtor', id: at.id }); else if (at?.kind === 'lode') { if (pl.dig?.id !== at.lode.id) pl.dig = { id: at.lode.id, t: 0 } }
        else if (at && w.wild) w.events.push({ t: 'home', who: pl.id, walked: true, ...(w.shared ? unload(pl) : bankHaul(pl)) })
        else if (at) w.events.push(boss ? { t: 'say', who: pl.id, text: `${ENEMIES[boss.kind].name} holds the stairs.`, tone: 'bad' } : { t: 'descend' })
      }
      if (pl.dig) mine(w, pl, inp, dt)
      const tile = Math.floor(pl.y) * w.map.w + Math.floor(pl.x)
      if (tile !== pl.tile) { pl.tile = tile; pl.field = flow(w.map, Math.floor(pl.x), Math.floor(pl.y), w.enemies.some(e => e.hunting) ? 400 : 26) }
    }
    undo()
    if (own) for (let i = mark; i < w.events.length; i++) w.events[i]!.by = pl.id
  }
  const alive = players.filter(p => !p.dead)
  for (const b of w.bursts) {
    const o = w.players[b.owner]; b.t -= dt
    if (!o || o.dead) { b.t = -1; continue }
    if (b.style === 'tide') {
      b.x = o.x; b.y = o.y
      for (const e of w.enemies) { const dx = o.x - e.x, dy = o.y - e.y, q = Math.hypot(dx, dy); if (q < b.r + 1.5 && q > 1.1 && !ENEMIES[e.kind].boss && sight(w.map, o.x, o.y, e.x, e.y)) move(w.map, e, dx / q * 5 * dt * (e.overdue ? .4 : 1), dy / q * 5 * dt * (e.overdue ? .4 : 1), Math.min(.45, e.r * .8)) }
    }
    if (b.t > 0) continue
    const undo = asSeen(w, b.owner, b.x, b.y, b.r + 4)
    if (b.style !== 'blood' && b.style !== 'seed' && b.style !== 'tide') {
      w.events.push({ t: 'fx', kind: b.style, x: b.x, y: b.y, ax: 0, ay: 0, r: b.r, arc: 0, element: b.element }); slam(w, o, b.x, b.y, b.r, b.power, b.element, b.stun, b.push); undo()
      if (b.style !== 'coin') w.events.push({ t: 'impact', big: true })
      if (b.after) w.zones.push({ x: b.x, y: b.y, r: b.r * (b.after.style === 'crater' ? .8 : 1), life: b.after.life, max: b.after.life, next: .5, rate: .5, owner: b.owner, element: b.element, power: b.after.power, heal: b.after.heal, slow: false, follow: false, style: b.after.style })
      continue
    }
    w.events.push({ t: 'fx', kind: b.style, x: b.x, y: b.y, ax: 0, ay: 0, r: b.r, arc: 0, element: b.element })
    for (const e of [...w.enemies]) if (e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) <= b.r + e.r && sight(w.map, b.x, b.y, e.x, e.y)) { hitEnemy(w, o, e, b.power, b.element); if (b.hex) addHex(e, b.hex, b.element, b.owner) }
    undo()
    if (b.style === 'seed') w.zones.push({ x: b.x, y: b.y, r: b.r, life: 2, max: 2, next: .5, rate: .5, owner: b.owner, element: b.element, power: .12, heal: 0, slow: false, follow: false, style: 'thorns', hex: b.hex })
  }
  w.bursts = w.bursts.filter(b => b.t > 0)
  for (const v of w.waves) {
    const o = w.players[v.owner]; if (!o || o.dead) { v.left = 0; continue }
    for (v.next -= dt; v.next <= 0 && v.left > 0; v.next += .035) {
      if (solidAt(w.map, v.x, v.y) === 1) { v.left = 0; break }
      w.events.push({ t: 'rift', x: v.x, y: v.y, r: v.r, element: v.element, first: !v.hits.has(-1) }); v.hits.add(-1)
      const undo = asSeen(w, v.owner, v.x, v.y, v.r + 4)
      for (const e of [...w.enemies]) if (e.hp > 0 && !v.hits.has(e.id) && Math.hypot(e.x - v.x, e.y - v.y) < v.r + e.r) { v.hits.add(e.id); hitEnemy(w, o, e, v.power, v.element, v.stun); shove(w, e, v.dx, v.dy, v.push) }
      undo()
      v.x += v.dx * .45; v.y += v.dy * .45; v.left -= .45
    }
  }
  w.waves = w.waves.filter(v => v.left > 0)
  for (const z of w.zones) {
    const o = w.players[z.owner]; z.life -= dt
    if (!o || o.dead) { z.life = 0; continue }
    if (z.follow) { z.x = o.x; z.y = o.y }
    if (z.finale && z.life <= 0) { const [x, y] = aimPoint(w, o, 3); drop(w, o, z.finale.sky, x, y, z.finale.r * (1 + o.s.area / 100), z.finale.power, z.element, .4, .4, { stun: z.finale.stun, push: .8 }) }
    if ((z.next -= dt) > 0) continue
    z.next += z.rate
    if (z.heal) for (const a of alliesNear(w, z.x, z.y, z.r)) mend(w, o, a, z.heal)
    for (const e of [...w.enemies]) if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r && sight(w.map, z.x, z.y, e.x, e.y)) { if (z.slow) e.slow = z.rate + .15; hitEnemy(w, o, e, z.power, z.element); if (z.hex) addHex(e, z.hex, z.element, z.owner) }
  }
  w.zones = w.zones.filter(z => z.life > 0)
  for (const e of [...w.enemies]) {
    e.slow = Math.max(0, e.slow - dt)
    for (const h of e.hexes) { h.t -= dt; const o = w.players[h.owner]; if (o && !o.dead && e.hp > 0 && (h.next -= dt) <= 0) { h.next += .5; hitEnemy(w, o, e, h.power, h.element) } }
    e.hexes = e.hexes.filter(h => h.t > 0)
  }
  for (const e of w.enemies) if (e.hp > 0) think(w, e, alive, dt)
  for (const h of w.hazards) {
    if (h.delay > 0) { h.delay -= dt; if (h.delay > 0) continue; w.events.push({ t: 'boom', x: h.x, y: h.y, r: h.r, element: h.element, style: h.style }); for (let i = 0; i < h.shards; i++) { const a = i / h.shards * 6.283 + h.x; shoot(w, h.x + Math.cos(a) * (h.r + .35), h.y + Math.sin(a) * (h.r + .35), a, 6.5, 1.1, h.dmg, h, 'glass') } } else h.life -= dt
    if ((h.next -= dt) > 0) continue
    h.next = .5
    for (const pl of alive) if (!pl.dead && Math.hypot(pl.x - h.x, pl.y - h.y) < h.r + .1) { if (h.root && pl.iframes <= 0 && pl.buffs.parry <= 0) { pl.snared = h.root; w.events.push({ t: 'snared', x: pl.x, y: pl.y }) } hurt(w, pl, h.dmg, h.level, null, h.name, h.overdue) }
  }
  w.hazards = w.hazards.filter(h => h.delay > 0 || (!h.once && h.life > 0))
  for (const sh of w.shots) {
    if (sh.seek) { const t = alive.filter(p => !p.dead).sort((a, b) => Math.hypot(a.x - sh.x, a.y - sh.y) - Math.hypot(b.x - sh.x, b.y - sh.y))[0]; if (t) { const v = Math.hypot(sh.vx, sh.vy), a = Math.atan2(sh.vy, sh.vx), q = Math.atan2(t.y - .3 - sh.y, t.x - sh.x) - a, b = a + Math.max(-sh.seek * dt, Math.min(sh.seek * dt, Math.atan2(Math.sin(q), Math.cos(q)))); sh.vx = Math.cos(b) * v; sh.vy = Math.sin(b) * v } }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt
    if (sh.returns) {
      const o = w.players[sh.owner]
      if (!sh.back && (sh.life <= 0 || solidAt(w.map, sh.x, sh.y) === 1)) { sh.back = true; sh.life = 1.5; sh.hits.clear() }
      if (sh.back && o) { const dx = o.x - sh.x, dy = o.y - sh.y, q = Math.hypot(dx, dy) || 1; sh.vx = dx / q * 14; sh.vy = dy / q * 14; if (q < .5) sh.life = 0 }
    } else if (solidAt(w.map, sh.x, sh.y) === 1) sh.life = 0
    if (sh.mine) {
      const o = w.players[sh.owner], undo = asSeen(w, sh.owner, sh.x, sh.y, 8)
      if (o) for (const e of [...w.enemies]) if (sh.life > 0 && e.hp > 0 && !sh.hits.has(e.id) && Math.hypot(e.x - sh.x, e.y - .3 - sh.y) < e.r + sh.r + .15) { sh.hits.add(e.id); hitEnemy(w, o, e, sh.power, sh.element); if (sh.hex) addHex(e, sh.hex, sh.element, sh.owner)
        if (sh.returns) continue
        const next = sh.bounce ? w.enemies.filter(n => n.hp > 0 && !sh.hits.has(n.id) && Math.hypot(n.x - sh.x, n.y - sh.y) < 4.5 && sight(w.map, e.x, e.y, n.x, n.y)).sort((a, b) => Math.hypot(a.x - sh.x, a.y - sh.y) - Math.hypot(b.x - sh.x, b.y - sh.y))[0] : undefined
        if (next) {
          const dx = next.x - sh.x, dy = next.y - .3 - sh.y, q = Math.hypot(dx, dy) || 1
          sh.bounce!--; sh.vx = dx / q * 13; sh.vy = dy / q * 13; sh.life = .5; sh.power *= .88
          if (!o.s.keys.has('kindled')) sh.element = pick(w.rng, ['phys', 'fire', 'frost', 'storm', 'radiant', 'void'] as const)
          w.events.push({ t: 'ting', x: sh.x, y: sh.y })
        } else sh.life = 0
      }
      undo()
    } else for (const pl of alive) if (sh.life > 0 && !pl.dead && Math.hypot(pl.x - sh.x, pl.y - .3 - sh.y) < .32 + sh.r) {
      if (pl.iframes > 0) continue
      hurt(w, pl, sh.dmg, sh.level, null, sh.owner, sh.overdue, [sh.x - sh.vx, sh.y - sh.vy]); sh.life = 0
    }
  }
  w.shots = w.shots.filter(s => s.life > 0)
  w.enemies = w.enemies.filter(e => e.hp > 0)
  for (const d of w.drops) {
    d.t += dt
    if (d.t < .4) continue
    for (const pl of alive) {
      if (pl.dead || d.item || !mayTake(pl, d)) continue
      const dx = pl.x - d.x, dy = pl.y - d.y, dist = Math.hypot(dx, dy)
      if (dist < 2) { d.x += dx / dist * 7 * dt || 0; d.y += dy / dist * 7 * dt || 0 }
      if (dist < .4) { pl.purse += d.gold; d.t = -1; w.events.push({ t: 'pickup', item: d.item, by: pl.id }); break }
    }
  }
  w.drops = w.drops.filter(d => d.t >= 0)
}

function think(w: World, e: Enemy, alive: Player[], dt: number): void {
  const d = ENEMIES[e.kind]
  e.flash = Math.max(0, e.flash - dt); e.cd = Math.max(0, e.cd - dt); e.moving = false
  let target: Player | null = null, dist = Infinity
  for (const pl of alive) { const q = Math.hypot(pl.x - e.x, pl.y - e.y); if (!pl.dead && q < dist) { dist = q; target = pl } }
  if (!target) { e.state = 'idle'; return }
  if (e.overdue && !e.warned && dist < OVERDUE.warnRange) { e.warned = true; w.events.push({ t: 'overdue', name: d.name }) }
  if (e.stun > 0) { e.stun -= dt; return }
  const see = dist < 14 && sight(w.map, e.x, e.y, target.x, target.y)
  const atk = d.attacks[e.atk % d.attacks.length]!, scale = e.overdue ? 1.35 : 1
  const ux = (target.x - e.x) / (dist || 1), uy = (target.y - e.y) / (dist || 1)
  if (e.state === 'idle') { if (dist < 7.5 && see) wake(w, e); return }
  if (e.state === 'recover') { if ((e.t -= dt) <= 0) e.state = 'chase'; return }
  if (e.state === 'windup') {
    if ((atk.kind === 'laser' && !(atk.count! > 1) || atk.kind === 'volley' || atk.kind === 'lash') && e.t > .28) { e.dx = ux; e.dy = uy } // still taking aim
    if ((e.t -= dt) > 0) return
    if (atk.kind === 'laser' || atk.kind === 'breath' || atk.kind === 'spiral') { e.state = 'hold'; e.t = atk.dur!; e.pulse = 0; e.reach = []; e.cd = atk.cd * pace(e); w.events.push({ t: 'beam', x: e.x, y: e.y }); return }
    if (atk.kind === 'pool') { const n = atk.count ?? 1; for (let i = 0; i < n; i++) { const a = rnd(w.rng) * 6.283, q = i ? between(w.rng, 1.4, 3.6) : 0; hazard(w, e, target.x + Math.cos(a) * q, target.y + Math.sin(a) * q, (d.boss ? 1.25 : 1.05) * scale, atk.power * e.dmg, atk.element, .75, 2.6, { from: [e.x, e.y] }) } }
    else if (atk.kind === 'snare') { const n = atk.count!; for (let i = 0; i < n; i++) { const a = i * 1.257 + e.atk, q = i ? 2.1 : 0; hazard(w, e, target.x + Math.cos(a) * q, target.y + Math.sin(a) * q, .85 * scale, atk.power * e.dmg, atk.element, .7 + i * .12, 0, { style: 'root', root: 1.1 }) } }
    else if (atk.kind === 'hive') { const n = atk.count!, a0 = Math.atan2(uy, ux); for (let k = 0; k < n; k++) { shoot(w, e.x, e.y, a0 + (k - (n - 1) / 2) * .7, 4.7, 3.4, atk.power * e.dmg, { level: e.level, element: atk.element, name: d.name, overdue: e.overdue }, atk.look); w.shots.at(-1)!.seek = 1.7 } }
    else if (atk.kind === 'mend') {
      w.events.push({ t: 'fx', kind: 'nova', style: 'mend', x: e.x, y: e.y, ax: 0, ay: 0, r: d.boss ? 3 : atk.range * scale, arc: 0, element: atk.element })
      const heal = (o: Enemy, n: number) => { const got = Math.round(Math.min(o.maxHp - o.hp, n)); if (got > 0) { o.hp += got; w.events.push({ t: 'heal', x: o.x, y: o.y - .6, n: got }) } }
      if (d.boss) { const food = w.enemies.filter(o => o.minion && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < atk.range); for (const o of food) { o.hp = 0; w.events.push({ t: 'fx', kind: 'burst', x: o.x, y: o.y, ax: 0, ay: 0, r: 1, arc: 0, element: atk.element }) } heal(e, e.maxHp * atk.power * food.length) }
      else for (const o of w.enemies) if (o !== e && o.hp > 0 && !ENEMIES[o.kind].boss && Math.hypot(o.x - e.x, o.y - e.y) < atk.range * scale) heal(o, o.maxHp * atk.power * (o.overdue ? .2 : 1))
    }
    else if (atk.kind === 'shatter') hazard(w, e, target.x, target.y, .9 * scale, atk.power * e.dmg, atk.element, .8, 0, { from: [e.x, e.y], shards: atk.count!, style: 'glass' })
    else if (atk.kind === 'rift') { const n = atk.count!, a0 = Math.atan2(uy, ux); for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * .5; for (let i = 1; i * .8 < atk.range; i++) { const x = e.x + Math.cos(a) * i * .8, y = e.y + Math.sin(a) * i * .8; if (solidAt(w.map, x, y) === 1) break; hazard(w, e, x, y, .62 * scale, atk.power * e.dmg, atk.element, .3 + i * .075, 0, { style: 'spike' }) } } }
    else if (atk.kind === 'volley') { const n = atk.count!, a0 = Math.atan2(e.dy, e.dx); for (let k = 0; k < n; k++) shoot(w, e.x, e.y, a0 + (k - (n - 1) / 2) * (n > 3 ? .22 : .16), atk.look === 'arrow' ? 11.5 : 8, atk.range / (atk.look === 'arrow' ? 11.5 : 8), atk.power * e.dmg, { level: e.level, element: atk.element, name: d.name, overdue: e.overdue }, atk.look) }
    else if (atk.kind === 'lash') { const len = atk.range * scale; w.events.push({ t: 'fx', kind: 'dash', style: 'lash', x: e.x, y: e.y, ax: e.dx, ay: e.dy, r: len, arc: 0, element: atk.element }); for (const pl of alive) { const px = pl.x - e.x, py = pl.y - e.y, along = px * e.dx + py * e.dy; if (along > 0 && along < len && Math.abs(px * e.dy - py * e.dx) < .5 && sight(w.map, e.x, e.y, pl.x, pl.y)) { const safe = pl.iframes > 0; hurt(w, pl, atk.power * e.dmg, e.level, e, d.name, e.overdue); if (!safe && !pl.dead) move(w.map, pl, -e.dx * Math.max(0, along - 1.3), -e.dy * Math.max(0, along - 1.3), .28) } } }
    else if (atk.kind === 'blink') { const x = target.x + ux * 1.15, y = target.y + uy * 1.15; w.events.push({ t: 'fx', kind: 'burst', x: e.x, y: e.y, ax: 0, ay: 0, r: 1, arc: 0, element: atk.element }); if ([-.35, .35].every(q => !solidAt(w.map, x + q, y) && !solidAt(w.map, x, y + q))) { e.x = x; e.y = y } }
    else if (atk.kind === 'summon') { const room = 12 - w.enemies.filter(o => o.minion && o.hp > 0).length; for (let i = 0; i < Math.min(room, atk.count ?? 1); i++) minion(w, e, atk.calls!, e.x + Math.cos(i * 1.257) * 2, e.y + Math.sin(i * 1.257) * 1.8, .8) }
    else strike(w, e, atk.kind, atk.element, atk.power * e.dmg, atk.range * scale, alive)
    if (atk.kind === 'charge') { e.state = 'charge'; e.t = .38; e.hit = new Set() } else { e.state = 'recover'; e.t = .35; e.atk++ }
    e.cd = atk.cd * pace(e); return
  }
  if (e.state === 'hold') {
    const n = atk.count ?? 1, spin = atk.kind === 'laser' && n > 1 || atk.kind === 'spiral', now = Math.atan2(e.dy, e.dx)
    let turn = atk.turn ?? 2.6; if (!spin) { let q = Math.atan2(uy, ux) - now; q = Math.atan2(Math.sin(q), Math.cos(q)); turn = Math.max(-turn, Math.min(turn, q / dt)) } else if (e.id % 2) turn = -turn
    const a = now + turn * dt; e.dx = Math.cos(a); e.dy = Math.sin(a); e.pulse -= dt
    if (atk.kind === 'laser') { e.reach = Array.from({ length: n }, (_, k) => { const b = a + k / n * 6.283; let l = .5; while (l < atk.range && solidAt(w.map, e.x + Math.cos(b) * l, e.y + Math.sin(b) * l) !== 1) l += .2; return l }) }
    if (e.pulse <= 0) {
      e.pulse += atk.kind === 'spiral' ? .13 : .18
      if (atk.kind === 'spiral') for (let k = 0; k < n; k++) shoot(w, e.x, e.y, a + k / n * 6.283, 5, 2.4, atk.power * e.dmg, { level: e.level, element: atk.element, name: d.name, overdue: e.overdue }, atk.look)
      else for (const pl of alive) {
        const px = pl.x - e.x, py = pl.y - e.y, q = Math.hypot(px, py)
        const on = atk.kind === 'laser' ? e.reach.some((l, k) => { const b = a + k / n * 6.283, c = Math.cos(b), s = Math.sin(b), along = px * c + py * s; return along > 0 && along < l && Math.abs(px * s - py * c) < .42 * scale }) : q < atk.range * scale && (px * e.dx + py * e.dy) / (q || 1) > .88 && sight(w.map, e.x, e.y, pl.x, pl.y)
        if (on) hurt(w, pl, atk.power * e.dmg, e.level, e, d.name, e.overdue)
      }
    }
    if ((e.t -= dt) <= 0) { e.state = 'recover'; e.t = .5; e.atk++; e.reach = [] }
    return
  }
  if (e.state === 'charge') {
    const v = atk.range * scale / .38 * dt
    const clear = move(w.map, e, e.dx * v, e.dy * v, e.r * .8)
    for (const pl of alive) if (!e.hit.has(pl.id) && Math.hypot(pl.x - e.x, pl.y - e.y) < e.r + .45) { e.hit.add(pl.id); hurt(w, pl, atk.power * e.dmg, e.level, e, d.name, e.overdue) }
    if ((e.t -= dt) <= 0 || !clear) { e.state = 'recover'; e.t = .6; e.atk++ }
    return
  }
  // chase
  if (d.stalks) { const seen = alive.some(p => { const q = Math.hypot(e.x - p.x, e.y - p.y); return !p.dead && q < 11 && ((e.x - p.x) * p.fx + (e.y - p.y) * p.fy) / (q || 1) > .3 && sight(w.map, p.x, p.y, e.x, e.y) }); if (seen) { e.dx = ux; e.dy = uy; return } if (dist < 5 && rnd(w.rng) < dt * 1.5) w.events.push({ t: 'stalk', x: e.x, y: e.y }) }
  if (d.guards) { const k = Math.min(1, 2.2 * dt); e.dx += (ux - e.dx) * k; e.dy += (uy - e.dy) * k; const l = Math.hypot(e.dx, e.dy) || 1; e.dx /= l; e.dy /= l }
  if (dist > 22 && !e.hunting) { e.state = 'idle'; return }
  const reach = (atk.kind === 'melee' || atk.kind === 'nova' ? atk.range * scale * .8 : atk.range) + (atk.kind === 'melee' ? e.r : 0)
  if (see && e.cd <= 0 && dist < reach) { e.state = 'windup'; e.t = e.wind = atk.windup * Math.max(.7, pace(e)); e.dx = ux; e.dy = uy; return }
  let mx = ux, my = uy
  if (!see && target.field) {
    const i = Math.floor(e.y) * w.map.w + Math.floor(e.x), here = target.field[i]!
    let best = here < 0 ? 999 : here
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const v = target.field[i + a + b * w.map.w]!; if (v >= 0 && v < best) { best = v; const tx = Math.floor(e.x) + a + .5 - e.x, ty = Math.floor(e.y) + b + .5 - e.y, l = Math.hypot(tx, ty) || 1; mx = tx / l; my = ty / l } }
  } else if (d.keep && dist < d.keep - .5) { mx = -ux; my = -uy }
  else if (dist < Math.max(d.keep, e.r + .5)) { mx = 0; my = 0 }
  for (const o of w.enemies) if (o !== e && o.hp > 0) { const ox = e.x - o.x, oy = e.y - o.y, q = Math.hypot(ox, oy); if (q < e.r + o.r + .1 && q > .001) { mx += ox / q * .7; my += oy / q * .7 } }
  if (mx || my) { e.moving = true; move(w.map, e, mx * e.speed * (e.slow > 0 ? .5 : 1) * dt, my * e.speed * (e.slow > 0 ? .5 : 1) * dt, Math.min(.45, e.r * .8)) }
}

function shoot(w: World, x: number, y: number, a: number, v: number, life: number, dmg: number, by: { level: number; element: Element; name: string; overdue: boolean }, look?: EnemyAttack['look']): void {
  w.shots.push({ ...(look ? { look } : {}), hex: undefined, x, y: y - .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, r: by.overdue ? .3 : .16, element: by.element, mine: false, owner: by.name, dmg, power: 0, gamble: 1, level: by.level, overdue: by.overdue, hits: new Set() })
}
function strike(w: World, e: Enemy, kind: AttackKind, element: Element, dmg: number, range: number, alive: Player[]): void {
  const name = ENEMIES[e.kind].name
  if (kind === 'melee' || kind === 'nova') {
    w.events.push({ t: 'fx', kind: kind === 'nova' ? 'nova' : 'cone', x: e.x, y: e.y, ax: e.dx, ay: e.dy, r: range + (kind === 'melee' ? e.r : 0), arc: 1.8, element })
    for (const pl of alive) {
      const dx = pl.x - e.x, dy = pl.y - e.y, q = Math.hypot(dx, dy) || 1
      if (q < range + (kind === 'melee' ? e.r : 0) + .2 && (kind === 'nova' || (dx * e.dx + dy * e.dy) / q > .6) && sight(w.map, e.x, e.y, pl.x, pl.y)) hurt(w, pl, dmg, e.level, e, name, e.overdue)
    }
  } else if (kind !== 'charge') {
    const n = kind === 'fan' ? 5 : 1, a0 = Math.atan2(e.dy, e.dx)
    for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .28; w.shots.push({ hex: undefined, x: e.x, y: e.y - .3, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, life: 1.7, r: e.overdue ? .3 : .2, element, mine: false, owner: name, dmg, power: 0, gamble: 1, level: e.level, overdue: e.overdue, hits: new Set() }) }
  }
}
