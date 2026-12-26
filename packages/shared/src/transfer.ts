// Rebuilds a character from text somebody pasted or a link they opened. Nothing in it is trusted:
// every field is checked and copied by hand, so a broken or hostile code can only fail, not get in.
import { BASES, CLASSES, DEBTORS, ENEMIES, GUILDS, STAT_LABEL } from './content.ts'
import type { ClassId, DebtorId, EnemyId, GuildId, Mods, Rarity, StatKey } from './content.ts'
import { BREWS, BREW_IDS } from './prep.ts'
import { BIOMES } from './biomes.ts'
import { LEGENDS } from './legends.ts'
import { CALLINGS } from './callings.ts'
import { GRUDGE_MAX, newProfile, STASH_MAX } from './profile.ts'
import type { Item, Profile } from './profile.ts'
import { BANK_GOLD, BANK_MAX } from './bank.ts'
import type { Bank } from './bank.ts'
import { TREE } from './tree.ts'
import { MAT_IDS } from './wild.ts'
import type { Mats } from './wild.ts'

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? v as Raw : {})
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const num = (v: unknown, lo: number, hi: number, or = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or)
const whole = (v: unknown, lo: number, hi: number, or = lo) => Math.floor(num(v, lo, hi, or))
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>&"]/g, '').slice(0, max) : '')
const has = (o: object, k: unknown): k is string => typeof k === 'string' && Object.hasOwn(o, k)

const cleanMats = (v: unknown): Mats => { const r = obj(v), out: Mats = {}; for (const k of MAT_IDS) { const n = whole(r[k], 0, 1e6); if (n) out[k] = n } return out }

export function cleanItem(v: unknown, id: string): Item | null {
  const r = obj(v), name = text(r.name, 60), l = LEGENDS.find(q => q.id === r.legend), b = BASES.find(q => l ? q.name === l.base : name.endsWith(q.name)); if (!b) return null
  const mods: Mods = {}; for (const [k, n] of Object.entries(obj(r.mods)).slice(0, 12)) if (has(STAT_LABEL, k) && typeof n === 'number' && Number.isFinite(n)) mods[k as StatKey] = Math.max(-1e4, Math.min(1e4, n))
  return { id, name: l ? l.name : name, ...(l ? { legend: l.id } : {}), ...(typeof r.home === 'number' ? { home: whole(r.home, 0, BIOMES.length - 1) } : {}), slot: b.slot, rarity: whole(r.rarity, 0, 4) as Rarity, ilvl: whole(r.ilvl, 1, 999), power: num(r.power, 0, 1e6), mods, forged: whole(r.forged, 0, 5) }
}
/** A whole character, or null if this is not one. Items get fresh ids, so a copy never clashes with the original. */
export function cleanProfile(v: unknown): Profile | null {
  const r = obj(v); if (r.v !== 1 || !has(CLASSES, r.cls)) return null
  const p = newProfile(r.cls as ClassId, text(r.name, 16) || 'Nobody'); let n = 0
  const tag = Math.floor(Math.random() * 1e9).toString(36), item = (q: unknown) => cleanItem(q, `${tag}${n++}`), items = (q: unknown, max: number) => list(q, max).map(item).filter((i): i is Item => !!i)
  p.born = whole(r.born, 1, 1e15, Date.now()); p.level = whole(r.level, 1, 999); p.xp = num(r.xp, 0, 1e9); p.points = whole(r.points, -50, 9999, 0); p.gold = whole(r.gold, 0, 1e9)
  p.deepest = whole(r.deepest, 0, 999); p.floor = whole(r.floor, 1, Math.max(1, p.deepest), Math.max(1, p.deepest)); p.overdueSlain = whole(r.overdueSlain, 0, 1e6); p.overdueLosses = whole(r.overdueLosses, 0, 1e6); p.standing = num(r.standing, 0, 1e6)
  // the web must grow out from the start, one link at a time
  const want = new Set(list(r.nodes, 2000).filter((q): q is string => has(TREE, q))), own = new Set(p.nodes), edge = [...p.nodes]
  while (edge.length) for (const l of TREE[edge.pop()!]!.links) if (want.has(l) && !own.has(l)) { own.add(l); edge.push(l) }
  p.nodes = [...own]
  p.gear = {}; for (const [slot, q] of Object.entries(obj(r.gear))) { const it = item(q); if (it && (slot === it.slot || slot === 'ring2' && it.slot === 'ring')) p.gear[slot as 'ring2'] = it }
  p.stash = items(r.stash, STASH_MAX)
  if (has(GUILDS, r.guild)) p.guild = r.guild as GuildId
  const b = obj(r.bounty); if (has(ENEMIES, b.enemy)) p.bounty = { enemy: b.enemy as EnemyId, need: whole(b.need, 1, 99), done: whole(b.done, 0, 99), gold: whole(b.gold, 0, 1e6), xp: whole(b.xp, 0, 1e8) }
  const f = obj(r.folk); for (const d of DEBTORS) if (f[d.id] === 'freed' || f[d.id] === 'taken') p.folk[d.id as DebtorId] = f[d.id] as 'freed'
  const g = obj(r.grudge); if (has(ENEMIES, g.kind)) p.grudge = { kind: g.kind as EnemyId, level: whole(g.level, 1, 999), depth: whole(g.depth, 1, 999), name: text(g.name, 40), gear: items(g.gear, GRUDGE_MAX) }
  if (typeof r.calling === 'string' && CALLINGS.some(c => c.id === r.calling && c.cls === p.cls)) p.calling = r.calling
  const heat = whole(r.heat, 0, 5); if (heat) p.heat = heat
  p.mats = cleanMats(r.mats); p.dry = whole(r.dry, 0, 99); p.brews = {}; { const q = obj(r.brews ?? { mend: 2 }); for (const k of BREW_IDS) { const n = whole(q[k], 0, BREWS[k].max); if (n) p.brews[k] = n } }
  return p
}
/** What is in a strongbox, checked the same way. */
export function cleanBank(v: unknown): Bank {
  const r = obj(v), tag = Math.floor(Math.random() * 1e9).toString(36)
  return { items: list(r.items, BANK_MAX).map((q, i) => cleanItem(q, `b${tag}${i}`)).filter((i): i is Item => !!i), gold: whole(r.gold, 0, BANK_GOLD), mats: cleanMats(r.mats), rev: 0 }
}
export interface Carried { depth: number; sack: Mats; pack: Item[]; purse: number; hp: number }
export function cleanCarried(v: unknown, deepest: number, max: number): Carried | null {
  const r = obj(v), pack = list(r.pack, max).map((q, i) => cleanItem(q, `c${Date.now().toString(36)}${i}`)).filter((i): i is Item => !!i), depth = whole(r.depth, 0, deepest), sack = cleanMats(r.sack)
  return depth || pack.length || Object.keys(sack).length ? { depth, sack, pack, purse: whole(r.purse, 0, 1e9), hp: num(r.hp, .05, 1, 1) } : null
}
