import assert from 'node:assert/strict'
import test from 'node:test'
import * as S from '@underlight/shared'
import type { Down, LobbyNews, Profile } from '@underlight/shared'
import { Room } from '../src/room.ts'
import { Lobby, PARTY } from '../src/lobby.ts'

const spot = (w: S.World, from: number) => { const m = w.map; for (let x = Math.floor(m.w * from); x < m.w - 4; x++) for (let y = 6; y < m.h - 6; y++) { let ok = true; for (let a = -2; a < 5; a++) for (let b = -2; b < 3; b++) if (S.solidAt(m, x + a, y + b)) ok = false; if (ok && (from < .3 || S.outAt(x) > .6)) return [x + .5, y + .5] as const } throw new Error('no room') }
const field = (la = 20, lb = 20, far = true) => {
  const mk = (c: S.ClassId, id: string, lv: number) => { const p = S.newProfile(c, id); p.level = lv; const pl = S.makePlayer(id, p); return pl }, a = mk('bulwark', 'a', la), b = mk('duellist', 'b', lb), w = S.makeWorld(12, 5, [a, b], true); w.open = true; w.enemies = []; delete w.sky
  const [x, y] = spot(w, far ? .6 : .05); a.x = x; a.y = b.y = y; b.x = x + 1; return { w, a, b }
}
const swing = (w: S.World, id: string, s: number, ax = 1) => { const ev: S.GameEvent[] = []; for (let i = 0; i < s * 60; i++) { S.step(w, { [id]: { ...S.noInput(), ax, ay: 0, use: [true, false, false, false] } }, 1 / 60); ev.push(...w.events); w.events = []; w.enemies = [] } return ev }
test('strangers can only be hurt past the last marker, never by the gate, and never by friends', () => {
  let { w, a, b } = field(20, 20, false); swing(w, 'a', 2); assert.equal(b.hp, b.s.maxHp)
  ;({ w, a, b } = field()); a.team = b.team = 'us'; swing(w, 'a', 2); assert.equal(b.hp, b.s.maxHp)
  ;({ w, a, b } = field()); delete w.open; swing(w, 'a', 2); assert.equal(b.hp, b.s.maxHp)
  ;({ w, a, b } = field()); swing(w, 'a', 1); assert.ok(b.hp < b.s.maxHp); assert.equal(a.hp, a.s.maxHp)
})
test('a much stronger player cannot start on a new one, but can answer', () => {
  const { w, a, b } = field(40, 12); swing(w, 'a', 1.5); assert.equal(b.hp, b.s.maxHp); swing(w, 'b', 1.2, -1); assert.ok(a.hp < a.s.maxHp); a.x = b.x - 1; a.y = b.y; swing(w, 'a', 1); assert.ok(b.hp < b.s.maxHp)
})
test('a fight takes a few seconds, not one blow, for every class', () => {
  const out: string[] = []; for (const c of Object.keys(S.CLASSES) as S.ClassId[]) { const { w, a, b } = field(); const p = S.newProfile(c, 'a'); p.level = 20; Object.assign(a, S.makePlayer('a', p), { x: a.x, y: a.y }); let t = 0; for (; t < 60 && !b.dead; t += .25) { b.x = a.x + 1.2; b.y = a.y; swing(w, 'a', .25) } out.push(`${c} ${t}`); assert.ok(t >= 2 && t < 45, `${c} took ${t}`) } console.log('# seconds to win standing still: ' + out.join(', '))
})
test('the winner takes a share and one thing; the loser keeps the rest, and what they wear', () => {
  const { w, a, b } = field(), gear = JSON.stringify(b.p.gear), it = (s: number) => S.rollItem({ s }, 5, 0); b.purse = 100; b.sack = { iron: 10 }; b.pack = [it(1), it(2), it(3)]; b.hp = 1; const ev = swing(w, 'a', 1.5)
  assert.ok(b.dead); assert.equal(b.purse, 60); assert.equal(b.sack.iron, 6); assert.equal(b.pack.length, 2); assert.equal(JSON.stringify(b.p.gear), gear); assert.equal(a.sack.iron, 4); assert.equal(a.purse + w.drops.reduce((n, d) => n + d.gold, 0), 40)
  assert.equal(a.pack.length + w.drops.filter(d => d.item).length, 1); assert.ok(w.drops.every(d => d.who === 'a')); assert.equal(a.heat, 1); const d = ev.find(e => e.t === 'dead'); assert.ok(d?.t === 'dead' && d.robbed)
})
test('answering an attack does not make you wanted, and the wanted lose more', () => {
  const { w, a, b } = field(); swing(w, 'a', .6); a.hp = 1; a.heat = 2; a.purse = 100; a.x = b.x - 1; a.y = b.y; swing(w, 'b', 1.5, -1); assert.ok(a.dead); assert.equal(a.purse, 25); assert.equal(b.heat, 0)
})
test('a creature killing you is still an ordinary death', () => { const { w, b } = field(); b.purse = 50; S.die(w, b, 'a bog', false); assert.equal(b.purse, 0) })
test('the shared Reach seats strangers, tells them about each other, and keeps haul through a robbery', () => {
  const r = new Room('OPEN', 12, () => .3, true, true, true), got: Down[][] = [[], []]; const s = got.map((g, i) => r.join(S.newProfile('bulwark', 'P' + i), 't' + i, m => g.push(m), 'c' + i)!); assert.notEqual(s[0]!.pl.team, s[1]!.pl.team); assert.ok(r.world.open)
  for (let i = 0; i < 40; i++) r.step(); assert.ok(got[0]!.some(m => m.k === 's' && m.ev?.some(e => e.t === 'breach' && e.name === 'P1')))
  assert.equal(r.join(S.newProfile('bulwark', 'X'), 'z', () => {}), null)
  const u = ['x', 'y'].map(t => r.join(S.newProfile('ravager', t), t, () => {}, t, null, 'party Q')!); assert.equal(u[0]!.pl.team, u[1]!.pl.team)
})
test('the waiting room: six at most, the leader chooses, everyone else says yes', () => {
  const l = new Lobby('ABCD'), seen: LobbyNews[] = [], p = (n: number): Profile => { const q = S.newProfile('bulwark', 'N' + n); q.deepest = 5; q.floor = 3; return q }
  const m = Array.from({ length: PARTY }, (_, i) => l.add({ id: 'c' + i, p: p(i) }, 's', i ? () => {} : n => seen.push(n))!); assert.equal(PARTY, 6); assert.equal(l.add({ id: 'c9', p: p(9) }, 's', () => {}), null); assert.equal(l.members.length, 6)
  l.pick(m[1]!, 'reach', 1); assert.equal(l.where, 'floor'); l.pick(m[0]!, 'floor', 99); assert.equal(l.depth, 5); assert.equal(l.waiting().length, 5); for (const q of m.slice(1)) l.ready(q, true); assert.equal(l.waiting().length, 0); l.pick(m[0]!, 'reach', 1); assert.equal(l.waiting().length, 5)
  l.remove(m[0]!); assert.equal(l.lead, m[1]); const last = seen.at(-1)!; assert.ok(last.k === 'lobby' && last.members.length === 6 && !JSON.stringify(last).includes('stash'))
})
test('your light is for your friends: a stranger is not healed, shielded or stood back up by it', () => {
  const legend = (id: string): S.Item => { const l = S.LEGENDS.find(q => q.id === id)!, b = S.BASES.find(q => q.name === l.base)!; return { id: 'L' + id, name: l.name, legend: id, slot: b.slot, rarity: 4, ilvl: 10, power: b.power ? 40 : 0, mods: {}, forged: 0 } }
  for (const friends of [false, true]) {
    const { w, a, b } = field(); const p = S.newProfile('wickpriest', 'a'); p.level = 20; p.gear.weapon = legend('longvigil'); p.gear.off = legend('kindlywall'); Object.assign(a, S.makePlayer('a', p), { x: a.x, y: a.y, focus: 999 }); if (friends) a.team = b.team = 'us'
    b.purse = 0; S.die(w, b, 'a bog', false); for (let i = 0; i < 6; i++) S.step(w, { a: { ...S.noInput(), relics: [true, true] } }, 1 / 60); assert.equal(b.dead, !friends); assert.equal(b.barrier > 0, friends)
    b.dead = false; b.hp = 10; b.barrier = 0; a.cds = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) S.step(w, { a: { ...S.noInput(), use: [false, true, true, false] } }, 1 / 60); assert.equal(b.hp > 20, friends); assert.equal(b.barrier > 0, friends)
  }
})
test('an ability that lands in many pieces at once is still not one blow', () => {
  const legend = (id: string): S.Item => { const l = S.LEGENDS.find(q => q.id === id)!, b = S.BASES.find(q => q.name === l.base)!; return { id: 'L' + id, name: l.name, legend: id, slot: b.slot, rarity: 4, ilvl: 10, power: b.power ? 40 : 0, mods: {}, forged: 0 } }
  // fourteen cracks from one axe blow all start under the feet of whoever is standing next to it
  for (const [cls, id] of [['ravager', 'mountainstemper'], ['stillhand', 'openhand'], ['wickpriest', 'kneelingsun']] as const) {
    const { w, a, b } = field(); const p = S.newProfile(cls, 'a'); p.level = 20; p.gear.weapon = legend(id); Object.assign(a, S.makePlayer('a', p), { x: a.x, y: a.y, focus: 999 })
    let t = 0; for (; t < 600 && !b.dead; t++) { const hp = b.hp; S.step(w, { a: { ...S.noInput(), ax: 1, ay: 0, relics: [t === 0, false] } }, 1 / 60); b.hp = Math.min(b.hp, hp); w.events = [] }
    assert.ok(t / 60 >= 1.9, `${id} killed from full life in ${(t / 60).toFixed(2)}s`); assert.ok(b.hp < b.s.maxHp * .6, `${id} still hurts`)
  }
})
