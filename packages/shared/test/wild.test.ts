import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bankHaul, canCraft, canUse, cleanCarried, cleanProfile, CLASSES, craft, craftable, craftCost, CITY_GATE, die, flow, makeCity, makePlayer, makeWorld, MAT_IDS, MATS, newProfile, noInput, outAt, reachable, ROSTER, SLOTS, step, STONES, stoneStat, upgrade, WILD, WILD_BOSS } from '../src/index.ts'
import type { ClassId, Profile, World } from '../src/index.ts'

const wild = (seed: number, deepest = 1, cls: ClassId = 'bulwark') => { const p = newProfile(cls, 'T'); p.deepest = deepest; return makeWorld(Math.max(4, deepest), seed, [makePlayer('a', p)], true) }
const run = (w: World, secs: number, inp = noInput()) => { for (let t = 0; t < secs * 60; t++) step(w, { a: inp }, 1 / 60) }
const beside = (w: World, k = 0) => { const o = w.lodes[k]!, pl = w.players.a!; w.enemies = []; pl.x = o.x; pl.y = o.y + 1.1; return o }

test('open country can be walked from the gate to everything worth reaching', () => {
  for (let s = 1; s <= 150; s++) {
    const w = wild(s * 7919), m = w.map, d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), at = (x: number, y: number) => d[Math.floor(y) * m.w + Math.floor(x)]!
    assert.ok(at(m.cell[0], m.cell[1]) > 60, `stones ${s}`); assert.ok(at(m.exit[0], m.exit[1]) >= 0, `gate ${s}`)
    for (const e of w.enemies) assert.ok(at(e.x, e.y) >= 0, `creature ${s}`)
    for (const o of w.lodes) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(o.x + a!, o.y + b!) >= 0), `lode ${s}`)
    assert.ok(w.lodes.length > 24, `lodes ${w.lodes.length}`); assert.ok(m.packs.length > 9, `packs ${m.packs.length}`); assert.ok(w.enemies.every(e => Math.hypot(e.x - m.start[0], e.y - m.start[1]) > 6), `start ${s}`)
  }
})
test('it is worse further out, and its creatures live nowhere else', () => {
  const w = wild(4, 16), near = w.enemies.filter(e => outAt(e.x) < .25 && !e.minion), far = w.enemies.filter(e => outAt(e.x) > .8 && e.kind !== WILD_BOSS), avg = (xs: typeof near) => xs.reduce((n, e) => n + e.level, 0) / xs.length
  assert.ok(avg(far) > avg(near) + 12); assert.ok([...WILD, WILD_BOSS].every(k => !ROSTER.flat().includes(k))); assert.ok(w.enemies.every(e => [...WILD, WILD_BOSS].includes(e.kind)))
})
test('digging takes time, fills the sack and empties the seam', () => {
  const w = wild(9), pl = w.players.a!, o = beside(w), n = o.left; assert.equal(reachable(w, pl)?.kind, 'lode')
  const go = noInput(); go.interact = true; run(w, 1 / 60, go); run(w, .3); assert.equal(Object.keys(pl.sack).length, 0); run(w, n * MATS[o.kind].dig + .5)
  assert.ok(pl.sack[o.kind]! >= (o.kind === 'relic' ? n : n)); assert.equal(o.left, 0); assert.equal(pl.dig, null); assert.notEqual(reachable(w, pl)?.kind, 'lode')
})
test('moving stops the digging', () => {
  const w = wild(9), pl = w.players.a!; beside(w); const go = noInput(); go.interact = true; run(w, 1 / 60, go); assert.ok(pl.dig); const walk = noInput(); walk.my = 1; run(w, .1, walk); assert.equal(pl.dig, null)
})
test('what you gather is safe only once you are home', () => {
  const w = wild(3), pl = w.players.a!; pl.sack = { iron: 5 }; pl.x = w.map.exit[0]; pl.y = w.map.exit[1]; w.enemies = []
  const go = noInput(); go.interact = true; run(w, 1 / 60, go); const e = w.events.find(q => q.t === 'home'); assert.ok(e && e.t === 'home' && e.walked && e.mats === 5); assert.equal(pl.p.mats.iron, 5); assert.deepEqual(pl.sack, {})
  pl.sack = { dusk: 4 }; pl.p.floor = 9; const worn = { ...pl.p.gear }; die(w, pl, 'Peatman', false); assert.deepEqual(pl.sack, {}); assert.equal(pl.p.mats.dusk, undefined); assert.deepEqual(pl.p.gear, worn); assert.equal(pl.p.floor, 9); assert.equal(bankHaul(pl).mats, 0)
})
test('every class can make something for every slot, and stones do what they say', () => {
  for (const cls of Object.keys(CLASSES) as ClassId[]) {
    const p = newProfile(cls, 'T'); p.deepest = 8; const all = craftable(p), rng = { s: 5 }
    for (const slot of SLOTS.filter(s => s !== 'ring2')) { const b = all.find(q => q.slot === slot); assert.ok(b, `${cls} ${slot}`)
      for (const s of STONES) { p.stash = []; for (const k of MAT_IDS) p.mats[k] = 50; const cost = craftCost(b, s, true), it = craft(p, rng, b.name, s, true)!; assert.ok(it && canUse(cls, it) && it.rarity >= 2); assert.ok((it.mods[stoneStat(slot, s)] ?? 0) > (b.mods[stoneStat(slot, s)] ?? 0), `${b.name} ${s}`); for (const k of MAT_IDS) assert.equal(p.mats[k], 50 - (cost[k] ?? 0)) } }
  }
})
test('nothing is made without the materials, the training or the room', () => {
  const p = newProfile('bulwark', 'T'), r = { s: 1 }; assert.equal(craft(p, r, 'Bell Mace', null, false), null); for (const k of MAT_IDS) p.mats[k] = 99
  assert.equal(craft(p, r, 'Weighted Purse', null, false), null); assert.equal(craft(p, r, 'No Such Thing', null, false), null); assert.ok(craft(p, r, 'Bell Mace', null, false))
  while (p.stash.length < 60) p.stash.push({ ...p.stash[0]! }); assert.equal(canCraft(p, craftCost(craftable(p)[0]!, null, false)), false); assert.equal(craft(p, r, 'Bell Mace', null, false), null); assert.equal(p.mats.iron, 91)
})
test('older characters and copied ones keep their materials straight', () => {
  const old = newProfile('duellist', 'T') as Partial<Profile>; delete old.mats; assert.deepEqual(upgrade(old as Profile).mats, {})
  const p = newProfile('duellist', 'T'); p.mats = { iron: 7, junk: 4, wood: -3 } as Profile['mats']; assert.deepEqual(cleanProfile(p)!.mats, { iron: 7 }); assert.deepEqual(cleanCarried({ depth: 0, pack: [], sack: { glass: 2 } }, 3, 20)!.sack, { glass: 2 })
})
test('the gate out of the city can be walked to', () => { const m = makeCity(), d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999); assert.ok(d[Math.floor(CITY_GATE[1]) * m.w + Math.floor(CITY_GATE[0])]! > 0) })
