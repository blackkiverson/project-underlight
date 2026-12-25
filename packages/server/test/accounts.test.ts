import assert from 'node:assert/strict'
import test from 'node:test'
import { ENEMIES, newProfile, noInput, packInput, rollItem } from '@underlight/shared'
import { Accounts, CHARS_MAX, Limit } from '../src/accounts.ts'
import { LocalStore } from '../src/store.ts'
import { LINGER, Room } from '../src/room.ts'

const fresh = () => new Accounts(new LocalStore())
test('sign up, sign in, and nothing readable is stored', async () => {
  const a = fresh(), s = await a.create('1', 'Ash Vale', 'correct horse'); assert.ok(s.session && s.recovery)
  const kept = JSON.stringify((a.store as unknown as { b: unknown }).b); for (const secret of ['correct horse', s.session!, s.recovery!, s.recovery!.replaceAll('-', '')]) assert.ok(!kept.includes(secret))
  assert.equal((await a.enter('1', '  ash   VALE ', 'correct horse')).name, 'Ash Vale')
  await assert.rejects(a.enter('1', 'Ash Vale', 'wrong horse'), /do not match/); await assert.rejects(a.enter('1', 'Nobody Here', 'correct horse'), /do not match/)
  await assert.rejects(a.create('1', 'ASH VALE', 'another pass'), /taken/)
  for (const bad of ['', 'ab', 'x'.repeat(17), '<b>hi</b>', null, 5]) await assert.rejects(a.create('1', bad, 'long enough'), /3 to 16/); await assert.rejects(a.create('1', 'Bryn', 'short'), /8 characters/)
})
test('a recovery code works once, and signs other devices out', async () => {
  const a = fresh(), s = await a.create('1', 'Ash', 'first password'); await assert.rejects(a.recover('1', 'Ash', 'AAAA-AAAA-AAAA-AAAA', 'second password'), /do not match/)
  const t = await a.recover('1', 'ash', s.recovery!.toLowerCase(), 'second password'); assert.notEqual(t.recovery, s.recovery)
  await assert.rejects(a.again(s.session), /Sign in again/); await assert.rejects(a.enter('1', 'Ash', 'first password')); await a.enter('1', 'Ash', 'second password'); await assert.rejects(a.recover('1', 'Ash', s.recovery!, 'third password'), /do not match/)
  await a.leave(t.session); await assert.rejects(a.again(t.session), /Sign in again/); for (const bad of [null, '', 'x', { a: 1 }, 'f'.repeat(64)]) await assert.rejects(a.again(bad), /Sign in again/)
})
test('guessing is slowed down', async () => {
  const a = fresh(); await a.create('1', 'Ash', 'right password'); let stopped = false; for (let i = 0; i < 14; i++) await a.enter('9', 'Ash', 'guess number ' + i).catch(e => { stopped ||= /Too many/.test(e.message) }); assert.ok(stopped)
  const l = new Limit(2, 1000); assert.ok(l.ok('x', 0) && l.ok('x', 1) && !l.ok('x', 2) && l.ok('y', 2) && l.ok('x', 1002))
})
test('characters start fresh, belong to one account, and can only be in one place', async () => {
  const a = fresh(), s = await a.create('1', 'Ash', 'password one'), o = await a.create('1', 'Bryn', 'password two')
  const c = (await a.born(s.session, 'ravager', '<Rook>')).chars[0]!; assert.equal(c.p.level, 1); assert.equal(c.p.name, 'Rook'); await assert.rejects(a.born(s.session, '__proto__', 'x'), /class/)
  await assert.rejects(a.take(o.session, c.id), /not yours/); assert.equal((await a.forget(o.session, c.id)).chars.length, 0); assert.equal((await a.again(s.session)).chars.length, 1, 'someone else cannot delete it')
  await a.take(s.session, c.id); await assert.rejects(a.take(s.session, c.id), /still in a room/); await assert.rejects(a.forget(s.session, c.id), /playing/); a.playing.clear()
  for (let i = 1; i < CHARS_MAX; i++) await a.born(s.session, 'bulwark', 'n' + i); await assert.rejects(a.born(s.session, 'bulwark', 'one more'), /already/)
  await assert.rejects(a.erase('1', s.session, 'not it at all'), /not right/); await a.erase('1', s.session, 'password one'); await assert.rejects(a.enter('1', 'Ash', 'password one')); assert.equal((await a.enter('1', 'Bryn', 'password two')).name, 'Bryn')
})
test('what a saved character wins is kept, and what they lose is lost', () => {
  const kept: { p: ReturnType<typeof newProfile>; done: boolean }[] = [], r = new Room('KEEP', 1, () => .3, false, true); r.keep = (s, done) => kept.push({ p: structuredClone(s.pl.p), done })
  assert.equal(r.join(newProfile('bulwark', 'Copy'), 'z', () => {}), null, 'copies cannot come in'); r.world.enemies = []
  const loot = () => rollItem({ s: 5 }, 3, 0), s = r.join(newProfile('bulwark', 'Ash'), 'a', () => {}, 'c1')!; s.pl.pack.push(loot()); s.pl.purse = 40; const gold = s.pl.p.gold
  r.quit(s); assert.deepEqual([kept.at(-1)!.done, kept.at(-1)!.p.stash.length, kept.at(-1)!.p.gold], [true, 1, gold + 40])
  const t = r.join(newProfile('bulwark', 'Ash'), 'b', () => {}, 'c1')!; t.pl.pack.push(loot()); t.pl.dead = true; r.quit(t); assert.equal(kept.at(-1)!.p.stash.length, 0, 'the dead bring nothing home')
  assert.equal(new Room('X', 1).join(newProfile('bulwark', 'Ash'), 'c', () => {}, 'c1'), null, 'and saved characters stay out of rooms for copies')
})
test('nobody can vanish out of a fight', () => {
  const r = new Room('FLEE', 1, () => .3, false, true); let done = false; r.keep = (_, d) => { done ||= d }; const s = r.join(newProfile('bulwark', 'Ash'), 'a', () => {}, 'c1')!, e = r.world.enemies[0]!
  r.world.enemies = [e]; Object.assign(e, { x: s.pl.x + 3, y: s.pl.y, state: 'chase', stun: 1e9, hp: 1e6 }); r.quit(s); assert.ok(!done && r.seats.size === 1); for (let i = 0; i <= LINGER + 1; i++) r.step(); assert.ok(done && !r.seats.size)
  void ENEMIES; void noInput; void packInput
})
test('the shared town has no staircase, and gear changes there reach the vault', () => {
  const r = new Room('TOWN', 0, Math.random, false, true), p = newProfile('bulwark', 'Ash'), s = r.join(p, 'a', () => {}, 'c1')!; assert.equal(r.world.depth, 0); assert.equal(r.most, 8)
  r.act(s, { do: 'shed', slot: 'weapon' }); assert.equal(s.pl.p.stash.length, 1); assert.ok(!s.pl.p.gear.weapon); r.act(s, { do: 'equip', id: s.pl.p.stash[0]!.id }); assert.ok(s.pl.p.gear.weapon)
})
