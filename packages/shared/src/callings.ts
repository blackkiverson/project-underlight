// Callings: three ways to be each class. They cost no points. Each changes the abilities you already have, at level 8, 20 and 35.
import type { ClassId, Mods, Skill } from './content.ts'

export const CALLING_LEVELS = [8, 20, 35] as const
export interface CallingStep { name: string; text: string; /** Which ability it changes, 1 to 3. */ skill?: 1 | 2 | 3; with?: Partial<Skill>; mods?: Mods }
export interface Calling { id: string; cls: ClassId; name: string; about: string; steps: [CallingStep, CallingStep, CallingStep] }
const C = (cls: ClassId, id: string, name: string, about: string, ...steps: [CallingStep, CallingStep, CallingStep]): Calling => ({ id, cls, name, about, steps })
const s = (skill: 1 | 2 | 3, name: string, text: string, w: Partial<Skill>, mods?: Mods): CallingStep => ({ skill, name, text, with: { ...w, name }, ...(mods ? { mods } : {}) })

export const CALLINGS: Calling[] = [
  C('bulwark', 'gatekeeper', 'Gatekeeper', 'Nothing gets past you.',
    s(1, 'Closing Gate', 'Rolling Slam lands wider and stuns for longer.', { slam: { power: 2, r: 3.2, stun: 1.8 } }),
    { name: 'Hinges', text: '20% more armour and 10% more life.', mods: { armourPct: 20, hpPct: 10 } },
    s(2, 'Shut Every Door', 'Fault Line breaks out in eight directions at once.', { kind: 'quake', count: 8, range: 6, power: 2.2 })),
  C('bulwark', 'quarryman', 'Quarryman', 'The floor is your weapon.',
    s(2, 'Three Faults', 'Fault Line becomes three, side by side.', { kind: 'quake', count: 3, arc: .8, power: 1.7 }),
    s(1, 'Landslide', 'Rolling Slam goes further and hits harder, and is ready sooner.', { range: 6, cd: 3.4, slam: { power: 2.9, r: 2.3, stun: 1.1 } }),
    s(3, 'Bring the Roof Down', 'Skyfall is preceded by a dozen smaller stones.', { rain: { n: 12, power: .8, r: 1.2 }, delay: 1.6, sky: 'comet' })),
  C('bulwark', 'bellringer', 'Bellringer', 'Loud enough to wake the light.',
    s(2, 'Peal', 'Fault Line becomes a ring of light that also heals friends for 10%.', { kind: 'nova', element: 'radiant', range: 4.5, power: 1.9, heal: .1, stun: .8 }),
    { name: 'Good Bronze', text: 'Life returns faster, and abilities return 8% sooner.', mods: { regen: 4, cdr: 8 } },
    s(3, 'Vesper', 'Skyfall becomes a bell that rings twice, stunning a wider ring each time.', { kind: 'toll', element: 'radiant', count: 2, range: 7, power: 3.2, stun: 1.4 })),

  C('duellist', 'stormblade', 'Stormblade', 'Never in one place.',
    s(1, 'Hot Line', 'Cold Line becomes lightning, goes further and returns sooner.', { element: 'storm', range: 5.4, cd: 2.4 }),
    s(2, 'Forked Edge', 'Thrown Edge throws five blades.', { count: 5, power: .62 }),
    s(3, 'Thunder Season', 'Thunder Step strikes twelve times and ends in a rain of cuts.', { count: 12, finale: { sky: 'cuts', power: 3.5, r: 3.5, stun: .6 } })),
  C('duellist', 'winterfencer', 'Winter Fencer', 'Cold hands, one good thrust.',
    s(2, 'Icicle Fan', 'Thrown Edge turns to ice, and what it cuts keeps bleeding.', { element: 'frost', hex: { power: .3, secs: 4 } }),
    { name: 'Exact', text: '6% critical chance and 25% critical damage.', mods: { crit: 6, critMult: 25 } },
    s(1, 'The Thin Ice', 'Cold Line ends in a burst that freezes everyone near it.', { slam: { power: 1.8, r: 2.4, stun: 1.6 }, power: 2.2 })),
  C('duellist', 'nightcourt', 'Night Court', 'They never see who called the duel.',
    s(1, 'Between Shadows', 'Cold Line becomes void and hits half as hard again.', { element: 'void', power: 3 }),
    s(2, 'Seconds', 'Thrown Edge throws no blades. Instead it raises two shades that fight beside you.', { kind: 'raise', element: 'void', count: 2, dur: 12, power: .7, thrall: 'shade', cd: 14, range: 4 }),
    s(3, 'Midnight', 'Thunder Step ends by closing the dark over everyone it touched.', { element: 'void', finale: { sky: 'collapse', power: 4.5, r: 3.2, stun: 1 } })),

  C('ravager', 'redfeast', 'Red Feast', 'Eat well. Hit harder.',
    { name: 'Second Helping', text: '3% more of your damage comes back as life.', mods: { leech: 3 } },
    s(2, 'Open Artery', 'Open Vein lasts 10 seconds.', { dur: 10 }),
    s(3, 'Heart of the Matter', 'Hearthquake becomes a field of burning blood that feeds you.', { kind: 'zone', element: 'fire', radius: 4.5, dur: 6, rate: .4, power: .7, leech: 4, style: 'blood', range: 0 })),
  C('ravager', 'starfaller', 'Starfaller', 'Come down harder than you went up.',
    s(1, 'Meteor Shoulder', 'Falling Star ends in a blast.', { slam: { power: 2.2, r: 2.6, stun: .8 } }),
    s(3, 'Second Star', 'Hearthquake lands wider and throws twelve cracks.', { count: 12, radius: 3.2 }),
    { name: 'Burning Boots', text: 'Your abilities return 15% sooner.', mods: { cdr: 15 } }),
  C('ravager', 'packleader', 'Pack Leader', 'Somebody howled back.',
    s(2, 'Call the Pack', 'Open Vein no longer costs life or makes you hit harder. Instead three wolves of smoke hunt with you.', { kind: 'raise', element: 'phys', count: 3, dur: 14, power: .6, thrall: 'wolf', cost: 15, cd: 16, range: 3 }),
    { name: 'Run Together', text: '8% faster, 10% more damage.', mods: { speed: 8, dmgPct: 10 } },
    s(2, 'The Whole Pack', 'Six wolves answer.', { kind: 'raise', element: 'phys', count: 6, dur: 14, power: .38, thrall: 'wolf', cost: 15, cd: 16, range: 3 })),

  C('coinwright', 'highroller', 'High Roller', 'All of it. On that one.',
    s(1, 'Heads, Heads, Heads', 'Heads or Tails throws nine coins.', { count: 9, power: 1 }),
    { name: 'Hot Hand', text: '25 more luck and 20% critical damage.', mods: { luck: 25, critMult: 20 } },
    s(3, 'Bank Run', 'House Collapse drops twenty coins before the vault.', { rain: { n: 20, power: .6, r: 1.2 }, delay: 2.5 })),
  C('coinwright', 'fence', 'The Fence', 'Other people do the lifting.',
    s(2, 'Hired Help', 'Loaded Dice hires three small brass guards instead.', { kind: 'raise', element: 'radiant', count: 3, dur: 15, power: .55, thrall: 'brass', cd: 16, range: 3 }),
    s(1, 'Stolen Goods', 'Heads or Tails comes back to you, hitting again on the way.', { returns: true }),
    s(2, 'Union Rates', 'Five guards, and they stay longer.', { kind: 'raise', element: 'radiant', count: 5, dur: 20, power: .42, thrall: 'brass', cd: 16, range: 3 })),
  C('coinwright', 'jinx', 'Jinx', 'Their luck, not yours.',
    s(1, 'Bad Pennies', 'Heads or Tails hexes everyone it hits.', { hex: { power: .35, secs: 5 }, element: 'void' }),
    s(3, 'Down the Drain', 'House Collapse opens a hole they fall towards instead.', { kind: 'zone', radius: 4.5, dur: 3.5, rate: .3, power: .55, pull: 4, style: 'gloom', finale: { sky: 'collapse', power: 3.4, r: 3, stun: .8 } }),
    { name: 'Rotten Luck', text: '20% elemental damage and 12% wider abilities.', mods: { elePct: 20, area: 12 } }),

  C('hedgewitch', 'gravewife', 'Grave-wife', 'The dead owe you favours.',
    s(1, 'Wake Them', 'Bog Circle becomes a grave: three skeletons climb out and fight for you.', { kind: 'raise', element: 'phys', count: 3, dur: 16, power: .6, thrall: 'bones', cd: 12, range: 6 }),
    s(2, 'Old Grudges', 'Unkind Word lasts longer and reaches everyone around you.', { arc: 6.3, range: 5, hex: { power: .45, secs: 8 } }),
    s(1, 'Wake Them All', 'Six skeletons, and they stay longer.', { kind: 'raise', element: 'phys', count: 6, dur: 18, power: .4, thrall: 'bones', cd: 12, range: 6 })),
  C('hedgewitch', 'thornmother', 'Thornmother', 'Everything grows if you let it.',
    s(1, 'Briar Circle', 'Bog Circle grows a thicket: wider, and it hexes whoever is inside.', { element: 'phys', radius: 3.4, style: 'wood', hex: { power: .2, secs: 3 } }),
    { name: 'Deep Roots', text: '15% wider abilities and more life.', mods: { area: 15, hpPct: 8 } },
    s(3, 'Harvest', 'Boil Over reaches further and hits far harder.', { range: 10, power: 5.2 })),
  C('hedgewitch', 'moonminder', 'Moon-minder', 'She keeps the dark one on a string.',
    s(1, 'Small Moon', 'Bog Circle becomes a little black moon that drags them in.', { element: 'void', pull: 3, style: 'gloom', radius: 3 }),
    s(2, 'Whisper', 'Unkind Word reaches further and returns sooner.', { range: 7.5, cd: 3.5 }),
    s(1, 'New Moon', 'When the little moon sets, it closes.', { element: 'void', pull: 3.6, style: 'gloom', radius: 3.4, finale: { sky: 'collapse', power: 3.2, r: 3, stun: .8 } })),

  C('haemancer', 'redtailor', 'Red Tailor', 'Stitch them together. Pull.',
    s(3, 'Drawstring', 'Red Tide reaches further.', { range: 6 }),
    s(1, 'Drink Everyone', 'Drink Deep takes from all around you.', { arc: 6.3, range: 4.2 }),
    s(3, 'The Whole Cloth', 'Red Tide reaches further still and hits half as hard again.', { range: 7.5, power: 6 })),
  C('haemancer', 'marrowking', 'Marrow King', 'Blood remembers its shape.',
    s(2, 'Blood Relations', 'Clot raises two bodies of blood beside you instead.', { kind: 'raise', element: 'phys', count: 2, dur: 16, power: .8, thrall: 'blood', cd: 14, range: 3 }),
    { name: 'Long Bones', text: '14% more life and 2% more leech.', mods: { hpPct: 14, leech: 2 } },
    s(2, 'A Large Family', 'Four of them.', { kind: 'raise', element: 'phys', count: 4, dur: 18, power: .55, thrall: 'blood', cd: 14, range: 3 })),
  C('haemancer', 'feverwright', 'Feverwright', 'Bring it to the boil.',
    s(1, 'Boiling Point', 'Drink Deep becomes fire and leaves them burning.', { element: 'fire', hex: { power: .4, secs: 4 }, power: 1.9 }),
    s(2, 'Scab', 'Clot is half as thick again.', { barrier: .57 }),
    s(3, 'Fever Dream', 'Red Tide becomes burning ground that spreads from you.', { kind: 'zone', element: 'fire', range: 0, radius: 2, grow: 4, dur: 5, rate: .4, power: .75, leech: 2, style: 'blood' })),

  C('wickpriest', 'morningstar', 'Morning Star', 'Light, delivered from height.',
    s(3, 'Spear Vigil', 'Vigil becomes eight spears of light, then one great one. It no longer heals.', { kind: 'spears', count: 8, radius: 1.2, range: 9, power: 1.3, delay: .5, finale: { sky: 'spear', power: 3.6, r: 3, stun: 1 } }),
    { name: 'Zenith', text: '18% elemental damage.', mods: { elePct: 18 } },
    s(1, 'Noon', 'Kind Light burns twice as hard and stuns.', { power: 2.6, stun: .7, range: 5 })),
  C('wickpriest', 'nightnurse', 'Night Nurse', 'Everybody goes home.',
    s(1, 'Warm Hands', 'Kind Light heals for 32% and reaches further.', { heal: .32, range: 6 }),
    s(2, 'Tucked In', 'Held Breath is stronger, reaches further and lasts longer.', { barrier: .4, range: 8, dur: 9 }),
    { name: 'Long Shift', text: 'Abilities return 15% sooner, and focus returns faster.', mods: { cdr: 15, focusRegen: 3 } }),
  C('wickpriest', 'lampwright', 'Lampwright', 'It is less lonely with company.',
    s(2, 'Two Lamps', 'Held Breath gives no barrier. Instead it lights two lamp-bearers who walk with you and strike with light.', { kind: 'raise', element: 'radiant', count: 2, dur: 16, power: .75, thrall: 'lamp', cd: 14, range: 3 }),
    s(3, 'Long Vigil', 'Vigil lasts twice as long on the ground.', { after: { style: 'vigil', life: 11, power: .6, heal: .025 } }),
    s(2, 'Procession', 'Four lamp-bearers.', { kind: 'raise', element: 'radiant', count: 4, dur: 18, power: .5, thrall: 'lamp', cd: 14, range: 3 })),

  C('stillhand', 'thunderpalm', 'Thunder Palm', 'The third breath is the loud one.',
    s(1, 'Step Like Thunder', 'Step Through ends in a clap that stuns.', { slam: { power: 1.6, r: 2.4, stun: 1 } }),
    { name: 'Short Breath', text: '6% critical chance and 10% faster abilities.', mods: { crit: 6, cdr: 10 } },
    s(3, 'Thousand Hands', 'Hundred Hands becomes a leap between twelve enemies, ending in the great palm.', { kind: 'blitz', element: 'storm', count: 12, range: 7, power: .8, finale: { sky: 'palm', power: 4, r: 3.2, stun: 1.2 } })),
  C('stillhand', 'deepwinter', 'Deep Winter', 'Be the cold thing in the room.',
    s(3, 'Still Air', 'Hundred Hands turns to frost, spreads wider and slows.', { element: 'frost', radius: 3.4, slow: true, dur: 3 }),
    s(1, 'Black Ice', 'Step Through turns to frost and goes further.', { element: 'frost', range: 6, power: 1.9 }),
    s(3, 'The Room Goes Quiet', 'Nothing inside your storm can move at all. Bosses and the Overdue are only slowed.', { element: 'frost', radius: 4, hold: true, slow: true, dur: 3.4, style: 'clock' })),
  C('stillhand', 'emptytemple', 'Empty Temple', 'You were never alone in here.',
    s(2, 'Two of You', 'Empty Cup no longer turns blows aside. Instead two reflections of you step out and fight beside you.', { kind: 'raise', element: 'storm', count: 2, dur: 12, power: .7, thrall: 'shade', cd: 13, range: 2 }),
    { name: 'Open Door', text: '10% more life, 8% faster.', mods: { hpPct: 10, speed: 8 } },
    s(2, 'The Full Temple', 'Four reflections.', { kind: 'raise', element: 'storm', count: 4, dur: 14, power: .42, thrall: 'shade', cd: 13, range: 2 }))
]
const BY = new Map(CALLINGS.map(c => [c.id, c]))
export const callingOf = (p: { cls: ClassId; calling?: string }): Calling | undefined => { const c = p.calling ? BY.get(p.calling) : undefined; return c?.cls === p.cls ? c : undefined }
export const stepsOf = (p: { cls: ClassId; level: number; calling?: string }): CallingStep[] => callingOf(p)?.steps.filter((_, i) => p.level >= CALLING_LEVELS[i]!) ?? []
const made = new Map<string, Skill>()
/** An ability as your calling has changed it. */
export function called(p: { cls: ClassId; level: number; calling?: string }, i: number, base: Skill): Skill {
  const steps = stepsOf(p); if (!steps.length) return base
  const key = `${p.calling}${steps.length}.${i}`; let sk = made.get(key)
  if (!sk) { sk = steps.filter(q => q.skill === i).reduce((a, q) => ({ ...a, ...q.with, text: q.text }), base); made.set(key, sk) }
  return sk
}
