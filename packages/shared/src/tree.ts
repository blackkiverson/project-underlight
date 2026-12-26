// The passive web: eight themed arms, joined by an inner and an outer ring.
import type { Mods, StatKey } from './content.ts'

export type KeystoneId = 'immovable' | 'coldfire' | 'glass' | 'longwick' | 'bloodprice' | 'kindled' | 'coinflip' | 'overdraft'
  | 'avalanche' | 'echo' | 'executioner' | 'crowdfed' | 'secondwind' | 'pyre' | 'longarm' | 'usury'
export interface TreeNode {
  id: string; x: number; y: number; kind: 'small' | 'notable' | 'keystone'
  name: string; mods: Mods; key?: KeystoneId; text?: string; arm: number; links: string[]
}
export const TREE: Record<string, TreeNode> = {}

interface Arm { theme: string; small: [StatKey, number][]; notable: [string, Mods]; notable2: [string, Mods]; key: [KeystoneId, string, string, Mods] }
const ARMS: Arm[] = [
  { theme: 'Iron', small: [['armour', 6], ['hp', 10]], notable: ['Load-Bearing', { armourPct: 18, hp: 15 }], notable2: ['Barbed Plate', { thorns: 20, armour: 14 }],
    key: ['immovable', 'Immovable', 'Armour is doubled. You can no longer dodge.', {}] },
  { theme: 'Winter', small: [['elePct', 6], ['focus', 8]], notable: ['Slow Weather', { elePct: 16, area: 8 }], notable2: ['Clear Head', { focus: 25, focusRegen: 2 }],
    key: ['coldfire', 'Still Water', 'You can never land a critical hit. 50% more elemental damage.', {}] },
  { theme: 'Edge', small: [['crit', 2], ['dmgPct', 5]], notable: ['Exact Change', { crit: 6, critMult: 20 }], notable2: ['Between Heartbeats', { speed: 6, crit: 4 }],
    key: ['glass', 'Glass Oath', '60% more damage. Your life is halved.', {}] },
  { theme: 'Haste', small: [['speed', 2], ['cdr', 3]], notable: ['Downhill', { speed: 8, cdr: 5 }], notable2: ['Second Wind', { cdr: 10, regen: 1 }],
    key: ['longwick', 'Long Wick', 'Focus is doubled. Life no longer regenerates.', {}] },
  { theme: 'Blood', small: [['dmgPct', 5], ['leech', .5]], notable: ['Full Veins', { leech: 2, dmgPct: 8 }], notable2: ['Thick Skull', { hpPct: 10, hp: 10 }],
    key: ['bloodprice', 'Blood Price', 'Skills cost life instead of focus. 25% more damage.', {}] },
  { theme: 'Ember', small: [['elePct', 6], ['area', 3]], notable: ['Wildfire', { area: 14, elePct: 10 }], notable2: ['Banked Coals', { elePct: 14, regen: 1 }],
    key: ['kindled', 'Kindled', 'All of your damage becomes fire, and 20% more of it.', {}] },
  { theme: 'Odds', small: [['luck', 6], ['crit', 1.5]], notable: ['Found Money', { luck: 20 }], notable2: ['Lucky Scar', { luck: 10, hp: 20 }],
    key: ['coinflip', 'Double or Nothing', 'Every hit deals either 40% or 200% damage.', {}] },
  { theme: 'Debt', small: [['hp', 9], ['luck', 5]], notable: ['Good Credit', { luck: 12, hpPct: 6 }], notable2: ['Creditor', { dmgPct: 12, thorns: 10 }],
    key: ['overdraft', 'Overdraft', '+40 luck. Overdue enemies appear three times as often.', { luck: 40 }] },
]

const link = (a: string, b: string) => { TREE[a]!.links.push(b); TREE[b]!.links.push(a) }
ARMS.forEach((arm, i) => {
  const ang = (i / 8) * Math.PI * 2 - Math.PI / 2
  const dx = Math.cos(ang), dy = Math.sin(ang)
  const add = (n: string, r: number, off: number, extra: Partial<TreeNode> = {}) => {
    const s = arm.small[(Object.keys(TREE).length) % 2]!
    const id = `a${i}-${n}`
    TREE[id] = { id, x: Math.round(dx * r - dy * off), y: Math.round(dy * r + dx * off), kind: 'small', name: arm.theme, mods: { [s[0]]: s[1] }, arm: i, links: [], ...extra }
    return id
  }
  const start = add('0', 90, 0), p1 = add('1', 150, -14), p2 = add('2', 205, 8)
  link(start, p1); link(p1, p2)
  // left wheel
  const l1 = add('l1', 250, -42), l2 = add('l2', 300, -62), l3 = add('l3', 345, -40)
  const n1 = add('n1', 298, -22, { kind: 'notable', name: arm.notable[0], mods: arm.notable[1] })
  link(p2, l1); link(l1, l2); link(l2, l3); link(l3, n1)
  // right wheel
  const r1 = add('r1', 252, 40), r2 = add('r2', 300, 66), r3 = add('r3', 348, 46)
  const n2 = add('n2', 304, 26, { kind: 'notable', name: arm.notable2[0], mods: arm.notable2[1] })
  link(p2, r1); link(r1, r2); link(r2, r3); link(r3, n2)
  const k = add('k', 420, 0, { kind: 'keystone', name: arm.key[1], key: arm.key[0], text: arm.key[2], mods: arm.key[3] })
  link(l3, k); link(r3, k)
})
for (let i = 0; i < 8; i++) {
  const j = (i + 1) % 8
  link(`a${i}-0`, `a${j}-0`)
  link(`a${i}-r2`, `a${j}-l2`)
}

// ---- the outer web: past the first keystones, five clusters to an arm, three more on every border, and a rim that joins them all
const SMALL: Record<StatKey, number> = { hp: 8, hpPct: 2, focus: 6, focusRegen: .5, dmgPct: 4, elePct: 5, armour: 6, armourPct: 5, crit: 1.5, critMult: 6, luck: 5, speed: 1.5, cdr: 2, regen: .5, leech: .4, area: 3, thorns: 5 }
type N = [string, Mods]
const OUTER: { clusters: N[]; key: [KeystoneId, string, string, Mods] }[] = [
  { clusters: [['Keystone Shoulders', { armourPct: 14, hpPct: 5 }], ['Nailed Down', { armour: 30, thorns: 15 }], ['Slow to Anger', { hpPct: 10, dmgPct: 8 }], ['Shut the Gate', { armourPct: 20, regen: 2 }], ['Weight of Bells', { area: 12, dmgPct: 14 }]], key: ['avalanche', 'Avalanche', '1% more damage for every 15 armour, up to 60%. You move 15% slower.', { speed: -15 }] },
  { clusters: [['First Frost', { elePct: 18, crit: 3 }], ['Deep Well', { focus: 30, focusRegen: 2 }], ['Long Winter', { elePct: 14, area: 10 }], ['Glass Patience', { cdr: 8, elePct: 12 }], ['White Noise', { focusRegen: 3, hp: 25 }]], key: ['echo', 'Echo', 'Skills on Q, E and R have a 25% chance to be ready again at once.', {}] },
  { clusters: [['Hairline', { crit: 5, critMult: 15 }], ['Quiet Hands', { dmgPct: 12, crit: 3 }], ['Red Margin', { critMult: 35 }], ['Second Look', { crit: 6, speed: 3 }], ['No Witnesses', { dmgPct: 16, critMult: 15 }]], key: ['executioner', 'Final Notice', 'Anything but a boss dies at once below 15% life.', {}] },
  { clusters: [['Loose Laces', { speed: 7, dmgPct: 6 }], ['Early Start', { cdr: 9, speed: 3 }], ['Never There', { speed: 6, hp: 25 }], ['Quick Study', { cdr: 10, focusRegen: 1 }], ['Running Tab', { speed: 5, luck: 14 }]], key: ['secondwind', 'Not Yet', 'Once on every floor, a blow that would kill you leaves you with 35% life instead.', {}] },
  { clusters: [['Open Handed', { leech: 1.5, dmgPct: 8 }], ['Scar Tissue', { hpPct: 9, armour: 12 }], ['Hot Blood', { dmgPct: 16 }], ['Red Harvest', { leech: 2, hp: 25 }], ['Big Heart', { hpPct: 14 }]], key: ['crowdfed', 'Crowd-Fed', '6% more damage for each enemy within reach, up to 60%.', {}] },
  { clusters: [['Kindling', { elePct: 16, dmgPct: 5 }], ['Spreading', { area: 16 }], ['Chimney Draw', { elePct: 14, cdr: 5 }], ['Ash and After', { regen: 2, elePct: 12 }], ['White Heat', { elePct: 24 }]], key: ['pyre', 'Pyre', 'Enemies you kill burst into flame, hurting everything around them.', {}] },
  { clusters: [['Nice Round Number', { luck: 18, dmgPct: 6 }], ['Marked Deck', { crit: 5, luck: 10 }], ['House Money', { luck: 24 }], ['Hot Streak', { critMult: 25, luck: 8 }], ['Four Leaves', { luck: 14, hpPct: 6 }]], key: ['longarm', 'Long Arm', 'Your attacks cover 45% more area and deal 15% less damage.', { area: 45 }] },
  { clusters: [['Fine Print', { thorns: 25, luck: 8 }], ['Compound', { hpPct: 7, dmgPct: 7 }], ['Cold Call', { dmgPct: 14, speed: 3 }], ['Collateral', { armour: 25, hp: 30 }], ['Good Standing', { luck: 12, regen: 2 }]], key: ['usury', 'Usury', 'Take 20% more damage. Enemies leave twice as much gold and more equipment.', {}] },
]
const BORDER: N[][] = [
  [['Cold Iron', { armourPct: 12, elePct: 10 }], ['Snowed In', { armour: 20, focus: 20 }], ['Breakwater', { hp: 35, elePct: 10 }]], [['Icicle', { crit: 5, elePct: 10 }], ['Black Ice', { elePct: 12, critMult: 15 }], ['Still Point', { crit: 4, focusRegen: 1.5 }]],
  [['Flicker', { speed: 5, crit: 4 }], ['Follow Through', { dmgPct: 10, cdr: 6 }], ['Out by Dawn', { speed: 6, critMult: 14 }]], [['Pulse', { cdr: 6, leech: 1 }], ['Racing Heart', { speed: 5, dmgPct: 9 }], ['Long Stride', { speed: 5, hpPct: 5 }]],
  [['Cauterise', { leech: 1, elePct: 12 }], ['Slow Burn', { hpPct: 6, area: 8 }], ['Fever', { dmgPct: 9, elePct: 9 }]], [['Spark Gap', { elePct: 12, luck: 10 }], ['Lit Fuse', { area: 9, crit: 4 }], ['Struck Match', { elePct: 11, crit: 4 }]],
  [['Side Bet', { luck: 14, thorns: 12 }], ['Skimming', { luck: 12, dmgPct: 9 }], ['Settled Up', { luck: 10, hp: 30 }]], [['Bad Debt', { thorns: 18, armour: 18 }], ['Liability', { hpPct: 7, armourPct: 9 }], ['In Arrears', { dmgPct: 10, armour: 18 }]],
]
for (let i = 0; i < 8; i++) {
  const j = (i + 1) % 8, node = (id: string, turn: number, r: number, off: number, extra: Partial<TreeNode>) => { const a = ((i + turn) / 8) * Math.PI * 2 - Math.PI / 2; TREE[id] = { id, x: Math.round(Math.cos(a) * r - Math.sin(a) * off), y: Math.round(Math.sin(a) * r + Math.cos(a) * off), kind: 'small', name: ARMS[i]!.theme, mods: {}, arm: i, links: [], ...extra }; return id }
  const step = (k: number): Mods => { const [s, v] = ARMS[i]!.small[k % 2]!; return { [s]: v } }
  /** Six small nodes round one that matters. You go in one side; the prize hangs off the other. */
  const cluster = (id: string, turn: number, r: number, off: number, [name, m]: N, from: string) => {
    const stats = Object.keys(m) as StatKey[], a = TREE[from]!, ang = ((i + turn) / 8) * Math.PI * 2 - Math.PI / 2, cx = Math.cos(ang) * r - Math.sin(ang) * off, cy = Math.sin(ang) * r + Math.cos(ang) * off, face = Math.atan2(a.y - cy, a.x - cx)
    const ring = Array.from({ length: 6 }, (_, k) => { const b = face + k / 6 * Math.PI * 2, s = stats[k % stats.length]!; TREE[`${id}${k}`] = { id: `${id}${k}`, x: Math.round(cx + Math.cos(b) * 46), y: Math.round(cy + Math.sin(b) * 46), kind: 'small', name, mods: { [s]: SMALL[s] }, arm: i, links: [] }; return `${id}${k}` })
    TREE[id] = { id, x: Math.round(cx), y: Math.round(cy), kind: 'notable', name, mods: m, arm: i, links: [] }
    link(from, ring[0]!); ring.forEach((n, k) => link(n, ring[(k + 1) % 6]!)); link(ring[3]!, id)
  }
  const A = `b${i}-`, o = OUTER[i]!
  node(A + 'u1', 0, 400, -74, { mods: step(0) }); node(A + 'u2', 0, 475, -56, { mods: step(1) }); node(A + 'v1', 0, 400, 74, { mods: step(1) }); node(A + 'v2', 0, 475, 56, { mods: step(0) }); node(A + 'h', 0, 540, 0, { mods: step(0) })
  link(`a${i}-l2`, A + 'u1'); link(A + 'u1', A + 'u2'); link(A + 'u2', A + 'h'); link(`a${i}-r2`, A + 'v1'); link(A + 'v1', A + 'v2'); link(A + 'v2', A + 'h')
  for (let k = 1; k < 6; k++) { node(A + 't' + k, 0, 540 + k * 72, k % 2 ? 12 : -12, { mods: step(k) }); link(k > 1 ? A + 't' + (k - 1) : A + 'h', A + 't' + k) }
  cluster(A + 'c0-', 0, 640, -112, o.clusters[0]!, A + 't1'); cluster(A + 'c1-', 0, 640, 112, o.clusters[1]!, A + 't1'); cluster(A + 'c2-', 0, 800, -132, o.clusters[2]!, A + 't3'); cluster(A + 'c3-', 0, 800, 132, o.clusters[3]!, A + 't3'); cluster(A + 'c4-', 0, 1000, -96, o.clusters[4]!, A + 't5')
  node(A + 'K', 0, 1040, 40, { kind: 'keystone', name: o.key[1], key: o.key[0], text: o.key[2], mods: o.key[3] }); link(A + 't5', A + 'K')
}
for (let i = 0; i < 8; i++) {
  const j = (i + 1) % 8, C = `c${i}-`, at = (id: string, turn: number, r: number, off = 0, m: Mods = {}) => { const a = ((i + turn) / 8) * Math.PI * 2 - Math.PI / 2; TREE[id] = { id, x: Math.round(Math.cos(a) * r - Math.sin(a) * off), y: Math.round(Math.sin(a) * r + Math.cos(a) * off), kind: 'small', name: 'Borderland', mods: m, arm: i, links: [] }; return id }
  const sm = (arm: number, k: number): Mods => { const [s, v] = ARMS[arm]!.small[k % 2]!; return { [s]: v } }
  at(C + '1', .5, 400, 0, sm(i, 0)); at(C + '2', .5, 480, 0, sm(j, 0)); link(`a${i}-r2`, C + '1'); link(`a${j}-l2`, C + '1'); link(C + '1', C + '2'); at(C + '3', .5, 690, 0, sm(i, 1)); 
  const spots: [number, number, string][] = [[585, 0, C + '2'], [800, -78, C + '3'], [800, 78, C + '3']]
  spots.forEach(([r, off, from], n) => {
    const [name, m] = BORDER[i]![n]!, stats = Object.keys(m) as StatKey[], a = ((i + .5) / 8) * Math.PI * 2 - Math.PI / 2, cx = Math.cos(a) * r - Math.sin(a) * off, cy = Math.sin(a) * r + Math.cos(a) * off, face = Math.atan2(TREE[from]!.y - cy, TREE[from]!.x - cx), id = C + 'n' + n
    for (let k = 0; k < 6; k++) { const b = face + k / 6 * Math.PI * 2, s = stats[k % stats.length]!; TREE[`${id}${k}`] = { id: `${id}${k}`, x: Math.round(cx + Math.cos(b) * 46), y: Math.round(cy + Math.sin(b) * 46), kind: 'small', name, mods: { [s]: SMALL[s] }, arm: n === 2 ? j : i, links: [] } }
    TREE[id] = { id, x: Math.round(cx), y: Math.round(cy), kind: 'notable', name, mods: m, arm: n === 2 ? j : i, links: [] }
    link(from, id + '0'); for (let k = 0; k < 6; k++) link(id + k, id + (k + 1) % 6); link(id + '3', id); if (n === 0) link(id + '3', C + '3')
  })
  // the rim
  let last = `b${i}-t5`; for (let k = 1; k <= 5; k++) { const id = at(C + 'r' + k, k / 6, 930, 0, sm(k < 3 ? i : j, k)); link(last, id); last = id } link(last, `b${j}-t5`)
}
export const TREE_NODES = Object.values(TREE)

/** Lamps: a ring of six round something that matters. Own all seven and the lamp comes on, and what is in the middle counts half as much again. */
export const LAMPS: { id: string; ring: string[] }[] = TREE_NODES.filter(n => n.kind === 'notable' && TREE[n.id + '0'] && TREE[n.id + '5']).map(n => ({ id: n.id, ring: [0, 1, 2, 3, 4, 5].map(k => n.id + k) }))
export const lampsLit = (nodes: readonly string[]): string[] => { const own = new Set(nodes); return LAMPS.filter(l => own.has(l.id) && l.ring.every(k => own.has(k))).map(l => l.id) }
