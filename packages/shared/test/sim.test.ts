import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { shapeOf, BIOMES, GRAND, GROUND, biomeOf, cleanCarried, cleanProfile, canUse, retrain, allocate, BASES, bankHaul, dungeonOf, MASTER, ROSTER, CLASSES, derive, die, ENEMIES, equip, flow, makeCity, makePlayer, makeWorld, newProfile, NPCS, noInput, overdueChance, respec, rollItem, slotFor, SLOT_AFFIXES, spawn, step, TREE, TREE_NODES, unequip, DEBTORS, dropItem, gainXp, inHouse, reachable, settle, solidAt, upgrade, xpFor, WARDENS } from '../src/index.ts'
import type { ClassId, Profile, World } from '../src/index.ts'

const run = (w: World, secs: number, inp = noInput()) => { for (let t = 0; t < secs * 60; t++) step(w, { a: inp }, 1 / 60) }

test('every floor is fully connected', () => {
  for (let s = 1; s <= 200; s++) {
    const w = makeWorld(1 + (s % 12), s * 7919, [makePlayer('a', newProfile('bulwark', 'T'))]), m = w.map
    const d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999)
    assert.ok(d[Math.floor(m.exit[1]) * m.w + Math.floor(m.exit[0])]! > 5, `exit seed ${s}`)
    for (const e of w.enemies) assert.ok(d[Math.floor(e.y) * m.w + Math.floor(e.x)]! >= 0, `enemy seed ${s}`)
  }
})
test('every biome lays out whole floors: nothing walkable is cut off, holes never block sight, corridors stay clear', () => {
  for (let s = 0; s < 210; s++) {
    const m = makeWorld(1 + s % 21, 31 + s * 6151, [makePlayer('a', newProfile('bulwark', 'T'))]).map, d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), B = biomeOf(1 + s % 21), known = new Set([...B.stands, ...B.litter, ...GRAND, 'mark', 'beam', 'stairs', 'npc'])
    for (let i = 0; i < d.length; i++) {
      if (!m.solid[i]) assert.ok(d[i]! >= 0, `${B.id}: floor cut off, seed ${s}`)
      if (m.ground[i] === GROUND.pit) assert.equal(m.solid[i], 2, `${B.id}: a hole must be a low obstacle`)
      if (m.ground[i] === GROUND.path) assert.equal(m.solid[i], 0, `${B.id}: something stands in a corridor`)
    }
    for (const p of m.props) assert.ok(known.has(p.kind), `${B.id}: ${p.kind}`)
  }
})
test('every boss has a hall worth fighting in: wide, open in the middle, far from the start, with one way in', () => {
  for (let s = 0; s < 210; s++) {
    const m = makeWorld(1 + s % 21, 77 + s * 4801, [makePlayer('a', newProfile('bulwark', 'T'))]).map, h = m.hall!, d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), id = `floor ${1 + s % 21} seed ${s}`, on = (x: number, y: number) => m.solid[y * m.w + x]!
    assert.ok(h.w >= 21 && h.w <= 24 && h.h >= 15 && h.h <= 17, id)
    let open = 0; for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) { if (!on(x, y)) open++; else assert.ok(Math.min(x - h.x, h.x + h.w - 1 - x, y - h.y, h.y + h.h - 1 - y) < 5 && m.ground[y * m.w + x] !== GROUND.pit, id); if (on(x, y) && x > h.x + 6 && x < h.x + h.w - 7) assert.ok(y < h.y + 2 || y > h.y + h.h - 3, id) }
    assert.ok(open > h.w * h.h * .8, `${id} ${open / h.w / h.h}`)
    let doors = 0, was = false; const ring: [number, number][] = []; for (let x = h.x - 1; x <= h.x + h.w; x++) ring.push([x, h.y - 1]); for (let y = h.y; y <= h.y + h.h; y++) ring.push([h.x + h.w, y]); for (let x = h.x + h.w - 1; x >= h.x - 1; x--) ring.push([x, h.y + h.h]); for (let y = h.y + h.h - 1; y >= h.y; y--) ring.push([h.x - 1, y])
    for (const [x, y] of ring) { const o = !on(x, y); if (o && !was) doors++; was = o } assert.equal(doors, 1, id)
    const all = [...d].filter(n => n >= 0).sort((a, b) => a - b); assert.ok(d[Math.floor(m.exit[1]) * m.w + Math.floor(m.exit[0])]! > all[Math.floor(all.length * .5)]!, `${id}: too near`)
  }
})
test('every kind of thing a floor can hold has art', () => {
  // the art needs a canvas, so this only checks that each kind is drawn somewhere
  const art = ['props', 'places'].map(f => readFileSync(new URL(`../../client/src/${f}.ts`, import.meta.url), 'utf8')).join('')
  for (const k of new Set([...BIOMES.flatMap(b => [...b.stands, ...b.litter]), ...GRAND])) assert.ok(art.includes(`case '${k}'`), k)
})
test('every weapon has a picture: its own, or one it borrows however far along', () => {
  // the gear screen stopped opening for anyone holding one of the fifty items that look like another, and two borrow from a borrower
  const shapes = readFileSync(new URL('../../client/src/portrait.ts', import.meta.url), 'utf8').split('\n').find(l => l.startsWith('const SPAN'))!
  for (const b of BASES) { const s = shapeOf(b.name); assert.ok(!BASES.find(q => q.name === s)!.like, b.name); assert.equal(BASES.find(q => q.name === s)!.slot, b.slot, b.name); if (b.slot === 'weapon') assert.ok(shapes.includes(`'${s}':`) || new RegExp(`[{,] ${s}:`).test(shapes), `${b.name} looks like ${s}, which has no shape`) }
  assert.equal(shapeOf('Storm Chips'), 'Weighted Purse'); assert.equal(shapeOf('Frostfern Wand'), 'Crooked Staff')
  assert.ok(/shapeOf\(named\)/.test(readFileSync(new URL('../../client/src/portrait.ts', import.meta.url), 'utf8')), 'and the icon looks it up itself, whoever asks')
})
test('every townsperson and the shaft can be walked to', () => {
  const m = makeCity(), d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999)
  const near = (x: number, y: number) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => d[(Math.floor(y) + b) * m.w + Math.floor(x) + a]! >= 0))
  assert.ok(near(m.exit[0], m.exit[1]))
  m.props.filter(p => p.kind === 'npc').forEach(p => assert.ok(near(p.x, p.y), NPCS[p.v]!.name))
})
test('the web is connected, symmetric and refundable', () => {
  const seen = new Set(['a0-0']), q = ['a0-0']
  while (q.length) for (const l of TREE[q.pop()!]!.links) { assert.ok(TREE[l]); if (!seen.has(l)) { seen.add(l); q.push(l) } }
  assert.equal(seen.size, TREE_NODES.length)
  const p = newProfile('duellist', 'T'); p.points = 2; p.gold = 999
  assert.equal(allocate(p, 'a0-k'), false)
  assert.ok(allocate(p, 'a2-1')); assert.ok(allocate(p, 'a2-2')); assert.equal(allocate(p, 'a2-l1'), false)
  assert.ok(respec(p)); assert.equal(p.points, 2)
})
test('elemental weakness beats resistance', () => {
  const total = (enemy: 'cinderjack' | 'rimecaller') => {
    const w = makeWorld(1, 5, [makePlayer('a', newProfile('duellist', 'T'))]); w.enemies = []
    const pl = w.players.a!, e = spawn(w, enemy, pl.x + 1, pl.y, 1, false); e.hp = e.maxHp = 1e6; e.stun = 99; pl.s.crit = -999
    const i = noInput(); i.ax = 1; i.ay = 0; i.use[1] = true; run(w, .1, i); run(w, .3)
    return 1e6 - e.hp
  }
  assert.ok(total('cinderjack') > total('rimecaller') * 2)
})
const kit = (guild: Profile['guild']) => {
  const p = newProfile('ravager', 'T'); p.guild = guild; p.gold = 100
  const r = { s: 3 }; p.stash = [rollItem(r, 1, 0)]
  const pl = makePlayer('a', p); pl.pack = [rollItem(r, 1, 0)]; pl.purse = 50
  return { pl, w: makeWorld(1, 9, [pl]) }
}
test('ordinary death takes the haul only; Overdue takes worn gear too; the vault is safe', () => {
  let { pl, w } = kit(null); die(w, pl, 'x', false)
  assert.equal(pl.pack.length, 0); assert.ok(pl.p.gear.weapon); assert.equal(pl.p.gold, 100)
  ;({ pl, w } = kit(null)); die(w, pl, 'x', true)
  assert.deepEqual(pl.p.gear, {}); assert.equal(pl.p.stash.length, 1); assert.equal(pl.p.gold, 100)
  ;({ pl, w } = kit('unburied')); die(w, pl, 'x', true)
  assert.ok(pl.p.gear.weapon)
})
test('recall banks the haul', () => {
  const { pl, w } = kit(null); w.enemies = []
  const i = noInput(); i.recall = true; step(w, { a: i }, 1 / 60); run(w, 3)
  assert.equal(pl.p.gold, 150); assert.equal(pl.p.stash.length, 2)
  assert.deepEqual(bankHaul(pl), { items: 0, gold: 0, mats: 0 })
})
test('equip swaps with the container', () => {
  const p = newProfile('bulwark', 'T'), it = { ...p.gear.weapon!, id: 'z', power: 99 }, bag = [it]
  assert.ok(equip(p, bag, 'z')); assert.equal(bag[0]!.id, 'starter'); assert.equal(derive(p).power, 99)
})
test('Overdue enemies are rare but real', () => {
  let n = 0, all = 0
  for (let s = 0; s < 1500; s++) { const w = makeWorld(1, s * 31 + 1, [makePlayer('a', newProfile('bulwark', 'T'))]); all += w.enemies.length; n += w.enemies.filter(e => e.overdue).length }
  assert.ok(Math.abs(n / all - overdueChance(1)) < .004, `${n}/${all}`)
})
const arena = (cls: ClassId) => { const pl = makePlayer('a', newProfile(cls, 'T')), w = makeWorld(1, 5, [pl]); w.enemies = []; pl.s.crit = -999; return { w, pl } }
const press = (i: number, ax = 1) => { const p = noInput(); p.ax = ax; p.ay = 0; p.use[i] = true; return p }
const dummy = (w: World, dx: number) => { const pl = w.players.a!, e = spawn(w, 'rimecaller', pl.x + dx, pl.y, 1, false); e.hp = e.maxHp = 1e5; e.stun = 999; return e }

test('every class has a distinct web start and a real starting weapon', () => {
  const all = Object.values(CLASSES)
  assert.equal(new Set(all.map(c => c.startNode)).size, all.length)
  for (const c of Object.keys(CLASSES) as ClassId[]) { assert.ok(TREE[CLASSES[c].startNode]); assert.ok(newProfile(c, 'T').gear.weapon!.power > 0) }
})
test('Hedgewitch: hexes tick, expire, and Boil Over ignores the unhexed', () => {
  const { w, pl } = arena('hedgewitch'), front = dummy(w, 1.5), back = dummy(w, -1.5)
  step(w, { a: press(2) }, 1 / 60); assert.equal(front.hexes.length, 1); assert.equal(back.hexes.length, 0)
  const h = front.hp; run(w, 1.2); assert.ok(front.hp < h)
  pl.focus = 99; step(w, { a: press(3) }, 1 / 60); assert.equal(back.hp, 1e5)
  run(w, 6); assert.equal(front.hexes.length, 0)
})
test('Haemancer: skills spend life, never the last of it', () => {
  const { w, pl } = arena('haemancer'), full = pl.hp
  step(w, { a: press(3) }, 1 / 60); assert.ok(pl.hp < full * .9)
  pl.hp = 5; pl.cds = [0, 0, 0, 0]; step(w, { a: press(3) }, 1 / 60); assert.ok(pl.hp >= 5); assert.equal(pl.cds[3], 0)
})
test('Haemancer: holding gathers from nearby enemies, releasing bursts over an area', () => {
  const { w, pl } = arena('haemancer'), a = dummy(w, 2), b = dummy(w, 2.6), i = press(0, 2)
  run(w, .6, i); assert.ok(pl.blood > 20 && pl.drain.length === 2); const before = [a.hp, b.hp], release = { ...i, use: [false, false, false, false] as [boolean, boolean, boolean, boolean] }
  run(w, .4, release); assert.equal(pl.blood, 0); assert.ok(before[0]! - a.hp > 8 && before[1]! - b.hp > 8)
  w.enemies = []; pl.hp = pl.s.maxHp; pl.s.regen = 0; run(w, .6, i); assert.ok(pl.hp < pl.s.maxHp)
})
test('Haemancer: Red Tide drags enemies in before it bursts', () => {
  const { w, pl } = arena('haemancer'), e = dummy(w, 3); step(w, { a: press(3) }, 1 / 60); run(w, .4)
  assert.ok(e.x - pl.x < 2.5); const h = e.hp; run(w, .4); assert.ok(e.hp < h)
})
test('Wickpriest: the beam pierces and grows', () => {
  const { w } = arena('wickpriest'), a = dummy(w, 1.5), b = dummy(w, 2.6), i = press(0)
  run(w, .6, i); const early = 1e5 - a.hp; assert.ok(b.hp < 1e5); run(w, 1.6, i); const h = a.hp; run(w, .6, i); assert.ok(h - a.hp > early * 1.2)
})
test('Hedgewitch: pods land where aimed and leave hexing brambles', () => {
  const { w } = arena('hedgewitch'), e = dummy(w, 2.5); step(w, { a: press(0, 2.5) }, 1 / 60); assert.equal(e.hp, 1e5)
  run(w, .5); assert.ok(e.hp < 1e5 && e.hexes.length && w.zones.length); run(w, 3); assert.equal(w.zones.length, 0)
})
test('Coinwright: coins ricochet; Duellist: blades hit going out and coming back', () => {
  const c = arena('coinwright'), a = dummy(c.w, 1.5), b = dummy(c.w, 2.6); b.y += 1; step(c.w, { a: press(0) }, 1 / 60); run(c.w, 1); assert.ok(a.hp < 1e5 && b.hp < 1e5)
  const d = arena('duellist'), e = dummy(d.w, 2); let hits = 0; step(d.w, { a: press(2) }, 1 / 60)
  for (let k = 0; k < 120; k++) { d.w.events = []; step(d.w, {}, 1 / 60); hits += d.w.events.filter(v => v.t === 'dmg').length }
  assert.ok(hits >= 2 && e.hp < 1e5); assert.equal(d.w.shots.length, 0)
})
test('taking gear off keeps it, and refuses when there is no room', () => {
  const p = newProfile('bulwark', 'x'), w = p.gear.weapon!; assert.equal(unequip(p, p.stash, 'weapon', 0), false); assert.equal(p.gear.weapon, w)
  assert.ok(unequip(p, p.stash, 'weapon', 60)); assert.equal(p.gear.weapon, undefined); assert.deepEqual(p.stash, [w]); assert.equal(unequip(p, p.stash, 'helm', 60), false)
  assert.ok(equip(p, p.stash, w.id)); assert.equal(p.stash.length, 0)
})
test('rings fill both fingers, then replace the lesser one', () => {
  const p = newProfile('duellist', 'T'), mk = (id: string, rarity: 0 | 3) => ({ ...p.gear.weapon!, id, slot: 'ring' as const, name: 'Cut Signet', rarity, power: 0 }), bag = [mk('a', 3), mk('b', 0), mk('c', 3)]
  equip(p, bag, 'a'); equip(p, bag, 'b'); assert.equal(p.gear.ring!.id, 'a'); assert.equal(p.gear.ring2!.id, 'b'); assert.equal(slotFor(p, bag[0]!), 'ring2')
  equip(p, bag, 'c'); assert.equal(p.gear.ring2!.id, 'c'); assert.equal(bag[0]!.id, 'b')
})
test('every slot drops, and only rolls bonuses it is allowed', () => {
  const r = { s: 9 }, seen = new Set<string>()
  for (let i = 0; i < 3000; i++) { const it = rollItem(r, 8, 50), base = BASES.find(b => it.name.endsWith(b.name))!; seen.add(it.slot); assert.equal(base.slot, it.slot); for (const k of Object.keys(it.mods)) assert.ok(k in base.mods || (SLOT_AFFIXES[it.slot] as string[]).includes(k), `${k} on ${it.name}`) }
  assert.deepEqual([...seen].sort(), ['body', 'boots', 'charm', 'hands', 'helm', 'off', 'ring', 'weapon'])
})
test('deeper enemies outgrow their level, and packs wake together', () => {
  const w = makeWorld(5, 3, [makePlayer('a', newProfile('bulwark', 'T'))]), pl = w.players.a!; w.enemies = []
  const at = (l: number, o = false) => spawn(w, 'rustling', pl.x, pl.y, l, o); assert.ok(at(31).maxHp / at(16).maxHp > 2.2); assert.ok(at(31, true).maxHp / at(31).maxHp > at(1, true).maxHp / at(1).maxHp * .8)
  w.enemies = []; const e = spawn(w, 'rustling', pl.x + 1, pl.y, 1, false), o = spawn(w, 'rustling', pl.x + 1, pl.y, 1, false); e.stun = 0; o.x = pl.x + 1.4; step(w, {}, 1 / 60); assert.ok(e.state !== 'idle' && o.state !== 'idle')
})
test('no creature or boss is shared between dungeons, and floors only hold their own', () => {
  const all = [...ROSTER.flat(), ...WARDENS]; assert.equal(new Set(all).size, all.length); assert.equal(all.length, Object.values(ENEMIES).filter(e => !e.wild).length)
  for (let d = 1; d <= 15; d++) for (let s = 1; s < 12; s++) { const w = makeWorld(d, s * 91, [makePlayer('a', newProfile('bulwark', 'T'))]), own = [...ROSTER[dungeonOf(d)]!, WARDENS[d - 1]!]; assert.ok(biomeOf(d).folk.some(k => ENEMIES[k].swarm) && biomeOf(d).folk.every(k => ENEMIES[k].minDepth <= d)); for (const e of w.enemies) assert.ok(own.includes(e.kind), `${e.kind} on ${d}`); assert.equal(w.enemies.filter(e => ENEMIES[e.kind].boss).length, 1) }
})
test('Wickpriest: the wick burns down, gutters, and relights', () => {
  const { w, pl } = arena('wickpriest'), e = dummy(w, 2), i = press(0); run(w, 3, i); assert.ok(pl.wick < .3 && pl.wick > 0); run(w, 1, i); assert.ok(pl.gutter > 0)
  const h = e.hp; run(w, .8, i); assert.equal(e.hp, h); run(w, 1, i); run(w, .5, i); assert.ok(e.hp < h); run(w, 4); assert.equal(pl.wick, 1)
})
test('monster tricks: splitting, bursting, guarding, stealing', () => {
  const { w, pl } = arena('bulwark'), at = (k: 'inkling' | 'potling' | 'auditor' | 'repossessor') => { w.enemies = []; const e = spawn(w, k, pl.x + 1.2, pl.y, 1, false); e.stun = 99; return e }
  at('inkling').hp = 1; step(w, { a: press(0) }, 1 / 60); assert.equal(w.enemies.filter(e => e.minion).length, 2)
  pl.cds = [0, 0, 0, 0]; at('potling').hp = 1; step(w, { a: press(0) }, 1 / 60); assert.equal(w.hazards.length, 1); const hp = pl.hp; run(w, 1); assert.ok(pl.hp < hp); assert.equal(w.hazards.length, 0)
  const front = (dx: number) => { const e = at('auditor'); e.stun = 0; e.hp = e.maxHp = 1e5; e.state = 'chase'; e.cd = 9; e.dx = dx; e.dy = 0; pl.cds = [0, 0, 0, 0]; step(w, { a: press(0) }, 1 / 60); return 1e5 - e.hp }; assert.ok(front(1) > front(-1) * 2)
  const r = at('repossessor'); r.stun = 0; r.hp = r.maxHp = 1e5; r.atk = 1; r.state = 'windup'; r.t = .01; r.dx = -1; r.dy = 0; pl.hp = pl.s.maxHp; pl.purse = 100; step(w, {}, 1 / 60); assert.ok(pl.purse < 100); assert.equal(r.loot, 100 - pl.purse)
})
test('Wickpriest: heals and shields a second player', () => {
  const a = makePlayer('a', newProfile('wickpriest', 'A')), b = makePlayer('b', newProfile('ravager', 'B')), w = makeWorld(1, 5, [a, b]); w.enemies = []
  b.hp = 20; step(w, { a: press(1) }, 1 / 60); assert.ok(b.hp > 40)
  step(w, { a: press(2) }, 1 / 60); assert.ok(b.barrier > 20); run(w, 7); assert.equal(b.barrier, 0)
})
test('Stillhand: third palm lands harder, and a parry negates and answers a blow', () => {
  const { w, pl } = arena('stillhand'), e = dummy(w, 1), hits: number[] = []
  for (let i = 0; i < 3; i++) { pl.cds[0] = 0; const h = e.hp; step(w, { a: press(0) }, 1 / 60); hits.push(h - e.hp) }
  assert.ok(hits[2]! > hits[0]! * 1.5)
  w.enemies = []; const foe = spawn(w, 'rustling', pl.x + 1, pl.y, 1, false); foe.hp = foe.maxHp = 1e5; foe.state = 'windup'; foe.t = .1; foe.dx = -1; foe.dy = 0
  const hp = pl.hp; pl.focus = 99; step(w, { a: press(2) }, 1 / 60); run(w, .3)
  assert.ok(pl.hp >= hp); assert.ok(foe.hp < 1e5)
})
test('balance: a simple bot of each class can beat floor 1 packs, and loses to an Overdue', () => {
  for (const cls of Object.keys(CLASSES) as ClassId[]) {
    const fight = (seed: number, overdue: boolean) => {
      const w = makeWorld(1, seed, [makePlayer('a', newProfile(cls, 'T'))]), pl = w.players.a!; w.enemies = []
      if (overdue) spawn(w, 'mossback', pl.x + 2.5, pl.y, 1, true); else { spawn(w, 'rustling', pl.x + 2.5, pl.y, 1, false); spawn(w, 'rustling', pl.x - 2.5, pl.y, 1, false); spawn(w, 'snuffer', pl.x + 2, pl.y + 1, 1, false) }
      for (let t = 0; t < 60 * 60 && !pl.dead && w.enemies.length; t++) {
        const e = [...w.enemies].sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0]!, i = noInput()
        i.ax = e.x - pl.x; i.ay = e.y - pl.y; const d = Math.hypot(i.ax, i.ay); if (d > 1.3) { i.mx = i.ax / d; i.my = i.ay / d }
        i.use = [true, true, true, true]; step(w, { a: i }, 1 / 60)
      }
      return !pl.dead && !w.enemies.length
    }
    let easy = 0, hard = 0
    for (let s = 1; s <= 40; s++) { if (fight(s, false)) easy++; if (fight(s, true)) hard++ }
    console.log(`${cls}: pack ${easy}/40, overdue ${hard}/40`)
    assert.ok(easy >= 34, `${cls} pack wins ${easy}`); assert.ok(hard <= 14, `${cls} overdue wins ${hard}`)
  }
})
test('long mixed run stays finite', () => {
  const w = makeWorld(6, 42, [makePlayer('a', newProfile('coinwright', 'T'))]), pl = w.players.a!
  for (let t = 0; t < 3600; t++) { pl.hp = pl.s.maxHp; const i = noInput(); i.mx = Math.sin(t / 50); i.my = Math.cos(t / 70); i.ax = i.mx; i.ay = i.my; i.use = [true, true, true, true]; step(w, { a: i }, 1 / 60); w.events = [] }
  assert.ok(Number.isFinite(pl.x + pl.y + pl.hp)); for (const e of w.enemies) assert.ok(Number.isFinite(e.x + e.hp) && ENEMIES[e.kind])
})

test('floors hold crowds: far more creatures than before, mostly weak ones, in packs with room between', () => {
  for (let s = 1; s < 30; s++) { const w = makeWorld(1 + s % 12, s * 311, [makePlayer('a', newProfile('bulwark', 'T'))]), weak = w.enemies.filter(e => ENEMIES[e.kind].swarm).length; assert.ok(w.enemies.length > 45 && w.enemies.length < 200, `${w.enemies.length}`); assert.ok(weak > w.enemies.length * .5); for (const e of w.enemies) assert.ok(Math.hypot(e.x - w.map.start[0], e.y - w.map.start[1]) > 5) }
})
test('items wait to be picked up, gold does not; a full pack refuses; anything can be dropped', () => {
  const { w, pl } = arena('bulwark'), it = rollItem({ s: 4 }, 1, 0), lay = (id: number, dx: number) => w.drops.push({ id, x: pl.x + dx, y: pl.y, gold: 0, item: { ...it, id: 'i' + id }, t: 1 })
  lay(900, .2); w.drops.push({ id: 901, x: pl.x + .2, y: pl.y, gold: 7, item: null, t: 1 }); run(w, 1); assert.equal(pl.pack.length, 0); assert.equal(pl.purse, 7)
  const grab = (id: number) => { const i = noInput(); i.take = id; step(w, { a: i }, 1 / 60) }; grab(900); assert.equal(pl.pack.length, 1)
  lay(902, 6); grab(902); assert.equal(pl.pack.length, 1); assert.ok(dropItem(w, pl, pl.pack, 'i900')); assert.equal(pl.pack.length, 0); run(w, .5)
  const f = noInput(); f.interact = true; step(w, { a: f }, 1 / 60); assert.equal(pl.pack.length, 1)
  pl.pack = Array.from({ length: 20 }, (_, i) => ({ ...it, id: 'p' + i })); lay(903, .2); grab(903); assert.equal(pl.pack.length, 20); assert.ok(w.drops.some(d => d.id === 903))
})
test('falling costs one floor of progress, and only at the deepest point', () => {
  const at = (floor: number, depth: number) => { const p = newProfile('bulwark', 'T'); p.floor = floor; const pl = makePlayer('a', p); die(makeWorld(depth, 3, [pl]), pl, 'x', false); return p.floor }
  assert.equal(at(10, 10), 9); assert.equal(at(1, 1), 1); assert.equal(at(16, 4), 16)
  const old = newProfile('bulwark', 'T') as Partial<Profile>; old.deepest = 16; delete old.floor; delete old.folk; delete old.grudge; assert.equal(upgrade(old as Profile).floor, 16)
})
test('debtors: one to a floor, each settled once, freeing costs and collecting pays', () => {
  const p = newProfile('bulwark', 'T'); p.gold = 5000
  p.gear.ring = rollItem({ s: 3 }, 5, 0); DEBTORS.forEach(d => { const pl = makePlayer('a', p), w = makeWorld(d.floor, 77, [pl]); assert.equal(w.debtor, d.id); pl.x = w.map.cell[0] + 1; pl.y = w.map.cell[1]; assert.equal(reachable(w, pl)?.kind, 'debtor'); assert.ok(!w.enemies.some(e => Math.hypot(e.x - w.map.cell[0], e.y - w.map.cell[1]) < 3)); const gold = p.gold, hp = pl.s.maxHp
    assert.ok(settle(w, pl, d.id, true)); assert.equal(settle(w, pl, d.id, false), false); assert.equal(makeWorld(d.floor, 78, [pl]).debtor, null)
    if (d.id === 'maren') assert.ok(w.enemies.every(e => e.hunting)); if (d.id === 'orr') assert.ok(p.gold < gold); if (d.id === 'pell') assert.ok(pl.s.maxHp < hp) })
  const q = newProfile('bulwark', 'T'), pl = makePlayer('a', q), w = makeWorld(3, 5, [pl]), n = q.points; settle(w, pl, 'pell', false); assert.equal(q.points, n + 3)
  const b = newProfile('bulwark', 'T'); b.gold = 0; const poor = makePlayer('a', b); assert.equal(settle(makeWorld(2, 5, [poor]), poor, 'orr', true), false)
})
test('the city shows what you decided, and everything stays reachable either way', () => {
  for (const folk of [{}, { maren: 'freed', orr: 'freed', pell: 'freed' }, { maren: 'taken', orr: 'taken', pell: 'taken' }, { maren: 'freed', orr: 'taken', wenna: 'freed', ilse: 'freed', corin: 'freed' }, { wenna: 'taken', ilse: 'taken', corin: 'taken' }] as Parameters<typeof makeCity>[0][]) {
    const m = makeCity(folk), d = flow(m, Math.floor(m.start[0]), Math.floor(m.start[1]), 9999), n = Object.values(folk!).filter(f => f === 'freed').length; assert.equal(m.props.filter(p => p.kind === 'npc').length, NPCS.length + n)
    for (const p of m.props) if (p.kind === 'npc') assert.ok([-1, 0, 1].some(a => [-1, 0, 1].some(b => d[(Math.floor(p.y) + b) * m.w + Math.floor(p.x) + a]! >= 0)), `npc ${p.v}`)
    assert.equal(m.props.filter(p => p.mood === 'shut').length, Object.values(folk!).filter(f => f === 'taken').length); assert.ok(!m.props.some(p => p.kind === 'npc' && m.props.some(h => h.kind === 'house' && inHouse(h, p.x, p.y))))
    assert.equal(solidAt(m, 34.8, 29.6), 0)
  }
})
test('an Overdue that takes your things keeps them, on the same floor, until you kill it', () => {
  const { w, pl } = arena('ravager'), e = spawn(w, 'mossback', pl.x + 1, pl.y, 1, true); die(w, pl, 'Mossback', true)
  const g = pl.p.grudge!; assert.equal(g.kind, 'mossback'); assert.ok(g.gear.some(i => i.slot === 'weapon')); assert.ok(e); pl.dead = false; pl.p.gear.weapon = { ...g.gear[0]!, id: 'loan', slot: 'weapon', power: 9 }
  assert.ok(!makeWorld(g.depth + 1, 4, [pl]).enemies.some(q => q.title)); const back = makeWorld(g.depth, 4, [pl]), foe = back.enemies.find(q => q.title)!; assert.ok(foe); back.enemies = [foe]; foe.x = pl.x + 1; foe.y = pl.y; foe.hp = 1; foe.stun = 9; pl.cds = [0, 0, 0, 0]; pl.s.power = 1e5
  step(back, { a: press(0) }, 1 / 60); assert.equal(pl.p.grudge, null); assert.ok(back.drops.filter(d => d.item).length >= g.gear.length)
})
test('new attacks land where they say: beams track and burn, arrows fly, chains drag, orbs shatter, ice erupts', () => {
  const duel = (k: Parameters<typeof spawn>[1], atk: number, dx: number, secs: number, still = true) => { const { w, pl } = arena('bulwark'); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 9; x++) { const q = (Math.floor(pl.y) + y) * w.map.w + Math.floor(pl.x) + x; if (q >= 0) w.map.solid[q] = 0 } pl.s.maxHp = pl.hp = 1e6; pl.s.regen = 0; const e = spawn(w, k, pl.x + dx, pl.y, 1, false); e.state = 'chase'; e.cd = 0; e.atk = atk; e.maxHp = e.hp = 1e6; let most = 0, held = false, drag = 0; const x0 = pl.x; for (let t = 0; t < secs * 60; t++) { const i = noInput(); if (!still) { i.my = Math.floor(t / 30) % 2 ? 1 : -1 } step(w, { a: i }, 1 / 60); most = Math.max(most, w.shots.length); held ||= (e.state as string) === 'hold'; drag = Math.max(drag, pl.x - x0) } return { lost: 1e6 - pl.hp, most, held, drag } }
  const eye = duel('auditor', 0, 4, 2.6); assert.ok(eye.held && eye.lost > 10); assert.ok(duel('gravebow', 1, 5, 1.5).most >= 3); assert.ok(duel('quillhand', 0, 4, 1).most >= 5)
  assert.ok(duel('snuffer', 0, 4, 1.4).drag > 1); assert.ok(duel('glasswright', 0, 5, 2.2).most >= 6); assert.ok(duel('rimecaller', 0, 4, 2).lost > 0); assert.ok(duel('bellows', 0, 3, 2.6).held)
})
test('the web is large, readable and slower to climb', () => {
  assert.ok(TREE_NODES.length > 500, `${TREE_NODES.length}`); assert.equal(TREE_NODES.filter(n => n.kind === 'keystone').length, 16)
  let worst = 99, pair = ''; for (const a of TREE_NODES) for (const b of TREE_NODES) if (a.id < b.id) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < worst) { worst = d; pair = `${a.id} ${b.id}` } } assert.ok(worst >= 17, `${pair} are ${worst} apart`)
  const p = newProfile('bulwark', 'T'), n = p.points; gainXp(p, xpFor(1)); assert.equal(p.level, 2); assert.equal(p.points, n + 1)
})

test('Pale Orchard: strawmen only move unwatched, blooms heal, roots hold until a dash, wasps turn', () => {
  const { w, pl } = arena('bulwark'), put = (k: Parameters<typeof spawn>[1], dx: number) => { const e = spawn(w, k, pl.x + dx, pl.y, 1, false); e.state = 'chase'; e.cd = 9; e.hp = e.maxHp = 1e5; return e }, look = (x: number) => { const i = noInput(); i.ax = x; i.ay = 0; return i }
  const s = put('strawman', 4); let x = s.x; run(w, .5, look(1)); assert.equal(s.x, x); run(w, .3, look(-1)); assert.ok(s.x < x - .8)
  w.enemies = []; const n = put('nursebloom', 3), hurtOne = put('windfall', 4); hurtOne.hp = 1000; n.cd = 0; run(w, 1.6, look(1)); assert.ok(hurtOne.hp > 10000)
  w.enemies = []; const r = put('rootwarden', 4); r.cd = 0; pl.hp = pl.s.maxHp = 1e5; for (let i = 0; i < 240 && !pl.snared; i++) step(w, { a: look(1) }, 1 / 60); assert.ok(pl.snared > 0)
  x = pl.x; const go = look(1); go.mx = -1; step(w, { a: go }, 1 / 60); assert.equal(pl.x, x); pl.dodgeCd = 0; go.dodge = true; step(w, { a: go }, 1 / 60); assert.equal(pl.snared, 0); step(w, { a: go }, 1 / 60); assert.ok(pl.x < x)
  w.enemies = []; w.shots = []; w.hazards = []; const h = put('hivewife', 5); h.cd = 0; for (let i = 0; i < 120 && !w.shots.length; i++) step(w, { a: look(1) }, 1 / 60); assert.equal(w.shots.length, 3); const a = Math.atan2(w.shots[0]!.vy, w.shots[0]!.vx); run(w, .3, look(1)); assert.ok(!w.shots[0] || Math.abs(Math.atan2(w.shots[0].vy, w.shots[0].vx) - a) > .1)
})
test('The Orchardist eats its windfalls to heal, and starves without them', () => {
  const { w, pl } = arena('bulwark'), b = spawn(w, 'orchardist', pl.x + 5, pl.y, 1, false); pl.s.maxHp = pl.hp = 1e6; b.state = 'chase'; b.atk = 3; b.cd = 0; b.hp = b.maxHp / 2; const before = b.hp; run(w, 1.6); assert.equal(b.hp, before)
  b.atk = 0; b.cd = 0; run(w, 1.4); assert.ok(w.enemies.filter(e => e.minion).length > 2); b.atk = 3; b.cd = 0; b.state = 'chase'; for (const e of w.enemies) if (e.minion) e.stun = 9; run(w, 1.6); assert.ok(b.hp > before); assert.equal(w.enemies.filter(e => e.minion).length, 0)
})
test('what the orchard asks for and gives', () => {
  const fresh = (id: 'wenna' | 'ilse' | 'corin') => { const p = newProfile('bulwark', 'T'), pl = makePlayer('a', p); return { p, pl, w: makeWorld(DEBTORS.find(d => d.id === id)!.floor, 9, [pl]) } }
  let o = fresh('wenna'); delete o.p.gear.off; assert.equal(settle(o.w, o.pl, 'wenna', true), false); o.p.gear.ring = rollItem({ s: 3 }, 5, 0); assert.ok(settle(o.w, o.pl, 'wenna', true)); assert.ok(!o.p.gear.ring && o.p.gear.weapon)
  o = fresh('wenna'); settle(o.w, o.pl, 'wenna', false); assert.equal(o.p.level, 2)
  o = fresh('ilse'); const n = o.w.enemies.filter(e => e.overdue).length; settle(o.w, o.pl, 'ilse', true); assert.equal(o.w.enemies.filter(e => e.overdue).length, n + 1); assert.ok(o.w.enemies.at(-1)!.hunting)
  o = fresh('ilse'); settle(o.w, o.pl, 'ilse', false); assert.equal(o.w.drops.filter(d => d.item && d.item.rarity >= 3).length, 2)
  o = fresh('corin'); const pts = o.p.points; settle(o.w, o.pl, 'corin', true); assert.equal(o.p.points, pts - 2); assert.equal(allocate(o.p, 'nope'), false)
})

const ring = (w: World, x: number, y: number, r = 6) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = (Math.floor(y) + b) * w.map.w + Math.floor(x) + a; if (q >= 0) w.map.solid[q] = 0 } }
const post = (w: World, x: number, y: number) => { const e = spawn(w, 'mossback', x, y, 1, false); e.hp = e.maxHp = 1e6; e.stun = 999; return e }
test('every class has a chain or a held attack, and each chain ends in its biggest blow', () => {
  for (const c of Object.values(CLASSES)) { const s = c.skills[0]; assert.ok(s.chain || s.kind === 'gather' || s.kind === 'beam', c.name); if (!s.chain) continue; const worth = (b: { power?: number; count?: number; bounce?: number }) => (b.power ?? s.power) * (b.count ?? 1) * (1 + (b.bounce ?? 0)); assert.equal(Math.max(...s.chain.map(worth)), worth(s.chain.at(-1)!), c.name) }
})
test('the chain moves on with each blow and starts again after a pause', () => {
  const { w, pl } = arena('bulwark'); ring(w, pl.x, pl.y); const e = post(w, pl.x + 1.2, pl.y), i = noInput(); i.ax = 1; i.use[0] = true; const hits: number[] = []; let hp = e.hp
  for (let t = 0; t < 150; t++) { step(w, { a: i }, 1 / 60); if (e.hp < hp) { hits.push(hp - e.hp); hp = e.hp } e.x = pl.x + 1.2; e.y = pl.y }
  assert.ok(Math.max(...hits) > hits[0]! * 1.5, hits.join()); pl.combo = 2; pl.comboT = .5; run(w, .7); assert.equal(pl.combo, 0)
})
test('a raised shield stops the front only, costs stamina, breaks when empty, and rewards timing', () => {
  const face = (dx: number, stam = 100, wait = .5) => { const { w, pl } = arena('bulwark'); ring(w, pl.x, pl.y); pl.stam = stam; pl.s.regen = 0; const i = noInput(); i.block = true; i.ax = 1; run(w, wait, i); const e = spawn(w, 'mossback', pl.x + dx, pl.y, 1, false), hp = pl.hp; e.state = 'chase'; e.cd = 0; e.atk = 0; let blocked = false; for (let t = 0; t < 180 && pl.hp === hp && !blocked; t++) { step(w, { a: i }, 1 / 60); blocked = w.events.some(q => q.t === 'block'); if (!blocked) w.events = [] } return { pl, e, lost: hp - pl.hp, blocked } }
  const front = face(1); assert.ok(front.blocked); assert.equal(front.lost, 0); assert.ok(front.pl.stam < 100)
  assert.ok(face(-1).lost > 0, 'behind'); const spent = face(1, 1); assert.ok(spent.lost > 0 && spent.pl.guardDown > 0, 'broken')
  const { w, pl } = arena('bulwark'); ring(w, pl.x, pl.y); const e = spawn(w, 'mossback', pl.x + 1, pl.y, 1, false); e.state = 'chase'; e.cd = 0; e.atk = 0; const i = noInput(); i.ax = 1
  for (let t = 0; t < 240; t++) { i.block = (e.state as string) === 'windup' && e.t < .1; step(w, { a: i }, 1 / 60); const q = w.events.find(v => v.t === 'block'); if (q) { assert.ok(q.t === 'block' && q.perfect); break } w.events = [] }
  assert.equal(pl.stam, 100); assert.ok(e.stun > .5)
  pl.p.gear.off = undefined; run(w, .1, i); i.block = true; run(w, .1, i); assert.equal(pl.block, false, 'no shield, no block')
})
test('Bulwark: the roll slams where it ends, the fault runs in a line, the comet lands late and burns', () => {
  const go = (n: 1 | 2 | 3, at: [number, number][], secs: number) => { const { w, pl } = arena('bulwark'); ring(w, pl.x + 3, pl.y, 9); const x = pl.x, y = pl.y, es = at.map(([a, b]) => post(w, x + a, y + b)), i = noInput(); i.ax = 4; i.use[n] = true; pl.focus = 999; step(w, { a: i }, 1 / 60); run(w, secs, (() => { const q = noInput(); q.ax = 4; return q })()); return { w, moved: pl.x - x, hit: es.map(e => 1e6 - e.hp) } }
  const roll = go(1, [[4, 1.5], [0, 3]], .6); assert.ok(roll.moved > 2.5, `rolled ${roll.moved}`); assert.ok(roll.hit[0]! > 0); assert.equal(roll.hit[1], 0)
  const wave = go(2, [[6, 0], [3, 3]], .9); assert.ok(wave.hit[0]! > 0); assert.equal(wave.hit[1], 0)
  assert.equal(go(3, [[4, 0]], .6).hit[0], 0); const sky = go(3, [[4, 0]], 1.1); assert.ok(sky.hit[0]! > 0); assert.ok(sky.w.zones.some(z => z.style === 'crater'))
})
test('every ultimate hurts what it is aimed at and leaves the caster in the room', () => {
  for (const cls of Object.keys(CLASSES) as ClassId[]) { const { w, pl } = arena(cls); ring(w, pl.x, pl.y, 8); const e = post(w, pl.x + 2, pl.y), i = noInput(); e.hexes = [{ t: 99, dps: 0, next: 99, element: 'void', owner: 'a' } as never]; pl.focus = 999; i.ax = 2; i.use[3] = true; step(w, { a: i }, 1 / 60); i.use[3] = false; run(w, 4, i); assert.ok(e.hp < 1e6, cls); assert.ok(solidAt(w.map, pl.x, pl.y) !== 1, cls); assert.ok(!pl.air && !pl.blitz && !w.bursts.length, cls) }
})

test('weapons and off-hand items belong to classes; every class has a choice of weapon and a use for each hand', () => {
  for (const [id, c] of Object.entries(CLASSES) as [ClassId, typeof CLASSES[ClassId]][]) { for (const k of ['weapon', 'off'] as const) for (const n of c.trained[k]) assert.equal(BASES.find(b => b.name === n)?.slot, k, n); assert.ok(c.trained.weapon.length > 1, id); assert.equal(c.trained.weapon[0], c.weapon); const p = newProfile(id, 'T'); for (const it of Object.values(p.gear)) assert.ok(canUse(id, it!)) }
  for (const b of BASES) if (b.slot === 'weapon' || b.slot === 'off') assert.ok(Object.values(CLASSES).some(c => c.trained[b.slot as 'off'].includes(b.name)), b.name)
  const p = newProfile('bulwark', 'T'), mk = (name: string, slot: 'weapon' | 'off') => ({ ...p.gear.weapon!, id: name, name: 'Honest ' + name, slot }), bag = [mk('Weighted Purse', 'weapon'), mk('Tally Book', 'off'), mk('Broadsword', 'weapon')], held = p.gear.weapon
  assert.equal(equip(p, bag, 'Weighted Purse'), false); assert.equal(equip(p, bag, 'Tally Book'), false); assert.equal(p.gear.weapon, held); assert.equal(bag.length, 3); assert.ok(equip(p, bag, 'Broadsword'))
})
test('armour of the wrong weight fits but gives half its armour, and nothing else is lost', () => {
  const suit = (cls: ClassId) => { const p = newProfile(cls, 'T'), a = derive(p); p.gear.body = { id: 'b', name: 'Honest Gate Plate', slot: 'body', rarity: 1, ilvl: 1, power: 0, mods: { armour: 20, hp: 30 }, forged: 0 }; const b = derive(p); return [(b.armour - a.armour) / (1 + a.armourPct / 100), b.hp - a.hp] }
  assert.ok(Math.abs(suit('bulwark')[0]! - 20) < .01); assert.ok(Math.abs(suit('hedgewitch')[0]! - 10) < .01); assert.equal(suit('hedgewitch')[1], 30)
})
test('old characters keep their strength when their gear is made over', () => {
  const r = { s: 11 }; let n = 0
  for (let k = 0; k < 400; k++) { const p = newProfile('bulwark', 'T'), it = rollItem(r, 20, 90); if (it.slot !== 'weapon' && it.slot !== 'off' || canUse('bulwark', it)) continue; n++; p.gear[it.slot] = it; const old = JSON.stringify(it), out = retrain(p), now = p.gear[it.slot]!; assert.equal(out.length, 1); assert.equal(JSON.stringify(it), old); assert.ok(canUse('bulwark', now)); assert.equal(now.rarity, it.rarity); if (it.slot === 'weapon') assert.ok(now.power >= it.power * .9, `${it.name} ${it.power} > ${now.name} ${now.power}`); for (const v of Object.values(now.mods)) assert.ok(Number.isFinite(v)); assert.equal(retrain(p).length, 0) }
  assert.ok(n > 50)
})
test('most hand-held finds suit the finder', () => { const r = { s: 5 }; let mine = 0, all = 0; for (let i = 0; i < 4000; i++) { const it = rollItem(r, 5, 0, 0, 'stillhand'); if (it.slot !== 'weapon' && it.slot !== 'off') continue; all++; if (canUse('stillhand', it)) mine++ } assert.ok(mine / all > .7 && mine < all, `${mine}/${all}`) })
test('a monk with a staff strikes further away, in its element, and the third blow runs on', () => {
  const hit = (staff: string | null, dx: number, secs = .2) => { const { w, pl } = arena('stillhand'); ring(w, pl.x, pl.y, 9); if (staff) pl.p.gear.weapon = { ...pl.p.gear.weapon!, name: 'Honest ' + staff }; const e = post(w, pl.x + dx, pl.y), i = noInput(); i.ax = 1; i.ay = 0; i.use[0] = true; const seen = new Set<string>(); for (let t = 0; t < secs * 60; t++) { step(w, { a: i }, 1 / 60); for (const q of w.events) if (q.t === 'fx') seen.add(q.element); w.events = [] } return { hurt: 1e6 - e.hp, seen } }
  assert.equal(hit(null, 3.2).hurt, 0); const s = hit('Storm Staff', 3.2); assert.ok(s.hurt > 0); assert.deepEqual([...s.seen], ['storm']); assert.ok(hit('Frost Staff', 1).seen.has('frost'))
})

test('a moved character arrives whole, and a hostile one cannot get in', () => {
  const r = { s: 8 }, p = newProfile('duellist', 'Ash'); p.level = 20; p.points = 6; p.deepest = 16; p.floor = 15; p.gold = 321; p.born = 5; p.guild = 'ledger'; p.folk = { orr: 'freed' }
  for (let i = 0; i < 40; i++) p.stash.push(rollItem(r, 20, 60)); for (let i = 0; i < 6; i++) { const n = TREE_NODES.find(q => !p.nodes.includes(q.id) && q.links.some(l => p.nodes.includes(l)))!; p.nodes.push(n.id) }
  p.grudge = { kind: 'rustling', level: 9, depth: 4, name: 'Old Teeth', gear: [rollItem(r, 5, 0)] }
  const q = cleanProfile(JSON.parse(JSON.stringify(p)))!, bare = (x: typeof p) => JSON.stringify({ ...x, nodes: [...x.nodes].sort(), gear: Object.entries(x.gear).map(([k, i]) => [k, { ...i, id: 0 }]), stash: x.stash.map(i => ({ ...i, id: 0 })), grudge: { ...x.grudge, gear: x.grudge!.gear.map(i => ({ ...i, id: 0 })) } }, Object.keys({ ...x, id: 0, slot: 0, rarity: 0, ilvl: 0, power: 0, mods: 0, forged: 0, kind: 0, depth: 0, orr: 0 }).sort())
  assert.equal(bare(q), bare(p)); assert.equal(derive(q).maxHp, derive(p).maxHp); assert.deepEqual(q.stash.map(i => i.mods), p.stash.map(i => i.mods)); assert.equal(new Set(q.stash.map(i => i.id)).size, 40)
  for (const bad of [null, 3, 'x', [], {}, { v: 1 }, { v: 1, cls: '__proto__' }, { v: 1, cls: 'constructor' }, { v: 2, cls: 'duellist' }]) assert.equal(cleanProfile(bad), null)
  const evil = cleanProfile({ v: 1, cls: 'bulwark', name: '<img src=x onerror=alert(1)>', level: 1e99, gold: 'lots', nodes: ['zzz', 'toString', TREE_NODES.at(-1)!.id], gear: { weapon: { name: '"><script>Bell Mace', mods: { dmgPct: NaN, '<b>': 4 }, power: Infinity, rarity: 77 }, helm: { name: 'Bell Mace' }, ring2: 9 }, stash: 'no', guild: 'toString', bounty: { enemy: 'nobody' }, folk: { orr: '<i>' }, grudge: { kind: 'valueOf' } })!
  assert.ok(!/[<>"]/.test(evil.name + evil.gear.weapon!.name)); assert.equal(evil.level, 999); assert.equal(evil.gold, 0); assert.equal(evil.nodes.length, 1); assert.equal(evil.gear.weapon!.rarity, 4); assert.deepEqual(evil.gear.weapon!.mods, {}); assert.equal(evil.gear.helm, undefined); assert.equal(evil.guild, null); assert.equal(evil.bounty, null); assert.deepEqual(evil.folk, {}); assert.equal(evil.grudge, null); assert.ok(Number.isFinite(derive(evil).maxHp))
  assert.equal(cleanCarried({ depth: 40, pack: [{ name: 'Bell Mace' }, 'x'], purse: 9 }, 16, 20)!.depth, 16); assert.equal(cleanCarried({ depth: 0, pack: [], purse: 9 }, 16, 20), null)
})
