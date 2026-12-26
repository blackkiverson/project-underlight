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
export type ThrallLook = 'bones' | 'shade' | 'wolf' | 'brass' | 'blood' | 'lamp' | 'moth'
export type SkillKind = 'raise' | 'cone' | 'nova' | 'dash' | 'shot' | 'buff' | 'zone' | 'ward' | 'gather' | 'beam' | 'lob' | 'tide' | 'wave' | 'sky' | 'leap' | 'blitz' | 'toll' | 'aegis' | 'quake' | 'again' | 'siphon' | 'spears' | 'vigil'
/** One blow in a chain of basic attacks. Anything set here replaces the skill's own value for that blow. */
export interface Blow { power?: number; cd?: number; range?: number; arc?: number; stun?: number; count?: number; bounce?: number; /** Tiles enemies are knocked back, and tiles you step in. */ push?: number; lunge?: number; /** Length of a crack that runs on ahead of the blow. */ quake?: number; /** How it looks: across, back across, overhead, thrust, spin. */ pose: 'a' | 'f' | 'o' | 'p' | 's' }
export const SHIELD = { arc: .2, perfect: .18, rest: .35, regen: 24, wait: .7, broken: 2.5, base: 6, share: 90 }
export type SkyStyle = 'comet' | 'coin' | 'vault' | 'dawn' | 'palm' | 'spear' | 'bell' | 'cuts' | 'bloom' | 'collapse' | 'gout'
export type BuffId = 'guard' | 'rage' | 'lucky' | 'parry' | 'ward' | 'fever'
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
  rate?: number; follow?: boolean; /** Zones: how far they spread, how hard they drag, and how they look. */ grow?: number; pull?: number; /** Nothing but a boss can move in it. */ hold?: boolean; style?: 'clock' | 'blades' | 'blizzard' | 'gloom' | 'blood' | 'wood'; radius?: number
  /** Basic attacks: the blows in order. The last one is the big one. */ chain?: Blow[]; /** The chain only moves on when a blow lands. */ chainHit?: boolean
  push?: number; lunge?: number; quake?: number
  /** Dashes: roll along the ground and end in a slam. */ slam?: { power: number; r: number; stun: number }
  /** Things called down: how long they take, what they look like, and what they leave burning. */
  delay?: number; sky?: SkyStyle; after?: { style: 'crater' | 'vigil'; life: number; power: number; heal: number }
  /** Thrown down around the target first, before the big one. */ rain?: { n: number; power: number; r: number }
  /** What climbs out to fight for you. */ thrall?: ThrallLook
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
    trained: { weapon: ['Bell Mace', 'Broadsword', 'Grave Spade', 'War Lantern', 'Thunderhead', 'Pit Maul', 'Glacier Maul', 'Stormbrand', 'Emberbrand', 'Tidebrand'], off: ['Door Shield', 'Tower Slab', 'Mirror Buckler'], armour: ['plate', 'mail'] },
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
    trained: { weapon: ['Long Edge', 'Broadsword', 'Letting Knife', 'Glass Sabre', 'Stormbrand', 'Emberbrand', 'Tidebrand', 'Nightneedle', 'Winter Foil'], off: ['Parrying Dirk', 'Door Shield', 'Hooked Main-Gauche', 'Mirror Buckler'], armour: ['mail', 'cloth'] },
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
    trained: { weapon: ['Splitting Axe', 'Bell Mace', 'Broadsword', 'Rime Hatchet', 'Grave Spade', 'Thunderhead', 'Pit Maul', 'Glacier Maul', 'Stormbrand', 'Emberbrand', 'Butcher Bird', 'Kilncleaver'], off: ['Parrying Dirk', 'Door Shield', 'Hooked Main-Gauche', 'Tower Slab'], armour: ['plate', 'mail'] },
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
    trained: { weapon: ['Weighted Purse', 'Letting Knife', 'Loaded Dice', 'Hot Money', 'Storm Chips', 'Grave Goods', 'Nightneedle'], off: ['Tally Book', 'Parrying Dirk', 'Hand Lantern', 'Black Psalter', 'Caged Star', 'Hooked Main-Gauche'], armour: ['mail', 'cloth'] },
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
    trained: { weapon: ['Crooked Staff', 'Lamp Rod', 'Hazel Switch', 'Gravecaller', 'Moth Crook', 'Frostfern Wand'], off: ['Tally Book', 'Hand Lantern', 'Black Psalter', 'Caged Star'], armour: ['cloth'] },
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
    trained: { weapon: ['Letting Knife', 'Crooked Staff', 'Bone Needle', 'Hazel Switch', 'Marrow Knife', 'Leechglass', 'Gravecaller'], off: ['Tally Book', 'Parrying Dirk', 'Black Psalter'], armour: ['cloth'] },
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
    trained: { weapon: ['Brass Censer', 'Lamp Rod', 'Pilgrim Lance', 'Sunspear', 'Psalm Bell', 'Wake Candle'], off: ['Hand Lantern', 'Tally Book', 'Door Shield', 'Caged Star', 'Mirror Buckler'], armour: ['mail', 'cloth'] },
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
    trained: { weapon: ['Knotted Wraps', 'Storm Staff', 'Frost Staff', 'Ember Staff', 'Iron Prayer Beads', 'Cloudstep Pole', 'Riverstone Wraps', 'Ashen Wraps'], off: ['Hand Lantern', 'Parrying Dirk', 'Caged Star', 'Hooked Main-Gauche'], armour: ['mail', 'cloth'] },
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

export type AttackKind = 'melee' | 'bolt' | 'charge' | 'nova' | 'fan' | 'pool' | 'blink' | 'summon' | 'laser' | 'breath' | 'volley' | 'rift' | 'lash' | 'shatter' | 'spiral' | 'snare' | 'mend' | 'hive' | 'pattern'
/** `count`: how many (pools, arrows, beams, lines, foes). `dur`: seconds a held attack lasts. `turn`: how fast it follows you, radians a second. `calls`: who a summon brings. */
export interface EnemyAttack { kind: AttackKind; element: Element; power: number; windup: number; cd: number; range: number; count?: number; dur?: number; turn?: number; calls?: EnemyId; look?: 'arrow' | 'quill' | 'coin' | 'glass' | 'wasp'; /** Bosses: held back until they are half dead. */ late?: boolean; /** Runs straight into the next move after this many seconds. */ link?: number; /** Room-wide: how the ground is marked. There is always a way through. */ shape?: 'sweep' | 'rings' | 'cross' | 'rain' | 'spokes'; /** Drawn in blood. */ gore?: boolean }
export type EnemyId = 'rustling' | 'gravebow' | 'gulper' | 'mossback' | 'rimecaller' | 'ossuarch' | 'snuffer' | 'repossessor' | 'inkling' | 'auditor' | 'quillhand' | 'tallykeeper' | 'cinderjack' | 'potling' | 'bellows' | 'glasswright' | 'stoker' | 'windfall' | 'hivewife' | 'strawman' | 'nursebloom' | 'rootwarden' | 'orchardist' | 'webling' | 'weaver' | 'boneling' | 'gravewright' | 'hexeye' | 'shardback' | 'thornwolf' | 'frostling' | 'rimeshot' | 'palewalker' | 'glacierback' | 'palequeen' | 'sexton' | 'threadmother' | 'redcreditor' | 'ashwyrm' | 'tarnmaw' | 'lodeback' | 'mortmain' | 'cruciblehound' | 'chandelier' | 'wickersaint' | 'thornmatriarch' | 'hushedone' | 'astronomer' | 'gorsehog' | 'dimmoth' | 'fenlight' | 'peatman' | 'hollowhart' | 'capling' | 'glimmercap' | 'mirelurk' | 'scarab' | 'dustreader' | 'sandwarden' | 'leechling' | 'cinderimp' | 'chainjailer' | 'brandbearer' | 'cherubling' | 'seraphblade' | 'wheelwatcher' | 'greatcap' | 'buriedsun' | 'mothermire' | 'magistrate' | 'wingedgate' | 'archangel'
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
const weave = (shape: NonNullable<EnemyAttack['shape']>, element: Element, power: number, count: number, more: Partial<EnemyAttack> = {}): EnemyAttack => ({ kind: 'pattern', shape, element, power, windup: .95, cd: 1.3, range: 16, count, ...more })
const swing = (element: Element, power: number, windup: number, range: number, link?: number): EnemyAttack => ({ kind: 'melee', element, power, windup, cd: 1.2, range, ...(link === undefined ? {} : { link }) })
export const DUNGEONS = ['Drowned Ossuary', 'Violet Counting House', 'The Kiln Below', 'The Pale Orchard', 'The Long Winter', 'The Soft Country', 'The Last Appeal'] as const
export const dungeonOf = (depth: number) => Math.floor((Math.max(1, depth) - 1) / 3) % DUNGEONS.length
export const ROSTER: EnemyId[][] = [['rustling', 'gravebow', 'gulper', 'mossback', 'rimecaller', 'webling', 'weaver'], ['inkling', 'quillhand', 'snuffer', 'repossessor', 'auditor', 'boneling', 'gravewright', 'hexeye'], ['potling', 'cinderjack', 'glasswright', 'bellows', 'shardback'], ['windfall', 'hivewife', 'strawman', 'nursebloom', 'rootwarden', 'thornwolf'], ['frostling', 'rimeshot', 'palewalker', 'glacierback'], ['capling', 'glimmercap', 'mirelurk', 'scarab', 'dustreader', 'sandwarden', 'leechling'], ['cinderimp', 'chainjailer', 'brandbearer', 'cherubling', 'seraphblade', 'wheelwatcher']]
/** Who holds the stairs on each floor. Every third one is master of the whole dungeon. */
export const WARDENS: EnemyId[] = ['sexton', 'threadmother', 'ossuarch', 'tallykeeper', 'mortmain', 'redcreditor', 'cruciblehound', 'chandelier', 'stoker', 'wickersaint', 'thornmatriarch', 'orchardist', 'hushedone', 'astronomer', 'palequeen', 'greatcap', 'buriedsun', 'mothermire', 'magistrate', 'wingedgate', 'archangel']
export const MASTER: EnemyId[] = ['ossuarch', 'tallykeeper', 'stoker', 'orchardist', 'palequeen', 'mothermire', 'archangel']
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
    attacks: [{ kind: 'charge', element: 'phys', power: 1.3, windup: .75, cd: .6, range: 8, link: .15 }, { kind: 'rift', element: 'frost', power: 1.1, windup: .7, cd: 1.4, range: 10, count: 3 }, { kind: 'summon', element: 'frost', power: 0, windup: .9, cd: 1.2, range: 14, count: 5, calls: 'rustling' }, weave('rings', 'frost', .9, 3), { kind: 'nova', element: 'frost', power: 1.3, windup: 1, cd: 1.6, range: 3.8 }, weave('sweep', 'phys', .9, 2, { late: true })], lore: 'Every drowned pauper was promised a grave. It is made of the ones who are still waiting.' },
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
  tallykeeper: { name: 'The Tallykeeper', hp: 420, dmg: 12, speed: 1.9, r: 1.1, xp: 110, minDepth: 4, weight: 0, weak: ['fire'], resist: ['void', 'phys'], keep: 0, boss: true, trick: 'Sweeps the room with four beams. Walk with them, in the gap.',
    attacks: [{ kind: 'laser', element: 'radiant', power: .3, windup: 1.2, cd: 1.5, range: 10, count: 4, dur: 3, turn: .6 }, { kind: 'nova', element: 'void', power: 1.2, windup: 1, cd: 1.4, range: 3.8 }, weave('cross', 'radiant', .9, 3), { kind: 'summon', element: 'void', power: 0, windup: .9, cd: 1.2, range: 14, count: 4, calls: 'inkling' }, { kind: 'spiral', element: 'void', power: .6, windup: .8, cd: 1.5, range: 14, count: 3, dur: 2.2, look: 'coin' }, weave('rings', 'radiant', .9, 4, { late: true })], lore: 'It counts what the city owes. It has never once been wrong.' },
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
    attacks: [{ kind: 'breath', element: 'fire', power: .5, windup: .9, cd: 1.2, range: 7.5, dur: 2.6, turn: .8 }, weave('sweep', 'fire', .9, 1), { kind: 'summon', element: 'fire', power: 0, windup: .9, cd: 1.2, range: 14, count: 5, calls: 'potling' }, { kind: 'nova', element: 'fire', power: 1.3, windup: 1.1, cd: .5, range: 4, link: .1 }, { kind: 'shatter', element: 'fire', power: .8, windup: .7, cd: 1.4, range: 14, count: 12, look: 'glass' }, weave('spokes', 'fire', .9, 8, { late: true })], lore: 'The city asked it to keep the fire going. Nobody ever told it when to stop.' },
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
    attacks: [{ kind: 'summon', element: 'radiant', power: 0, windup: .9, cd: 1.2, range: 14, count: 5, calls: 'windfall' }, { kind: 'snare', element: 'phys', power: .8, windup: .8, cd: .4, range: 13, count: 5, link: .3 }, { kind: 'nova', element: 'phys', power: 1.4, windup: .9, cd: 1.4, range: 4.4 }, { kind: 'mend', element: 'radiant', power: .02, windup: 1.3, cd: 1.2, range: 12 }, weave('rain', 'radiant', .9, 18), { kind: 'hive', element: 'storm', power: .7, windup: .8, cd: 1.5, range: 14, count: 5, look: 'wasp', late: true }, weave('rings', 'phys', 1, 4, { late: true })], lore: 'It loves them. It remembers every name. It has never been able to stop picking.' },
  // The Webbed Galleries
  webling: { name: 'Webling', hp: 13, dmg: 5, speed: 3.6, r: .28, xp: 3, minDepth: 2, weight: 5, swarm: true, weak: ['fire'], resist: ['void'], keep: 0, trick: 'Crouches, then jumps at your face. Keep moving sideways and burn the lot.',
    attacks: [{ kind: 'charge', element: 'phys', power: .9, windup: .5, cd: 1.6, range: 2.8 }], lore: 'Eight legs, one thought.' },
  weaver: { name: 'Weaver', hp: 44, dmg: 9, speed: 2.1, r: .44, xp: 13, minDepth: 2, weight: 3, weak: ['fire', 'radiant'], resist: ['phys'], keep: 5.5, trick: 'Webs close under your feet and hold you. A dash tears you free.',
    attacks: [{ kind: 'snare', element: 'phys', power: .55, windup: .75, cd: 2.8, range: 7, count: 1 }, { kind: 'volley', element: 'void', power: .7, windup: .65, cd: 2.2, range: 7.5, count: 3, look: 'quill' }], lore: 'She was a seamstress, once. The work has not changed much.' },
  // The Restless Rows and the Black Ledger
  boneling: { name: 'Boneling', hp: 18, dmg: 6, speed: 2.6, r: .32, xp: 3, minDepth: 5, weight: 5, swarm: true, weak: ['radiant'], resist: ['frost'], keep: 0, trick: 'Weak alone. Kill whoever keeps getting them up.',
    attacks: [{ kind: 'melee', element: 'phys', power: 1, windup: .45, cd: 1.3, range: 1.2 }], lore: 'Most of one person, and some of another.' },
  gravewright: { name: 'Gravewright', hp: 46, dmg: 9, speed: 1.8, r: .36, xp: 16, minDepth: 5, weight: 2, weak: ['radiant', 'fire'], resist: ['void'], keep: 6, trick: 'Pulls bonelings out of the ground for as long as it lives. Kill it first.',
    attacks: [{ kind: 'summon', element: 'void', power: 0, windup: 1.1, cd: 5.5, range: 9, count: 2, calls: 'boneling' }, { kind: 'rift', element: 'void', power: .85, windup: .8, cd: 2.4, range: 7, count: 1 }], lore: 'It digs them up, dusts them off, and sends them back to work.' },
  hexeye: { name: 'Hexeye', hp: 42, dmg: 9, speed: 2, r: .42, xp: 14, minDepth: 6, weight: 2, weak: ['storm'], resist: ['void'], keep: 5, trick: 'Two turning arms of dark light. Walk round with them.',
    attacks: [{ kind: 'spiral', element: 'void', power: .7, windup: .75, cd: 2.6, range: 7.5, count: 2, dur: 1.4, turn: 1.8 }], lore: 'It read the small print. This is what it did to it.' },
  // The Glass Gardens
  shardback: { name: 'Shardback', hp: 74, dmg: 12, speed: 1.9, r: .52, xp: 18, minDepth: 8, weight: 2, weak: ['phys', 'storm'], resist: ['fire', 'radiant'], keep: 0, trick: 'Shakes its shell and throws glass eight ways. Stand between the shards.',
    attacks: [{ kind: 'shatter', element: 'radiant', power: .8, windup: .85, cd: 2.8, range: 4, count: 8, look: 'glass' }, { kind: 'charge', element: 'phys', power: 1.1, windup: .75, cd: 2.2, range: 4.5 }], lore: 'It ate sand near the fire. It is mostly window now.' },
  // The Wicked Wood
  thornwolf: { name: 'Thornwolf', hp: 44, dmg: 12, speed: 3.5, r: .42, xp: 14, minDepth: 11, weight: 3, weak: ['fire'], resist: ['phys'], keep: 0, trick: 'Lunges from further than you think. Sidestep, then hit its flank.',
    attacks: [{ kind: 'charge', element: 'phys', power: 1.2, windup: .6, cd: 1.9, range: 6 }], lore: 'The wood wanted a dog.' },
  // The Long Winter
  frostling: { name: 'Frostling', hp: 18, dmg: 6, speed: 3.1, r: .3, xp: 4, minDepth: 13, weight: 5, swarm: true, weak: ['fire'], resist: ['frost'], keep: 0, trick: 'Skitters in crowds and bites. Fire clears a whole room of them.',
    attacks: [{ kind: 'melee', element: 'frost', power: 1, windup: .42, cd: 1.25, range: 1.1 }], lore: 'A breath somebody never got back.' },
  rimeshot: { name: 'Rimeshot', hp: 42, dmg: 10, speed: 2.2, r: .34, xp: 15, minDepth: 13, weight: 3, weak: ['fire', 'phys'], resist: ['frost'], keep: 6, trick: 'Looses five icicles in a spread. Stand between them.',
    attacks: [{ kind: 'volley', element: 'frost', power: .8, windup: .65, cd: 2.1, range: 9, count: 5, look: 'arrow' }], lore: 'Its bowstring is the only thing down here that still makes a sound.' },
  palewalker: { name: 'Palewalker', hp: 50, dmg: 13, speed: 2.4, r: .36, xp: 17, minDepth: 14, weight: 2, weak: ['radiant'], resist: ['void', 'frost'], keep: 3.5, trick: 'Steps through the dark, then lashes and drags you in. Dodge through it.',
    attacks: [{ kind: 'blink', element: 'void', power: 0, windup: .5, cd: .4, range: 7 }, { kind: 'lash', element: 'void', power: 1.1, windup: .65, cd: 2, range: 5 }], lore: 'It has been walking to the throne since before there was one.' },
  glacierback: { name: 'Glacierback', hp: 112, dmg: 14, speed: 1.5, r: .64, xp: 24, minDepth: 13, weight: 1, weak: ['fire', 'storm'], resist: ['frost', 'phys'], keep: 0, trick: 'Beats the ground, then ice runs out in three lines. Stand between them.',
    attacks: [{ kind: 'nova', element: 'frost', power: 1.2, windup: .95, cd: 2, range: 2.5 }, { kind: 'rift', element: 'frost', power: .9, windup: .9, cd: 2.2, range: 7.5, count: 3 }], lore: 'You can see the last person it met, a little way in.' },
  palequeen: { name: 'The Pale Queen', hp: 620, dmg: 15, speed: 2, r: 1.1, xp: 210, minDepth: 15, weight: 0, weak: ['fire'], resist: ['frost', 'void'], keep: 0, boss: true, trick: 'Three cold beams turn with her. When she kneels, the ice comes from under you.',
    attacks: [{ kind: 'laser', element: 'frost', power: .32, windup: 1.1, cd: 1.4, range: 13, count: 3, dur: 2.8, turn: .65 }, swing('frost', 1, .55, 2.6, .08), swing('frost', 1, .4, 2.6, .12), { kind: 'nova', element: 'frost', power: 1.4, windup: 1, cd: 1.4, range: 4.2 }, weave('sweep', 'frost', 1, 2), { kind: 'summon', element: 'frost', power: 0, windup: .9, cd: 1.2, range: 14, count: 4, calls: 'frostling' }, weave('spokes', 'frost', 1, 8, { cd: .4, link: .4 }), { kind: 'rift', element: 'frost', power: 1, windup: .85, cd: 1.4, range: 12, count: 5 }, weave('rings', 'frost', 1.1, 5, { late: true }), weave('rain', 'void', .9, 22, { late: true })], lore: 'The first lamp was hers. She lent it, on terms. Nobody read them out.' },
  // One to a floor. Nothing goes down until it is dead.
  sexton: { name: 'The Sunken Sexton', hp: 330, dmg: 11, speed: 1.8, r: 1.05, xp: 60, minDepth: 1, weight: 0, weak: ['storm', 'fire'], resist: ['frost'], keep: 0, boss: true, trick: 'Slow, heavy swings. Step out as the spade goes up. Half dead, it starts to flood the room.',
    attacks: [swing('phys', 1, .8, 2.2, .1), swing('phys', 1.2, .55, 2.4), weave('cross', 'frost', .8, 2), { kind: 'summon', element: 'void', power: 0, windup: .9, cd: 1.4, range: 14, count: 3, calls: 'rustling' }, { kind: 'rift', element: 'frost', power: .9, windup: .9, cd: 1.4, range: 8, count: 1 }, weave('sweep', 'frost', .8, 1, { late: true })], lore: 'He dug every grave down here. The water came while he was still in the last one.' },
  threadmother: { name: 'Mother of Threads', hp: 360, dmg: 11, speed: 2.7, r: 1.1, xp: 80, minDepth: 2, weight: 0, weak: ['fire'], resist: ['void'], keep: 0, boss: true, trick: 'Ties you down, then jumps. Dash to break the silk before she lands.',
    attacks: [{ kind: 'snare', element: 'void', power: .4, windup: .7, cd: .5, range: 12, count: 4, link: .25 }, { kind: 'charge', element: 'phys', power: 1.2, windup: .6, cd: 1.3, range: 8 }, weave('spokes', 'void', .7, 6), { kind: 'summon', element: 'void', power: 0, windup: .8, cd: 1.3, range: 14, count: 5, calls: 'webling' }, { kind: 'charge', element: 'phys', power: 1, windup: .5, cd: .4, range: 8, late: true, link: .1 }, { kind: 'charge', element: 'phys', power: 1, windup: .4, cd: .4, range: 8, late: true, link: .1 }, { kind: 'spiral', element: 'void', power: .45, windup: .6, cd: 1.5, range: 14, count: 3, dur: 2.2, turn: 1.6, late: true }], lore: 'She wears a face so the children will not be frightened.' },
  redcreditor: { name: 'The Red Creditor', hp: 480, dmg: 14, speed: 2.4, r: 1.15, xp: 150, minDepth: 6, weight: 0, weak: ['radiant', 'fire'], resist: ['phys', 'void'], keep: 0, boss: true, trick: 'The room bleeds before he does. Find the dry ground, and never dodge early: his third cut is always late.',
    attacks: [swing('phys', .9, .6, 2.6, .08), swing('phys', .9, .42, 2.6, .12), swing('phys', 1.5, .95, 3), weave('rain', 'void', .8, 16, { gore: true }), { kind: 'lash', element: 'void', power: 1, windup: .8, cd: .4, range: 10, gore: true, link: .15 }, { kind: 'charge', element: 'phys', power: 1.1, windup: .45, cd: 1.3, range: 8 }, weave('rings', 'void', .9, 4, { gore: true }), weave('sweep', 'void', 1, 2, { gore: true, late: true, cd: .5, link: .5 }), { kind: 'blink', element: 'void', power: 0, windup: .5, cd: .1, range: 16, late: true, link: .1 }, { ...swing('phys', 1.6, .75, 3), late: true }, { kind: 'pool', element: 'void', power: .6, windup: .7, cd: 1.3, range: 14, count: 5, gore: true, late: true }], lore: 'Some debts were never written in ink.' },
  mortmain: { name: 'Old Mortmain', hp: 420, dmg: 13, speed: 1.6, r: 1.05, xp: 120, minDepth: 5, weight: 0, weak: ['radiant', 'fire'], resist: ['void', 'phys'], keep: 5, boss: true, trick: 'Raises the dead, then feeds on them. Kill the bonelings before he does.',
    attacks: [{ kind: 'summon', element: 'void', power: 0, windup: .8, cd: 1.2, range: 16, count: 5, calls: 'boneling' }, weave('spokes', 'void', .8, 6), { kind: 'laser', element: 'void', power: .5, windup: 1, cd: 1.4, range: 12, dur: 2, turn: .9 }, { kind: 'mend', element: 'void', power: .03, windup: 1.4, cd: 1.4, range: 12 }, { kind: 'rift', element: 'void', power: 1, windup: .8, cd: .4, range: 10, count: 5, late: true, link: .2 }, weave('sweep', 'void', .9, 1, { late: true, windup: .6 })], lore: 'He owns the ground, the coffins and, on a careful reading, you.' },
  cruciblehound: { name: 'The Crucible Hound', hp: 440, dmg: 14, speed: 3, r: 1.1, xp: 135, minDepth: 7, weight: 0, weak: ['frost'], resist: ['fire'], keep: 0, boss: true, trick: 'Never stand in front of it. Make it charge the wall, then hit it from the side.',
    attacks: [{ kind: 'charge', element: 'fire', power: 1.1, windup: .6, cd: .4, range: 9, link: .12 }, { kind: 'charge', element: 'phys', power: 1.1, windup: .42, cd: .9, range: 8, link: .12 }, { kind: 'nova', element: 'fire', power: 1.2, windup: .8, cd: 1.3, range: 3.6 }, { kind: 'breath', element: 'fire', power: .45, windup: .7, cd: 1.3, range: 6, dur: 1.8, turn: 1.1 }, weave('cross', 'fire', .9, 3), weave('rain', 'fire', .8, 18, { late: true })], lore: 'They fed it everything the city wanted melted. It learned to ask.' },
  chandelier: { name: 'The Chandelier', hp: 430, dmg: 13, speed: 1.5, r: 1.1, xp: 145, minDepth: 8, weight: 0, weak: ['phys', 'storm'], resist: ['radiant', 'fire'], keep: 5, boss: true, trick: 'Keep circling with the beams. Glass lands where you were, so do not go back.',
    attacks: [{ kind: 'laser', element: 'radiant', power: .5, windup: 1, cd: 1.3, range: 13, count: 3, dur: 3, turn: .7 }, { kind: 'shatter', element: 'phys', power: .8, windup: .7, cd: .4, range: 14, count: 8, link: .1 }, { kind: 'shatter', element: 'phys', power: .8, windup: .45, cd: 1.3, range: 14, count: 8 }, weave('rain', 'phys', .8, 16), { kind: 'laser', element: 'radiant', power: .5, windup: .9, cd: 1.5, range: 13, count: 5, dur: 2.6, turn: .6, late: true }, weave('rings', 'radiant', .9, 4, { late: true })], lore: 'It was hung for a party. Nobody left, so nobody took it down.' },
  wickersaint: { name: 'The Wicker Saint', hp: 460, dmg: 13, speed: 1.6, r: 1.15, xp: 160, minDepth: 10, weight: 0, weak: ['fire'], resist: ['radiant'], keep: 0, boss: true, trick: 'The bees turn after you. Lead them into a wall. It burns very well.',
    attacks: [{ kind: 'hive', element: 'radiant', power: .6, windup: .8, cd: 1.2, range: 14, count: 5, look: 'wasp' }, swing('phys', 1, .75, 2.6, .1), swing('phys', 1.3, .8, 2.8), { kind: 'snare', element: 'phys', power: .5, windup: .8, cd: .4, range: 14, count: 5, link: .3 }, weave('cross', 'radiant', .9, 3), weave('rings', 'fire', 1, 4, { late: true })], lore: 'They wove a saint and put the prayers in while it was green.' },
  thornmatriarch: { name: 'The Thorn Matriarch', hp: 470, dmg: 14, speed: 3.2, r: 1.05, xp: 175, minDepth: 11, weight: 0, weak: ['fire', 'frost'], resist: ['phys'], keep: 0, boss: true, trick: 'She hunts with her pack. Thin it first, and turn to face her when she vanishes.',
    attacks: [{ kind: 'charge', element: 'phys', power: 1, windup: .5, cd: .4, range: 8, link: .1 }, { kind: 'charge', element: 'phys', power: 1, windup: .38, cd: .4, range: 8, link: .1 }, swing('phys', 1.3, .7, 2.4), { kind: 'summon', element: 'void', power: 0, windup: .7, cd: 1.1, range: 14, count: 3, calls: 'thornwolf' }, weave('spokes', 'phys', .9, 7), { kind: 'blink', element: 'void', power: 0, windup: .5, cd: .15, range: 14, late: true, link: .1 }, { ...swing('phys', 1.4, .55, 2.4), late: true }, weave('sweep', 'phys', .9, 2, { late: true })], lore: 'The wood had to be mothered by something.' },
  hushedone: { name: 'The Hushed One', hp: 520, dmg: 15, speed: 1.5, r: 1.2, xp: 195, minDepth: 13, weight: 0, weak: ['fire'], resist: ['frost', 'phys'], keep: 0, boss: true, trick: 'When it takes its hands from its mouth, get right behind it.',
    attacks: [{ kind: 'nova', element: 'phys', power: 1.2, windup: .9, cd: .4, range: 3.8, link: .2 }, weave('rings', 'frost', 1, 4), { kind: 'breath', element: 'frost', power: .5, windup: 1, cd: 1.3, range: 9, dur: 2.2, turn: .8 }, swing('phys', 1, .6, 2.8, .1), swing('phys', 1.5, .95, 3), { kind: 'rift', element: 'frost', power: 1, windup: .8, cd: .5, range: 12, count: 5, late: true, link: .2 }, weave('sweep', 'frost', 1, 2, { late: true })], lore: 'It said one word, once. This was a warm country before that.' },
  astronomer: { name: 'The Blind Astronomer', hp: 500, dmg: 15, speed: 1.8, r: 1.05, xp: 205, minDepth: 14, weight: 0, weak: ['radiant', 'phys'], resist: ['void', 'frost'], keep: 5, boss: true, trick: 'The stars fall in a turning pattern. Walk with the turn and watch for him to step behind you.',
    attacks: [{ kind: 'spiral', element: 'void', power: .5, windup: .8, cd: 1.1, range: 14, count: 5, dur: 2.6, turn: 1.1 }, weave('rain', 'void', .9, 20), { kind: 'blink', element: 'void', power: 0, windup: .5, cd: .2, range: 16, link: .1 }, { kind: 'nova', element: 'void', power: 1.3, windup: .7, cd: 1.2, range: 3.8 }, weave('spokes', 'radiant', .9, 8), { kind: 'laser', element: 'void', power: .55, windup: 1, cd: 1.4, range: 13, count: 4, dur: 3, turn: .8, late: true }, weave('rings', 'void', 1, 5, { late: true })], lore: 'He put his eyes out so that he could see the other sky.' },
  // The Soft Country
  capling: { name: 'Capling', hp: 19, dmg: 6, speed: 3, r: .32, xp: 4, minDepth: 16, weight: 5, swarm: true, explodes: true, weak: ['fire'], resist: ['void'], keep: 0, trick: 'Pops into a puff of spores when it dies. Kill them at arm’s length.',
    attacks: [{ kind: 'melee', element: 'phys', power: 1, windup: .4, cd: 1.1, range: .9 }], lore: 'It thinks you are a very tall mushroom. It is disappointed.' },
  glimmercap: { name: 'Glimmercap', hp: 52, dmg: 12, speed: 1.7, r: .46, xp: 18, minDepth: 16, weight: 2, weak: ['fire', 'frost'], resist: ['radiant'], keep: 5, trick: 'Heals the others with its light. Kill it first.',
    attacks: [{ kind: 'mend', element: 'radiant', power: .2, windup: 1, cd: 2.4, range: 5 }, { kind: 'spiral', element: 'radiant', power: .6, windup: .7, cd: 2.4, range: 8, count: 3, dur: 1.4, turn: 1.4 }], lore: 'Moths come from miles away to be near it. So did you.' },
  mirelurk: { name: 'Mirelurk', hp: 74, dmg: 13, speed: 2.2, r: .52, xp: 19, minDepth: 16, weight: 2, weak: ['storm'], resist: ['frost', 'phys'], keep: 0, trick: 'Its tongue drags you in, then the mud holds you. Dash the moment it lands.',
    attacks: [{ kind: 'lash', element: 'phys', power: .9, windup: .7, cd: 1.8, range: 7 }, { kind: 'snare', element: 'phys', power: .5, windup: .7, cd: 2, range: 8, count: 3 }], lore: 'Mostly mouth. The rest is patience.' },
  scarab: { name: 'Tomb Scarab', hp: 20, dmg: 6, speed: 3.6, r: .3, xp: 4, minDepth: 17, weight: 5, swarm: true, weak: ['frost'], resist: ['fire'], keep: 0, trick: 'Rolls at you in a line. Step sideways and the whole row goes past.',
    attacks: [{ kind: 'charge', element: 'phys', power: 1, windup: .5, cd: 1.5, range: 3.4 }], lore: 'They have been pushing the sun along for years. Nobody has told them it is buried.' },
  dustreader: { name: 'Dustreader', hp: 50, dmg: 13, speed: 1.9, r: .4, xp: 19, minDepth: 17, weight: 2, weak: ['storm', 'phys'], resist: ['fire'], keep: 5.5, trick: 'Falls apart into sand and stands up behind you. Listen for the hiss.',
    attacks: [{ kind: 'blink', element: 'fire', power: 0, windup: .5, cd: .3, range: 12 }, { kind: 'fan', element: 'fire', power: .8, windup: .6, cd: 1.8, range: 7, count: 5 }], lore: 'Reads the wind, which is dead, and says so.' },
  sandwarden: { name: 'Sandwarden', hp: 110, dmg: 15, speed: 1.5, r: .6, xp: 26, minDepth: 17, weight: 1, guards: true, weak: ['frost', 'storm'], resist: ['phys', 'fire'], keep: 0, trick: 'Holds a door in front of it. Go round, or wait for the swing.',
    attacks: [{ kind: 'melee', element: 'phys', power: 1.3, windup: .7, cd: 1.6, range: 1.8 }, { kind: 'rift', element: 'fire', power: .9, windup: .8, cd: 2.2, range: 8, count: 3 }], lore: 'Buried standing up, facing the way in.' },
  leechling: { name: 'Leechling', hp: 21, dmg: 6, speed: 2.8, r: .32, xp: 4, minDepth: 18, weight: 5, swarm: true, splits: true, weak: ['fire', 'storm'], resist: ['frost'], keep: 0, trick: 'Cut one in half and you have two. Hit hard, or hit all of them.',
    attacks: [{ kind: 'melee', element: 'void', power: 1, windup: .4, cd: 1.1, range: .9 }], lore: 'It only wants to be close to you.' },
  greatcap: { name: 'Old Glimmer', hp: 560, dmg: 15, speed: 1.3, r: 1.25, xp: 215, minDepth: 16, weight: 0, weak: ['fire'], resist: ['radiant', 'void'], keep: 0, boss: true, trick: 'The rings of light open outwards. Walk through the gap, not away from it.',
    attacks: [weave('rings', 'radiant', .95, 5), { kind: 'summon', element: 'radiant', power: 0, windup: .8, cd: 1.2, range: 14, count: 5, calls: 'capling' }, { kind: 'spiral', element: 'radiant', power: .38, windup: .8, cd: 1.4, range: 14, count: 5, dur: 2.3, turn: .9 }, { kind: 'pool', element: 'void', power: .6, windup: .7, cd: .4, range: 14, count: 5, link: .2 }, { kind: 'nova', element: 'phys', power: 1.3, windup: .8, cd: 1.3, range: 3.8 }, weave('rain', 'radiant', .9, 20, { late: true })], lore: 'It was here before the shaft. The shaft was dug towards the glow.' },
  buriedsun: { name: 'The Buried Sun', hp: 550, dmg: 16, speed: 1.9, r: 1.15, xp: 225, minDepth: 17, weight: 0, weak: ['frost'], resist: ['fire', 'radiant'], keep: 5, boss: true, trick: 'The beams turn like a sundial. Keep walking with the shadow, and leave the ground he points at.',
    attacks: [{ kind: 'laser', element: 'fire', power: .5, windup: 1, cd: 1.3, range: 14, count: 4, dur: 3, turn: .75 }, { kind: 'blink', element: 'fire', power: 0, windup: .5, cd: .1, range: 16, link: .1 }, swing('fire', 1.4, .7, 2.8), weave('rain', 'fire', .9, 18), { kind: 'summon', element: 'phys', power: 0, windup: .8, cd: 1.2, range: 14, count: 5, calls: 'scarab' }, weave('spokes', 'fire', 1, 8, { late: true, link: .3 }), weave('rings', 'fire', 1, 4, { late: true })], lore: 'A king had himself buried with the sun, so that nobody could have it after him.' },
  mothermire: { name: 'Mother Mire', hp: 600, dmg: 16, speed: 1.6, r: 1.25, xp: 240, minDepth: 18, weight: 0, weak: ['storm', 'fire'], resist: ['frost', 'phys'], keep: 0, boss: true, trick: 'Never stand still. The hands come up exactly where you stopped.',
    attacks: [{ kind: 'snare', element: 'void', power: .5, windup: .7, cd: .4, range: 14, count: 5, link: .3 }, { kind: 'lash', element: 'phys', power: 1, windup: .7, cd: .3, range: 10, link: .1 }, swing('phys', 1.5, .8, 3), { kind: 'pool', element: 'void', power: .6, windup: .8, cd: 1.2, range: 14, count: 6 }, weave('cross', 'void', 1, 3), { kind: 'summon', element: 'void', power: 0, windup: .8, cd: 1.2, range: 14, count: 4, calls: 'leechling' }, weave('sweep', 'frost', 1, 2, { late: true, link: .4 }), weave('rings', 'void', 1, 4, { late: true })], lore: 'Everything that was ever lost in the bog calls her that. She answers.' },
  // The Last Appeal
  cinderimp: { name: 'Clerk of Cinders', hp: 22, dmg: 7, speed: 3.4, r: .3, xp: 5, minDepth: 19, weight: 5, swarm: true, weak: ['frost'], resist: ['fire'], keep: 0, trick: 'Small, quick and rude. Comes in crowds.',
    attacks: [{ kind: 'melee', element: 'fire', power: 1, windup: .38, cd: 1, range: .9 }], lore: 'Files the names. Bites the names.' },
  chainjailer: { name: 'Bailiff', hp: 105, dmg: 15, speed: 1.9, r: .56, xp: 27, minDepth: 19, weight: 2, weak: ['radiant', 'frost'], resist: ['fire', 'phys'], keep: 0, trick: 'Throws a chain and pulls. Step out of the line, or be ready for the swing after it.',
    attacks: [{ kind: 'lash', element: 'fire', power: .9, windup: .75, cd: .9, range: 8 }, { kind: 'nova', element: 'phys', power: 1.1, windup: .7, cd: 1.8, range: 2.4 }], lore: 'Court is in session. Court is always in session.' },
  brandbearer: { name: 'Brandbearer', hp: 62, dmg: 14, speed: 2.1, r: .44, xp: 22, minDepth: 19, weight: 2, weak: ['frost', 'storm'], resist: ['fire'], keep: 3.5, trick: 'Sweeps fire slowly from side to side. Get behind it.',
    attacks: [{ kind: 'breath', element: 'fire', power: .45, windup: .7, cd: 2, range: 5, dur: 1.6, turn: .9 }, { kind: 'shatter', element: 'fire', power: .8, windup: .7, cd: 2.2, range: 10, count: 7 }], lore: 'Marks the guilty, so that they can be found guilty again.' },
  cherubling: { name: 'Cherubling', hp: 22, dmg: 7, speed: 3.1, r: .3, xp: 5, minDepth: 20, weight: 5, swarm: true, weak: ['void'], resist: ['radiant'], keep: 3, trick: 'Keeps its distance and throws little lights. Corner them.',
    attacks: [{ kind: 'bolt', element: 'radiant', power: .9, windup: .5, cd: 1.7, range: 6 }], lore: 'Two wings, four eyes, no mercy.' },
  seraphblade: { name: 'Seraph Blade', hp: 84, dmg: 16, speed: 2.7, r: .48, xp: 28, minDepth: 20, weight: 2, weak: ['void', 'phys'], resist: ['radiant', 'fire'], keep: 0, trick: 'Three cuts, and a step behind you before the third. Turn round.',
    attacks: [{ kind: 'charge', element: 'radiant', power: 1, windup: .5, cd: .6, range: 6 }, { kind: 'blink', element: 'radiant', power: 0, windup: .45, cd: .2, range: 10 }, { kind: 'melee', element: 'radiant', power: 1.4, windup: .55, cd: 1.6, range: 1.8 }], lore: 'Six wings: two to fly, two to hide its face, two to cut.' },
  wheelwatcher: { name: 'Wheel of Eyes', hp: 90, dmg: 15, speed: 1.6, r: .58, xp: 30, minDepth: 20, weight: 1, weak: ['void', 'storm'], resist: ['radiant'], keep: 5, trick: 'Its beams turn with the wheel. Walk round the same way.',
    attacks: [{ kind: 'laser', element: 'radiant', power: .45, windup: .9, cd: 2, range: 9, count: 3, dur: 2.2, turn: .9 }, { kind: 'mend', element: 'radiant', power: .16, windup: 1, cd: 2.4, range: 5 }], lore: 'BE NOT AFRAID, it says, in every direction.' },
  magistrate: { name: 'The Burning Magistrate', hp: 610, dmg: 17, speed: 1.9, r: 1.25, xp: 250, minDepth: 19, weight: 0, weak: ['frost'], resist: ['fire', 'void'], keep: 0, boss: true, trick: 'The gavel falls three times and the third is late. The floor burns in lines: find the row that stays dark.',
    attacks: [swing('fire', 1, .6, 3, .1), swing('fire', 1, .45, 3, .12), swing('fire', 1.7, 1.05, 3.4), weave('sweep', 'fire', 1, 2), { kind: 'lash', element: 'fire', power: 1, windup: .7, cd: .3, range: 11, link: .1 }, { kind: 'nova', element: 'fire', power: 1.4, windup: .7, cd: 1.3, range: 4 }, weave('rain', 'fire', .9, 20), { kind: 'summon', element: 'fire', power: 0, windup: .7, cd: 1.1, range: 14, count: 5, calls: 'cinderimp', late: true }, weave('cross', 'fire', 1, 4, { late: true, link: .3 }), { kind: 'spiral', element: 'fire', power: .5, windup: .6, cd: 1.4, range: 14, count: 5, dur: 2.6, turn: 1.2, late: true }], lore: 'He has never once been overruled.' },
  wingedgate: { name: 'The Gate With Wings', hp: 640, dmg: 16, speed: 1.4, r: 1.35, xp: 265, minDepth: 20, weight: 0, weak: ['void', 'phys'], resist: ['radiant', 'fire'], keep: 4, boss: true, trick: 'When it opens, get out of the light. When it shuts, hit it.',
    attacks: [{ kind: 'breath', element: 'radiant', power: .55, windup: 1.1, cd: 1.4, range: 11, dur: 2.4, turn: .6 }, weave('spokes', 'radiant', 1, 9), { kind: 'volley', element: 'radiant', power: .8, windup: .6, cd: .4, range: 13, count: 7, look: 'arrow', link: .15 }, { kind: 'volley', element: 'radiant', power: .8, windup: .45, cd: 1.3, range: 13, count: 7, look: 'arrow' }, { kind: 'nova', element: 'phys', power: 1.3, windup: .8, cd: 1.3, range: 4 }, { kind: 'summon', element: 'radiant', power: 0, windup: .8, cd: 1.2, range: 14, count: 5, calls: 'cherubling', late: true }, weave('rings', 'radiant', 1, 5, { late: true })], lore: 'It was built to keep people out. Then somebody asked it to think.' },
  archangel: { name: 'Azimel, Keeper of the Light', hp: 760, dmg: 18, speed: 2.5, r: 1.2, xp: 340, minDepth: 21, weight: 0, weak: ['void'], resist: ['radiant', 'fire'], keep: 0, boss: true, trick: 'Spears fall where you are, then she is where you were going. Dodge late, and never the same way twice.',
    attacks: [{ kind: 'charge', element: 'radiant', power: 1.1, windup: .5, cd: .3, range: 10, link: .1 }, swing('radiant', 1.1, .45, 2.8, .1), swing('radiant', 1.6, .85, 3.2), weave('rain', 'radiant', .95, 22), { kind: 'laser', element: 'radiant', power: .42, windup: 1.1, cd: 1.4, range: 14, count: 5, dur: 2.7, turn: .6 }, weave('cross', 'radiant', 1, 4), { kind: 'blink', element: 'radiant', power: 0, windup: .45, cd: .1, range: 16, link: .1 }, { kind: 'nova', element: 'radiant', power: 1.4, windup: .6, cd: 1.2, range: 4 }, weave('sweep', 'radiant', 1.05, 2, { late: true, link: .3 }), weave('rings', 'radiant', 1.05, 5, { late: true, link: .3 }), { kind: 'hive', element: 'radiant', power: .6, windup: .7, cd: 1.3, range: 14, count: 7, late: true }], lore: 'She lit the first lamp. She has been waiting to be asked for it back, politely, ever since.' },
  // The Unlit Reach
  gorsehog: { name: 'Gorsehog', hp: 17, dmg: 5, speed: 2.9, r: .34, xp: 3, minDepth: 1, weight: 5, wild: true, swarm: true, weak: ['fire'], resist: ['phys'], keep: 0, trick: 'Lowers its head, then rolls straight at you. Step aside and hit the whole line.',
    attacks: [{ kind: 'charge', element: 'phys', power: 1, windup: .55, cd: 1.7, range: 3.2 }], lore: 'The hedges out here got tired of standing still.' },
  dimmoth: { name: 'Dimmoth', hp: 28, dmg: 7, speed: 2.5, r: .34, xp: 9, minDepth: 1, weight: 3, wild: true, weak: ['fire', 'radiant'], resist: ['void'], keep: 4.5, trick: 'Shakes two turning ribbons of dust from its wings. Walk round with them.',
    attacks: [{ kind: 'spiral', element: 'void', power: .7, windup: .7, cd: 2.6, range: 7, count: 2, dur: 1.3, turn: 1.9 }], lore: 'It ate the last light out here, and has been hungry since.' },
  fenlight: { name: 'Fenlight', hp: 38, dmg: 9, speed: 2, r: .36, xp: 12, minDepth: 1, weight: 2, wild: true, weak: ['storm', 'phys'], resist: ['radiant'], keep: 5.5, trick: 'Not a lantern. It marks the ground at your feet, then burns it. Never stop where it can see you.',
    attacks: [{ kind: 'pool', element: 'radiant', power: .8, windup: .7, cd: 2.2, range: 9, count: 2 }, { kind: 'laser', element: 'radiant', power: .4, windup: .9, cd: 2.4, range: 9, count: 1, dur: 1.1, turn: .7 }], lore: 'Travellers used to follow them home. Somebody else\'s home.' },
  peatman: { name: 'Peatman', hp: 92, dmg: 13, speed: 1.5, r: .6, xp: 18, minDepth: 1, weight: 1, wild: true, weak: ['fire', 'frost'], resist: ['phys', 'void'], keep: 0, trick: 'Slow. Beats the ground, then a wave of earth runs out in three lines. Stand between them.',
    attacks: [{ kind: 'nova', element: 'phys', power: 1.1, windup: .9, cd: 1.6, range: 2.3 }, { kind: 'rift', element: 'phys', power: .9, windup: .9, cd: 2, range: 7, count: 3 }], lore: 'Two thousand years in the bog, perfectly kept, and not in a good mood.' },
  ashwyrm: { name: 'Vharra, the Ash Wyrm', hp: 1150, dmg: 14, speed: 2.7, r: 1.5, xp: 260, minDepth: 1, weight: 0, wild: true, weak: ['frost', 'storm'], resist: ['fire'], keep: 0, boss: true, trick: 'Watch the ground. When a shadow crosses it, move. Once she lands, stay off her front and away from the tail.',
    attacks: [{ kind: 'breath', element: 'fire', power: .5, windup: .9, cd: 1.1, range: 7.5, dur: 2.2, turn: .8 }, { kind: 'charge', element: 'phys', power: 1.2, windup: .65, cd: .5, range: 9, link: .15 }, { kind: 'nova', element: 'phys', power: 1.3, windup: .8, cd: 1.3, range: 4 }, weave('rain', 'fire', .8, 18), weave('spokes', 'fire', .9, 7), { kind: 'charge', element: 'fire', power: 1.1, windup: .5, cd: .4, range: 9, link: .12, late: true }, weave('sweep', 'fire', 1, 1, { late: true })], lore: 'She remembers when there were no lamps, and preferred it.' },
  tarnmaw: { name: 'The Tarnmaw', hp: 800, dmg: 13, speed: 2, r: 1.35, xp: 200, minDepth: 1, weight: 0, wild: true, weak: ['storm', 'fire'], resist: ['frost', 'phys'], keep: 0, boss: true, trick: 'Still, soft ground with nothing growing on it. Do not stand there. It drags you in, so dash out as the tongue lands.',
    attacks: [{ kind: 'lash', element: 'phys', power: .8, windup: .8, cd: .3, range: 9, link: .1 }, swing('phys', 1.4, .7, 2.8), { kind: 'pool', element: 'void', power: .6, windup: .8, cd: 1.2, range: 12, count: 5 }, weave('rings', 'frost', .9, 4), { kind: 'summon', element: 'phys', power: 0, windup: .8, cd: 1.2, range: 14, count: 4, calls: 'gorsehog', late: true }], lore: 'The bog has a mouth. It is patient, because the road goes past it.' },
  lodeback: { name: 'The Lodeback', hp: 1300, dmg: 15, speed: 1.3, r: 1.6, xp: 220, minDepth: 1, weight: 0, wild: true, weak: ['frost', 'void'], resist: ['phys', 'storm'], keep: 0, boss: true, trick: 'A hill with ore on it that was not there yesterday. Slow and very strong. Everything it carries is yours if it falls.',
    attacks: [{ kind: 'nova', element: 'phys', power: 1.4, windup: 1.1, cd: 1.2, range: 4.6 }, { kind: 'rift', element: 'phys', power: 1.1, windup: .9, cd: 1.4, range: 11, count: 5 }, weave('cross', 'phys', 1, 3), { kind: 'shatter', element: 'phys', power: .8, windup: .8, cd: 1.3, range: 13, count: 12 }, weave('rings', 'phys', 1, 4, { late: true })], lore: 'It lay down for a nap when the Reach was a sea.' },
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
/** Fights between players in the outer Reach. `share` of a life for a blow of power 1; `cut` of the haul goes to the winner. */
export const RIVAL = { share: .085, cut: .4, wantedCut: .75, gap: 10, grudge: 25, cool: 600 }
export const SCALE = {
  hp: .18, hpCurve: .04, dmg: .11, dmgCurve: .018,
  /** Shorter windups and rests per level, down to a floor. */
  /** Player level a floor expects per floor of depth, and how much of anything beyond it creatures match. */
  expect: 1.3, follow: .7,
  /** Extra life and damage for each person after the first. */
  crowdHp: .6, crowdDmg: .15, /** A full six hit back hard, but one mistake must not end anybody. */ crowdDmgMax: 1.45,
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
export interface BaseItem { /** An ability of its own, on key 1. Not only for legends. */ knack?: Skill; /** What its ordinary blows sometimes do. */ bite?: 'chain' | 'burn' | 'chill' | 'bleed' | 'stagger'; name: string; slot: Slot; weight?: Weight; mods: Mods; power?: number; /** Extra tiles on the basic attack. */ reach?: number; /** Drawn as this until it has art of its own. */ like?: string; /** Can be held up to block. */ shield?: boolean; /** Turns the wielder's physical skills into this. */ element?: Element; text?: string }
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
  { name: 'Door Shield', slot: 'off', shield: true, mods: { armour: 16, thorns: 5 } },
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
  // Kinds found further down
  { name: 'Grave Spade', slot: 'weapon', power: 10.5, like: 'Splitting Axe', mods: { armour: 8 } },
  { name: 'War Lantern', slot: 'weapon', power: 9.5, like: 'Bell Mace', element: 'fire', mods: { area: 5 } },
  { name: 'Glass Sabre', slot: 'weapon', power: 8, like: 'Long Edge', mods: { crit: 7, critMult: 12 } },
  { name: 'Rime Hatchet', slot: 'weapon', power: 9.5, like: 'Splitting Axe', element: 'frost', mods: { dmgPct: 5 } },
  { name: 'Loaded Dice', slot: 'weapon', power: 7.5, like: 'Weighted Purse', mods: { crit: 5, luck: 10 } },
  { name: 'Hazel Switch', slot: 'weapon', power: 7.5, like: 'Crooked Staff', mods: { cdr: 5, area: 5 } },
  { name: 'Bone Needle', slot: 'weapon', power: 7.5, like: 'Letting Knife', mods: { leech: 1.5, hp: 8 } },
  { name: 'Pilgrim Lance', slot: 'weapon', power: 8, like: 'Lamp Rod', mods: { elePct: 10, armour: 6 } },
  { name: 'Iron Prayer Beads', slot: 'weapon', power: 8, like: 'Knotted Wraps', mods: { dmgPct: 8, regen: .8 } },
  { name: 'Tower Slab', slot: 'off', like: 'Door Shield', shield: true, mods: { armour: 24, speed: -4 } },
  { name: 'Mirror Buckler', slot: 'off', like: 'Door Shield', shield: true, mods: { armour: 9, thorns: 14 } },
  { name: 'Black Psalter', slot: 'off', like: 'Tally Book', mods: { dmgPct: 6, cdr: 4 } },
  { name: 'Caged Star', slot: 'off', like: 'Hand Lantern', mods: { elePct: 8, area: 4 } },
  { name: 'Hooked Main-Gauche', slot: 'off', like: 'Parrying Dirk', mods: { crit: 4, leech: .8 } },
  { name: 'Horned Casque', slot: 'helm', weight: 'plate', like: 'Slit Helm', mods: { armour: 10, dmgPct: 4 } },
  { name: 'Veiled Circlet', slot: 'helm', weight: 'cloth', like: 'Wick Hood', mods: { armour: 3, elePct: 6, focus: 8 } },
  { name: 'Undertaker Coat', slot: 'body', weight: 'mail', like: 'Drover Mail', mods: { armour: 13, luck: 6 } },
  { name: 'Ember Mantle', slot: 'body', weight: 'cloth', like: 'Lampcoat', mods: { armour: 6, elePct: 7 } },
  { name: 'Bear Paws', slot: 'hands', weight: 'plate', like: 'Anvil Mitts', mods: { armour: 6, hp: 10 } },
  { name: 'Silk Fingers', slot: 'hands', weight: 'cloth', like: 'Dealer Gloves', mods: { armour: 1, cdr: 4 } },
  { name: 'Cleated Greaves', slot: 'boots', weight: 'plate', like: 'Gate Sabatons', mods: { armour: 8, regen: .6 } },
  { name: 'Moth Slippers', slot: 'boots', weight: 'cloth', like: 'Soft Soles', mods: { armour: 1, speed: 8 } },
  { name: 'Weeping Band', slot: 'ring', like: 'Tin Promise', mods: { regen: 1.2 } },
  { name: 'Tooth Ring', slot: 'ring', like: 'Cut Signet', mods: { leech: 1 } },
  { name: 'Hourglass Loop', slot: 'ring', like: 'Lucky Loop', mods: { cdr: 4 } },
  { name: 'Frozen Tear', slot: 'charm', like: 'Wick Stub', mods: { cdr: 5, focus: 8 } },
  { name: 'Wolf Whistle', slot: 'charm', like: 'Tooth on String', mods: { speed: 5, dmgPct: 4 } },
  { name: 'Coffin Nail', slot: 'charm', like: 'Bent Penny', mods: { critMult: 14 } },
  // Weapons with a trick of their own. Anyone trained can find one at any rarity
  { name: 'Thunderhead', slot: 'weapon', power: 11.5, like: 'Bell Mace', element: 'storm', bite: 'chain', mods: { dmgPct: 5, area: 4 }, knack: { name: 'Ground Current', kind: 'quake', element: 'storm', power: 2, cd: 16, cost: 16, range: 7, count: 6, radius: .8, stun: .5, text: 'Hit the floor and lightning runs out of it in six directions.' } },
  { name: 'Pit Maul', slot: 'weapon', power: 12, like: 'Bell Mace', element: 'fire', bite: 'burn', mods: { dmgPct: 4, hp: 8 }, knack: { name: 'Stoke', kind: 'sky', element: 'fire', power: 3.4, cd: 18, cost: 18, range: 5, radius: 2.4, delay: .7, stun: .5, sky: 'gout', after: { style: 'crater', life: 4, power: .3, heal: 0 }, text: 'The ground where you aim erupts, and stays alight.' } },
  { name: 'Glacier Maul', slot: 'weapon', power: 11.5, like: 'Bell Mace', element: 'frost', bite: 'chill', mods: { armour: 10 }, knack: { name: 'Cold Snap', kind: 'quake', element: 'frost', power: 1.9, cd: 16, cost: 16, range: 6, count: 3, arc: 1, radius: 1.1, stun: 1.4, text: 'Three walls of ice race forward and freeze what they hit.' } },
  { name: 'Stormbrand', slot: 'weapon', power: 10.5, like: 'Broadsword', reach: .4, element: 'storm', bite: 'chain', mods: { crit: 3, elePct: 5 }, knack: { name: 'Live Wire', kind: 'wave', element: 'storm', power: 3, cd: 12, cost: 14, range: 11, radius: .8, stun: .6, push: .2, text: 'Drive the blade into the floor and send the current down a long straight line.' } },
  { name: 'Emberbrand', slot: 'weapon', power: 10.5, like: 'Broadsword', reach: .4, element: 'fire', bite: 'burn', mods: { elePct: 9 }, knack: { name: 'Red Arc', kind: 'shot', element: 'fire', power: 1.4, cd: 12, cost: 14, range: 7, count: 5, returns: true, text: 'Five arcs of flame fly out and come back.' } },
  { name: 'Tidebrand', slot: 'weapon', power: 10.5, like: 'Broadsword', reach: .4, element: 'frost', bite: 'chill', mods: { hp: 10, armour: 5 }, knack: { name: 'Undertow', kind: 'zone', element: 'frost', power: 0.5, cd: 15, cost: 16, range: 5, radius: 3, dur: 4, slow: true, pull: 2.4, text: 'Cold water swirls up where you aim, dragging them under and slowing them.' } },
  { name: 'Nightneedle', slot: 'weapon', power: 9.5, like: 'Long Edge', element: 'void', bite: 'bleed', mods: { crit: 5, critMult: 8 }, knack: { name: 'Five Doors', kind: 'blitz', element: 'void', power: 1, cd: 16, cost: 16, range: 6, count: 5, finale: { sky: 'cuts', power: 2, r: 2.2, stun: .4 }, text: 'Step through five of them, one after another.' } },
  { name: 'Winter Foil', slot: 'weapon', power: 9.5, like: 'Long Edge', element: 'frost', bite: 'chill', mods: { crit: 4, speed: 3 }, knack: { name: 'Needle Rain', kind: 'sky', element: 'frost', power: 4, cd: 14, cost: 14, range: 6, radius: 2.6, delay: .6, sky: 'cuts', stun: .8, text: 'A flurry of frozen cuts where you aim.' } },
  { name: 'Butcher Bird', slot: 'weapon', power: 12.5, like: 'Splitting Axe', bite: 'bleed', mods: { dmgPct: 7 }, knack: { name: 'It Comes Back', kind: 'shot', element: 'phys', power: 2.2, cd: 11, cost: 12, range: 7, count: 1, returns: true, hex: { power: .4, secs: 4 }, text: 'Throw the axe. It opens everything on the way out, and again on the way home.' } },
  { name: 'Kilncleaver', slot: 'weapon', power: 12, like: 'Splitting Axe', element: 'fire', bite: 'burn', mods: { dmgPct: 4, area: 4 }, knack: { name: 'Jump the Fire', kind: 'leap', element: 'fire', power: 2.2, cd: 14, cost: 16, range: 5, radius: 2, stun: .5, count: 4, text: 'Leap to where you aim and land in flame.' } },
  { name: 'Hot Money', slot: 'weapon', power: 8.5, like: 'Weighted Purse', element: 'fire', bite: 'burn', mods: { luck: 10 }, knack: { name: 'Burning a Hole', kind: 'sky', element: 'fire', power: 2, cd: 15, cost: 16, range: 7, radius: 2.8, delay: 1.3, sky: 'coin', stun: .4, rain: { n: 9, power: .7, r: 1 }, text: 'Nine red-hot coins fall on them, then one very large one.' } },
  { name: 'Storm Chips', slot: 'weapon', power: 8, like: 'Loaded Dice', element: 'storm', bite: 'chain', mods: { luck: 8, crit: 4 }, knack: { name: 'All In', kind: 'shot', element: 'storm', power: 1.1, cd: 12, cost: 14, range: 7, count: 3, bounce: 8, text: 'Three chips that leap from enemy to enemy to enemy.' } },
  { name: 'Grave Goods', slot: 'weapon', power: 8.5, like: 'Weighted Purse', element: 'void', bite: 'bleed', mods: { luck: 12, hp: 8 }, knack: { name: 'Paid Mourners', kind: 'raise', element: 'void', power: 0.6, cd: 20, cost: 18, range: 4, count: 3, dur: 14, thrall: 'bones', text: 'Pay three of the dead to stand up and earn it.' } },
  { name: 'Gravecaller', slot: 'weapon', power: 9, like: 'Crooked Staff', element: 'void', bite: 'bleed', mods: { elePct: 5, focus: 12 }, knack: { name: 'Rise and Shine', kind: 'raise', element: 'phys', power: 0.65, cd: 18, cost: 20, range: 6, count: 4, dur: 18, thrall: 'bones', text: 'Four skeletons climb out of the floor and fight for you.' } },
  { name: 'Moth Crook', slot: 'weapon', power: 9, like: 'Crooked Staff', bite: 'bleed', mods: { area: 6, regen: .8 }, knack: { name: 'Moth Cloud', kind: 'raise', element: 'void', power: 0.2, cd: 16, cost: 18, range: 3, count: 8, dur: 12, thrall: 'moth', text: 'Eight pale moths follow you and settle on whoever is nearest.' } },
  { name: 'Frostfern Wand', slot: 'weapon', power: 8.5, like: 'Hazel Switch', element: 'frost', bite: 'chill', mods: { elePct: 8, cdr: 3 }, knack: { name: 'Hard Frost', kind: 'zone', element: 'frost', power: 0.45, cd: 16, cost: 18, range: 6, radius: 3.4, dur: 2.5, rate: .4, hold: true, style: 'clock', text: 'Everything in the circle stops where it stands. Bosses and the Overdue are only slowed.' } },
  { name: 'Marrow Knife', slot: 'weapon', power: 9.5, like: 'Letting Knife', bite: 'bleed', mods: { leech: 1.5, hp: 8 }, knack: { name: 'Bone Relations', kind: 'raise', element: 'phys', power: 0.75, cd: 18, cost: 10, range: 4, count: 3, dur: 16, thrall: 'blood', text: 'Three shapes of blood and bone get up beside you.' } },
  { name: 'Leechglass', slot: 'weapon', power: 9.5, like: 'Letting Knife', element: 'void', bite: 'bleed', mods: { leech: 2 }, knack: { name: 'Long Drink', kind: 'siphon', element: 'void', power: 3.2, cd: 14, cost: 8, range: 6, leech: 8, barrier: .05, text: 'Take a mouthful from every enemy near you at once.' } },
  { name: 'Sunspear', slot: 'weapon', power: 9.5, like: 'Lamp Rod', element: 'radiant', bite: 'burn', mods: { elePct: 9, armour: 5 }, knack: { name: 'Six Spears', kind: 'spears', element: 'radiant', power: 1.2, cd: 16, cost: 20, range: 9, count: 6, radius: 1.1, delay: .4, finale: { sky: 'spear', power: 2.6, r: 2.2, stun: .8 }, text: 'Six spears of light fall on them, then a seventh.' } },
  { name: 'Psalm Bell', slot: 'weapon', power: 9.5, like: 'Brass Censer', element: 'radiant', bite: 'stagger', mods: { regen: 1, focus: 8 }, knack: { name: 'Second Verse', kind: 'nova', element: 'radiant', power: 3.2, cd: 14, cost: 18, range: 5, heal: .14, stun: .9, text: 'One clear note. Friends are healed, everyone else is stunned.' } },
  { name: 'Wake Candle', slot: 'weapon', power: 9, like: 'Lamp Rod', element: 'radiant', bite: 'burn', mods: { focusRegen: 1.2, elePct: 6 }, knack: { name: 'Somebody Sat Up', kind: 'raise', element: 'radiant', power: 0.7, cd: 18, cost: 20, range: 4, count: 2, dur: 18, thrall: 'lamp', text: 'Two lamp-bearers come and stand with you.' } },
  { name: 'Cloudstep Pole', slot: 'weapon', power: 9, like: 'Storm Staff', reach: 1.5, element: 'storm', bite: 'chain', mods: { speed: 4, crit: 3 }, knack: { name: 'Eight Clouds', kind: 'blitz', element: 'storm', power: 0.8, cd: 15, cost: 16, range: 7, count: 8, text: 'Eight strikes, eight places.' } },
  { name: 'Riverstone Wraps', slot: 'weapon', power: 9.5, like: 'Knotted Wraps', element: 'frost', bite: 'chill', mods: { hp: 10, cdr: 3 }, knack: { name: 'River Palm', kind: 'wave', element: 'frost', power: 2.6, cd: 12, cost: 14, range: 8, radius: 1.3, stun: 1, push: 1.4, text: 'A slow heavy push of cold water that carries them off.' } },
  { name: 'Ashen Wraps', slot: 'weapon', power: 9.5, like: 'Knotted Wraps', element: 'fire', bite: 'burn', mods: { dmgPct: 6, crit: 2 }, knack: { name: 'Hand of Ash', kind: 'sky', element: 'fire', power: 3, cd: 14, cost: 16, range: 5, radius: 2.4, delay: .5, stun: .8, sky: 'palm', after: { style: 'crater', life: 3, power: .25, heal: 0 }, text: 'A burning palm comes down where you aim.' } },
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

export type NpcAction = 'guild' | 'smith' | 'bounty' | 'vault' | 'respec' | 'brew' | 'shop' | 'bank'
export interface NpcDef { id: string; name: string; role: string; lines: string[]; actions: NpcAction[]; look: number }
export const NPCS: NpcDef[] = [
  { id: 'odile', name: 'Odile Marrow', role: 'Guild registrar', look: 0, actions: ['guild', 'bounty'],
    lines: ['Name, trade, next of kin. The third one is not a formality.', 'Three guilds share this hall and one kettle. Guess which causes the fights.', 'If something down there looks too big for its floor, it is Overdue. Do not be brave about it.'] },
  { id: 'brannoch', name: 'Brannoch Vane', role: 'Smith', look: 1, actions: ['smith'],
    lines: ['Bring me what the dark did not want. I will make it want you less.', 'Plate slows you. So does dying.', 'I made a sword for someone Overdue once. Before, I mean. When they were a person.'] },
  { id: 'pim', name: 'Pim', role: 'Vault keeper, aged nine and a half', look: 2, actions: ['vault'],
    lines: ['I never lose anything. Ask me where your left glove was in spring.', 'Whatever you carry home goes in the vault. Whatever you carry down is a bet.', 'The Tallykeeper sent me a letter. It was just my height.'] },
  { id: 'sister', name: 'Sister Halfway', role: 'Unpicker of fates', look: 3, actions: ['respec', 'brew'],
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
    plea: 'You could say it is yours. Then I could go. It only hurts a bit, I think.', cost: 'You lose 20% of your life until you are back in the city.', reward: 'Three points for the skill tree, at once.',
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
    plea: 'My debt does not vanish. Somebody has to sign for it. I am asking. I hate that I am asking.', cost: 'You take on his debt: your next two points for the skill tree go to paying it.', reward: 'Five points for the skill tree, at once.',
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
