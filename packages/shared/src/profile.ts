// The persistent character: levelling, gear, the web, guilds. Pure functions over plain data.
import { AFFIXES, BASES, CLASSES, DROP_WEIGHT, ENEMIES, GUILDS, SLOT_AFFIXES, SLOTS } from './content.ts'
import type { BaseItem, ClassId, DebtorId, EnemyId, Fate, GuildId, Mods, Rarity, Slot, StatKey } from './content.ts'
import { legendOf, LEGENDS } from './legends.ts'
import { callingOf, CALLINGS, stepsOf } from './callings.ts'
import { TREE, lampsLit } from './tree.ts'
import type { KeystoneId } from './tree.ts'
import type { Mats } from './wild.ts'
import type { Brews } from './prep.ts'

/** Small seedable generator, so a server and client can agree on a floor. */
export interface Rng { s: number }
export function rnd(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) | 0
  let t = Math.imul(r.s ^ (r.s >>> 15), 1 | r.s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const between = (r: Rng, a: number, b: number) => a + rnd(r) * (b - a)
export const int = (r: Rng, a: number, b: number) => Math.floor(between(r, a, b + 1))
export const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(rnd(r) * xs.length)]!

export interface Item { id: string; name: string; slot: Slot; rarity: Rarity; ilvl: number; power: number; mods: Mods; forged: number; /** One of the named things, with an ability of its own. */ legend?: string; /** The place it was made for, by number: stronger there. */ home?: number }
export interface Bounty { enemy: EnemyId; need: number; done: number; gold: number; xp: number }
export interface Profile {
  v: 1; name: string; cls: ClassId; /** When they were made. Tells two characters with one name apart. */ born?: number; level: number; xp: number; points: number; gold: number
  nodes: string[]; gear: Partial<Record<Slot, Item>>; stash: Item[]
  guild: GuildId | null; standing: number; bounty: Bounty | null; deepest: number; overdueSlain: number; overdueLosses: number
  /** Which way of being your class you have chosen. */ calling?: string; /** Floor bosses beaten since the last legend. */ dry: number; /** The floor the shaft takes you to. */ floor: number
  /** What you decided about the people held below. */ folk: Partial<Record<DebtorId, Fate>>
  /** Whatever last took everything from you, still down there and still wearing it. */ grudge: Grudge | null
  /** How wanted they are in the shared Reach, 1 to 5, while they are. */ heat?: number
  /** Draughts and the like, ready to use. */ brews: Brews; /** Ore, wood and stones, safe at home. */ mats: Mats
}
export interface Grudge { kind: EnemyId; level: number; depth: number; name: string; gear: Item[] }
/** Fill in anything a save from an older version does not have. */
export function upgrade(p: Profile): Profile { p.floor ??= Math.max(1, p.deepest); p.folk ??= {}; p.grudge ??= null; p.mats ??= {}; p.dry ??= 0; p.brews ??= { mend: 2 }; return p }
export type Stats = Record<StatKey, number> & { maxHp: number; maxFocus: number; power: number; keys: Set<KeystoneId> }

export const xpFor = (level: number) => Math.round(110 * Math.pow(level, 1.5))
export const guildRank = (p: Profile) => Math.min(5, Math.floor(Math.sqrt(p.standing / 20)))
export const STASH_MAX = 60
/** How much an Overdue can be carrying of yours: a full pack and everything you had on, twice over. Reading a save back must allow as many, or the rest is gone. */
export const GRUDGE_MAX = 40

export const baseOf = (it: Item | undefined): BaseItem | undefined => it && (it.legend ? BASES.find(b => b.name === legendOf(it)?.base) : BASES.find(b => it.name.endsWith(b.name)))
/** The item whose picture this one borrows, however many steps away: Storm Chips look like Loaded Dice, which look like a Weighted Purse. Only the last has art. */
export const shapeOf = (name: string): string => { for (let k = 0; k < 8; k++) { const l = BASES.find(b => b.name === name)?.like; if (!l) break; name = l } return name }
/** Weapons and off-hand items belong to certain classes. Everything else fits anyone. */
export function canUse(cls: ClassId, it: Item): boolean { const l = legendOf(it); if (l) return l.cls.includes(cls); const b = baseOf(it), t = CLASSES[cls].trained; return !b || (b.slot !== 'weapon' && b.slot !== 'off') || t[b.slot].includes(b.name) }
export const usedBy = (it: Item): ClassId[] => (Object.keys(CLASSES) as ClassId[]).filter(c => canUse(c, it))
/** Armour of a weight you never trained in still fits, but gives half its armour. */
/** Is this worth picking up for this class? Half: armour it can wear, for half the armour. */
export const fit = (cls: ClassId, it: Item): 'yes' | 'half' | 'no' => !canUse(cls, it) ? 'no' : trainedIn(cls, it) ? 'yes' : 'half'
export function trainedIn(cls: ClassId, it: Item): boolean { const w = baseOf(it)?.weight; return !w || CLASSES[cls].trained.armour.includes(w) }
/** The same item made over as another kind: rarity, level, reforging and rolled bonuses are kept. */
export function recast(it: Item, name: string): Item {
  const from = baseOf(it)!, to = BASES.find(b => b.name === name)!, k = (1 + it.ilvl * .06) * Math.pow(1.08, it.forged), mods: Mods = { ...it.mods }
  for (const q in from.mods) { const v = from.mods[q as StatKey]!, left = +((mods[q as StatKey] ?? 0) - (v > 0 ? v * k : v)).toFixed(1); if (left > .3) mods[q as StatKey] = left; else delete mods[q as StatKey] }
  for (const q in to.mods) { const v = to.mods[q as StatKey]!; mods[q as StatKey] = +((mods[q as StatKey] ?? 0) + (v > 0 ? v * k : v)).toFixed(1) }
  return { ...it, name: it.name.slice(0, -from.name.length) + to.name, slot: to.slot, mods, power: from.power && to.power ? +(it.power * to.power / from.power).toFixed(1) : it.power }
}
/** For characters made before classes had training: anything worn that no longer fits becomes its nearest match, so nobody loses strength. */
export function retrain(p: Profile): [string, string][] {
  const out: [string, string][] = []
  for (const s of ['weapon', 'off'] as const) { const it = p.gear[s]; if (!it || canUse(p.cls, it)) continue; const to = recast(it, CLASSES[p.cls].trained[s][0]!); out.push([it.name, to.name]); p.gear[s] = to }
  if (p.grudge) p.grudge.gear = p.grudge.gear.map(it => canUse(p.cls, it) ? it : recast(it, CLASSES[p.cls].trained[it.slot as 'weapon' | 'off'][0]!))
  return out
}

/** A legend this class can use, avoiding ones it already has while there is a choice. */
export function rollLegend(r: Rng, ilvl: number, cls: ClassId, have: readonly (string | undefined)[] = []): Item {
  const mine = LEGENDS.filter(l => l.cls.includes(cls)), fresh = mine.filter(l => !have.includes(l.id)), l = pick(r, fresh.length ? fresh : mine), it = rollItem(r, ilvl, 0, 4, cls, BASES.find(b => b.name === l.base)!)
  for (const k in l.mods) it.mods[k as StatKey] = +((it.mods[k as StatKey] ?? 0) + l.mods[k as StatKey]! * (1 + ilvl * .02)).toFixed(1)
  return { ...it, name: l.name, legend: l.id }
}
export function starterWeapon(cls: ClassId): Item {
  const b = BASES.find(x => x.name === CLASSES[cls].weapon)!
  return { id: 'starter', name: `Borrowed ${b.name}`, slot: 'weapon', rarity: 0, ilvl: 1, power: b.power!, mods: { ...b.mods }, forged: 0 }
}
const starterShield = (): Item => ({ id: 'starter-off', name: 'Borrowed Door Shield', slot: 'off', rarity: 0, ilvl: 1, power: 0, mods: { armour: 8 }, forged: 0 })
export function newProfile(cls: ClassId, name: string): Profile {
  return {
    v: 1, name, cls, level: 1, xp: 0, points: 1, gold: 20, nodes: [CLASSES[cls].startNode],
    gear: cls === 'bulwark' ? { weapon: starterWeapon(cls), off: starterShield() } : { weapon: starterWeapon(cls) },
    stash: [], guild: null, standing: 0, bounty: null, deepest: 0, overdueSlain: 0, overdueLosses: 0, floor: 1, folk: {}, grudge: null, mats: {}, dry: 0, brews: { mend: 2 },
  }
}

export function derive(p: Profile): Stats {
  const s = {
    hp: 0, hpPct: 0, focus: 0, focusRegen: 5, dmgPct: 0, elePct: 0, armour: 0, armourPct: 0, crit: 0, critMult: 50,
    luck: 0, speed: 0, regen: 1, leech: 0, cdr: 0, area: 0, thorns: 0, maxHp: 0, maxFocus: 0, power: 6, keys: new Set<KeystoneId>(),
  } as Stats
  const add = (m: Mods, k = 1) => { for (const key in m) s[key as StatKey] += m[key as StatKey]! * k }
  const c = CLASSES[p.cls]
  add(c.base); add(c.perLevel, p.level - 1)
  for (const id of p.nodes) { const n = TREE[id]; if (n) { add(n.mods); if (n.key) s.keys.add(n.key) } }
  for (const id of lampsLit(p.nodes)) add(TREE[id]!.mods, .5)
  for (const q of stepsOf(p)) if (q.mods) add(q.mods)
  for (const slot of SLOTS) { const it = p.gear[slot]; if (it) add(trainedIn(p.cls, it) || !it.mods.armour ? it.mods : { ...it.mods, armour: it.mods.armour / 2 }) }
  if (p.gear.weapon) s.power = p.gear.weapon.power
  if (p.guild) add(GUILDS[p.guild].mods, 1 + guildRank(p) * .2)
  if (p.folk?.maren === 'freed') s.hpPct += 8
  if (p.folk?.orr === 'freed') s.luck += 10
  if (p.folk?.wenna === 'freed') s.regen += 2.5
  if (p.folk?.corin === 'freed') s.dmgPct += 8
  s.armour *= 1 + s.armourPct / 100
  if (s.keys.has('immovable')) s.armour *= 2
  if (p.cls === 'haemancer') s.hp += s.focus / 2
  s.maxHp = s.hp * (1 + s.hpPct / 100)
  if (s.keys.has('glass')) s.maxHp /= 2
  s.maxHp = Math.max(1, Math.round(s.maxHp))
  s.maxFocus = Math.round(s.focus * (s.keys.has('longwick') ? 2 : 1))
  if (s.keys.has('longwick')) s.regen = 0
  s.cdr = Math.min(50, s.cdr)
  return s
}

export function gainXp(p: Profile, xp: number): number {
  let ups = 0
  p.xp += Math.round(xp)
  while (p.xp >= xpFor(p.level)) { p.xp -= xpFor(p.level); p.level++; p.points++; ups++ }
  return ups
}

export function canAllocate(p: Profile, id: string): boolean {
  // the name comes from a player, and every object answers to 'constructor'
  const n = Object.hasOwn(TREE, id) ? TREE[id] : undefined
  return !!n && p.points > 0 && !p.nodes.includes(id) && n.links.some(l => p.nodes.includes(l))
}
export function allocate(p: Profile, id: string): boolean {
  if (!canAllocate(p, id)) return false
  p.nodes.push(id); p.points--
  return true
}
export const respecCost = (p: Profile) => (p.nodes.length - 1) * 8
export function respec(p: Profile): boolean {
  const cost = respecCost(p)
  if (p.nodes.length < 2 || p.gold < cost) return false
  p.gold -= cost; p.points += p.nodes.length - 1; p.nodes = [CLASSES[p.cls].startNode]
  return true
}

/** Where an item would go. A ring takes a free finger, or replaces the lesser ring. */
export function slotFor(p: Profile, it: Item): Slot {
  if (it.slot !== 'ring') return it.slot
  const { ring: a, ring2: b } = p.gear, worth = (i: Item) => i.rarity * 6 + i.ilvl
  return !a ? 'ring' : !b ? 'ring2' : worth(b) < worth(a) ? 'ring2' : 'ring'
}
/** Swap an item from a container (vault or dungeon pack) with whatever is worn. */
export function equip(p: Profile, from: Item[], id: string): boolean {
  const i = from.findIndex(x => x.id === id)
  if (i < 0 || !canUse(p.cls, from[i]!)) return false
  const it = from[i]!, to = slotFor(p, it), old = p.gear[to]
  if (old) from[i] = old; else from.splice(i, 1)
  p.gear[to] = it
  return true
}
/** Take something off, if there is room to put it. */
export function unequip(p: Profile, into: Item[], slot: Slot, max: number): boolean {
  const it = p.gear[slot]
  if (!it || into.length >= max) return false
  into.push(it); delete p.gear[slot]
  return true
}
/** An id nothing in this list has yet. */
export const equipId = (id: string, list: Item[]) => { while (list.some(q => q.id === id)) id += '+'; return id }
/** Borrowed gear is worth nothing, or Pim would be lending out gold. */
export const sellValue = (it: Item) => it.name.startsWith('Borrowed ') ? 0 : Math.round((4 + it.ilvl * 2) * [1, 2, 4, 9, 20][it.rarity]!)
export function sell(p: Profile, id: string): boolean {
  const i = p.stash.findIndex(x => x.id === id)
  if (i < 0) return false
  p.gold += sellValue(p.stash[i]!); p.stash.splice(i, 1)
  return true
}
export const forgeCost = (it: Item) => Math.round((15 + it.ilvl * 6) * (it.forged + 1) * (1 + it.rarity * .5))
export function forge(p: Profile, slot: Slot): boolean {
  const it = p.gear[slot]
  if (!it || it.forged >= 5 || p.gold < forgeCost(it)) return false
  p.gold -= forgeCost(it); it.forged++
  it.power = +(it.power * 1.08).toFixed(1)
  for (const k in it.mods) { const v = it.mods[k as StatKey]!; if (v > 0) it.mods[k as StatKey] = +(v * 1.08).toFixed(1) }
  return true
}

export function rollRarity(r: Rng, luck: number, floor: Rarity = 0): Rarity {
  const x = rnd(r), l = 1 + Math.max(0, luck) / 60
  const roll: Rarity = x < .004 * l ? 4 : x < .03 * l ? 3 : x < .13 * l ? 2 : x < .42 * l ? 1 : 0
  return Math.max(roll, floor) as Rarity
}
export function rollItem(r: Rng, ilvl: number, luck: number, floor: Rarity = 0, cls?: ClassId, base?: BaseItem, /** A bonus it is certain to have. */ sure?: StatKey): Item {
  let roll = rnd(r) * DROP_WEIGHT.reduce((n, [, k]) => n + k, 0), slot: Slot = 'weapon'
  for (const [s, k] of DROP_WEIGHT) { slot = s; if ((roll -= k) < 0) break }
  if (base) slot = base.slot
  // three in four weapons and off-hand items are ones the finder can use
  const mine = cls && (slot === 'weapon' || slot === 'off') && rnd(r) < .75 ? CLASSES[cls].trained[slot] : null
  const b = base ?? pick(r, BASES.filter(x => x.slot === slot && (!mine || mine.includes(x.name)))), rarity = rollRarity(r, luck, floor)
  const mods: Mods = {}
  for (const k in b.mods) { const v = b.mods[k as StatKey]!; mods[k as StatKey] = v > 0 ? +(v * (1 + ilvl * .06)).toFixed(1) : v }
  const pool = AFFIXES.filter(a => SLOT_AFFIXES[slot].includes(a[0]))
  for (let i = 0; i < rarity && pool.length; i++) {
    const at = i || !sure ? -1 : pool.findIndex(a => a[0] === sure), [k, lo, hi, g] = pool.splice(at < 0 ? Math.floor(rnd(r) * pool.length) : at, 1)[0]!
    mods[k] = +((mods[k] ?? 0) + between(r, lo, hi) + g * ilvl).toFixed(1)
  }
  const pre = [['Dented', 'Spare', 'Honest'], ['Tempered', 'Trusted', 'Bright'], ['Storied', 'Oathworn', 'Lamplit'], ['Drowned King’s', 'First Warden’s', 'Unlit'], ['Unpaid', 'Collected', 'Forfeit']][rarity]!
  return { id: Math.floor(rnd(r) * 1e12).toString(36), name: `${pick(r, pre)} ${b.name}`, slot: b.slot, rarity, ilvl, power: b.power ? +(b.power * (1 + (ilvl - 1) * .2) * (1 + rarity * .07)).toFixed(1) : 0, mods, forged: 0 }
}

export function joinGuild(p: Profile, g: GuildId): void { if (p.guild !== g) { p.guild = g; p.standing = 0 } }
export function newBounty(p: Profile, r: Rng): Bounty {
  const ids = (Object.keys(ENEMIES) as EnemyId[]).filter(e => !ENEMIES[e].boss && !ENEMIES[e].wild && ENEMIES[e].minDepth <= Math.max(1, p.deepest))
  const enemy = pick(r, ids), need = int(r, 4, 8)
  return (p.bounty = { enemy, need, done: 0, gold: 20 + need * (6 + p.level * 2), xp: Math.round(xpFor(p.level) * .3) })
}
export function claimBounty(p: Profile): boolean {
  const b = p.bounty
  if (!b || b.done < b.need) return false
  p.gold += b.gold; p.standing += 15; p.bounty = null; gainXp(p, b.xp)
  return true
}

/** What Orr has on the shelf today. A clear, fair price: about four times what it would sell for. */
export const shopPrice = (it: Item) => sellValue(it) * 4 + 20
/** Online the shelf changes every four hours, not every visit. */
export const shelfRng = (p: Profile, now: number): Rng => { let n = Math.floor(now / 144e5) ^ Math.floor((p.born ?? 0) % 2147483647) ^ p.deepest * 7919; n = Math.imul(n ^ n >>> 15, 2246822519); return { s: (n ^ n >>> 13) >>> 1 } }
export function restock(p: Profile, r: Rng): Item[] { return Array.from({ length: 4 }, (_, i) => rollItem(r, Math.max(1, p.deepest * 2 - 2), 40, i === 0 ? 2 : 1, p.cls)) }
export function buy(p: Profile, shelf: Item[], id: string): boolean {
  const i = shelf.findIndex(x => x.id === id), it = shelf[i]
  if (!it || p.gold < shopPrice(it) || p.stash.length >= STASH_MAX) return false
  p.gold -= shopPrice(it); p.stash.unshift(it); shelf.splice(i, 1); return true
}

/** What it costs to answer a different calling. The first is free. */
export const recallCost = (p: Profile) => callingOf(p) ? 100 + p.level * 20 : 0
export function choose(p: Profile, id: string): boolean { const c = CALLINGS.find(q => q.id === id), n = recallCost(p); if (!c || c.cls !== p.cls || p.level < 8 || c.id === p.calling || p.gold < n) return false; p.gold -= n; p.calling = id; return true }
