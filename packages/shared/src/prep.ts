// Getting ready. Each floor has something wrong with the air, the Reach grows what helps, and the shaft tells you before you go.
import { biomeOf } from './biomes.ts'
import type { BiomeId } from './biomes.ts'
import { ENEMIES, WARDENS } from './content.ts'
import type { Element, Slot } from './content.ts'
import { biomeIndex } from './biomes.ts'
import type { Profile } from './profile.ts'
import type { Mats } from './wild.ts'

export type BrewId = 'mend' | 'ember' | 'oil' | 'salve' | 'leaf' | 'veil'
export type Trouble = 'cold' | 'dark' | 'heat' | 'blight' | 'glare'
export type Brews = Partial<Record<BrewId, number>>
export const BREWS: Record<BrewId, { name: string; about: string; cost: Mats; makes: number; max: number; colour: string; cures?: Trouble }> = {
  mend: { name: 'Lampwort Draught', about: 'Drink it in a fight to get back 45% of your life.', cost: { herb: 3 }, makes: 2, max: 6, colour: '#e2607f' },
  ember: { name: 'Emberwine', about: 'Keeps the cold out for one floor.', cost: { herb: 3, wood: 2 }, makes: 1, max: 5, colour: '#ff9a4d', cures: 'cold' },
  oil: { name: 'Lamp Oil', about: 'Keeps your light burning for one floor.', cost: { salt: 2, glass: 1 }, makes: 1, max: 5, colour: '#ffe28a', cures: 'dark' },
  salve: { name: 'Cooling Salve', about: 'Keeps the heat off for one floor.', cost: { herb: 2, salt: 2 }, makes: 1, max: 5, colour: '#7fd4f0', cures: 'heat' },
  leaf: { name: 'Bitterleaf', about: 'Keeps the rot out of your blood for one floor.', cost: { herb: 4 }, makes: 1, max: 5, colour: '#9bd66a', cures: 'blight' },
  veil: { name: 'Smoked Glass', about: 'Lets you look at the light for one floor.', cost: { glass: 2, salt: 1 }, makes: 1, max: 5, colour: '#b9b4d8', cures: 'glare' },
}
export const BREW_IDS = Object.keys(BREWS) as BrewId[]
export const TROUBLES: Record<Trouble, { name: string; text: string; brew: BrewId }> = {
  cold: { name: 'Bitter cold', text: 'You move 15% slower and your life does not come back by itself.', brew: 'ember' },
  dark: { name: 'Hungry dark', text: 'You take 20% more damage from things you cannot quite see.', brew: 'oil' },
  heat: { name: 'Killing heat', text: 'It burns away 1% of your life each second, down to 40%.', brew: 'salve' },
  blight: { name: 'Bad air', text: 'All healing on you is halved.', brew: 'leaf' },
  glare: { name: 'Blinding light', text: 'You take 20% more damage, because you cannot see it coming.', brew: 'veil' },
}
const WHERE: Partial<Record<BiomeId, Trouble>> = { hoar: 'cold', graves: 'dark', ledger: 'dark', kiln: 'heat', glass: 'heat', furnace: 'heat', orchard: 'blight', wicked: 'blight', rot: 'blight', silence: 'cold', starless: 'dark', throne: 'cold', glowcap: 'blight', dunes: 'heat', mire: 'blight', pit: 'heat', gate: 'glare', choir: 'glare' }
export const troubleOf = (depth: number): Trouble | null => depth > 0 ? WHERE[biomeOf(depth).id] ?? null : null
export const wardenAt = (depth: number) => WARDENS[biomeIndex(depth)]!

/** How good what you are wearing is, as one number to set against a floor. Empty places count as nothing. */
export function gearLevel(p: Profile): number { const main: Slot[] = ['weapon', 'helm', 'body', 'hands', 'boots']; return Math.round(main.reduce((n, s) => { const it = p.gear[s]; return n + (it ? it.ilvl + it.rarity + it.forged : 0) }, 0) / main.length) }
export interface Advice { level: number; gear: number; draughts: number; trouble: Trouble | null; boss: string; weak: Element[]; resist: Element[] }
export function adviceFor(depth: number): Advice {
  const b = ENEMIES[wardenAt(depth)]
  return { level: Math.round(1 + (depth - 1) * 1.4), gear: depth < 2 ? 0 : Math.round(1 + (depth - 2) * 1.9), draughts: Math.min(6, 1 + Math.floor(depth / 2)), trouble: troubleOf(depth), boss: b.name, weak: b.weak, resist: b.resist }
}
/** The advice, held up against one person. */
export function readiness(p: Profile, depth: number): { what: 'level' | 'gear' | 'draughts' | 'brew'; want: string; have: string; ok: boolean }[] {
  const a = adviceFor(depth), g = gearLevel(p), d = p.brews.mend ?? 0, out: ReturnType<typeof readiness> = [{ what: 'level', want: `Level ${a.level}`, have: `${p.level}`, ok: p.level >= a.level }]
  if (a.gear) out.push({ what: 'gear', want: `Gear level ${a.gear}`, have: `${g}`, ok: g >= a.gear })
  out.push({ what: 'draughts', want: `${a.draughts} Lampwort Draught${a.draughts > 1 ? 's' : ''}`, have: `${d}`, ok: d >= a.draughts })
  if (a.trouble) { const b = TROUBLES[a.trouble].brew, n = p.brews[b] ?? 0; out.push({ what: 'brew', want: BREWS[b].name, have: `${n}`, ok: n > 0 }) }
  return out
}
export const canBrew = (p: Profile, id: BrewId) => (p.brews[id] ?? 0) < BREWS[id].max && Object.entries(BREWS[id].cost).every(([k, n]) => (p.mats[k as keyof Mats] ?? 0) >= n!)
export function brew(p: Profile, id: BrewId): boolean {
  if (!canBrew(p, id)) return false
  for (const [k, n] of Object.entries(BREWS[id].cost)) p.mats[k as keyof Mats]! -= n!
  p.brews[id] = Math.min(BREWS[id].max, (p.brews[id] ?? 0) + BREWS[id].makes); return true
}
