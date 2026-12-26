// Everything a player can do from a menu while underground. Alone, the game does it on the spot.
// Online, the same order is sent to the server, which does it there.
import { DEBTORS, GUILDS, SLOTS } from './content.ts'
import type { DebtorId, GuildId, NpcAction, Slot } from './content.ts'
import { craft, STONES } from './wild.ts'
import type { Stone } from './wild.ts'
import { allocate, buy, claimBounty, equip, equipId, forge, joinGuild, newBounty, respec, sell, starterWeapon, STASH_MAX, unequip, choose } from './profile.ts'
import { bankGold, bankItem, bankMats } from './bank.ts'
import { brew, BREWS } from './prep.ts'
import type { BrewId } from './prep.ts'
import { serves } from './map.ts'
import { dropItem, PACK_MAX, refresh, settle } from './sim.ts'
import type { Player, World } from './sim.ts'

export type Act = { do: 'equip' | 'drop' | 'learn'; id: string } | { do: 'shed'; slot: Slot } | { do: 'respec' } | { do: 'settle'; id: DebtorId; free: boolean } | { do: 'craft'; id: string; stone: Stone | null; fine: boolean }
  | { do: 'guild'; id: GuildId } | { do: 'bounty' | 'claim' | 'loan' } | { do: 'forge'; slot: Slot } | { do: 'sell' | 'buy' | 'store' | 'fetch'; id: string } | { do: 'gold'; n: number } | { do: 'brew'; id: BrewId } | { do: 'calling'; id: string } | { do: 'mats'; into: boolean }
/** Orders the server settles by chance, so a screen cannot guess the answer. */
export const byChance = (a: Act) => a.do === 'settle' || a.do === 'craft' || a.do === 'bounty'
/** Carry it out. False if it is not allowed. */
export function perform(w: World, pl: Player, a: Act): boolean {
  const bag = w.depth ? pl.pack : pl.p.stash, p = pl.p, b = pl.bank, by = (what: NpcAction) => !w.depth && serves(p.folk, pl.x, pl.y, what)
  let ok = false
  switch (a.do) {
    case 'equip': ok = equip(pl.p, bag, a.id); break
    case 'drop': ok = dropItem(w, pl, bag, a.id); break
    case 'calling': ok = (!pl.p.calling || by('respec')) && choose(pl.p, a.id); break
    case 'learn': ok = allocate(pl.p, a.id); break
    case 'shed': ok = unequip(pl.p, bag, a.slot, w.depth ? PACK_MAX : STASH_MAX); break
    case 'respec': ok = by('respec') && respec(p); break
    case 'guild': ok = by('guild') && p.guild !== a.id; if (ok) joinGuild(p, a.id); break
    case 'bounty': ok = by('bounty') && !p.bounty; if (ok) newBounty(p, w.rng); break
    case 'claim': ok = by('bounty') && claimBounty(p); break
    case 'forge': ok = by('smith') && forge(p, a.slot); break
    case 'sell': ok = by('vault') && sell(p, a.id); break
    case 'loan': ok = by('vault') && !p.gear.weapon; if (ok) { const it = starterWeapon(p.cls); it.id = equipId(it.id, p.stash); p.gear.weapon = it } break
    case 'buy': ok = by('shop') && !!pl.shelf && buy(p, pl.shelf, a.id); break
    case 'store': ok = by('bank') && !!b && bankItem(p, b, a.id, true); break
    case 'fetch': ok = by('bank') && !!b && bankItem(p, b, a.id, false); break
    case 'gold': ok = by('bank') && !!b && bankGold(p, b, a.n); break
    case 'mats': ok = by('bank') && !!b && bankMats(p, b, a.into); break
    case 'brew': ok = (by('brew') || (!!w.wild && !!w.shared && Math.hypot(pl.x - w.map.exit[0], pl.y - w.map.exit[1]) <= 4)) && brew(p, a.id); break
    case 'craft': {
      if (!w.depth) { if (!by('smith')) break; const it = craft(p, w.rng, a.id, a.stone, a.fine); ok = !!it; if (it) w.events.push({ t: 'say', who: pl.id, text: `${it.name}. Sent to your vault.`, tone: 'good' }); break }
      // on a shared Reach, the smith's cart waits at the gate
      if (!w.wild || !w.shared || Math.hypot(pl.x - w.map.exit[0], pl.y - w.map.exit[1]) > 4) break
      const it = craft(pl.p, w.rng, a.id, a.stone, a.fine, pl.pack, PACK_MAX); ok = !!it; if (it) w.events.push({ t: 'say', who: pl.id, text: `${it.name}. It is in your pack.`, tone: 'good' }); break
    }
    case 'settle': ok = settle(w, pl, a.id, a.free)
  }
  if (ok) refresh(pl)
  return ok
}
/** An order that came over the network, or null if it makes no sense. */
export function cleanAct(v: unknown): Act | null {
  const a = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, id = typeof a.id === 'string' && a.id.length < 80 ? a.id : null
  if ((a.do === 'equip' || a.do === 'drop' || a.do === 'learn') && id) return { do: a.do, id }
  if (a.do === 'shed' && (SLOTS as readonly unknown[]).includes(a.slot)) return { do: 'shed', slot: a.slot as Slot }
  if (a.do === 'respec' || a.do === 'bounty' || a.do === 'claim' || a.do === 'loan') return { do: a.do }
  if ((a.do === 'sell' || a.do === 'buy' || a.do === 'store' || a.do === 'fetch') && id) return { do: a.do, id }
  if (a.do === 'calling' && id) return { do: 'calling', id }
  if (a.do === 'brew' && id && Object.hasOwn(BREWS, id)) return { do: 'brew', id: id as BrewId }
  if (a.do === 'guild' && id && Object.hasOwn(GUILDS, id)) return { do: 'guild', id: id as GuildId }
  if (a.do === 'forge' && (SLOTS as readonly unknown[]).includes(a.slot)) return { do: 'forge', slot: a.slot as Slot }
  if (a.do === 'gold' && typeof a.n === 'number' && Number.isSafeInteger(a.n)) return { do: 'gold', n: a.n }
  if (a.do === 'mats') return { do: 'mats', into: a.into === true }
  if (a.do === 'settle' && DEBTORS.some(d => d.id === id)) return { do: 'settle', id: id as DebtorId, free: a.free === true }
  if (a.do === 'craft' && id && (a.stone === null || (STONES as unknown[]).includes(a.stone))) return { do: 'craft', id, stone: a.stone as Stone | null, fine: a.fine === true }
  return null
}
