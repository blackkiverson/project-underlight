// What somebody is wearing, reduced to what the drawing code needs.
import { baseOf, newProfile, shapeOf, SLOTS } from '@underlight/shared'
import type { ClassId, Profile, Rarity, Slot } from '@underlight/shared'

export interface Look { cls: ClassId; gear: Partial<Record<Slot, { base: string; rarity: Rarity }>>; key: string }
export function lookOf(p: Pick<Profile, 'cls' | 'gear'>): Look {
  const gear: Look['gear'] = {}
  for (const s of SLOTS) { const it = p.gear[s], b = baseOf(it) /* legends are not named after what they are */; if (it && b) gear[s] = { base: shapeOf(b.name), rarity: it.rarity } }
  return { cls: p.cls, gear, key: p.cls + SLOTS.map(s => gear[s] ? gear[s]!.base + gear[s]!.rarity : '-').join('|') }
}
export const starterLook = (cls: ClassId) => lookOf(newProfile(cls, ''))
