import assert from 'node:assert/strict'
import test from 'node:test'
import { challenge, cleanAct, craftCost, BASES, ENEMIES, makePlayer, makeWorld, newProfile, noInput, packInput } from '@underlight/shared'
import type { Down, Snapshot } from '@underlight/shared'
import { Room, WILD_SEATS } from '../src/room.ts'

const open = (depth = 8) => new Room('T', depth, () => .4, true)
const join = (r: Room, name: string, cls: Parameters<typeof newProfile>[0] = 'ravager') => { const got: Down[] = [], s = r.join(newProfile(cls, name), name, m => got.push(JSON.parse(JSON.stringify(m)) as Down))!; let n = 1; return { s, got, send: (i = {}) => r.input(s, 0, n++, [packInput({ ...noInput(), ...i })]) } }
type One = ReturnType<typeof join>
const run = (r: Room, n: number, who: One[], i = {}) => { for (let k = 0; k < n; k++) { for (const a of who) a.send(k === 5 ? i : {}); r.step() } }
const snaps = (g: Down[]) => g.filter((m): m is Snapshot => m.k === 's')

test('eight can share the Reach, and a ninth cannot', () => {
  const r = open(); for (let i = 0; i < WILD_SEATS; i++) assert.ok(join(r, `P${i}`).s); assert.equal(r.join(newProfile('bulwark', 'Late'), 'x', null), null)
})
test('two people digging one seam never get more out than it held, and both screens agree', () => {
  const r = open(), a = join(r, 'A'), b = join(r, 'B'); r.world.enemies = []; const o = r.world.lodes[0]!; o.left = 3
  for (const q of [a, b]) { q.s.pl.x = o.x; q.s.pl.y = o.y + 1 }
  let taken = 0; for (let t = 0; t < 1200; t++) { for (const q of [a, b]) q.send({ interact: t % 30 === 5 }); r.step() }
  for (const q of [a, b]) for (const m of snaps(q.got)) for (const e of m.ev ?? []) if (e.t === 'dug' && q === a) taken++
  assert.equal(taken, 3); assert.equal(o.left, 0)
  const had = [a, b].map(q => Object.values(q.s.pl.sack).reduce((n, v) => n + v!, 0)); assert.ok(had[0]! + had[1]! >= 3)
  for (const q of [a, b]) assert.deepEqual(snaps(q.got).flatMap(m => m.lodes ?? []).filter(l => l[0] === o.id).at(-1), [o.id, 0])
  const late = join(r, 'C'); run(r, 6, [late]); assert.deepEqual(snaps(late.got).flatMap(m => m.lodes ?? []).find(l => l[0] === o.id), [o.id, 0], 'someone arriving later is told')
})
test('the cart takes materials at the gate, makes things on the server, and nowhere else', () => {
  const r = open(), a = join(r, 'A'); r.world.enemies = []; const p = a.s.pl, it = BASES.find(b => b.name === 'Splitting Axe')!, cost = craftCost(it, 'wood', false)
  p.sack = { iron: 30, wood: 30 }; const pack = p.pack.length, act = { do: 'craft', id: it.name, stone: 'wood', fine: false }
  p.x = 40; r.act(a.s, act); assert.equal(p.pack.length, pack)
  p.x = r.world.map.exit[0]; p.y = r.world.map.exit[1]; run(r, 20, [a], { interact: true }); assert.deepEqual(p.sack, {}); assert.equal(p.p.mats.iron, 30)
  r.act(a.s, act); assert.equal(p.pack.length, pack + 1); assert.equal(p.p.mats.iron, 30 - cost.iron!); run(r, 6, [a])
  assert.ok(snaps(a.got).some(m => m.ev?.some(e => e.t === 'say' && e.text.includes(p.pack[0]!.name)))); assert.equal(p.p.stash.length, 0)
  p.p.mats = {}; r.act(a.s, act); assert.equal(p.pack.length, pack + 1)
  for (const bad of [{ do: 'craft' }, { do: 'craft', id: 'x', stone: 'relic' }, { do: 'craft', id: 'x', stone: 5 }]) assert.equal(cleanAct(bad), null)
})
test('what was killed or dug out comes back, but never in front of anyone', () => {
  const r = open(), a = join(r, 'A'), w = r.world, camp = w.camps![0]!, o = w.lodes.find(q => Math.hypot(q.x - camp.x, q.y - camp.y) < 20)!, full = w.map.lodes!.find(q => q.id === o.id)!.left
  delete w.sky; w.enemies = []; o.left = 0; a.s.pl.s.maxHp = a.s.pl.hp = 1e9; a.s.pl.x = camp.x; a.s.pl.y = camp.y; const near = () => w.enemies.filter(e => Math.hypot(e.x - camp.x, e.y - camp.y) < 4).length
  run(r, 60 * 250, [a]); assert.equal(near(), 0); assert.equal(o.left, 0)
  a.s.pl.x = camp.x > 46 ? 8 : 80; w.enemies = []; run(r, 121, [a]); assert.ok(near() > 3); assert.equal(o.left, full)
})
test('more people make creatures tougher, but not ones already in sight', () => {
  const r = open(), a = join(r, 'A'), hart = r.world.enemies.find(e => ENEMIES[e.kind].boss)!, one = hart.maxHp, k = r.world.enemies[0]!; a.s.pl.x = k.x; a.s.pl.y = k.y; const seen = k.maxHp
  const hard = hart.dmg, b = join(r, 'B'); assert.ok(Math.abs(hart.maxHp - one * 1.6) < 2); assert.ok(Math.abs(hart.dmg - hard * 1.15) < .01); assert.equal(k.maxHp, seen); r.leave(b.s); run(r, 61, [a]); assert.equal(hart.maxHp, one)
})
test('falling loses the sack only, and you wake at the gate', () => {
  const r = open(), a = join(r, 'A'); r.world.enemies = []; const p = a.s.pl; p.sack = { iron: 4 }; const worn = JSON.stringify(p.p.gear); p.x = 50; p.dead = true; p.sack = {}; r.rise(a.s); assert.equal(p.dead, false); assert.ok(Math.hypot(p.x - r.world.map.start[0], p.y - r.world.map.start[1]) < 3); assert.equal(JSON.stringify(p.p.gear), worn)
  assert.equal(makeWorld(8, 5, [], true).shared, undefined, 'alone, nothing changes')
})
test('a hit is judged by what the player saw, however far away they are, and no further back than allowed', () => {
  const blow = (behind: number, claim = behind) => {
    const r = open(), a = join(r, 'A'), w = r.world; w.enemies = w.enemies.slice(0, 1); const e = w.enemies[0]!; e.stun = 1e9; e.maxHp = e.hp = 1e6; w.camps = []; w.map.solid.fill(0)
    a.s.pl.x = 40; a.s.pl.y = 30; let n = 1; const send = (use = false) => r.input(a.s, 0, n++, [packInput({ ...noInput(), ax: 1, ay: 0, use: [use, false, false, false] })], r.tick - claim)
    // the creature walks past: beside you `behind` ticks ago, far off by now
    for (let t = 0; t < 90; t++) { e.x = t < 60 ? 41.2 : 41.2 + (t - 60) * .4; e.y = 30; send(t === 60 + behind - 4); r.step() }
    return e.hp < 1e6 ? { e, w } : null
  }
  assert.ok(blow(20), 'seen beside you, so it lands'); assert.equal(blow(20, 0), null, 'without the view it would have missed')
  const far = blow(20)!; assert.ok(far.e.x > 45, 'and the creature is not dragged back')
})
test('claiming to see the distant past gets you nowhere', () => {
  const r = open(), a = join(r, 'A'); run(r, 10, [a]); for (const v of [-1e9, 1e9, NaN, 'x', null]) { r.input(a.s, 0, 1000, [packInput(noInput())], v); run(r, 6, [a]); assert.ok(a.s.behind >= 0 && a.s.behind <= 27) }
})
test('the world keeps pace with level and with company, on floors and in the Reach', () => {
  const at = (level: number, depth: number, n = 1, wild = false) => { const ps = Array.from({ length: n }, (_, i) => { const p = newProfile('ravager', 'X'); p.level = level; return makePlayer(`p${i}`, p) }), w = makeWorld(depth, 7, ps, wild), e = w.enemies.filter(q => !q.overdue && !ENEMIES[q.kind].boss); return { hp: e.reduce((a, q) => a + q.maxHp, 0) / e.length, dmg: e.reduce((a, q) => a + q.dmg, 0) / e.length, first: e[0]!.level } }
  assert.deepEqual(at(1, 1), at(2, 1), 'someone at the expected level sees no change'); assert.equal(at(8, 6).first, at(1, 6).first)
  const low = at(1, 1), high = at(20, 1); assert.ok(high.hp > low.hp * 3 && high.dmg > low.dmg * 1.8)
  assert.ok(at(20, 1).hp < at(20, 10).hp, 'deeper is still harder')
  const three = at(5, 5, 3), one = at(5, 5); assert.ok(Math.abs(three.hp / one.hp - 2.2) < .03 && Math.abs(three.dmg / one.dmg - 1.3) < .01)
  assert.ok(at(20, 4, 1, true).first > at(1, 4, 1, true).first)
  const c = challenge(1, [1, 40].map(level => { const p = newProfile('bulwark', 'Y'); p.level = level; return makePlayer('q' + level, p) })); assert.ok(c.levels <= 5, 'a strong friend does not make it deadly for a new one')
})
