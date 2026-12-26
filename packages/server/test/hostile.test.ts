// Things a player might try on purpose: every one of these was possible once.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as S from '@underlight/shared'
import { AFK, Room } from '../src/room.ts'

const spot = (id: string) => { const v = S.NPCS.findIndex(n => n.id === id), p = S.makeCity().props.find(q => q.kind === 'npc' && q.v === v)!; return [p.x, p.y] as const }
const inside = (w: S.World, n = 0) => { const h = w.map.hall!; let k = 0; for (let y = h.y + 2; y < h.y + h.h - 2; y++) for (let x = h.x + 2; x < h.x + h.w - 2; x++) if (!S.solidAt(w.map, x + .5, y + .5) && Math.hypot(x - w.map.exit[0], y - w.map.exit[1]) > 3 && k++ === n) return [x + .5, y + .5] as const; throw new Error('no room') }

test('an order naming something every object has is refused, not obeyed, and breaks nothing', () => {
  const r = new Room('X', 1), s = r.join(S.newProfile('bulwark', 'Ash'), 't', null)!
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) { r.act(s, { do: 'learn', id }); r.act(s, { do: 'calling', id }); r.act(s, { do: 'craft', id, stone: null }); r.act(s, { do: 'equip', id }) }
  assert.deepEqual([s.pl.p.points, s.pl.p.nodes.length], [1, 1])
})
test('someone taken out of a room can no longer give it orders', () => {
  const bank = S.emptyBank(), r = new Room('TOWN', 0, () => .3, false, true), p = S.newProfile('bulwark', 'Ash'); p.gold = 500; let saved = 0
  const s = r.join(p, 'a', () => {}, 'c1', bank)!; r.keep = (_, done) => { if (done) saved = s.pl.p.gold }; [s.pl.x, s.pl.y] = spot('tolliver')
  s.still = AFK - 1; r.step(); assert.equal(r.seats.size, 0); assert.equal(saved, 500)
  // written down and gone, but the line stays open a moment longer
  r.act(s, { do: 'gold', n: 500 }); assert.equal(bank.gold, 0, 'gold put in the strongbox after the character was saved would be there twice'); assert.equal(s.pl.p.gold, 500)
  s.pl.dead = true; r.rise(s); assert.ok(s.pl.dead && !r.world.players[s.id]); r.input(s, r.floor, 1, [S.packInput(S.noInput())]); assert.equal(s.queue.length, 0)
})
test('falling to a boss and getting straight up does not put you back in the fight', () => {
  const r = new Room('B', 2, () => .4), a = r.join(S.newProfile('bulwark', 'Ash'), 'a', null)!, b = r.join(S.newProfile('bulwark', 'Bee'), 'b', null)!, w = r.world, boss = w.enemies.find(e => e.id === w.hold!.boss)!
  w.enemies = [boss]; b.pl.iframes = 1e9; [a.pl.x, a.pl.y] = inside(w); [b.pl.x, b.pl.y] = inside(w, 1); r.step(); assert.deepEqual(w.hold!.in.sort(), ['p1', 'p2']); boss.stun = 1e9
  // the blow lands late in a tick, and the order to rise arrives before the next one
  S.die(w, a.pl, 'x', false); r.rise(a); assert.ok(a.pl.dead && !a.pl.down); r.rise(a); for (let i = 0; i < 30; i++) r.step()
  assert.ok(!a.pl.dead); assert.deepEqual(w.hold!.in, ['p2']); assert.ok(w.hold!.fell.includes('p1')); assert.ok(!S.inHall(w.map, a.pl.x, a.pl.y), 'and they were not carried back in through the wall')
})
test('a robbed traveller who leaves keeps what the robber left', () => {
  const r = new Room('OPEN', 12, () => .3, true, true, true), kept: S.Profile[] = []; r.keep = (s, done) => { if (done) kept.push(structuredClone(s.pl.p)) }
  const [a, b] = ['A', 'B'].map(n => r.join(S.newProfile('bulwark', n), n, null, n)!) as [NonNullable<ReturnType<Room['join']>>, NonNullable<ReturnType<Room['join']>>], it = (s: number) => S.rollItem({ s }, 5, 0), gold = b.pl.p.gold
  b.pl.purse = 100; b.pl.pack = [it(1), it(2), it(3)]; b.pl.slain = a.id; S.die(r.world, b.pl, 'A', false); delete b.pl.slain; assert.ok(b.pl.dead); assert.equal(b.pl.pack.length, 2)
  r.leave(b); assert.equal(kept[0]!.stash.length, 2); assert.equal(kept[0]!.gold, gold + 60)
})
test('being wanted follows you out of the Reach and back in', () => {
  const r = new Room('OPEN', 12, () => .3, true, true, true); let last: S.Profile | undefined; r.keep = s => { last = structuredClone(s.pl.p) }
  const a = r.join(S.newProfile('bulwark', 'A'), 'A', null, 'A')!, b = r.join(S.newProfile('bulwark', 'B'), 'B', null, 'B')!
  a.pl.foes.set(b.id, { until: 1e9, first: true }); b.pl.slain = a.id; S.die(r.world, b.pl, 'A', false); assert.equal(a.pl.heat, 1)
  r.leave(a); const back = r.join(last!, 'A2', null, 'A')!; assert.equal(back.pl.heat, 1, 'leaving and returning must not wash it off')
  back.pl.cool = .01; r.step(); assert.equal(back.pl.heat, 0); r.leave(back); assert.equal(r.join(last!, 'A3', null, 'A')!.pl.heat, 0)
})
test('a Reach that never empties does not remember everyone who ever met there', () => {
  const r = new Room('OPEN', 12, () => .3, true, true, true), a = r.join(S.newProfile('bulwark', 'A'), 'A', null, 'A')!
  for (let i = 0; i < 5; i++) { const b = r.join(S.newProfile('bulwark', 'B' + i), 'B' + i, null, 'B' + i)!; for (let k = 0; k < 15; k++) r.step(); r.leave(b) }
  assert.equal((r as unknown as { met: Map<string, number> }).met.size, 0); void a
})
test('everything a character can honestly own survives being written down and read back', () => {
  // every saved character is read back through cleanProfile each time it is played, so whatever that trims is lost for good
  const r = { s: 9 }, bare = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (k, x) => k === 'id' ? 0 : x))
  for (const cls of Object.keys(S.CLASSES) as S.ClassId[]) {
    const p = S.newProfile(cls, 'Ash Vale'); p.level = 40; p.deepest = 21; p.floor = 20; p.gold = 12345; p.points = -2; p.born = 7; p.guild = 'ledger'; p.standing = 99; p.dry = 3; p.xp = 77; p.overdueSlain = 4; p.overdueLosses = 2; p.folk = { orr: 'freed', maren: 'taken' }; p.calling = S.CALLINGS.find(c => c.cls === cls)!.id; p.heat = 3
    p.mats = Object.fromEntries(S.MAT_IDS.map((k, i) => [k, 500 + i])); p.brews = Object.fromEntries(S.BREW_IDS.map(k => [k, S.BREWS[k].max])); S.newBounty(p, r)
    for (const l of S.LEGENDS.filter(q => q.cls.includes(cls))) p.stash.push({ ...S.rollLegend(r, 40, cls), home: 20 }); for (const b of S.craftable(p)) for (const stone of S.STONES) { const it = S.craft(p, r, b.name, stone, true); if (it && p.stash.length > 50) p.stash.pop() }
    for (const k of S.MAT_IDS) if (!p.mats[k]) delete p.mats[k] // nothing left of it is the same as none
    while (p.stash.length < S.STASH_MAX) p.stash.push(S.rollItem(r, 42, 300, 3, cls)); for (const it of [...p.stash]) S.equip(p, p.stash, it.id); for (const s of S.SLOTS) { p.gold = 1e6; while (S.forge(p, s)); }
    // an Overdue that took a full pack and everything worn
    const pl = S.makePlayer('p', p), w = S.makeWorld(5, 3, [pl]); pl.pack = Array.from({ length: S.PACK_MAX }, () => S.rollItem(r, 42, 0)); const e = S.spawn(w, 'rustling', pl.x, pl.y, 9, true), worn = Object.keys(p.gear).length; S.die(w, pl, S.ENEMIES[e.kind].name, true)
    assert.ok(worn >= 8 && p.grudge!.gear.length >= S.PACK_MAX + worn - 1, 'pack and worn gear are with the grudge'); for (const it of p.stash.slice(0, 9)) S.equip(p, p.stash, it.id)
    const back = S.cleanProfile(JSON.parse(JSON.stringify(p)))!; assert.deepEqual(bare(back), bare(p), cls); assert.deepEqual(bare(S.cleanProfile(JSON.parse(JSON.stringify(back)))), bare(back), 'and again')
  }
  const old = S.cleanProfile({ v: 1, cls: 'bulwark', name: 'Old', level: 12, deepest: 9 })!; assert.equal(old.floor, 9, 'a character from before floors were remembered starts where it had reached, as upgrade() has it'); assert.deepEqual(old.brews, { mend: 2 })
  const bank = S.emptyBank(); bank.gold = 5; bank.mats = { iron: 3 }; bank.items = Array.from({ length: S.BANK_MAX }, () => S.rollItem(r, 30, 200, 2)); assert.deepEqual(bare(S.cleanBank(JSON.parse(JSON.stringify(bank)))), bare(bank))
})
test('the Overdue that took your things is there when you go back for them online, whoever you go with', () => {
  const owed = (name: string, depth: number) => { const p = S.newProfile('bulwark', name); p.deepest = 9; p.grudge = { kind: 'rustling', level: 5, depth, name: `Old ${name}`, gear: [S.rollItem({ s: 4 }, 5, 0)] }; return p }
  // a room is dug before anyone is in it, so it cannot know whose grudge to put there until they arrive
  const r = new Room('G', 3, () => .4, false, true), a = r.join(owed('Ash', 3), 'a', null, 'c1')!, b = r.join(owed('Bee', 3), 'b', null, 'c2')!, c = r.join(owed('Cai', 7), 'c', null, 'c3')!, mine = (n: string) => r.world.enemies.filter(e => e.title === `Old ${n}`)
  assert.equal(mine('Ash').length, 1); assert.equal(mine('Bee').length, 1); assert.equal(mine('Cai').length, 0); assert.ok(mine('Ash')[0]!.overdue)
  r.drop(a); r.resume('a', null); r.rise(a); assert.equal(mine('Ash').length, 1, 'once, however often they come and go')
  const e = mine('Bee')[0]!; e.hp = 1; e.stun = 9; b.pl.x = e.x - 1; b.pl.y = e.y; b.pl.iframes = 9; for (let i = 0; i < 40 && b.pl.p.grudge; i++) { r.input(b, r.floor, i + 1, [S.packInput({ ...S.noInput(), ax: 1, ay: 0, use: [true, false, false, false] })]); r.step() }
  assert.equal(b.pl.p.grudge, null); assert.ok(r.world.drops.some(d => d.who === b.id && d.item)); assert.ok(a.pl.p.grudge, 'and nobody else gets theirs back by it'); void c
  // going down together, each finds their own
  const d = new Room('H', 2, () => .4, false, true), [x, y] = d.join(owed('Dee', 3), 'd', null, 'c4') && d.join(owed('Eve', 3), 'e', null, 'c5') ? d.world.map.exit : [0, 0]; d.world.enemies = []; d.world.hold!.done = true
  for (const s of d.seats.values()) { s.pl.x = x; s.pl.y = y } const s = [...d.seats.values()][0]!; for (let i = 0; i < 6 && d.world.depth === 2; i++) { d.input(s, d.floor, i + 1, [S.packInput({ ...S.noInput(), interact: i > 3 })]); d.step() }
  for (let i = 0; i < 12 && d.world.depth === 2; i++) d.step(); assert.equal(d.world.depth, 3); assert.deepEqual(d.world.enemies.filter(q => q.title).map(q => q.title).sort(), ['Old Dee', 'Old Eve'])
})
