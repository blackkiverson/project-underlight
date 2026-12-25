import assert from 'node:assert/strict'
import test from 'node:test'
import { arrive, cleanAct, floorSum, makePlayer, makeWorld, newProfile, noInput, openInput, openLive, openThing, packInput, perform, rollItem, step, KINDS } from '@underlight/shared'
import type { Down, Snapshot } from '@underlight/shared'
import { AWAY, Room, SEATS } from '../src/room.ts'

const join = (r: Room, cls: Parameters<typeof newProfile>[0] = 'bulwark', name = 'Ash', token = name) => { const got: Down[] = [], s = r.join(newProfile(cls, name), token, m => got.push(JSON.parse(JSON.stringify(m)) as Down))!; return { s, got } }
const snaps = (g: Down[]) => g.filter((m): m is Snapshot => m.k === 's')
const run = (r: Room, n: number) => { for (let i = 0; i < n; i++) r.step() }
const calm = (r: Room) => { r.world.enemies = []; return r }

test('both ends build the same floor from the same seed', () => {
  for (const d of [1, 5, 9, 12]) assert.equal(floorSum(makeWorld(d, 99, [])), floorSum(makeWorld(d, 99, [])))
  assert.notEqual(floorSum(makeWorld(3, 1, [])), floorSum(makeWorld(3, 2, [])))
})
test('inputs survive the trip, and nonsense becomes harmless', () => {
  const i = { ...noInput(), mx: 1, my: -.5, ax: 3.21, ay: -4, use: [true, false, true, false] as [boolean, boolean, boolean, boolean], dodge: true, take: 12 }
  assert.deepEqual(openInput(JSON.parse(JSON.stringify(packInput(i)))), i)
  for (const bad of [null, 'x', {}, [NaN, 'a', 1e99, null, 1e9, -5], [50, -50]]) { const q = openInput(bad); assert.ok([q.mx, q.my, q.ax, q.ay, q.take].every(Number.isFinite)); assert.ok(Math.abs(q.mx) <= 1 && Math.abs(q.my) <= 1 && q.take >= 0); assert.equal(q.recall, false) }
  for (const bad of [null, 5, { do: 'equip' }, { do: 'shed', slot: 'pocket' }, { do: 'settle', id: 'nobody' }, { do: 'gold', id: 'x' }]) assert.equal(cleanAct(bad), null)
})
test('what a player is told adds up to what is really there', () => {
  const r = new Room('T', 5, () => .4), { s, got } = join(r), k = r.world.map.packs[0]!; s.pl.x = k.x; s.pl.y = k.y; s.pl.s.maxHp = s.pl.hp = 1e6
  let n = 1; for (let i = 0; i < 600; i++) { r.input(s, 0, n++, [packInput({ ...noInput(), mx: Math.sin(i / 30), my: Math.cos(i / 40), ax: 1, use: [true, i % 60 === 0, false, i === 200] })]); r.step() }
  const seen: Record<string, Map<number, Record<string, unknown>>> = {}
  for (const m of snaps(got)) for (const kind of KINDS) { const q = seen[kind] ??= new Map(); for (const row of m.now?.[kind] ?? []) { const id = row[0] as number; if (Array.isArray(row[1])) q.set(id, openThing(kind, id, row[1])); Object.assign(q.get(id)!, openLive(kind, row.slice(2))) } for (const id of m.gone?.[kind] ?? []) assert.ok(q.delete(id), kind) }
  const near = r.world.enemies.filter(e => Math.hypot(e.x - s.pl.x, e.y - s.pl.y) < 20); assert.ok(near.length > 3)
  for (const e of near) { const q = seen.enemies!.get(e.id)!; assert.ok(q, e.kind); assert.ok(Math.abs((q.x as number) - e.x) < .01 && q.hp === e.hp && q.state === e.state && q.kind === e.kind) }
  assert.ok([...seen.enemies!.keys()].every(id => r.world.enemies.some(e => e.id === id))); assert.equal(snaps(got).at(-1)!.left, r.world.enemies.length)
  const quiet = JSON.stringify(snaps(got).at(-1)); assert.ok(quiet.length < 6000, String(quiet.length))
})
test('nobody can move faster by sending more', () => {
  const r = calm(new Room('T', 1, () => .4)), a = join(r, 'bulwark', 'Fair'), b = join(r, 'bulwark', 'Greedy'); const x = a.s.pl.x, y = b.s.pl.x, go = packInput({ ...noInput(), mx: 1 }); let na = 1, nb = 1
  for (let i = 0; i < 40; i++) { r.input(a.s, 0, na++, [go]); r.input(b.s, 0, nb, Array(10).fill(go)); nb += 10; r.step() }
  assert.ok(a.s.pl.x > x + .5); assert.ok(b.s.pl.x - y <= a.s.pl.x - x + .2)
})
test('a hiccup does not leave a lasting delay, and no button press is lost', () => {
  const r = calm(new Room('T', 1, () => .4)), { s } = join(r); let n = 1; const send = (i = noInput()) => r.input(s, 0, n++, [packInput(i)])
  for (let i = 0; i < 30; i++) { send(); r.step() } run(r, 12); for (let i = 0; i < 12; i++) send(i === 3 ? { ...noInput(), mx: 1, dodge: true } : noInput())
  let dashed = false; for (let i = 0; i < 300; i++) { send(); r.step(); dashed ||= s.pl.dash > 0 } assert.ok(dashed); assert.ok(s.queue.length <= 4, String(s.queue.length))
})
test('the stairs wait for everyone still standing', () => {
  const r = calm(new Room('T', 1, () => .4)), a = join(r, 'bulwark', 'Ash'), b = join(r, 'duellist', 'Bee'), [x, y] = r.world.map.exit; a.s.pl.x = x; a.s.pl.y = y
  const press = () => { for (let k = 0; k < 4; k++) r.input(a.s, r.floor, a.s.ack + a.s.queue.length + 1, [packInput({ ...noInput(), interact: k === 3 })]); run(r, 8) }
  press(); assert.equal(r.world.depth, 1); assert.ok(snaps(b.got).some(m => m.ev?.some(e => e.t === 'say' && e.text.includes('waiting for you'))))
  b.s.pl.x = x; b.s.pl.y = y + 1; r.world.enemies = []; press(); assert.equal(r.world.depth, 2); assert.equal(Object.keys(r.world.players).length, 2); assert.equal(b.got.filter(m => m.k === 'f').at(-1)!.k, 'f')
  r.input(a.s, 0, 9999, [packInput({ ...noInput(), mx: 1 })]); assert.equal(a.s.queue.length, 0) // meant for the old floor
})
test('leaving, coming back, falling and getting up', () => {
  const r = calm(new Room('T', 1, () => .4)), a = join(r, 'bulwark', 'Ash'), b = join(r, 'duellist', 'Bee', 'secret'); r.drop(b.s); run(r, 60); assert.equal(r.seats.size, 2); assert.equal(r.resume('wrong', null), null)
  const again: Down[] = []; assert.equal(r.resume('secret', m => again.push(m)), b.s); run(r, 3); assert.ok(again.some(m => m.k === 'f') && again.some(m => m.k === 'p' && m.mine))
  r.drop(b.s); run(r, AWAY + 2); assert.equal(r.seats.size, 1); assert.ok(a.got.some(m => m.k === 'l' && m.id === b.s.id))
  a.s.pl.dead = true; a.s.pl.hp = 0; r.rise(a.s); assert.ok(!a.s.pl.dead && a.s.pl.hp === a.s.pl.s.maxHp)
  for (let i = 1; i < SEATS; i++) assert.ok(r.join(newProfile('ravager', 'X' + i), 'x' + i, null)); assert.equal(r.join(newProfile('ravager', 'Late'), 'z', null), null); assert.equal(new Room('Q', 1).join({ v: 1, cls: 'toString' }, 'z', null), null)
})
test('others see how you look, never what you own', () => {
  const r = calm(new Room('T', 1, () => .4)), a = join(r, 'bulwark', 'Ash'); const p = newProfile('duellist', 'Bee'); p.gold = 777; p.stash = [rollItem({ s: 3 }, 9, 0)]; r.join(p, 'b', null); run(r, 3)
  const m = a.got.find(q => q.k === 'p' && !q.mine); assert.ok(m?.k === 'p'); assert.deepEqual(Object.keys(m.p).sort(), ['cls', 'gear', 'level', 'name'])
})
test('menu orders are carried out by the server, and only allowed ones', () => {
  const r = calm(new Room('T', 1, () => .4)), { s, got } = join(r), it = { ...rollItem({ s: 5 }, 5, 0), id: 'mine', name: 'Bell Mace', slot: 'weapon' as const }; s.pl.pack.push(it); r.act(s, { do: 'equip', id: 'mine' }); assert.equal(s.pl.p.gear.weapon!.id, 'mine'); r.act(s, { do: 'equip', id: 'nothing' }); r.act(s, 'junk'); run(r, 3)
  assert.ok(got.some(m => m.k === 'p' && m.mine && m.p.gear?.weapon?.id === 'mine')); const w = makeWorld(1, 3, [makePlayer('a', newProfile('bulwark', 'A'))]); assert.equal(perform(w, w.players.a!, { do: 'learn', id: 'nowhere' }), false)
})
test('two players really share a fight', () => {
  const r = new Room('T', 1, () => .4), a = join(r, 'bulwark', 'Ash'), b = join(r, 'wickpriest', 'Bee'), k = r.world.map.packs[0]!; for (const s of [a.s, b.s]) { s.pl.x = k.x; s.pl.y = k.y; s.pl.s.maxHp = s.pl.hp = 1e5 }
  const xp = b.s.pl.p.xp, n0 = r.world.enemies.length; let n = 1; for (let i = 0; i < 900; i++) { const e = r.world.enemies.sort((p, q) => Math.hypot(p.x - a.s.pl.x, p.y - a.s.pl.y) - Math.hypot(q.x - a.s.pl.x, q.y - a.s.pl.y))[0]!; r.input(a.s, 0, n++, [packInput({ ...noInput(), ax: e.x - a.s.pl.x, ay: e.y - a.s.pl.y, use: [true, false, false, false] })]); r.step() }
  assert.ok(r.world.enemies.length < n0); assert.ok(b.s.pl.p.xp > xp || b.s.pl.p.level > 1); assert.ok(snaps(b.got).some(m => m.they?.[a.s.id]?.swing)); void arrive; void step
})
