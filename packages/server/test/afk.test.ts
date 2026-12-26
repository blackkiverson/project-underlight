import assert from 'node:assert/strict'
import test from 'node:test'
import { newProfile, noInput, packInput } from '@underlight/shared'
import type { Down } from '@underlight/shared'
import { AFK, AFK_WARN, Room } from '../src/room.ts'
const seat = (r: Room, n: string, char?: string) => { const got: Down[] = [], s = r.join(newProfile('bulwark', n), n, m => { if (m.k === 'afk' || m.k === 'out') got.push(m) }, char)!; return { s, got } }
const quiet = (char?: string) => { const r = new Room('T', 1, () => .4, false, !!char); const a = seat(r, 'Ash', char), b = seat(r, 'Bee', char && char + 'b'); r.world.enemies = []; return { r, a, b } }

test('half an hour, with two minutes of warning', () => { assert.equal(AFK, 30 * 60 * 60); assert.equal(AFK_WARN, 2 * 60 * 60) })
test('somebody who does nothing is counted down each second, then taken out; others stay', () => {
  const { r, a, b } = quiet(); a.s.still = AFK - AFK_WARN - 60; let n = 1; for (let i = 0; i < AFK_WARN + 120; i++) { if (r.seats.has(a.s.id)) r.input(a.s, 0, n, [packInput(noInput())]); r.input(b.s, 0, n++, [packInput({ ...noInput(), mx: i % 2 ? 1 : -1 })]); r.step() }
  const left = a.got.filter(m => m.k === 'afk').map(m => (m as { left: number }).left); assert.deepEqual(left, Array.from({ length: 120 }, (_, i) => 120 - i)); assert.equal(a.got.at(-1)!.k, 'out'); assert.ok(!r.seats.has(a.s.id)); assert.ok(r.seats.has(b.s.id)); assert.equal(b.got.length, 0)
})
test('anything they do during the warning stops it', () => {
  for (const back of [(r: Room, s: Parameters<Room['here']>[0]) => r.here(s), (r: Room, s: Parameters<Room['here']>[0]) => r.input(s, 0, 1, [packInput({ ...noInput(), mx: 1 })]), (r: Room, s: Parameters<Room['here']>[0]) => r.act(s, { do: 'nothing' })]) {
    const { r, a } = quiet(); a.s.still = AFK - 3600; for (let i = 0; i < 61; i++) r.step(); assert.ok(a.got.length); back(r, a.s); assert.deepEqual(a.got.at(-1), { k: 'afk', left: 0 }); assert.ok(a.s.still < 5); for (let i = 0; i < 3700; i++) r.step(); assert.ok(r.seats.has(a.s.id))
  }
})
test('a saved character is written down with what they carried, once', () => {
  const { r, a } = quiet('c1'); const kept: { done: boolean; gold: number }[] = []; r.keep = (s, done) => { if (s === a.s) kept.push({ done, gold: s.pl.p.gold }) }; a.s.pl.purse = 50; const had = a.s.pl.p.gold; a.s.still = AFK - 2; for (let i = 0; i < 900; i++) r.step()
  assert.ok(!r.seats.has(a.s.id)); const end = kept.filter(k => k.done); assert.equal(end.length, 1); assert.equal(end[0]!.gold, had + 50)
})
