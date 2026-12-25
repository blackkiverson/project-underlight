// All tunable game data lives here. No logic, no rendering.
export const GAME_TITLE = 'Project Underlight'

export type Element = 'phys' | 'fire' | 'frost' | 'storm' | 'radiant' | 'void'
export const ELEMENTS: Element[] = ['phys', 'fire', 'frost', 'storm', 'radiant', 'void']
export const ELEMENT_NAME: Record<Element, string> = {
  phys: 'Physical', fire: 'Fire', frost: 'Frost', storm: 'Storm', radiant: 'Radiant', void: 'Void',
}

export type StatKey =
  | 'hp' | 'hpPct' | 'focus' | 'focusRegen' | 'dmgPct' | 'elePct' | 'armour' | 'armourPct' | 'crit' | 'critMult'
  | 'luck' | 'speed' | 'regen' | 'leech' | 'cdr' | 'area' | 'thorns'
export type Mods = Partial<Record<StatKey, number>>
export const STAT_LABEL: Record<StatKey, string> = {
  hp: 'life', hpPct: '% life', focus: 'focus', focusRegen: 'focus per second', dmgPct: '% damage',
  elePct: '% elemental damage', armour: 'armour', armourPct: '% armour', crit: '% critical chance',
  critMult: '% critical damage', luck: 'luck', speed: '% move speed', regen: 'life per second',
  leech: '% life leech', cdr: '% cooldown recovery', area: '% area', thorns: '% damage reflected',
}

export type ClassId = 'bulwark' | 'duellist' | 'ravager' | 'coinwright' | 'hedgewitch' | 'haemancer' | 'wickpriest' | 'stillhand'
export type SkillKind = 'cone' | 'nova' | 'dash' | 'shot' | 'buff' | 'zone' | 'ward' | 'gather' | 'beam' | 'lob' | 'tide' | 'wave' | 'sky' | 'leap' | 'blitz'
/** One blow in a chain of basic attacks. Anything set here replaces the skill's own value for that blow. */
export interface Blow { power?: number; cd?: number; range?: number; arc?: number; stun?: number; count?: number; bounce?: number; /** Tiles enemies are knocked back, and tiles you step in. */ push?: number; lunge?: number; /** Length of a crack that runs on ahead of the blow. */ quake?: number; /** How it looks: across, back across, overhead, thrust, spin. */ pose: 'a' | 'f' | 'o' | 'p' | 's' }
export const SHIELD = { arc: .2, perfect: .18, rest: .35, regen: 24, wait: .7, broken: 2.5, base: 6, share: 90 }
export type SkyStyle = 'comet' | 'coin' | 'vault' | 'dawn' | 'palm'
export type BuffId = 'guard' | 'rage' | 'lucky' | 'parry'
export interface Skill {
  name: string; kind: SkillKind; element: Element | 'random'; power: number; cd: number; cost: number
  range: number; arc?: number; stun?: number; count?: number; buff?: BuffId; dur?: number
  gamble?: boolean; text: string
  /** Damage each half second for `secs`. Hexed enemies also take 25% more damage from everyone. */
  hex?: { power: number; secs: number }
  /** Shots: how many times it leaps to another enemy, or whether it flies back to the thrower. */
  bounce?: number; returns?: boolean
  onlyHexed?: boolean; slow?: boolean
  /** Fraction of maximum life restored to every ally in range (per pulse for zones). */
  heal?: number
  /** Fraction of maximum life granted as a barrier to allies in range. */
  barrier?: number
  /** Extra leech for this skill, in percent. */
  leech?: number
  /** Zones: seconds between pulses, and whether the zone follows its caster. */
  rate?: number; follow?: boolean; radius?: number
  /** Basic attacks: the blows in order. The last one is the big one. */ chain?: Blow[]; /** The chain only moves on when a blow lands. */ chainHit?: boolean
  push?: number; lunge?: number; quake?: number
  /** Dashes: roll along the ground and end in a slam. */ slam?: { power: number; r: number; stun: number }
  /** Things called down: how long they take, what they look like, and what they leave burning. */
  delay?: number; sky?: SkyStyle; after?: { style: 'crater' | 'vigil'; life: number; power: number; heal: number }
  /** Thrown down around the target first, before the big one. */ rain?: { n: number; power: number; r: number }
  /** Follows when a zone runs out. */ finale?: { sky: SkyStyle; power: number; r: number; stun: number }
}
export interface ClassDef {
  name: string; tag: string; blurb: string; passive: string; colour: string
  base: Mods; perLevel: Mods; skills: [Skill, Skill, Skill, Skill]; startNode: string; weapon: string
  /** Weapons and off-hand items this class can use at all, and the armour it gets full value from. */ trained: { weapon: string[]; off: string[]; armour: Weight[] }
}

export const CLASSES: Record<ClassId, ClassDef> = {
  bulwark: {
    name: 'Bulwark', tag: 'Heavy knight', colour: '#6fa8c9', startNode: 'a0-0', weapon: 'Bell Mace',
    trained: { weapon: ['Bell Mace', 'Broadsword'], off: ['Door Shield'], armour: ['plate', 'mail'] },
    blurb: 'Slow, loud and very hard to put down. Wins by letting enemies make the mistake.',
    passive: 'Dead Weight: 30% more armour and blocking costs 30% less stamina, but 8% slower.',
    base: { hp: 130, focus: 60, armour: 24, armourPct: 30, speed: -8, crit: 4 }, perLevel: { hp: 16, armour: 4, dmgPct: 2.2 },
    skills: [
      { name: 'Heavy Hand', kind: 'cone', element: 'phys', power: 1.05, cd: .52, cost: 0, range: 2, arc: 1.7, text: 'Across, back, then an overhead slam that stuns and cracks the ground ahead.', chain: [{ pose: 'a' }, { pose: 'f', power: 1.1, arc: 2.1, push: .4 }, { pose: 'o', power: 2.1, cd: .85, range: 2.3, arc: 1.3, stun: .6, push: .6, lunge: .55, quake: 2.4 }] },
      { name: 'Rolling Slam', kind: 'dash', element: 'phys', power: .5, cd: 4.5, cost: 15, range: 4.2, radius: 2.1, slam: { power: 2, r: 2.1, stun: 1.1 }, text: 'Roll forward through anything in the way and come up swinging. The slam stuns everyone around you.' },
      { name: 'Fault Line', kind: 'wave', element: 'phys', power: 2.3, cd: 6, cost: 18, range: 7.5, radius: .9, stun: .7, push: .5, text: 'Strike the floor. A shockwave tears forward, throwing up everything in its path.' },
      { name: 'Skyfall', kind: 'sky', element: 'fire', power: 5, cd: 14, cost: 35, range: 7, radius: 3.2, stun: 1.2, push: 1, delay: .95, sky: 'comet', after: { style: 'crater', life: 3, power: .3, heal: 0 }, text: 'Call a comet down through the roof. It flattens where you aim and leaves the ground burning.' },
    ],
  },
  duellist: {
    name: 'Duellist', tag: 'Swordsman', colour: '#e0635c', startNode: 'a2-0', weapon: 'Long Edge',
    trained: { weapon: ['Long Edge', 'Broadsword', 'Letting Knife'], off: ['Parrying Dirk', 'Door Shield'], armour: ['mail', 'cloth'] },
    blurb: 'Precise and fragile. Lives in the half second after an enemy commits.',
    passive: 'First Blood: 12% critical chance and 6% faster.',
    base: { hp: 92, focus: 80, armour: 12, speed: 6, crit: 12, critMult: 20 }, perLevel: { hp: 11, armour: 2, crit: .3 },
    skills: [
      { name: 'Quick Cut', kind: 'cone', element: 'phys', power: .8, cd: .28, cost: 0, range: 1.9, arc: 1.2, text: 'Cut, cut back, lunge, then a full turn that hits everything around you.', chain: [{ pose: 'a' }, { pose: 'f' }, { pose: 'p', power: 1.15, cd: .32, range: 2.9, arc: .55, lunge: .5 }, { pose: 's', power: 1.35, cd: .5, range: 2.2, arc: 6.3, push: .3 }] },
      { name: 'Cold Line', kind: 'dash', element: 'frost', power: 2, cd: 3.2, cost: 16, range: 4, text: 'Dash through enemies, freezing the line you draw.' },
      { name: 'Thrown Edge', kind: 'shot', element: 'storm', power: .7, cd: 4.5, cost: 18, range: 6, count: 3, returns: true, text: 'Three blades that cut through enemies, then cut through them again on the way back.' },
      { name: 'Thunder Step', kind: 'blitz', element: 'storm', power: .85, cd: 11, cost: 30, range: 5.5, count: 7, text: 'Become lightning. Seven strikes, leaping from enemy to enemy, and nothing can touch you until it ends.' },
    ],
  },
  ravager: {
    name: 'Ravager', tag: 'Barbarian', colour: '#e8a13c', startNode: 'a4-0', weapon: 'Splitting Axe',
    trained: { weapon: ['Splitting Axe', 'Bell Mace', 'Broadsword'], off: ['Parrying Dirk', 'Door Shield'], armour: ['plate', 'mail'] },
    blurb: 'Trades blood for damage and wins it back by staying in the fight.',
    passive: 'Red Appetite: heals for 3% of damage dealt.',
    base: { hp: 116, focus: 60, armour: 14, crit: 6, leech: 3, dmgPct: 8 }, perLevel: { hp: 12, dmgPct: 1 },
    skills: [
      { name: 'Cleave', kind: 'cone', element: 'phys', power: .95, cd: .45, cost: 0, range: 2.1, arc: 2.1, text: 'Two wide swings, then a whirl that catches everyone around you.', chain: [{ pose: 'a' }, { pose: 'f', power: 1 }, { pose: 's', power: 1.85, cd: .75, range: 2.5, arc: 6.3, push: .6, lunge: .3 }] },
      { name: 'Falling Star', kind: 'dash', element: 'fire', power: 2.1, cd: 5, cost: 18, range: 3.6, text: 'Crash through a line of enemies in flame.' },
      { name: 'Open Vein', kind: 'buff', element: 'phys', power: 0, cd: 12, cost: 0, range: 0, buff: 'rage', dur: 6, text: 'Lose 15% life. Deal 60% more damage.' },
      { name: 'Hearthquake', kind: 'leap', element: 'fire', power: 3.2, cd: 11, cost: 32, range: 6, radius: 2.4, stun: .8, count: 6, text: 'Leap out of reach and land where you aim. Six cracks of fire burst out from the landing.' },
    ],
  },
  coinwright: {
    name: 'Coinwright', tag: 'Luck class', colour: '#f2d25c', startNode: 'a6-0', weapon: 'Weighted Purse',
    trained: { weapon: ['Weighted Purse', 'Letting Knife'], off: ['Tally Book', 'Parrying Dirk', 'Hand Lantern'], armour: ['mail', 'cloth'] },
    blurb: 'Weak on paper. Bends odds: better loot, stranger hits, and fatal blows that somehow miss.',
    passive: 'Kind Odds: +30 luck. Luck improves loot and criticals, and can turn a fatal hit into a near miss.',
    base: { hp: 86, focus: 90, armour: 8, crit: 7, luck: 30, speed: 3 }, perLevel: { hp: 8, luck: 2 },
    skills: [
      { name: 'Flicked Coin', kind: 'shot', element: 'random', power: .85, cd: .4, cost: 0, range: 7, count: 1, bounce: 3, text: 'Coins that ricochet between enemies, changing element each time. One, then two, then a crown that keeps on going.', chain: [{ pose: 'a' }, { pose: 'f', power: .5, count: 2 }, { pose: 'o', power: 1.25, cd: .55, bounce: 6 }] },
      { name: 'Heads or Tails', kind: 'shot', element: 'radiant', power: 1.2, cd: 4, cost: 16, range: 7, count: 5, gamble: true, text: 'A fan of coins. Heads doubles the damage, tails halves it.' },
      { name: 'Loaded Dice', kind: 'buff', element: 'phys', power: 0, cd: 14, cost: 20, range: 0, buff: 'lucky', dur: 6, text: '+100 luck for a short time.' },
      { name: 'House Collapse', kind: 'sky', element: 'void', power: 2.6, cd: 11, cost: 32, range: 6, radius: 2.5, stun: .8, gamble: true, delay: 1.35, sky: 'vault', rain: { n: 8, power: .5, r: 1.1 }, text: 'Coins the size of cartwheels rain down, then the vault they came from. Heads doubles it all, tails halves it.' },
    ],
  },
  hedgewitch: {
    name: 'Hedgewitch', tag: 'Witch', colour: '#a98be0', startNode: 'a5-0', weapon: 'Crooked Staff',
    trained: { weapon: ['Crooked Staff', 'Lamp Rod'], off: ['Tally Book', 'Hand Lantern'], armour: ['cloth'] },
    blurb: 'Never in a hurry. Lays curses, lets them ripen, then sets them all off together.',
    passive: 'Ill Wishes: hexed enemies take 25% more damage from everyone.',
    base: { hp: 88, focus: 95, armour: 8, crit: 5, elePct: 10 }, perLevel: { hp: 8, elePct: 1.5 },
    skills: [
      { name: 'Burr Pod', kind: 'lob', element: 'void', power: .7, cd: .6, cost: 0, range: 7, radius: 1.2, hex: { power: .12, secs: 3 }, text: 'Lob a pod over anything in the way. It bursts into brambles that hex whoever they catch. Every third throw is a handful.', chain: [{ pose: 'a' }, { pose: 'f' }, { pose: 'o', power: .45, cd: .8, count: 3 }] },
      { name: 'Bog Circle', kind: 'zone', element: 'frost', power: .4, cd: 6, cost: 20, range: 6, radius: 2.2, dur: 5, slow: true, text: 'Cold mud where you aim. Hurts and halves enemy speed.' },
      { name: 'Unkind Word', kind: 'cone', element: 'void', power: .6, cd: 5, cost: 18, range: 5.5, arc: 1.2, hex: { power: .4, secs: 5 }, text: 'A strong hex on everything in front of you.' },
      { name: 'Boil Over', kind: 'nova', element: 'fire', power: 3.8, cd: 9, cost: 30, range: 7, onlyHexed: true, text: 'Every hexed enemy nearby erupts. Does nothing to the rest.' },
    ],
  },
  haemancer: {
    name: 'Haemancer', tag: 'Blood mage', colour: '#d8405e', startNode: 'a7-0', weapon: 'Letting Knife',
    trained: { weapon: ['Letting Knife', 'Crooked Staff'], off: ['Tally Book', 'Parrying Dirk'], armour: ['cloth'] },
    blurb: 'Your life is the fuel. The closer to empty, the brighter it burns.',
    passive: 'Paid in Full: skills cost life, not focus. Up to 50% more damage as life falls. Half of your focus becomes life.',
    base: { hp: 100, armour: 8, crit: 6, leech: 4 }, perLevel: { hp: 11, leech: .05 },
    skills: [
      { name: 'Gather and Scatter', kind: 'gather', element: 'phys', power: 2.6, cd: .2, cost: 0, range: 6.5, radius: 3, text: 'Hold to draw blood from enemies around you. Release, or fill up, to burst it where you aim. With no enemies near, it draws on you.' },
      { name: 'Drink Deep', kind: 'cone', element: 'void', power: 1.7, cd: 4, cost: 7, range: 3.8, arc: 1.1, leech: 28, text: 'Pull life out of everything in front of you.' },
      { name: 'Clot', kind: 'ward', element: 'phys', power: 0, cd: 11, cost: 12, range: 0, barrier: .38, dur: 6, text: 'Trade a little life for a much larger barrier.' },
      { name: 'Red Tide', kind: 'tide', element: 'void', power: 4, cd: 8, cost: 16, range: 4, text: 'Drag everything nearby towards you, then blow it apart.' },
    ],
  },
  wickpriest: {
    name: 'Wickpriest', tag: 'Priest', colour: '#ffe9a8', startNode: 'a1-0', weapon: 'Brass Censer',
    trained: { weapon: ['Brass Censer', 'Lamp Rod'], off: ['Hand Lantern', 'Tally Book', 'Door Shield'], armour: ['mail', 'cloth'] },
    blurb: 'Carries the light for other people. Steady alone, priceless in company.',
    passive: 'Kept Flame: healing beyond full life becomes a barrier, up to 25% of life.',
    base: { hp: 104, focus: 90, armour: 14, crit: 5, focusRegen: 1, regen: 1 }, perLevel: { hp: 10, focus: 2 },
    skills: [
      { name: 'Long Light', kind: 'beam', element: 'radiant', power: .23, cd: .1, cost: 0, range: 6, text: 'Hold for a piercing beam that brightens over two seconds and mends allies. It burns your wick. Run dry and the light goes out: two seconds with no attack.' },
      { name: 'Kind Light', kind: 'nova', element: 'radiant', power: 1.3, cd: 7, cost: 22, range: 4, heal: .22, text: 'Heals you and nearby allies for 22% of life. Burns enemies.' },
      { name: 'Held Breath', kind: 'ward', element: 'radiant', power: 0, cd: 12, cost: 20, range: 4.5, barrier: .28, dur: 6, text: 'A barrier for you and nearby allies.' },
      { name: 'Vigil', kind: 'sky', element: 'radiant', power: 1.8, cd: 13, cost: 32, range: 6, radius: 2.8, stun: .5, delay: .6, sky: 'dawn', after: { style: 'vigil', life: 5.5, power: .55, heal: .02 }, text: 'A pillar of dawn breaks through the roof. The ground it touches heals allies and burns enemies.' },
    ],
  },
  stillhand: {
    name: 'Stillhand', tag: 'Monk', colour: '#f0a35a', startNode: 'a3-0', weapon: 'Knotted Wraps',
    trained: { weapon: ['Knotted Wraps', 'Storm Staff', 'Frost Staff', 'Ember Staff'], off: ['Hand Lantern', 'Parrying Dirk'], armour: ['mail', 'cloth'] },
    blurb: 'No blade, no hurry, no wasted movement. Wins by timing.',
    passive: 'Three Breaths: every third Open Palm that lands hits twice as hard and stuns.',
    base: { hp: 104, focus: 75, armour: 12, crit: 8, speed: 9, cdr: 5 }, perLevel: { hp: 10, speed: .3 },
    skills: [
      { name: 'Open Palm', kind: 'cone', element: 'phys', power: .72, cd: .28, cost: 0, range: 1.7, arc: 1.4, text: 'Fast strikes. Count to three.', chainHit: true, chain: [{ pose: 'a' }, { pose: 'f' }, { pose: 'p', power: 1.44, cd: .4, stun: .5, push: .8, lunge: .3 }] },
      { name: 'Step Through', kind: 'dash', element: 'storm', power: 1.5, cd: 2.6, cost: 14, range: 4.4, text: 'Pass through enemies, striking each once.' },
      { name: 'Empty Cup', kind: 'buff', element: 'phys', power: 2.6, cd: 6, cost: 12, range: 0, buff: 'parry', dur: 1.1, text: 'For a moment, attacks do nothing to you and attackers in reach are thrown back.' },
      { name: 'Hundred Hands', kind: 'zone', element: 'phys', power: .55, cd: 9, cost: 28, range: 0, radius: 2.3, dur: 2, rate: .2, follow: true, finale: { sky: 'palm', power: 2.4, r: 2.6, stun: 1 }, text: 'A storm of blows that moves with you. Then one more, from a hand the size of a house.' },
    ],
  },
}

export type AttackKind = 'melee' | 'bolt' | 'charge' | 'nova' | 'fan' | 'pool' | 'blink' | 'summon' | 'laser' | 'breath' | 'volley' | 'rift' | 'lash' | 'shatter' | 'spiral' | 'snare' | 'mend' | 'hive'
/** `count`: how many (pools, arrows, beams, lines, foes). `dur`: seconds a held attack lasts. `turn`: how fast it follows you, radians a second. `calls`: who a summon brings. */
export interface EnemyAttack { kind: AttackKind; element: Element; power: number; windup: number; cd: number; range: number; count?: number; dur?: number; turn?: number; calls?: EnemyId; look?: 'arrow' | 'quill' | 'coin' | 'glass' | 'wasp' }
export type EnemyId = 'rustling' | 'gravebow' | 'gulper' | 'mossback' | 'rimecaller' | 'ossuarch' | 'snuffer' | 'repossessor' | 'inkling' | 'auditor' | 'quillhand' | 'tallykeeper' | 'cinderjack' | 'potling' | 'bellows' | 'glasswright' | 'stoker' | 'windfall' | 'hivewife' | 'strawman' | 'nursebloom' | 'rootwarden' | 'orchardist' | 'gorsehog' | 'dimmoth' | 'fenlight' | 'peatman' | 'hollowhart'
export interface EnemyDef {
  name: string; hp: number; dmg: number; speed: number; r: number; xp: number; minDepth: number; weight: number
  weak: Element[]; resist: Element[]; attacks: EnemyAttack[]; keep: number; boss?: boolean; lore: string
  /** What is special about fighting it, for the bestiary. */
  trick: string
  /** Comes in crowds. Weak alone, rarely carries anything. */ swarm?: boolean
  /** Lives in open country, not in any dungeon. */ wild?: boolean
  /** Breaks into two smaller ones. */ splits?: boolean
  /** Goes off a moment after dying. */ explodes?: boolean
  /** Its blows take carried gold. Kill it to get the gold back. */ steals?: boolean
  /** Takes little damage from the front unless it is busy attacking. */ guards?: boolean
  /** Only moves while no player is facing it. */ stalks?: boolean
}
/** Three floors each. No creature lives in more than one. */
export const DUNGEONS = ['Drowned Ossuary', 'Violet Counting House', 'The Kiln Below', 'The Pale Orchard'] as const
export const dungeonOf = (depth: number) => Math.floor((Math.max(1, depth) - 1) / 3) % DUNGEONS.length
export const ROSTER: EnemyId[][] = [['rustling', 'gravebow', 'gulper', 'mossback', 'rimecaller'], ['inkling', 'quillhand', 'snuffer', 'repossessor', 'auditor'], ['potling', 'cinderjack', 'glasswright', 'bellows'], ['windfall', 'hivewife', 'strawman', 'nursebloom', 'rootwarden']]
export const MASTER: EnemyId[] = ['ossuarch', 'tallykeeper', 'stoker', 'orchardist']
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  // Drowned Ossuary
  rustling: { name: 'Rustling', hp: 15, dmg: 5, speed: 3.3, r: .3, xp: 3, minDepth: 1, weight: 5, swarm: true, weak: ['storm'], resist: ['phys'], keep: 0, trick: 'Fast and fragile. Comes in crowds, so hit them all at once.',
    attacks: [{ kind: 'melee', element: 'phys', power: 1, windup: .45, cd: 1.3, range: 1.1 }], lore: 'Armour that kept walking after its owner stopped.' },
  gravebow: { name: 'Gravebow', hp: 26, dmg: 8, speed: 2.1, r: .32, xp: 8, minDepth: 1, weight: 3, weak: ['fire', 'radiant'], resist: ['frost'], keep: 6, trick: 'Fast arrows along a thin line. Sidestep when the line shows.',
    attacks: [{ kind: 'volley', element: 'phys', power: 1, windup: .7, cd: 1.9, range: 9, count: 1, look: 'arrow' }, { kind: 'volley', element: 'phys', power: .8, windup: .9, cd: 2.4, range: 9, count: 3, look: 'arrow' }], lore: 'Paid per arrow. Still counting.' },
  gulper: { name: 'Gulper', hp: 36, dmg: 9, speed: 1.8, r: .45, xp: 9, minDepth: 1, weight: 2, weak: ['storm', 'fire'], resist: ['frost'], keep: 4.5, trick: 'Spits brine that lingers. Keep moving.',
    attacks: [{ kind: 'pool', element: 'frost', power: .65, windup: .6, cd: 2.6, range: 6.5 }], lore: 'It swallowed a bell once. On still nights you can hear it.' },
  mossback: { name: 'Mossback', hp: 82, dmg: 14, speed: 1.6, r: .6, xp: 16, minDepth: 1, weight: 1, weak: ['fire'], resist: ['phys', 'frost'], keep: 0, trick: 'Slow, heavy ground slam. Step out of the ring.',
    attacks: [{ kind: 'nova', element: 'phys', power: 1.2, windup: .95, cd: 2.8, range: 2.2 }], lore: 'A wall that got tired of being leaned on.' },
  rimecaller: { name: 'Rimecaller', hp: 44, dmg: 11, speed: 1.9, r: .36, xp: 13, minDepth: 2, weight: 2, weak: ['fire', 'storm'], resist: ['frost'], keep: 5, trick: 'Ice erupts along the ground towards you. Step sideways, not back.',
    attacks: [{ kind: 'rift', element: 'frost', power: 1, windup: .7, cd: 2.5, range: 7, count: 1 }, { kind: 'fan', element: 'frost', power: .7, windup: .8, cd: 2.6, range: 7 }], lore: 'Sings in a register only bone can hear.' },
  ossuarch: { name: 'The Ossuarch', hp: 480, dmg: 13, speed: 2.1, r: 1.2, xp: 140, minDepth: 3, weight: 0, weak: ['fire'], resist: ['frost', 'phys'], keep: 0, boss: true, trick: 'Scuttles in straight lines, splits the ground three ways, and calls the crowd.',
    attacks: [
      { kind: 'charge', element: 'phys', power: 1.4, windup: .8, cd: 1.5, range: 7.5 },
      { kind: 'rift', element: 'frost', power: 1.2, windup: .8, cd: 1.6, range: 9, count: 3 },
      { kind: 'summon', element: 'frost', power: 0, windup: .9, cd: 1.2, range: 12, count: 5, calls: 'rustling' },
      { kind: 'pool', element: 'frost', power: .8, windup: .8, cd: 1.6, range: 10, count: 5 },
      { kind: 'nova', element: 'frost', power: 1.3, windup: 1, cd: 1.8, range: 3.8 },
    ], lore: 'Every drowned pauper was promised a grave. It is made of the ones who are still waiting.' },
  // Violet Counting House
  inkling: { name: 'Inkling', hp: 18, dmg: 5, speed: 2.7, r: .34, xp: 3, minDepth: 4, weight: 5, swarm: true, weak: ['fire', 'frost'], resist: ['phys'], keep: 0, splits: true, trick: 'Splits in two when killed. Wide attacks clear both halves.',
    attacks: [{ kind: 'melee', element: 'void', power: 1, windup: .45, cd: 1.3, range: 1.1 }], lore: 'A clause nobody read, and everybody signed.' },
  quillhand: { name: 'Quillhand', hp: 30, dmg: 8, speed: 2.3, r: .32, xp: 9, minDepth: 4, weight: 3, weak: ['fire'], resist: ['void'], keep: 5.5, trick: 'Throws five quills in a spread. Stand between them.',
    attacks: [{ kind: 'volley', element: 'void', power: .8, windup: .6, cd: 2, range: 8, count: 5, look: 'quill' }], lore: 'Every word it writes comes true for somebody else.' },
  snuffer: { name: 'Snuffer', hp: 38, dmg: 10, speed: 2.3, r: .34, xp: 11, minDepth: 4, weight: 2, weak: ['radiant'], resist: ['void'], keep: 3, trick: 'Lashes a long chain and drags you in. Dodge through it.',
    attacks: [{ kind: 'lash', element: 'void', power: 1.1, windup: .65, cd: 2.1, range: 5 }], lore: 'It puts out lamps. Then it puts out people.' },
  repossessor: { name: 'Repossessor', hp: 38, dmg: 11, speed: 2.8, r: .34, xp: 12, minDepth: 4, weight: 2, weak: ['fire'], resist: ['void'], keep: 0, steals: true, trick: 'Steps behind you and takes your gold. Kill it to get it back.',
    attacks: [{ kind: 'blink', element: 'void', power: 0, windup: .5, cd: .25, range: 7 }, { kind: 'melee', element: 'void', power: 1.1, windup: .42, cd: 1.6, range: 1.4 }], lore: 'It has your signature. It has always had your signature.' },
  auditor: { name: 'Auditor', hp: 66, dmg: 11, speed: 1.6, r: .46, xp: 18, minDepth: 5, weight: 1, weak: ['storm'], resist: ['radiant'], keep: 4.5, guards: true, trick: 'Its eye fires a burning beam that follows you. Keep circling, and strike while it stares.',
    attacks: [{ kind: 'laser', element: 'radiant', power: .42, windup: .95, cd: 2.6, range: 10, count: 1, dur: 1.5, turn: .62 }], lore: 'It has no face, only an opinion of yours.' },
  tallykeeper: { name: 'The Tallykeeper', hp: 500, dmg: 15, speed: 1.9, r: 1.1, xp: 150, minDepth: 6, weight: 0, weak: ['fire'], resist: ['void', 'phys'], keep: 0, boss: true, trick: 'Sweeps the room with four beams. Walk with them, in the gap.',
    attacks: [
      { kind: 'laser', element: 'radiant', power: .3, windup: 1.2, cd: 1.7, range: 9, count: 4, dur: 3, turn: .6 },
      { kind: 'summon', element: 'void', power: 0, windup: .9, cd: 1.2, range: 12, count: 5, calls: 'inkling' },
      { kind: 'spiral', element: 'void', power: .7, windup: .8, cd: 1.6, range: 12, count: 3, dur: 2.2, look: 'coin' },
      { kind: 'nova', element: 'void', power: 1.3, windup: 1.1, cd: 1.7, range: 3.8 },
    ], lore: 'It counts what the city owes. It has never once been wrong.' },
  // The Kiln Below
  potling: { name: 'Potling', hp: 17, dmg: 6, speed: 3.3, r: .3, xp: 3, minDepth: 7, weight: 5, swarm: true, weak: ['frost'], resist: ['fire'], keep: 0, explodes: true, trick: 'Bursts a moment after it dies. Kill them in a crowd, then step away.',
    attacks: [{ kind: 'melee', element: 'fire', power: .9, windup: .4, cd: 1.2, range: 1.05 }], lore: 'Fired too fast, with something still inside.' },
  cinderjack: { name: 'Cinderjack', hp: 38, dmg: 11, speed: 3.1, r: .42, xp: 11, minDepth: 7, weight: 3, weak: ['frost'], resist: ['fire'], keep: 0, trick: 'Lunges in a straight line. Sidestep.',
    attacks: [{ kind: 'charge', element: 'fire', power: 1.2, windup: .65, cd: 2.2, range: 5 }], lore: 'A guard dog from a house that burned.' },
  glasswright: { name: 'Glasswright', hp: 44, dmg: 10, speed: 2, r: .34, xp: 14, minDepth: 7, weight: 2, weak: ['phys'], resist: ['radiant', 'fire'], keep: 5.5, trick: 'Lobs a glass orb that shatters eight ways. Do not stand where it lands.',
    attacks: [{ kind: 'shatter', element: 'fire', power: .85, windup: .65, cd: 2.4, range: 7.5, count: 8, look: 'glass' }], lore: 'You can see its heart. It would rather you did not look.' },
  bellows: { name: 'Bellows', hp: 96, dmg: 12, speed: 1.6, r: .6, xp: 20, minDepth: 7, weight: 1, weak: ['storm'], resist: ['fire', 'phys'], keep: 0, trick: 'Breathes a long gout of fire and turns slowly. Get behind it.',
    attacks: [{ kind: 'breath', element: 'fire', power: .4, windup: .8, cd: 2.4, range: 4.4, dur: 1.7, turn: .7 }], lore: 'It has been holding its breath for sixty years.' },
  stoker: { name: 'The Stoker', hp: 540, dmg: 15, speed: 1.7, r: 1.2, xp: 170, minDepth: 9, weight: 0, weak: ['frost'], resist: ['fire'], keep: 0, boss: true, trick: 'Opens its door and floods the room with fire. Run round, not away.',
    attacks: [
      { kind: 'breath', element: 'fire', power: .5, windup: .9, cd: 1.4, range: 7, dur: 2.6, turn: .8 },
      { kind: 'summon', element: 'fire', power: 0, windup: .9, cd: 1.2, range: 12, count: 5, calls: 'potling' },
      { kind: 'shatter', element: 'fire', power: .8, windup: .8, cd: 1.5, range: 11, count: 12, look: 'glass' },
      { kind: 'pool', element: 'fire', power: .8, windup: .8, cd: 1.5, range: 10, count: 6 },
      { kind: 'nova', element: 'fire', power: 1.4, windup: 1.1, cd: 1.7, range: 4 },
    ], lore: 'The city asked it to keep the fire going. Nobody ever told it when to stop.' },
  // The Pale Orchard
  windfall: { name: 'Windfall', hp: 17, dmg: 6, speed: 2.7, r: .3, xp: 4, minDepth: 10, weight: 5, swarm: true, weak: ['fire'], resist: ['radiant'], keep: 0, trick: 'Crouches, then leaps. Move sideways as a crowd of them jumps.',
    attacks: [{ kind: 'charge', element: 'phys', power: .9, windup: .5, cd: 1.5, range: 3 }], lore: 'Fruit that fell before it was finished being someone.' },
  hivewife: { name: 'Hivewife', hp: 42, dmg: 8, speed: 2, r: .36, xp: 15, minDepth: 10, weight: 2, weak: ['fire', 'frost'], resist: ['storm'], keep: 5.5, trick: 'Her wasps turn to follow you. Lead them into a wall, or dash through.',
    attacks: [{ kind: 'hive', element: 'storm', power: .7, windup: .75, cd: 2.8, range: 8.5, count: 3, look: 'wasp' }], lore: 'She keeps them warm. They keep her upright.' },
  strawman: { name: 'Strawman', hp: 48, dmg: 15, speed: 6.4, r: .36, xp: 15, minDepth: 10, weight: 2, weak: ['fire'], resist: ['phys', 'void'], keep: 0, stalks: true, trick: 'Stands still while you face it. Runs when you do not. Keep it in front of you.',
    attacks: [{ kind: 'melee', element: 'phys', power: 1.2, windup: .4, cd: 1.5, range: 1.5 }], lore: 'Put up to frighten the birds. There are no birds.' },
  nursebloom: { name: 'Nursebloom', hp: 40, dmg: 6, speed: 1.5, r: .4, xp: 15, minDepth: 10, weight: 2, weak: ['frost', 'void'], resist: ['radiant'], keep: 6, trick: 'Heals everything around it. Kill it first.',
    attacks: [{ kind: 'mend', element: 'radiant', power: .16, windup: 1, cd: 2.4, range: 5 }], lore: 'It hums to them. You know the tune, and you wish you did not.' },
  rootwarden: { name: 'Rootwarden', hp: 104, dmg: 13, speed: 1.5, r: .62, xp: 22, minDepth: 10, weight: 1, weak: ['fire'], resist: ['phys', 'frost'], keep: 0, trick: 'Roots close under your feet and hold you. A dash tears you free.',
    attacks: [{ kind: 'snare', element: 'phys', power: .7, windup: .7, cd: 2.2, range: 7.5, count: 1 }, { kind: 'nova', element: 'phys', power: 1.2, windup: .9, cd: 2.4, range: 2.5 }], lore: 'It holds the hands of the ones who are still growing.' },
  orchardist: { name: 'The Orchardist', hp: 580, dmg: 15, speed: 1.8, r: 1.15, xp: 190, minDepth: 12, weight: 0, weak: ['fire'], resist: ['radiant', 'phys'], keep: 0, boss: true, trick: 'Calls windfalls, then eats them to heal. Clear the crowd and it goes hungry.',
    attacks: [
      { kind: 'summon', element: 'radiant', power: 0, windup: .9, cd: 1.2, range: 12, count: 5, calls: 'windfall' },
      { kind: 'snare', element: 'phys', power: .8, windup: .8, cd: 1.1, range: 11, count: 5 },
      { kind: 'nova', element: 'phys', power: 1.4, windup: 1, cd: 1.6, range: 4.2 },
      { kind: 'mend', element: 'radiant', power: .02, windup: 1.3, cd: 1.4, range: 12 },
      { kind: 'hive', element: 'storm', power: .7, windup: .8, cd: 1.6, range: 12, count: 5, look: 'wasp' },
    ], lore: 'It loves them. It remembers every name. It has never been able to stop picking.' },
  // The Unlit Reach
  gorsehog: { name: 'Gorsehog', hp: 17, dmg: 5, speed: 2.9, r: .34, xp: 3, minDepth: 1, weight: 5, wild: true, swarm: true, weak: ['fire'], resist: ['phys'], keep: 0, trick: 'Lowers its head, then rolls straight at you. Step aside and hit the whole line.',
    attacks: [{ kind: 'charge', element: 'phys', power: 1, windup: .55, cd: 1.7, range: 3.2 }], lore: 'The hedges out here got tired of standing still.' },
  dimmoth: { name: 'Dimmoth', hp: 28, dmg: 7, speed: 2.5, r: .34, xp: 9, minDepth: 1, weight: 3, wild: true, weak: ['fire', 'radiant'], resist: ['void'], keep: 4.5, trick: 'Shakes two turning ribbons of dust from its wings. Walk round with them.',
    attacks: [{ kind: 'spiral', element: 'void', power: .7, windup: .7, cd: 2.6, range: 7, count: 2, dur: 1.3, turn: 1.9 }], lore: 'It ate the last light out here, and has been hungry since.' },
  fenlight: { name: 'Fenlight', hp: 38, dmg: 9, speed: 2, r: .36, xp: 12, minDepth: 1, weight: 2, wild: true, weak: ['storm', 'phys'], resist: ['radiant'], keep: 5.5, trick: 'Not a lantern. It marks the ground at your feet, then burns it. Never stop where it can see you.',
    attacks: [{ kind: 'pool', element: 'radiant', power: .8, windup: .7, cd: 2.2, range: 9, count: 2 }, { kind: 'laser', element: 'radiant', power: .4, windup: .9, cd: 2.4, range: 9, count: 1, dur: 1.1, turn: .7 }], lore: 'Travellers used to follow them home. Somebody else\'s home.' },
  peatman: { name: 'Peatman', hp: 92, dmg: 13, speed: 1.5, r: .6, xp: 18, minDepth: 1, weight: 1, wild: true, weak: ['fire', 'frost'], resist: ['phys', 'void'], keep: 0, trick: 'Slow. Beats the ground, then a wave of earth runs out in three lines. Stand between them.',
    attacks: [{ kind: 'nova', element: 'phys', power: 1.1, windup: .9, cd: 1.6, range: 2.3 }, { kind: 'rift', element: 'phys', power: .9, windup: .9, cd: 2, range: 7, count: 3 }], lore: 'Two thousand years in the bog, perfectly kept, and not in a good mood.' },
  hollowhart: { name: 'The Hollow Hart', hp: 540, dmg: 14, speed: 2.6, r: 1.15, xp: 180, minDepth: 1, weight: 0, wild: true, weak: ['fire'], resist: ['frost', 'void'], keep: 0, boss: true, trick: 'Charges the whole ring, then calls the hedges to it. Dash across its path, never along it.',
    attacks: [
      { kind: 'charge', element: 'phys', power: 1.2, windup: .8, cd: .9, range: 8 },
      { kind: 'rift', element: 'frost', power: .9, windup: .9, cd: 1.3, range: 10, count: 5 },
      { kind: 'summon', element: 'phys', power: 0, windup: .9, cd: 1.2, range: 12, count: 4, calls: 'gorsehog' },
      { kind: 'charge', element: 'phys', power: 1.2, windup: .7, cd: .9, range: 8 },
      { kind: 'breath', element: 'frost', power: .45, windup: .9, cd: 1.5, range: 6, dur: 2, turn: .9 },
      { kind: 'nova', element: 'void', power: 1.4, windup: 1.1, cd: 1.6, range: 4 },
    ], lore: 'It carried the first lamp out of the dark on its antlers. Nobody carried it back.' },
}

/** How enemies grow. Player power multiplies (weapon x damage x element x web), so theirs has to curve too. */
export const SCALE = {
  hp: .18, hpCurve: .04, dmg: .11, dmgCurve: .018,
  /** Shorter windups and rests per level, down to a floor. */
  /** Player level a floor expects per floor of depth, and how much of anything beyond it creatures match. */
  expect: 1.3, follow: .7,
  /** Extra life and damage for each person after the first. */
  crowdHp: .6, crowdDmg: .15,
  /** Extra chance of an item from an ordinary creature for each person after the first, up to a limit. Everyone rolls for their own. */
  crowdLoot: .1, crowdLootMax: .3, lootRange: 22,
  haste: .012, minPace: .62,
  /** From this floor on, waking one enemy wakes the others near it. */
  alertDepth: 3, alertRange: 5,
}

/** The Wickpriest's candle: seconds of light, seconds to regrow, and the price of running out. */
export const WICK = { burn: 3.6, regrow: 3.2, gutter: 2 }

/** Overdue: rare enemies that have scaled past their level. Dying to one costs everything you carry and wear. */
export const OVERDUE = {
  baseChance: .003, perDepth: .0002, maxChance: .006,
  /** Extra levels: a flat amount plus a share of the floor's own level. */
  levels: 8, levelShare: .25,
  /** Its lead widens with the floor, so it never becomes routine. */
  hpGrow: .08, dmgGrow: .025, hpMult: 3.4, dmgMult: 1.7, stunMult: .15, speedMult: 1.1, xpMult: 6, warnRange: 11,
}

/** Where something is worn. Rings are items of slot 'ring' and fit either finger. */
export type Slot = 'weapon' | 'off' | 'helm' | 'body' | 'hands' | 'boots' | 'ring' | 'ring2' | 'charm'
export const SLOTS: Slot[] = ['weapon', 'off', 'helm', 'body', 'hands', 'boots', 'ring', 'ring2', 'charm']
export const SLOT_NAME: Record<Slot, string> = { weapon: 'weapon', off: 'off-hand', helm: 'helm', body: 'body', hands: 'hands', boots: 'boots', ring: 'ring', ring2: 'ring', charm: 'charm' }
/** How often each kind of item drops, relative to the rest. */
export const DROP_WEIGHT: [Slot, number][] = [['weapon', 3], ['off', 2], ['helm', 2], ['body', 2], ['hands', 2], ['boots', 2], ['ring', 3], ['charm', 2]]
export type Rarity = 0 | 1 | 2 | 3 | 4
export const RARITY = ['Plain', 'Tempered', 'Storied', 'Relic', 'Unpaid'] as const
export const RARITY_COLOUR = ['#c9c4b4', '#7ecb7a', '#6db4ea', '#e9b44c', '#e2607f'] as const

export type Weight = 'plate' | 'mail' | 'cloth'
export interface BaseItem { name: string; slot: Slot; weight?: Weight; mods: Mods; power?: number; /** Extra tiles on the basic attack. */ reach?: number; /** Turns the wielder's physical skills into this. */ element?: Element; text?: string }
export const BASES: BaseItem[] = [
  { name: 'Bell Mace', slot: 'weapon', power: 12.5, mods: { dmgPct: 6 } },
  { name: 'Long Edge', slot: 'weapon', power: 10.5, mods: { crit: 5 } },
  { name: 'Splitting Axe', slot: 'weapon', power: 13.5, mods: { speed: -3 } },
  { name: 'Weighted Purse', slot: 'weapon', power: 9.5, mods: { luck: 14 } },
  { name: 'Lamp Rod', slot: 'weapon', power: 10, mods: { elePct: 14 } },
  { name: 'Crooked Staff', slot: 'weapon', power: 10, mods: { elePct: 8, focus: 8 } },
  { name: 'Letting Knife', slot: 'weapon', power: 10.5, mods: { leech: 1.5 } },
  { name: 'Brass Censer', slot: 'weapon', power: 10.5, mods: { focusRegen: 1.5 } },
  { name: 'Knotted Wraps', slot: 'weapon', power: 10, mods: { cdr: 5 } },
  { name: 'Broadsword', slot: 'weapon', power: 11.5, mods: { crit: 2, armour: 4 }, reach: .4, text: 'Reaches further than a mace.' },
  { name: 'Storm Staff', slot: 'weapon', power: 9, mods: { crit: 3, elePct: 6 }, reach: 1.5, element: 'storm', text: 'Strikes from twice as far. Physical skills become storm, and every third blow sends lightning along the ground.' },
  { name: 'Frost Staff', slot: 'weapon', power: 9, mods: { focus: 10, elePct: 6 }, reach: 1.5, element: 'frost', text: 'Strikes from twice as far. Physical skills become frost, and every third blow sends ice along the ground.' },
  { name: 'Ember Staff', slot: 'weapon', power: 9, mods: { elePct: 12 }, reach: 1.5, element: 'fire', text: 'Strikes from twice as far. Physical skills become fire, and every third blow sends flame along the ground.' },
  { name: 'Slit Helm', slot: 'helm', weight: 'plate', mods: { armour: 12 } },
  { name: 'Ring Coif', slot: 'helm', weight: 'mail', mods: { armour: 7, focus: 8 } },
  { name: 'Wick Hood', slot: 'helm', weight: 'cloth', mods: { armour: 3, focus: 18 } },
  { name: 'Gate Plate', slot: 'body', weight: 'plate', mods: { armour: 24, speed: -5 } },
  { name: 'Drover Mail', slot: 'body', weight: 'mail', mods: { armour: 14, hp: 10 } },
  { name: 'Lampcoat', slot: 'body', weight: 'cloth', mods: { armour: 6, speed: 4 } },
  { name: 'Anvil Mitts', slot: 'hands', weight: 'plate', mods: { armour: 10 } },
  { name: 'Grip Wraps', slot: 'hands', weight: 'mail', mods: { armour: 5, crit: 3 } },
  { name: 'Dealer Gloves', slot: 'hands', weight: 'cloth', mods: { armour: 2, luck: 9 } },
  { name: 'Gate Sabatons', slot: 'boots', weight: 'plate', mods: { armour: 9, speed: -2 } },
  { name: 'Drover Boots', slot: 'boots', weight: 'mail', mods: { armour: 5, speed: 3 } },
  { name: 'Soft Soles', slot: 'boots', weight: 'cloth', mods: { armour: 2, speed: 6 } },
  { name: 'Door Shield', slot: 'off', mods: { armour: 16, thorns: 5 } },
  { name: 'Tally Book', slot: 'off', mods: { elePct: 9, focus: 10 } },
  { name: 'Hand Lantern', slot: 'off', mods: { area: 6, regen: .8 } },
  { name: 'Parrying Dirk', slot: 'off', mods: { crit: 3, critMult: 10 } },
  { name: 'Tin Promise', slot: 'ring', mods: { hp: 9 } },
  { name: 'Coal Band', slot: 'ring', mods: { elePct: 6 } },
  { name: 'Cut Signet', slot: 'ring', mods: { dmgPct: 5 } },
  { name: 'Lucky Loop', slot: 'ring', mods: { luck: 7 } },
  { name: 'Bent Penny', slot: 'charm', mods: { luck: 12 } },
  { name: 'Wick Stub', slot: 'charm', mods: { elePct: 10 } },
  { name: 'Tooth on String', slot: 'charm', mods: { hp: 16 } },
]
/** [stat, min at level 1, max at level 1, growth per item level] */
export const AFFIXES: [StatKey, number, number, number][] = [
  ['hp', 8, 18, 1.6], ['dmgPct', 5, 12, .7], ['elePct', 6, 15, .8], ['armour', 4, 10, .9], ['crit', 2, 5, .12],
  ['critMult', 8, 20, .8], ['luck', 5, 14, .5], ['speed', 2, 5, .08], ['regen', .4, 1.2, .1], ['leech', .6, 1.6, .04],
  ['cdr', 3, 7, .15], ['focus', 8, 16, .6], ['area', 4, 9, .2],
]

/** Which bonuses each slot can roll. Keeps any one stat from being stacked on everything. */
export const SLOT_AFFIXES: Record<Slot, StatKey[]> = {
  weapon: ['dmgPct', 'elePct', 'crit', 'critMult', 'leech', 'area'], off: ['elePct', 'dmgPct', 'crit', 'critMult', 'cdr', 'area', 'focus', 'hp', 'armour'],
  helm: ['hp', 'armour', 'focus', 'regen', 'cdr', 'luck'], body: ['hp', 'armour', 'regen', 'focus', 'speed'], hands: ['crit', 'dmgPct', 'elePct', 'cdr', 'luck', 'armour'],
  boots: ['speed', 'hp', 'armour', 'regen', 'focus'], ring: ['dmgPct', 'elePct', 'crit', 'critMult', 'leech', 'luck', 'focus', 'hp'], ring2: [], charm: ['luck', 'area', 'cdr', 'elePct', 'dmgPct', 'hp', 'speed'],
}

export type GuildId = 'lampwrights' | 'ledger' | 'unburied'
export const GUILDS: Record<GuildId, { name: string; motto: string; about: string; perk: string; mods: Mods; colour: string }> = {
  lampwrights: { name: 'The Lampwrights', motto: 'Someone has to go down and light it.', colour: '#f2b84b', mods: { elePct: 12, focusRegen: 1 },
    about: 'They keep every lamp in the city burning, and they know what the oil really is.', perk: '+12% elemental damage, +1 focus per second' },
  ledger: { name: 'The Ninth Ledger', motto: 'All debts are stories.', colour: '#74b58a', mods: { luck: 15 },
    about: 'Accountants with swords. The first eight ledgers were eaten.', perk: '+15 luck, 20% more gold' },
  unburied: { name: 'The Unburied', motto: 'We have already lost it all.', colour: '#b98ad6', mods: { hp: 20 },
    about: 'Everyone here was killed by something Overdue and walked home with nothing.', perk: '+20 life, and your weapon survives an Overdue death' },
}

export type NpcAction = 'guild' | 'smith' | 'bounty' | 'vault' | 'respec' | 'shop' | 'bank'
export interface NpcDef { id: string; name: string; role: string; lines: string[]; actions: NpcAction[]; look: number }
export const NPCS: NpcDef[] = [
  { id: 'odile', name: 'Odile Marrow', role: 'Guild registrar', look: 0, actions: ['guild', 'bounty'],
    lines: ['Name, trade, next of kin. The third one is not a formality.', 'Three guilds share this hall and one kettle. Guess which causes the fights.', 'If something down there looks too big for its floor, it is Overdue. Do not be brave about it.'] },
  { id: 'brannoch', name: 'Brannoch Vane', role: 'Smith', look: 1, actions: ['smith'],
    lines: ['Bring me what the dark did not want. I will make it want you less.', 'Plate slows you. So does dying.', 'I made a sword for someone Overdue once. Before, I mean. When they were a person.'] },
  { id: 'pim', name: 'Pim', role: 'Vault keeper, aged nine and a half', look: 2, actions: ['vault'],
    lines: ['I never lose anything. Ask me where your left glove was in spring.', 'Whatever you carry home goes in the vault. Whatever you carry down is a bet.', 'The Tallykeeper sent me a letter. It was just my height.'] },
  { id: 'sister', name: 'Sister Halfway', role: 'Unpicker of fates', look: 3, actions: ['respec'],
    lines: ['Every choice is a knot. I am good with knots.', 'I died for eleven minutes. Quiet. Terrible wallpaper.', 'The lamps are brightest just after someone fails to come back. You noticed too?'] },
  { id: 'tolliver', name: 'Tolliver Quill', role: 'Banker to the three guilds', look: 4, actions: ['bank'],
    lines: ['One strongbox to a family. Whatever one of you puts in, any of you can take out.', 'The door is as thick as I am tall. The Overdue have knocked. We did not answer.', 'I do not ask where it came from. I do write it down.'] },
]

/** People held below for what they owe. Each waits on one floor until you settle it. */
export type DebtorId = 'maren' | 'orr' | 'pell' | 'wenna' | 'ilse' | 'corin'
export type Fate = 'freed' | 'taken'
export interface DebtorDef { id: DebtorId; floor: number; /** What they say about someone you already decided on. */ echo?: { who: DebtorId; freed: string; taken: string }; name: string; role: string; story: string[]; plea: string; cost: string; reward: string; freed: string; taken: string; perk: string; gone: string; lines: string[]; actions: NpcAction[] }
export const DEBTORS: DebtorDef[] = [
  { id: 'maren', floor: 1, name: 'Maren Tull', role: 'Ferrywoman', actions: [],
    story: ['Eleven people on my boat the night the harbour lamp went out. I brought back four.', 'The city lit it again the next morning, and wrote the oil down under my name.'],
    plea: 'These chains ring if you so much as breathe on them. Everything on this floor will hear you.', cost: 'Every creature on this floor will come for you.', reward: 'A Relic or better, torn out of her ledger.',
    freed: 'Go. I will be right behind you. I am never last off a boat.', taken: 'She does not shout. She asks you to tell them the lamp was already out.',
    perk: 'Maren cooks for you before each trip: +8% life.', gone: 'The house by the water has been boarded up.', lines: ['Sit. Eat. Nobody drowns on a full stomach, that I have seen.', 'I went to see the seven families. Six let me in.', 'The harbour lamp is lit. I check it myself now. Every night.'] },
  { id: 'orr', floor: 2, name: 'Bastian Orr', role: 'Lampmaker', actions: ['shop'],
    story: ['I built half the lamps in that city. You know what they never let me ask? What burns in them.', 'So I asked. Next morning I owed them for every lamp I ever made.'],
    plea: 'They will take gold. They always take gold. It is only never enough when it is yours.', cost: 'You pay his debt yourself.', reward: 'His life savings, paid to you in gold.',
    freed: 'I will put a light in my window. If you see it, somebody got out.', taken: 'He laughs, once. "Ask them what is in the oil," he says. Then the wall takes him.',
    perk: 'Orr sells what he finds in his workshop, and his lucky lamps give +10 luck.', gone: 'The lampmaker has not opened his shop. Three streetlamps are out.', lines: ['Do not ask what is in the oil. No. Do. Everyone should.', 'I made you something. It leaks a bit. So do I.', 'If it was fair, they would not have to do it in the dark.'] },
  { id: 'pell', floor: 3, name: 'Pell', role: 'Counts things', actions: [],
    story: ['I am not in debt. My mum was. Then she stopped, and they said it was mine now.', 'I have counted all the bones. There are nine thousand and six. Do you want to know which ones are new?'],
    plea: 'You could say it is yours. Then I could go. It only hurts a bit, I think.', cost: 'You lose 20% of your life until you are back in the city.', reward: 'Three points for the Web, at once.',
    freed: 'I counted the steps down. I can count them back up.', taken: 'She stops counting.',
    perk: 'Pell marks the stairs on your map as soon as you arrive.', gone: 'Pim keeps setting out two cups at the vault, and putting one away.', lines: ['There are four hundred and twelve lamps. Yesterday there were four hundred and eleven.', 'Pim says I can live in the vault. I said I have a house. I have a HOUSE.', 'I drew you a map. The stairs are the only bit I am sure of.'] },
  { id: 'wenna', floor: 10, name: 'Wenna Tull', role: 'Passenger', actions: [],
    story: ['There was a ferry. The harbour lamp went out. Somebody had hold of my hand, and then nobody did.', 'I woke up planted. They say it does not hurt once the bark reaches your ribs.'],
    echo: { who: 'maren', freed: 'My mother got out? Then tell her my hand was only cold. That is all it was.', taken: 'They brought new oil down last week. It smelled of the harbour. I did not ask.' },
    plea: 'The roots only let go if you give them something you have worn. They like things that have been loved.', cost: 'The orchard keeps the best thing you are wearing.', reward: 'The years she had left: you gain a whole level.',
    freed: 'I can feel my feet. Oh, that is horrible. Oh, that is wonderful.', taken: 'The blossom opens all at once. It is the brightest thing you have ever seen.',
    perk: 'Wenna binds your cuts with bark: 2.5 more life per second.', gone: 'Someone has left a child\'s boots outside the house with the red door.', lines: ['I keep my window open. I cannot do closed rooms now.', 'I still wake up facing the sun.', 'Do not cut flowers for me. I know people mean well.'] },
  { id: 'ilse', floor: 11, name: 'Ilse Crane', role: 'Forewoman of the press', actions: [],
    story: ['You want to know what burns in the lamps? I ran the press for nineteen years. People. A year of a life is about a cupful.', 'I kept a second book, with their names. That was my crime. Not the pressing. The names.'],
    echo: { who: 'orr', freed: 'The lampmaker asked the right question, and you let him live. Good. He will want to read this.', taken: 'Orr. Yes. I pressed him on a Tuesday. He was still laughing.' },
    plea: 'If I leave, the thing that guards me will notice. It is a long way past its floor. I would not blame you.', cost: 'Something Overdue wakes on this floor and hunts you.', reward: 'Two Relics or better, from the stores of the press.',
    freed: 'Nineteen years. I am going to read every one of those names out loud.', taken: 'She hands you her second book. It is heavier than it looks. You leave it there.',
    perk: 'Ilse knows how the Overdue were made: they hurt you 15% less.', gone: 'The names on the old memorial have been sanded smooth.', lines: ['I read forty names today. A crowd stopped to listen. Then more of one.', 'Do not forgive me. It would be lazy.', 'The lamps do not need it, you know. They burn oil perfectly well. Ordinary oil. It is just dimmer.'] },
  { id: 'corin', floor: 12, name: 'Corin Marrow', role: 'Struck off the register', actions: [],
    story: ['My mother signs people down here. She thinks I ran away to sea.', 'I came to find out where they went. I found out.'],
    echo: { who: 'ilse', freed: 'The forewoman read me my own name before she went up. I had nearly lost it.', taken: 'The press has been quiet since you came through. I thought that was a good thing.' },
    plea: 'My debt does not vanish. Somebody has to sign for it. I am asking. I hate that I am asking.', cost: 'You take on his debt: your next two points for the Web go to paying it.', reward: 'Five points for the Web, at once.',
    freed: 'I am going to walk into that guild hall and ask her for a form.', taken: 'He asks you not to tell her. Then he asks you to.',
    perk: 'Corin shows you where the roots are weakest: +8% damage.', gone: 'Odile has stopped asking for next of kin.', lines: ['She has not said sorry. She made soup. It is a language.', 'I am learning to sign my name again. Bark gets under the nails.', 'You owe for me. I have not forgotten. I will not.'] },
]
/** What people in the city say once someone they are tied to has been settled. */
export const TIES: Record<string, { who: DebtorId; freed: string; taken: string }> = {
  odile: { who: 'corin', freed: 'He walked in and asked for a form. I have been signing people into that hole for eleven years. I have put down the pen.', taken: 'My son is at sea. He writes less than he did. You look as if you want to tell me something.' },
  maren: { who: 'wenna', freed: 'She sleeps with the window open. I sit outside it. I had her hand, you know. I had it.', taken: 'The harbour lamp burned so bright last night I thought it was morning. I thought: who is that?' },
  orr: { who: 'ilse', freed: 'She let me read the second book. I am in it. They had already written me in.', taken: 'I know what is in the oil. I have always known. I wanted someone else to say it.' },
}
/** What the townspeople say once you have made a few of these decisions. */
export const MOOD: Record<'freed' | 'taken', Record<string, string>> = {
  freed: { odile: 'Someone I struck off the register walked in this morning and asked for a form. I have no form for that.', brannoch: 'You brought one back. Nobody brings one back. Give me your blade, I will do the edge.', pim: 'I have had to buy more cups.', sister: 'One lamp went dim last night and a person came home. Both of those things are true. Think about it.', tolliver: 'A box we had closed for good was opened this morning, by the person it belonged to. I had to look up the form.' },
  taken: { odile: 'The accounts balanced today. First time in years. I did not sleep.', brannoch: 'The lamps are bright tonight. I know what that means. So do you.', pim: 'You smell like the shaft.', sister: 'Every lamp in the street is burning lovely and bright. Who was it?', tolliver: 'Another box with nobody left to open it. We keep them all. The room is nearly full.' },
}
/** Anything that takes everything you own gets a name. */
export const GRUDGE_NAMES = ['Halden the Unpaid', 'Old Merrow', 'Ysolt Twice-Owed', 'Corvane Last Notice', 'The Widow Interest', 'Tamsin No-Refunds']
