import assert from 'node:assert/strict'
import test from 'node:test'
import { BANK_MAX, CLASSES, cleanAct, cleanBank, DEBTORS, emptyBank, floorSum, flow, makeCity, makePlayer, makeWorld, newProfile, NPCS, ownTown, perform, rollItem, sellValue, starterWeapon, STASH_MAX } from '@underlight/shared'
import type { Act, Bank, ClassId, Down, Item } from '@underlight/shared'
import { Accounts } from '../src/accounts.ts'
import { LocalStore } from '../src/store.ts'
import { Room } from '../src/room.ts'

const loot = (n: number): Item => rollItem({ s: n * 977 + 5 }, 5, 20), spot = (id: string) => { const v = NPCS.findIndex(n => n.id === id), p = makeCity().props.find(q => q.kind === 'npc' && q.v === v)!; return [p.x, p.y] as const }
const town = (bank: Bank = emptyBank()) => { const heard: Down[] = [], r = new Room('TOWN', 0, () => .3, false, true), s = r.join(newProfile('bulwark', 'Ash'), 'a', m => heard.push(structuredClone(m)), 'c1', bank)!, go = (id: string) => { [s.pl.x, s.pl.y] = spot(id) }; return { r, s, heard, go, p: s.pl.p, bank } }

test('everyone in town can be walked up to, and so can the people you free', () => {
  const m = makeCity(), d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), w = makeWorld(0, 1, []), sum = floorSum(w); ownTown(w.map, Object.fromEntries(DEBTORS.map(q => [q.id, 'freed'])))
  const folk = w.map.props.filter(q => q.kind === 'npc'); assert.equal(folk.length, NPCS.length + DEBTORS.length); assert.notEqual(floorSum(w), sum, 'so the sum must be taken first')
  for (const q of folk) { let near = false; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (d[y * m.w + x]! >= 0 && Math.hypot(x + .5 - q.x, y + .5 - q.y) < 1.6) near = true; assert.ok(near, `nobody can reach ${q.v}`) }
  ownTown(w.map, { maren: 'freed' }); assert.equal(w.map.props.filter(q => q.kind === 'npc').length, folk.length, 'twice adds nobody twice')
  for (let i = 0; i < NPCS.length; i++) for (let k = 0; k < i; k++) { const [a, b] = [folk[i]!, folk[k]!]; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 3.8, 'nobody stands on another') }
})
test('every trade works beside the right person, and nowhere else', () => {
  const { r, s, go, p, bank } = town(); p.gold = 1e5; p.stash = [loot(1), loot(2), loot(3)]; p.mats = { iron: 99, wood: 99 } as never; p.folk.orr = 'freed'; p.nodes = [...p.nodes, 'x']; const it = p.stash[0]!.id
  const all: [string, Act][] = [['odile', { do: 'guild', id: 'ledger' }], ['odile', { do: 'bounty' }], ['brannoch', { do: 'forge', slot: 'weapon' }], ['tolliver', { do: 'store', id: it }], ['tolliver', { do: 'fetch', id: it }], ['tolliver', { do: 'gold', n: 500 }], ['tolliver', { do: 'mats', into: true }], ['pim', { do: 'sell', id: it }], ['sister', { do: 'respec' }]]
  const look = () => JSON.stringify([p, bank.items, bank.gold, bank.mats])
  for (const [who, a] of all) { const was = look(); s.pl.x = 32; s.pl.y = 29.6; r.act(s, a); assert.equal(look(), was, `${a.do} from across town`); go(who); r.act(s, a); assert.notEqual(look(), was, a.do) }
  // Orr deals only with those who freed him
  const o = makeWorld(0, 1, []); ownTown(o.map, { orr: 'freed' }); const q = o.map.props.find(z => z.kind === 'npc' && z.v >= NPCS.length)!; [s.pl.x, s.pl.y] = [q.x, q.y]; const want = s.pl.shelf![0]!, gold = p.gold
  p.folk.orr = 'taken'; r.act(s, { do: 'buy', id: want.id }); assert.equal(p.gold, gold); p.folk.orr = 'freed'; r.act(s, { do: 'buy', id: want.id }); assert.ok(p.gold < gold && p.stash.some(z => z.id === want.id)); r.act(s, { do: 'buy', id: want.id }); assert.equal(p.stash.filter(z => z.id === want.id).length, 1)
  const deep = makeWorld(1, 1, [s.pl]); assert.equal(perform(deep, s.pl, { do: 'gold', n: -5 }), false, 'no bank underground')
})
test('orders that make no sense are thrown away', () => {
  for (const a of [{ do: 'gold', n: .5 }, { do: 'gold', n: '5' }, { do: 'gold', n: Infinity }, { do: 'gold' }, { do: 'guild', id: '__proto__' }, { do: 'guild', id: 'nope' }, { do: 'forge', slot: 'nose' }, { do: 'store' }, { do: 'fetch', id: 'x'.repeat(200) }]) assert.equal(cleanAct(a), null, JSON.stringify(a))
  const { r, s, go, p, bank } = town(); go('tolliver'); p.gold = 50; for (const n of [0, -10, -1e12]) r.act(s, { do: 'gold', n }); assert.deepEqual([p.gold, bank.gold], [50, 0]); r.act(s, { do: 'gold', n: 1e12 }); assert.deepEqual([p.gold, bank.gold], [0, 50]); r.act(s, { do: 'gold', n: -1e12 }); assert.deepEqual([p.gold, bank.gold], [50, 0])
  assert.deepEqual(cleanBank({ items: [{ name: 'nonsense' }, null, 5], gold: -4, mats: { gold: 9 } }), emptyBank()); assert.deepEqual(cleanBank(null), emptyBank())
})
test('borrowed weapons cannot be turned into gold', () => {
  const { r, s, go, p } = town(); go('pim'); const gold = p.gold; for (let i = 0; i < 5; i++) { r.act(s, { do: 'shed', slot: 'weapon' }); r.act(s, { do: 'loan' }); r.act(s, { do: 'loan' }) }
  assert.equal(new Set(p.stash.map(i => i.id)).size, p.stash.length); for (const i of [...p.stash]) r.act(s, { do: 'sell', id: i.id }); assert.deepEqual([p.stash.length, p.gold], [0, gold]); for (const c of Object.keys(CLASSES)) assert.equal(sellValue(starterWeapon(c as ClassId)), 0)
})
test('full boxes refuse, and nothing is lost or copied', () => {
  const { r, s, go, p, bank } = town(); go('tolliver'); bank.items = Array.from({ length: BANK_MAX }, (_, i) => ({ ...loot(i), id: 'b' + i })); p.stash = [{ ...loot(500), id: 'mine' }]
  r.act(s, { do: 'store', id: 'mine' }); assert.deepEqual([p.stash.length, bank.items.length], [1, BANK_MAX]); p.stash = Array.from({ length: STASH_MAX }, (_, i) => ({ ...loot(i), id: 's' + i })); r.act(s, { do: 'fetch', id: 'b0' }); assert.deepEqual([p.stash.length, bank.items.length], [STASH_MAX, BANK_MAX])
  bank.items = [{ ...loot(1), id: 'same' }]; p.stash = [{ ...loot(2), id: 'same' }]; r.act(s, { do: 'store', id: 'same' }); assert.equal(new Set(bank.items.map(i => i.id)).size, 2)
})
test('two of your characters share one box, and each sees the other use it', () => {
  const bank = emptyBank(), t = town(bank), heard: Down[] = [], o = t.r.join(newProfile('ravager', 'Bryn'), 'b', m => heard.push(structuredClone(m)), 'c2', bank)!; for (let i = 0; i < 6; i++) t.r.step()
  const till = () => heard.filter(m => m.k === 't').at(-1) as Extract<Down, { k: 't' }>; assert.equal(till().bank!.items.length, 0); assert.equal(till().shelf!.length, 4)
  t.p.stash = [{ ...loot(1), id: 'gift' }]; t.go('tolliver'); t.r.act(t.s, { do: 'store', id: 'gift' }); for (let i = 0; i < 6; i++) t.r.step(); assert.equal(till().bank!.items[0]!.id, 'gift')
  ;[o.pl.x, o.pl.y] = spot('tolliver'); t.r.act(o, { do: 'fetch', id: 'gift' }); t.r.act(t.s, { do: 'fetch', id: 'gift' }); assert.deepEqual([o.pl.p.stash.length, t.p.stash.length, bank.items.length], [1, 0, 0])
})
test('the box and the characters are written together, through hiccups and hurried exits', async () => {
  const store = new LocalStore(), a = new Accounts(store); a.pause = 1; const S = (await a.create('1', 'Ash', 'password one')).session, one = (await a.born(S, 'bulwark', 'Rook')).chars[0]!.id, two = (await a.born(S, 'ravager', 'Bryn')).chars.find(c => c.p.name === 'Bryn')!.id
  const real = store.keep.bind(store); let fails = 0, calls = 0, busy = 0; store.keep = async (...q) => { calls++; assert.equal(++busy, 1, 'one write at a time'); await new Promise(r => setTimeout(r, 2)); busy--; if (fails-- > 0) throw new Error('hiccup'); return real(...q) }
  const x = await a.take(S, one), y = await a.take(S, two); assert.equal(x.bank, y.bank, 'one box'); x.p.stash = [{ ...loot(1), id: 'gift' }]; x.p.gold = 70
  const total = async () => { const cs = (await a.again(S)).chars; return cs.reduce((n, c) => n + c.p.stash.length, 0) + cleanBank(await store.bank((store as unknown as { b: { accounts: { id: string }[] } }).b.accounts[0]!.id)).items.length }
  a.save(one, x.p, false); await a.settled(); assert.equal(await total(), 1)
  fails = 2; const { bankItem } = await import('@underlight/shared')
  for (let i = 0; i < 20; i++) { const [p, id] = i % 4 === 1 || i % 4 === 2 ? [y.p, two] : [x.p, one], it = (p.stash[0] ?? x.bank.items[0])!; bankItem(p, x.bank, it.id, !!p.stash.length); a.save(id, p, false) }
  await a.settled(); assert.ok(calls < 12, `${calls} writes for 21 saves`); assert.equal(await total(), 1, 'still exactly one of it')
  // gone, and straight back: must wait for the write, then find what was just saved
  x.p.gold = 555; a.save(one, x.p, true); await assert.rejects(a.take(S, one), /still in a room/); await a.settled(); await new Promise(r => setTimeout(r, 5)); assert.equal((await a.take(S, one)).p.gold, 555)
  a.save(one, x.p, true); a.save(two, y.p, true); await a.settled(); await new Promise(r => setTimeout(r, 5)); assert.equal(a.playing.size, 0); assert.equal((a as unknown as { desks: Map<string, unknown> }).desks.size, 0, 'nothing left open')
})
