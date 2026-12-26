import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/index.ts'
const arena = (cls: S.ClassId, set: (p: S.Profile) => void) => {
  const p = S.newProfile(cls, 'T'); p.level = 40; set(p); const pl = S.makePlayer('a', p), w = S.makeWorld(3, 5, [pl]); w.enemies = []; w.hold = undefined; w.hazards = []
  const [x, y] = w.map.start; pl.x = x; pl.y = y; pl.s.maxHp = pl.hp = 1e6; pl.focus = 999; pl.aim = 2; pl.fx = 1; pl.fy = 0
  for (let i = 0; i < 6; i++) { const a = i * 1.05, e = S.spawn(w, 'mossback', x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, 1, false); e.hp = e.maxHp = 1e6; e.dmg = 0 }
  return { w, pl, hurt: () => w.enemies.reduce((n, e) => n + 1e6 - e.hp, 0) }
}
const give = (p: S.Profile, b: S.BaseItem) => { p.gear.weapon = { id: 'x', name: `Honest ${b.name}`, slot: 'weapon', rarity: 0, ilvl: 10, power: 30, mods: {}, forged: 0 } }
test('every weapon name is found as itself, and somebody can use it', () => { for (const b of S.BASES) { assert.equal(S.BASES.find(q => `Honest ${b.name}`.endsWith(q.name)), b, b.name); if (b.slot === 'weapon') assert.ok(Object.values(S.CLASSES).some(c => c.trained.weapon.includes(b.name)), b.name) } for (const c of Object.values(S.CLASSES)) for (const n of [...c.trained.weapon, ...c.trained.off]) assert.ok(S.BASES.some(b => b.name === n), n) })
test('every weapon with a trick does something with it, at any rarity', () => {
  for (const b of S.BASES.filter(b => b.knack)) { const cls = (Object.keys(S.CLASSES) as S.ClassId[]).find(c => S.CLASSES[c].trained.weapon.includes(b.name))!, a = arena(cls, p => give(p, b)); assert.equal(S.skillAt(a.pl.p, 4), b.knack)
    for (let i = 0; i < 360; i++) S.step(a.w, { a: { ...S.noInput(), ax: 2, relics: [i < 2, false] } }, 1 / 60); assert.ok(a.hurt() > 0, `${b.name}: ${b.knack!.name} hurt nobody`); assert.ok(!a.w.events.some(e => e.t === 'legend')) }
})
test('every calling changes a class, step by step, and nothing breaks when it is used', () => {
  assert.equal(S.CALLINGS.length, 24)
  for (const c of S.CALLINGS) for (const [k, q] of c.steps.entries()) {
    const p = S.newProfile(c.cls, 'T'); p.level = S.CALLING_LEVELS[k]! - 1; p.calling = c.id; const before = [S.skillAt(p, 1), S.skillAt(p, 2), S.skillAt(p, 3)], life = JSON.stringify({ ...S.derive(p), keys: 0 }); p.level++
    if (q.skill) assert.notDeepEqual(S.skillAt(p, q.skill), before[q.skill - 1], q.name); else assert.notEqual(JSON.stringify({ ...S.derive(p), keys: 0 }), life)
    if (!q.skill) continue; const a = arena(c.cls, z => { z.level = S.CALLING_LEVELS[k]!; z.calling = c.id }), use = [false, false, false, false] as S.Input['use']; use[q.skill] = true
    for (let i = 0; i < 420; i++) S.step(a.w, { a: { ...S.noInput(), ax: 2, use: i < 2 ? use : [false, false, false, false] } }, 1 / 60)
    const sk = S.skillAt(a.pl.p, q.skill)!; if (sk.power > 0 && sk.kind !== 'ward' && !sk.onlyHexed) assert.ok(a.hurt() > 0, `${q.name} hurt nobody`); assert.ok(Number.isFinite(a.pl.x + a.pl.hp))
  }
})
test('helpers fight for their owner, get in the way, and go when their time is up', () => {
  const a = arena('hedgewitch', p => give(p, S.BASES.find(b => b.name === 'Gravecaller')!)); S.step(a.w, { a: { ...S.noInput(), ax: 2, relics: [true, false] } }, 1 / 60); assert.equal(a.w.thralls.length, 4)
  for (let i = 0; i < 300; i++) S.step(a.w, {}, 1 / 60); assert.ok(a.hurt() > 0); assert.ok(a.w.enemies.some(e => e.slow > 0)); for (let i = 0; i < 1000; i++) S.step(a.w, {}, 1 / 60); assert.equal(a.w.thralls.length, 0)
})
test('a lamp lights only when its whole ring is yours, and is worth having', () => {
  const l = S.LAMPS[0]!, p = S.newProfile('bulwark', 'T'); assert.ok(S.LAMPS.length > 50); p.nodes = [...l.ring]; assert.equal(S.lampsLit(p.nodes).length, 0); p.nodes.push(l.id); assert.deepEqual(S.lampsLit(p.nodes), [l.id])
})
test('a calling survives being saved, but not one of another class', () => { const p = S.newProfile('bulwark', 'T'); p.level = 9; p.gold = 0; assert.ok(!S.choose(p, 'gravewife')); assert.ok(S.choose(p, 'quarryman')); assert.ok(!S.choose(p, 'gatekeeper')); p.gold = 9999; assert.ok(S.choose(p, 'gatekeeper')); assert.equal(S.cleanProfile(JSON.parse(JSON.stringify(p)))!.calling, 'gatekeeper'); p.calling = 'gravewife'; assert.equal(S.cleanProfile(JSON.parse(JSON.stringify(p)))!.calling, undefined) })
test('a calling that swaps an ability for helpers says what you give up', () => {
  // the old words promised both: "also leaves two reflections", "before the dawn", with the parry and the healing quietly gone
  for (const c of S.CALLINGS) for (const q of c.steps) if (q.skill && q.with?.kind === 'raise') { const first = c.steps.find(z => z.skill === q.skill)!; assert.ok(!/\balso\b/.test(first.text) && /instead|becomes|no longer/i.test(first.text), `${c.name}, ${first.name}: ${first.text}`) }
  const priest = S.newProfile('wickpriest', 'T'); priest.level = 9; priest.calling = 'morningstar'; const v = S.skillAt(priest, 3)!; assert.ok(v.kind === 'spears' && /no longer heals/.test(v.text))
  const monk = S.newProfile('stillhand', 'T'); monk.level = 9; monk.calling = 'emptytemple'; const cup = S.skillAt(monk, 2)!; assert.ok(cup.kind === 'raise' && /no longer turns blows aside/.test(cup.text))
})
