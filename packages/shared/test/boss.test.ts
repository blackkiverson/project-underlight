import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/index.ts'
const party = (cls: S.ClassId[], depth: number, seed = 5) => { const ps = cls.map((c, i) => { const p = S.newProfile(c, 'T' + i); p.level = 10; return S.makePlayer('p' + i, p) }), w = S.makeWorld(depth, seed, ps); return { w, ps, boss: w.enemies.find(e => e.id === w.hold!.boss)! } }
const run = (w: S.World, secs: number, inp: Record<string, S.Input> = {}) => { const ev: S.GameEvent[] = []; for (let i = 0; i < secs * 60; i++) { S.step(w, inp, 1 / 60); ev.push(...w.events); w.events = [] } return ev }
const enter = (w: S.World, p: S.Player) => { const h = w.map.hall!; for (let y = h.y + 2; y < h.y + h.h - 2; y++) for (let x = h.x + 2; x < h.x + h.w - 2; x++) if (!S.solidAt(w.map, x + .5, y + .5) && Math.hypot(x - w.map.exit[0], y - w.map.exit[1]) > 3) { p.x = x + .5; p.y = y + .5; return } }
const legend = (id: string): S.Item => { const l = S.LEGENDS.find(q => q.id === id)!, b = S.BASES.find(q => q.name === l.base)!; return { id: 'L' + id, name: l.name, legend: id, slot: b.slot, rarity: 4, ilvl: 10, power: b.power ? 40 : 0, mods: {}, forged: 0 } }

test('every floor has its own boss, alone in its hall, and nobody goes down past it', () => {
  assert.equal(new Set(S.WARDENS).size, S.BIOMES.length)
  for (let d = 1; d <= S.BIOMES.length; d++) for (let s = 1; s < 8; s++) { const { w, ps: [p], boss } = party(['bulwark'], d, s * 37); assert.equal(boss.kind, S.WARDENS[d - 1]); assert.ok(!w.enemies.some(e => e !== boss && S.inHall(w.map, e.x, e.y))); w.enemies = [boss]; p!.iframes = 99; p!.x = w.map.exit[0]; p!.y = w.map.exit[1] + .8; const ev = run(w, .1, { p0: { ...S.noInput(), interact: true } }); assert.ok(!ev.some(e => e.t === 'descend')) }
})
test('the way shuts behind you, friends may still come in, and it opens when the boss is dead', () => {
  const { w, ps: [a, b], boss } = party(['bulwark', 'wickpriest'], 2); w.enemies = [boss]
  const full = boss.hp; a!.iframes = b!.iframes = 1e9; boss.hp = full; const ev0 = run(w, .1); assert.ok(!w.hold!.on && !ev0.some(e => e.t === 'sealed')); enter(w, a!); const ev = run(w, .05); assert.ok(ev.some(e => e.t === 'sealed') && w.hold!.on); boss.stun = 1e9
  for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { run(w, 3, { p0: { ...S.noInput(), mx: mx!, my: my!, dodge: true } }); assert.ok(S.inHall(w.map, a!.x, a!.y)) }
  assert.ok(!S.inHall(w.map, b!.x, b!.y)); enter(w, b!); run(w, .1); assert.deepEqual(w.hold!.in.sort(), ['p0', 'p1'])
  run(w, .1, { p0: { ...S.noInput(), recall: true } }); assert.equal(a!.recall, 0)
  boss.hp = 1; a!.x = boss.x - 1; a!.y = boss.y; run(w, 2, { p0: { ...S.noInput(), ax: 1, ay: 0, use: [true, false, false, false] } }); assert.ok(w.hold!.done && !w.hold!.on)
  for (const p of [a!, b!]) { const mine = w.drops.filter(d => d.who === p.id && d.item); assert.ok(mine.length >= 4); assert.ok(mine.some(d => d.item!.home === 2)) }
})
test('the room changes first, then it rises, and it cannot be hurt until it has', () => {
  const { w, ps: [a], boss } = party(['bulwark'], 6); w.enemies = [boss]; a!.iframes = 1e9; assert.ok(S.veiled(w, boss)); enter(w, a!); run(w, .1); assert.ok(S.veiled(w, boss) && w.hold!.rise > 3); const x = boss.x, h = boss.hp; run(w, 2); assert.equal(boss.x, x); assert.equal(boss.hp, h)
  const ev = run(w, 2); assert.ok(ev.some(e => e.t === 'risen') && !S.veiled(w, boss) && boss.state !== 'idle')
})
test('nobody gets round it by arriving late', () => {
  const { w, ps: [a], boss } = party(['bulwark'], 2); w.enemies = [boss]; a!.iframes = 1e9; enter(w, a!); run(w, .1); const l = S.makePlayer('late', S.newProfile('bulwark', 'L')); w.players.late = l; S.arrive(w, l); run(w, .1); assert.ok(w.hold!.fell.includes('late')); l.iframes = 1e9; const h = w.map.hall!; l.x = h.x + h.w / 2; l.y = h.y + h.h / 2; run(w, .2); assert.ok(!w.hold!.in.includes('late'))
})
test('every room-wide attack leaves a way through', () => {
  // someone who only walks, starting anywhere, can always reach ground that is safe at the moment it goes off
  for (const kind of S.WARDENS) for (const [i, atk] of S.ENEMIES[kind].attacks.entries()) { if (atk.kind !== 'pattern') continue
    for (let seed = 1; seed < 5; seed++) { const { w, ps: [p], boss } = party(['bulwark'], 1 + S.WARDENS.indexOf(kind), seed * 13); w.enemies = [boss]; p!.iframes = 1e9; enter(w, p!); run(w, 3.8); w.hazards = []; boss.atk = i; boss.hp = 1; boss.state = 'windup'; boss.t = .01; boss.stun = 0; S.step(w, {}, 1 / 60); boss.stun = 1e9; const hz = w.hazards.map(z => ({ ...z })); assert.ok(hz.length > 5, kind)
      const dt = .05, v = 4 * dt; let at = new Set([`${Math.round(p!.x / v)},${Math.round(p!.y / v)}`]); const free = (x: number, y: number) => S.inHall(w.map, x, y, .3) && !S.solidAt(w.map, x, y)
      for (let t = 0; t < Math.max(...hz.map(z => z.delay)) + dt; t += dt) { const hit = hz.filter(z => z.delay > t - dt && z.delay <= t), nx = new Set<string>(); for (const q of at) { const [a, b] = q.split(',').map(Number) as [number, number]; for (const [c, d] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = (a + c) * v, y = (b + d) * v; if (free(x, y) && !hit.some(z => Math.hypot(z.x - x, z.y - y) < z.r + .12)) nx.add(`${a + c},${b + d}`) } } at = nx; assert.ok(at.size, `${kind} ${atk.shape} seed ${seed} at ${t.toFixed(2)}`) }
    } }
})
test('it cannot be shot from outside, and it recovers if everyone falls', () => {
  const { w, ps: [a, b], boss } = party(['bulwark', 'bulwark'], 1); w.enemies = [boss]; b!.iframes = a!.iframes = 1e9
  run(w, .1); w.zones.push({ x: boss.x, y: boss.y, r: 3, life: 1, max: 1, next: 0, rate: .1, owner: 'p1', element: 'fire', power: 1, heal: 0, slow: false, follow: false, style: 'bog' }); const h = boss.hp; run(w, .5); assert.equal(boss.hp, h)
  enter(w, a!); run(w, .1); boss.hp = 5; S.perish(w, a!, 'x', false); const ev = run(w, .1); assert.ok(ev.some(e => e.t === 'unsealed')); assert.equal(boss.hp, boss.maxHp); assert.ok(!w.hold!.on)
})
test('those who fall during it wait outside until it is over', () => {
  const { w, ps: [a, b], boss } = party(['bulwark', 'bulwark'], 1); w.enemies = [boss]; a!.iframes = b!.iframes = 1e9; enter(w, a!); enter(w, b!); run(w, .1); boss.stun = 1e9
  S.perish(w, b!, 'x', false); run(w, .1); S.revive(b!); S.arrive(w, b!); b!.iframes = 1e9; run(w, .1); assert.deepEqual(w.hold!.fell, ['p1']); assert.deepEqual(w.hold!.in, ['p0'])
})
test('a team makes it stronger, up to a limit that rises with the floor', () => {
  const hp = (d: number, n: number) => { const { w, ps, boss } = party(Array(n).fill('bulwark'), d); for (const p of ps) p.iframes = 1e9; enter(w, ps[0]!); run(w, .05); return boss.maxHp }
  assert.ok(hp(1, 2) > hp(1, 1) * 1.7); assert.equal(hp(1, 4), hp(1, 8)); assert.ok(hp(12, 4) / hp(12, 1) > hp(1, 4) / hp(1, 1))
})
test('every class has at least two legends, and each one does something dramatic', () => {
  for (const cls of Object.keys(S.CLASSES) as S.ClassId[]) {
    const own = S.LEGENDS.filter(l => l.cls.includes(cls)); assert.ok(own.length >= 2, cls)
    for (const l of own) {
      const { w, ps: [p, q] } = party([cls, 'bulwark'], 2), it = legend(l.id), k = it.slot === 'off' ? 1 : 0; assert.ok(S.canUse(cls, it), l.id); p!.p.gear[it.slot] = it; S.refresh(p!); p!.hp = p!.s.maxHp * .6; p!.focus = 999; q!.x = w.map.exit[0]; q!.y = w.map.exit[1]
      w.enemies = []; w.hold = undefined; p!.x = w.map.start[0]; p!.y = w.map.start[1]; const es = [[1.5, 0], [-1.5, .5], [0, 2]].map(([x, y]) => { const e = S.spawn(w, 'mossback', p!.x + x!, p!.y + y!, 1, false); e.hp = e.maxHp = 1e6; e.dmg = 0; return e })
      const pow = p!.s.power, ev = run(w, .02, { p0: { ...S.noInput(), ax: 1, relics: [k === 0, k === 1] } }); assert.ok(ev.some(e => e.t === 'legend' && e.id === l.id), l.id); run(w, 13)
      const dealt = es.reduce((n, e) => n + 1e6 - e.hp, 0) / pow; if (l.skill.power > 0) assert.ok(dealt > 10, `${l.id} ${dealt}`)
    }
  }
})
test('the Wall reaches everyone, and the Vigil brings back the fallen where they fell', () => {
  const one = party(['wickpriest', 'duellist'], 2); one.w.enemies = []; let [a, b] = one.ps as [S.Player, S.Player]; a.p.gear.off = legend('kindlywall'); a.focus = 999; b.x = one.w.map.exit[0]; b.y = one.w.map.exit[1]; run(one.w, .05, { p0: { ...S.noInput(), relics: [false, true] } }); assert.ok(b.barrier > 0 && b.buffs.ward > 10)
  const two = party(['wickpriest', 'duellist'], 2); two.w.enemies = []; [a, b] = two.ps as [S.Player, S.Player]; a.p.gear.weapon = legend('longvigil'); a.focus = 999; b.x = two.w.map.exit[0]; b.y = two.w.map.exit[1]; const x = b.x; S.die(two.w, b, 'x', false); run(two.w, .05, { p0: { ...S.noInput(), relics: [true, false] } }); assert.ok(!b.dead && b.hp > 0 && Math.abs(b.x - x) < .1)
})
test('legends, homes and draughts survive a save, and nonsense does not', () => {
  const p = S.newProfile('haemancer', 'T'); p.gear.weapon = legend('firstcut'); p.stash = [{ ...legend('oldvein'), home: 3 }, { ...legend('oldvein'), legend: 'nope', name: 'Zzz' }]; p.brews = { mend: 99, ember: 2 }
  const q = S.cleanProfile(JSON.parse(JSON.stringify(p)))!; assert.equal(q.gear.weapon!.legend, 'firstcut'); assert.equal(q.stash.length, 1); assert.equal(q.stash[0]!.home, 3); assert.equal(q.brews.mend, S.BREWS.mend.max); assert.equal(q.brews.ember, 2)
  const i = S.openInput(S.packInput({ ...S.noInput(), relics: [true, true], sip: true })); assert.deepEqual(i.relics, [true, true]); assert.ok(i.sip)
})
test('floors punish coming unprepared, and what you brought is used once', () => {
  const p = S.newProfile('bulwark', 'T'); p.brews = { mend: 1, ember: 1 }; const pl = S.makePlayer('a', p), w = S.makeWorld(3, 5, [pl]); assert.ok(pl.fit && !p.brews.ember); S.arrive(w, pl); assert.ok(pl.fit)
  const bare = S.makePlayer('a', S.newProfile('bulwark', 'T')), v = S.makeWorld(3, 5, [bare]); assert.equal(S.ailing(v, bare), 'cold'); v.enemies = []; bare.hp = 20; run(v, 2); assert.equal(bare.hp, 20)
  run(v, .02, { a: { ...S.noInput(), sip: true } }); assert.ok(bare.hp > 40); assert.equal(bare.p.brews.mend, 1)
  p.mats = { herb: 6 }; assert.ok(S.brew(p, 'mend')); assert.equal(p.brews.mend, 3); assert.ok(!S.brew(p, 'salve')); assert.ok(S.readiness(p, 3).some(r => !r.ok))
})
test('nobody outside the room can heal, shield, raise or slow for those inside', () => {
  const { w, ps, boss } = party(['bulwark', 'wickpriest', 'duellist'], 2), [a, b, c] = ps as [S.Player, S.Player, S.Player]; w.enemies = [boss]; for (const p of ps) p.iframes = 1e9
  enter(w, a); enter(w, c); run(w, .1); boss.stun = 1e9; assert.deepEqual(w.hold!.in.sort(), ['p0', 'p2']); w.hold!.rise = 0
  // the priest stays in the corridor with both legends
  b.p.gear.weapon = legend('longvigil'); b.p.gear.off = legend('kindlywall'); b.focus = 999; a.hp = 10; S.die(w, c, 'x', false)
  run(w, .1, { p1: { ...S.noInput(), relics: [true, true] } }); assert.ok(b.cds[4]! > 0 && b.cds[5]! > 0, 'both were used'); assert.ok(c.dead, 'raised from outside'); assert.equal(a.barrier, 0, 'shielded from outside'); assert.ok(a.hp < 20, 'healed from outside')
  w.zones.push({ x: a.x, y: a.y, r: 3, life: 1, max: 1, next: 0, rate: .1, owner: 'p1', element: 'radiant', power: 0, heal: .2, slow: false, follow: false, style: 'vigil' }); run(w, .3); assert.ok(a.hp < 20, 'healed by ground laid from outside')
  w.zones.push({ x: boss.x, y: boss.y, r: 3, life: 1, max: 1, next: 0, rate: .1, owner: 'p1', element: 'frost', power: .1, heal: 0, slow: true, follow: false, style: 'bog', hex: { power: .1, secs: 5 } }); run(w, .3); assert.equal(boss.slow, 0, 'slowed from outside'); assert.equal(boss.hexes.length, 0, 'hexed from outside')
  w.thralls.push({ id: 999, look: 'bones', owner: 'p1', x: boss.x + .5, y: boss.y, dx: 0, dy: 1, life: 5, max: 9, next: 0, act: 0, power: 1, element: 'phys' }); run(w, .3); assert.equal(boss.slow, 0, 'held up by a helper sent in from outside')
  // and from inside, all of it still works
  const p = S.newProfile('wickpriest', 'In'); p.level = 10; p.gear.weapon = legend('longvigil'); const d = S.makePlayer('p0', p); d.x = a.x; d.y = a.y; d.iframes = 1e9; d.focus = 999; w.players.p0 = d
  run(w, .1, { p0: { ...S.noInput(), relics: [true, false] } }); assert.ok(!c.dead && w.hold!.in.includes('p2') && !w.hold!.fell.includes('p2'))
})
