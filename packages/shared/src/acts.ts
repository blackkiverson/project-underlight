// Everything a player can do from a menu while underground. Alone, the game does it on the spot.
// Online, the same order is sent to the server, which does it there.
import { DEBTORS, SLOTS } from './content.ts'
import type { DebtorId, Slot } from './content.ts'
import { craft, STONES } from './wild.ts'
import type { Stone } from './wild.ts'
import { allocate, equip, respec, STASH_MAX, unequip } from './profile.ts'
import { dropItem, PACK_MAX, refresh, settle } from './sim.ts'
import type { Player, World } from './sim.ts'

export type Act = { do: 'equip' | 'drop' | 'learn'; id: string } | { do: 'shed'; slot: Slot } | { do: 'respec' } | { do: 'settle'; id: DebtorId; free: boolean } | { do: 'craft'; id: string; stone: Stone | null; fine: boolean }
/** Carry it out. False if it is not allowed. */
export function perform(w: World, pl: Player, a: Act): boolean {
  const bag = w.depth ? pl.pack : pl.p.stash
  let ok = false
  switch (a.do) {
    case 'equip': ok = equip(pl.p, bag, a.id); break
    case 'drop': ok = dropItem(w, pl, bag, a.id); break
    case 'learn': ok = allocate(pl.p, a.id); break
    case 'shed': ok = unequip(pl.p, bag, a.slot, w.depth ? PACK_MAX : STASH_MAX); break
    case 'respec': ok = respec(pl.p); break
    case 'craft': { // on a shared Reach, the smith's cart waits at the gate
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
  if (a.do === 'respec') return { do: 'respec' }
  if (a.do === 'settle' && DEBTORS.some(d => d.id === id)) return { do: 'settle', id: id as DebtorId, free: a.free === true }
  if (a.do === 'craft' && id && (a.stone === null || (STONES as unknown[]).includes(a.stone))) return { do: 'craft', id, stone: a.stone as Stone | null, fine: a.fine === true }
  return null
}
