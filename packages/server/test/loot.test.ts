import assert from 'node:assert/strict'
import test from 'node:test'
import { baseOf, BASES, canUse, CLASSES, dropItem, fit, makePlayer, makeWorld, newProfile, noInput, packInput, reachable, rollItem, SCALE, spawn, step } from '@underlight/shared'
import type { ClassId, Down, Snapshot } from '@underlight/shared'
import { Room } from '../src/room.ts'

const party = (classes: ClassId[], seed = 7) => { const ps = classes.map((c, i) => makePlayer(`p${i + 1}`, newProfile(c, c))), w = makeWorld(2, seed, ps); w.enemies = []; return { w, ps } }
/** The first person kills one of these, with everyone standing by. */
const kill = (w: ReturnType<typeof party>['w'], ps: ReturnType<typeof party>['ps'], kind: Parameters<typeof spawn>[1], overdue = false) => {
  const e = spawn(w, kind, ps[0]!.x + 1, ps[0]!.y, 2, overdue); e.hp = 1; e.stun = 9; for (const p of ps) { p.iframes = 9; p.cds = [0, 0, 0, 0] }
  for (let i = 0; i < 90 && w.enemies.includes(e); i++) step(w, { p1: { ...noInput(), ax: 1, use: [true, false, false, false] } }, 1 / 60); assert.ok(!w.enemies.includes(e))
}
test('everyone gets their own drops from a kill, rolled apart, and suited to them', () => {
  const { w, ps } = party(['bulwark', 'wickpriest', 'haemancer']); ps[2]!.dead = true; kill(w, ps, 'rustling', true)
  const of = (id: string) => w.drops.filter(d => d.item && !d.item.legend && d.who === id).map(d => d.item!.id)
  for (const p of ps) assert.equal(of(p.id).length, 3, p.id); assert.equal(new Set(ps.flatMap(p => of(p.id))).size, 9)
})
test('taking yours leaves mine, and nobody can take what is not theirs', () => {
  const { w, ps } = party(['bulwark', 'wickpriest']), [a, b] = ps as [typeof ps[0], typeof ps[0]]; const it = rollItem({ s: 3 }, 1, 0), at = { x: a!.x + .2, y: a!.y, t: 1 }; b!.x = a!.x; b!.y = a!.y
  w.drops = [{ ...at, id: 1, gold: 0, item: it, who: 'p1' }, { ...at, id: 2, gold: 0, item: { ...it, id: 'twin' }, who: 'p2' }, { ...at, id: 3, gold: 9, item: null, who: 'p2' }]
  step(w, { p2: { ...noInput(), take: 1 } }, 1 / 60); assert.equal(b!.pack.length, 0); const near = reachable(w, b!); assert.ok(near?.kind === 'item' && near.drop.id === 2)
  step(w, { p1: { ...noInput(), take: 1 } }, 1 / 60); assert.equal(a!.pack.length, 1); assert.ok(w.drops.some(d => d.id === 2))
  for (let i = 0; i < 30; i++) step(w, {}, 1 / 60); assert.equal(a!.purse, 0); assert.equal(b!.purse, 9)
  // put down on purpose, it is anyone's: that is how you hand something over
  assert.ok(dropItem(w, a!, a!.pack, it.id)); const free = w.drops.at(-1)!; assert.equal(free.who, undefined); for (let i = 0; i < 30; i++) step(w, {}, 1 / 60)
  step(w, { p2: { ...noInput(), take: free.id } }, 1 / 60); assert.ok(b!.pack.some(i => i.id === it.id))
})
test('the server only tells you about your own drops, and clears them when you go', () => {
  const r = new Room('T', 1, () => .4), got: Down[][] = [[], []], s = got.map((g, i) => r.join(newProfile('bulwark', 'P' + i), 'k' + i, m => g.push(JSON.parse(JSON.stringify(m)) as Down))!); r.world.enemies = []
  const it = rollItem({ s: 3 }, 1, 0); s.forEach((q, i) => r.world.drops.push({ id: 900 + i, x: q.pl.x + 2, y: q.pl.y, gold: 0, item: it, t: 1, who: q.id }))
  r.world.drops.push({ id: 950, x: s[0]!.pl.x + 2, y: s[0]!.pl.y, gold: 0, item: it, t: 1 }); for (let i = 0; i < 12; i++) { for (const q of s) r.input(q, 0, i + 1, [packInput(noInput())]); r.step() }
  const told = got.map(g => new Set(g.filter((m): m is Snapshot => m.k === 's').flatMap(m => (m.now?.drops ?? []).map(d => d[0]))))
  assert.deepEqual([...told[0]!].sort(), [900, 950]); assert.deepEqual([...told[1]!].sort(), [901, 950]); r.leave(s[1]!); assert.deepEqual(r.world.drops.map(d => d.id).sort(), [900, 950])
})
test('a group finds a little more each per kill, never a flood', () => {
  const rate = (n: number) => { const { w, ps } = party(Array(n).fill('bulwark')); const [x, y] = [ps[0]!.x, ps[0]!.y]; let items = 0, kills = 0; for (let i = 0; i < 6000; i++) { for (const p of ps) { p.x = x; p.y = y; p.combo = 0 } const e = spawn(w, 'mossback', ps[0]!.x + 1, ps[0]!.y, 1, false); e.hp = .01; e.stun = 9; w.hazards = []; ps[0]!.cds = [0, 0, 0, 0]; ps[0]!.swing = 0; ps[0]!.iframes = 9; for (let k = 0; k < 30 && w.enemies.length; k++) step(w, { p1: { ...noInput(), ax: 1, use: [true, false, false, false] } }, 1 / 60); if (!w.enemies.includes(e)) kills++; w.enemies = []; items += w.drops.filter(d => d.item && d.who === 'p1').length; w.drops = [] } assert.ok(kills > 5900, String(kills)); return items / kills }
  const one = rate(1), four = rate(4); console.log(`# items each per kill: alone ${one.toFixed(3)}, in a four ${four.toFixed(3)}`); assert.ok(four > one * 1.05 && four < one * 1.6, `${one} ${four}`); assert.equal(SCALE.crowdLootMax, .3)
})
test('the mark on an item says who it is for', () => {
  for (const cls of Object.keys(CLASSES) as ClassId[]) for (const b of BASES) { const it = rollItem({ s: 5 }, 1, 0, 0, undefined, b), f = fit(cls, it); assert.equal(f === 'no', !canUse(cls, it)); if (!baseOf(it)!.weight && f !== 'no') assert.equal(f, 'yes') }
  const plate = BASES.find(b => b.weight === 'plate')!, it = rollItem({ s: 5 }, 1, 0, 0, undefined, plate); assert.equal(fit('bulwark', it), 'yes'); assert.equal(fit('wickpriest', it), 'half')
})
