// The bank in the Guild Hall: one strongbox shared by all of a player's characters.
import { equipId, STASH_MAX } from './profile.ts'
import type { Item, Profile } from './profile.ts'
import { MAT_IDS } from './wild.ts'
import type { Mats } from './wild.ts'

export const BANK_MAX = 120, BANK_GOLD = 1e9
export interface Bank { items: Item[]; gold: number; mats: Mats; /** Goes up with every change, so screens know when to look again. */ rev: number }
export const emptyBank = (): Bank => ({ items: [], gold: 0, mats: {}, rev: 0 })
/** Move one thing between two lists, if there is room. */
function move(from: Item[], to: Item[], id: string, max: number): boolean {
  const i = from.findIndex(q => q.id === id); if (i < 0 || to.length >= max) return false
  const it = from.splice(i, 1)[0]!; it.id = equipId(it.id, to); to.unshift(it); return true
}
export function bankItem(p: Profile, b: Bank, id: string, into: boolean): boolean {
  const ok = into ? move(p.stash, b.items, id, BANK_MAX) : move(b.items, p.stash, id, STASH_MAX); if (ok) b.rev++; return ok
}
/** Gold in, or out if below nought. As much of it as there is. */
export function bankGold(p: Profile, b: Bank, n: number): boolean {
  if (!Number.isFinite(n)) return false
  const k = n > 0 ? Math.min(Math.floor(n), p.gold, BANK_GOLD - b.gold) : -Math.min(Math.floor(-n), b.gold); if (!(k > 0 || k < 0)) return false
  p.gold -= k; b.gold += k; b.rev++; return true
}
/** All your materials, one way or the other. */
export function bankMats(p: Profile, b: Bank, into: boolean): boolean {
  const [from, to] = into ? [p.mats, b.mats] : [b.mats, p.mats], own = MAT_IDS.filter(k => from[k]); if (!own.length) return false
  for (const k of own) { to[k] = (to[k] ?? 0) + from[k]!; delete from[k] } b.rev++; return true
}
