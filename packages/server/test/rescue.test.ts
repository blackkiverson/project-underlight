import assert from 'node:assert/strict'
import test from 'node:test'
import { die, makePlayer, makeWorld, newProfile, noInput, packInput, RESCUE, step } from '@underlight/shared'
import type { ClassId, Down, Input, World } from '@underlight/shared'
import { Room } from '../src/room.ts'

const item = { id: 'x1' } as never
/** A quiet floor with some friends on it, a step apart. */
const floor = (cls: ClassId[], depth = 2, seed = 4) => { const ps = cls.map((c, i) => makePlayer(String(i), newProfile(c, `P${i}`))), w = makeWorld(depth, seed, ps); w.enemies = []; ps.forEach((p, i) => { p.x = w.map.start[0] + i * .6; p.y = w.map.start[1]; p.purse = 50; p.pack = [item] }); return { w, ps } }
const run = (w: World, secs: number, inp: Record<string, Partial<Input>> = {}, seen: string[] = []) => { for (let i = 0; i < secs * 60; i++) { step(w, Object.fromEntries(Object.entries(inp).map(([k, v]) => [k, { ...noInput(), ...v, interact: !!v.interact && i === 0 }])), 1 / 60); seen.push(...w.events.map(e => e.t)); w.events = [] } return seen }

test('alone, falling is still the end at once', () => { const { w, ps: [a] } = floor(['bulwark']); die(w, a!, 'A thing', false); assert.ok(a!.dead && !a!.down); assert.equal(a!.purse, 0); assert.equal(a!.pack.length, 0) })
test('with a friend standing you go down and keep everything, and a friend gets you up in three seconds', () => {
  const { w, ps: [a, b] } = floor(['bulwark', 'ravager']); die(w, a!, 'A thing', false)
  assert.ok(a!.dead && a!.down); assert.equal(a!.purse, 50); assert.equal(a!.pack.length, 1)
  run(w, RESCUE.lift - .1, { 1: { interact: true } }); assert.ok(a!.down!.got > .9); const left = a!.down!.t; assert.ok(left > 29.9, 'the clock waits while somebody is at it')
  assert.ok(run(w, .2).includes('raised')); assert.ok(!a!.dead && !a!.down); assert.ok(Math.abs(a!.hp - a!.s.maxHp * .3) < 1); assert.equal(a!.purse, 50); assert.equal(a!.pack.length, 1)
})
test('a priest takes half as long', () => { const { w, ps: [a] } = floor(['bulwark', 'wickpriest']); die(w, a!, 'x', false); run(w, 1.6, { 1: { interact: true } }); assert.ok(!a!.dead) })
test('a step, a swing or a blow stops the helper', () => {
  for (const how of ['step', 'swing', 'blow']) {
    const { w, ps: [a, b] } = floor(['bulwark', 'ravager']); die(w, a!, 'x', false); run(w, 1, { 1: { interact: true } }); assert.equal(b!.lift, '0')
    if (how === 'blow') b!.hurt = .2; run(w, .05, how === 'step' ? { 1: { mx: 1 } } : how === 'swing' ? { 1: { use: [true, false, false, false] } } : {}); assert.equal(b!.lift, '', how); run(w, 1.2); assert.equal(a!.down!.got, 0)
  }
})
test('each time down on a floor there is less time, and then the loot is lost', () => {
  const { w, ps: [a] } = floor(['bulwark', 'wickpriest']); for (const secs of [30, 20, 10, 10]) { die(w, a!, 'x', false); assert.equal(a!.down!.of, secs); if (a!.falls < 4) { run(w, 1.7, { 1: { interact: true } }); assert.ok(!a!.dead) } }
  const seen = run(w, 10.2); assert.ok(seen.includes('dead')); assert.ok(a!.dead && !a!.down); assert.equal(a!.purse, 0); assert.equal(a!.pack.length, 0)
})
test('they can crawl, slowly', () => { const { w, ps: [a] } = floor(['bulwark', 'ravager']); die(w, a!, 'x', false); const x = a!.x, y = a!.y; for (const d of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { run(w, 1, { 0: { mx: d[0], my: d[1] } }); if (Math.hypot(a!.x - x, a!.y - y) > .3) break } const far = Math.hypot(a!.x - x, a!.y - y); assert.ok(far > .3 && far < 1, String(far)) })
test('when the last one falls, everybody on the ground is lost', () => { const { w, ps: [a, b, c] } = floor(['bulwark', 'ravager', 'duellist']); die(w, a!, 'x', false); die(w, b!, 'x', false); assert.ok(a!.down && b!.down); die(w, c!, 'x', false); run(w, .1); for (const p of [a, b, c]) assert.ok(p!.dead && !p!.down && p!.purse === 0) })
test('an Overdue keeps your gear only if nobody comes', () => {
  for (const saved of [true, false]) { const { w, ps: [a] } = floor(['bulwark', 'wickpriest']), worn = Object.keys(a!.p.gear).length; die(w, a!, 'x', true); assert.equal(Object.keys(a!.p.gear).length, worn); run(w, saved ? 1.7 : 31, saved ? { 1: { interact: true } } : {}); assert.equal(Object.keys(a!.p.gear).length, saved ? worn : 0) }
})
test('in a boss room: down is still inside and can be saved, the clock running out is not', () => {
  const ps = ['bulwark', 'ravager'].map((c, i) => makePlayer(String(i), newProfile(c as ClassId, `P${i}`))), w = makeWorld(3, 9, ps), [a, b] = ps, hall = w.map.hall!, h = w.hold!; w.enemies = w.enemies.filter(e => e.id === h.boss)
  const put = () => ps.forEach((p, i) => { p.x = hall.x + hall.w / 2 + i * .6; p.y = hall.y + hall.h - 2.2; p.hp = p.s.maxHp }); put(); run(w, .1); assert.ok(h.on); assert.deepEqual([...h.in].sort(), ['0', '1'])
  h.rise = 99; die(w, a!, 'x', false); run(w, .2); assert.ok(h.in.includes('0')); run(w, 3.1, { 1: { interact: true } }); assert.ok(!a!.dead)
  die(w, a!, 'x', false); run(w, 20.3); assert.ok(a!.dead && !a!.down); assert.ok(h.fell.includes('0') && !h.in.includes('0')); assert.ok(h.on, 'the other is still fighting')
  die(w, b!, 'x', false); assert.ok(!b!.down, 'nobody can come back in for them'); run(w, .1); assert.ok(!h.on, 'and it goes back to waiting')
})
test('a stranger who beats you still wins at once', () => {
  const ps = ['bulwark', 'ravager', 'duellist'].map((c, i) => makePlayer(String(i), newProfile(c as ClassId, `P${i}`))), w = makeWorld(8, 4, ps, true); w.open = true; ps[0]!.team = ps[1]!.team = 'us'; ps[2]!.team = 'them'
  const [a] = ps; a!.slain = '2'; die(w, a!, 'P2', false); assert.ok(a!.dead && !a!.down); delete a!.slain
  const c = ps[2]!; die(w, c, 'x', false); assert.ok(c.dead && !c.down, 'strangers are not coming for you')
})
test('online: giving up, leaving and the stairs', () => {
  const r = new Room('T', 2, () => .4), join = (name: string) => { const got: Down[] = [], s = r.join(newProfile('ravager', name), name, m => got.push(JSON.parse(JSON.stringify(m)) as Down))!; let n = 1; return { s, got, send: (i = {}) => r.input(s, 0, n++, [packInput({ ...noInput(), ...i })]) } }, a = join('A'), b = join('B')
  const go = (n: number, i = {}) => { for (let k = 0; k < n; k++) { a.send(); b.send(k === 6 ? i : {}); r.step() } }; r.world.enemies = []; go(10)
  a.s.pl.purse = 9; die(r.world, a.s.pl, 'x', false); go(12); const last = <T,>(g: Down[], f: (m: Down) => T | undefined) => g.map(f).filter(v => v !== undefined).at(-1)
  assert.ok(last(b.got, m => m.k === 's' ? m.they?.[a.s.id]?.down ?? undefined : undefined), 'friends are told'); assert.ok(b.got.some(m => m.k === 's' && m.ev?.some(e => e.t === 'say' && e.text.startsWith('A is down'))))
  b.s.pl.x = r.world.map.exit[0]; b.s.pl.y = r.world.map.exit[1]; const depth = r.world.depth; r.world.hold!.done = true; go(12, { interact: true }); assert.equal(r.world.depth, depth, 'nobody is left behind on the ground')
  r.rise(a.s); assert.ok(a.s.pl.dead && !a.s.pl.down); assert.equal(a.s.pl.purse, 0); r.rise(a.s); assert.ok(!a.s.pl.dead); assert.equal(a.s.pl.falls, 0)
  a.s.pl.purse = 9; die(r.world, a.s.pl, 'x', false); assert.ok(a.s.pl.down); r.leave(a.s); go(12); assert.equal(a.s.pl.purse, 0)
})
test('pulling the plug while down is no way down the stairs with your loot', () => {
  const r = new Room('T', 2, () => .4), join = (name: string) => { const s = r.join(newProfile('ravager', name), name, () => {})!; let n = 1; return { s, send: (i = {}) => r.input(s, r.floor, n++, [packInput({ ...noInput(), ...i })]) } }, a = join('A'), b = join('B')
  const go = (n: number, i = {}) => { for (let k = 0; k < n; k++) { b.send(k === 6 ? i : {}); r.step() } }; r.world.enemies = []; go(10)
  a.s.pl.purse = 9; die(r.world, a.s.pl, 'x', false); r.drop(a.s); b.s.pl.x = r.world.map.exit[0]; b.s.pl.y = r.world.map.exit[1]; const depth = r.world.depth; r.world.hold!.done = true; go(12, { interact: true })
  assert.equal(r.world.depth, depth, 'the stairs wait for the one on the ground, connected or not'); assert.ok(a.s.pl.down)
  // and they are not kept waiting for ever: the one who dropped is taken out, and lost, like anyone else who goes
  for (let k = 0; k < 21 * 60 && r.seats.has(a.s.id); k++) { b.send(); r.step() } assert.ok(!r.seats.has(a.s.id)); assert.equal(a.s.pl.purse, 0); go(12, { interact: true }); assert.equal(r.world.depth, depth + 1)
})
test('out in the Reach a stranger is no hope and no help, and cannot finish off someone on the ground', () => {
  const r = new Room('R', 5, () => .4, true, true, true), a = r.join(newProfile('ravager', 'A'), 'a', () => {}, 'c1', undefined, 'red')!, b = r.join(newProfile('wickpriest', 'B'), 'b', () => {}, 'c2', undefined, 'red')!, s = r.join(newProfile('bulwark', 'S'), 's', () => {}, 'c3', undefined, 'blue')!, w = r.world; w.enemies = []
  assert.ok(w.open && a.pl.team === b.pl.team && s.pl.team !== a.pl.team)
  for (const q of [b, s]) { q.pl.x = a.pl.x + .7; q.pl.y = a.pl.y } a.pl.purse = 40; a.pl.pack = [item]; die(w, a.pl, 'a thing', false); assert.ok(a.pl.down)
  let n = 1; const press = (q: typeof s, i: Partial<Input>) => r.input(q, r.floor, n++, [packInput({ ...noInput(), ...i })]); for (let k = 0; k < 240; k++) { press(s, { interact: k === 8, ax: a.pl.x - s.pl.x, ay: 0, use: [k > 30, false, false, false] }); r.step() }
  assert.ok(a.pl.down, 'the stranger neither raised nor robbed them'); assert.equal(a.pl.purse, 40); assert.equal(s.pl.purse, 0)
  r.leave(b); r.step(); assert.ok(a.pl.dead && !a.pl.down, 'the only friend went'); assert.equal(a.pl.purse, 0); assert.equal(s.pl.purse, 0)
  // alone among strangers: lost at once
  r.rise(a); die(w, a.pl, 'a thing', false); assert.ok(a.pl.dead && !a.pl.down)
})
test('the dawn legend gets the fallen up with what they carried, once, and gives nothing back to those already lost', async () => {
  const S = await import('@underlight/shared'), l = S.LEGENDS.find(q => q.id === 'longvigil')!
  const { w, ps: [a, b, c] } = floor(['bulwark', 'wickpriest', 'ravager']); b!.p.gear.weapon = { id: 'Lv', name: l.name, legend: l.id, slot: 'weapon', rarity: 4, ilvl: 10, power: 40, mods: {}, forged: 0 }; S.refresh(b!); b!.focus = 999
  die(w, a!, 'x', false); assert.ok(a!.down); a!.down!.t = 1; die(w, c!, 'x', false); S.giveUp(w, c!); assert.ok(c!.dead && !c!.down && c!.purse === 0 && !c!.pack.length, 'one is down, one is lost')
  run(w, .1, { 1: { relics: [true, false] } }); assert.ok(!a!.dead && !a!.down && !c!.dead, 'both stand'); assert.equal(a!.purse, 50); assert.equal(a!.pack.length, 1); assert.equal(c!.purse, 0); assert.equal(c!.pack.length, 0)
  // the clock that was nearly out is gone with the fall, and the next fall on this floor is still the shorter one
  run(w, 2); assert.ok(!a!.dead); assert.equal(a!.purse, 50); die(w, a!, 'x', false); assert.equal(w.players['0']!.down?.of, RESCUE.time[1]); assert.ok(b!.cds[4]! > 100, 'and it cannot be done again for two minutes')
})
