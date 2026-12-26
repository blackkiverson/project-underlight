// Difficulty check, run with: npm run balance -- curve <class>, or: npm run balance -- user <save.json>
// Plays real floors: walks to the nearest enemy, aims, uses every skill, kites if ranged, dodges what it notices.
import { readFileSync } from 'node:fs'
import * as S from '../src/index.ts'
const RANGED = new Set(['wickpriest', 'hedgewitch', 'haemancer', 'coinwright'])
export function play(p: S.Profile, depth: number, seed: number, skill = .6) {
  const pl = S.makePlayer('a', structuredClone(p)), w = S.makeWorld(depth, seed, [pl]), n0 = w.enemies.length, r = { s: seed }, KEEP = RANGED.has(p.cls) ? 3.4 : 1.2
  let rest = false, took = 0, t = 0, field: Int16Array | null = null, noticed = new Map<number, boolean>(), side = 1, od = w.enemies.filter(e => e.overdue).length
  for (; t < 60 * 240 && !pl.dead && w.enemies.length; t++) {
    const near = w.enemies.map(e => ({ e, d: Math.hypot(e.x - pl.x, e.y - pl.y) })).sort((a, b) => a.d - b.d), { e, d } = near[0]!, keep = e.id === w.hold?.boss && !w.hold.on ? 0 : KEEP, i = S.noInput(), see = d < 9 && S.sight(w.map, pl.x, pl.y, e.x, e.y)
    i.ax = e.x - pl.x; i.ay = e.y - pl.y
    if (see) { const ux = i.ax / (d || 1), uy = i.ay / (d || 1); if (t % 50 === 0 && S.rnd(r) < .4) side = -side; const f = d > keep + .6 ? 1 : d < keep - .6 ? -1 : 0; i.mx = ux * f - uy * side * .6; i.my = uy * f + ux * side * .6; const c = S.CLASSES[p.cls].skills[0].kind; if (pl.wick < .1) rest = true; if (pl.wick > .85) rest = false; i.use = [c === 'gather' ? pl.blood < 90 : c === 'beam' ? !rest : true, d < 4.2, d < 4.2, d < 3.6] }
    else { if (t % 20 === 0 || !field) field = S.flow(w.map, Math.floor(e.x), Math.floor(e.y), 9999); const X = Math.floor(pl.x), Y = Math.floor(pl.y); let b = field[Y * w.map.w + X]!; if (b < 0) b = 9999; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const v = field[(Y + c) * w.map.w + X + a]!; if (v >= 0 && v < b) { b = v; i.mx = X + a + .5 - pl.x; i.my = Y + c + .5 - pl.y } } const l = Math.hypot(i.mx, i.my) || 1; i.mx /= l; i.my /= l }
    for (const { e: q, d: k } of near.slice(0, 5)) if (q.state === 'windup' && !['volley', 'laser', 'summon', 'pool', 'shatter', 'spiral'].includes(S.ENEMIES[q.kind].attacks[q.atk % S.ENEMIES[q.kind].attacks.length]!.kind) && q.t < .16 && k < 5) { if (!noticed.has(q.id * 1000 + q.atk)) noticed.set(q.id * 1000 + q.atk, S.rnd(r) < skill); if (noticed.get(q.id * 1000 + q.atk)) { if (S.stamMax(pl.p) && pl.guardDown <= 0 && pl.stam > 25) { i.block = true; i.use = [false, false, false, false]; i.ax = q.x - pl.x; i.ay = q.y - pl.y } else i.dodge = true } }
    const held = w.enemies.find(q => q.state === 'hold' && Math.hypot(q.x - pl.x, q.y - pl.y) < 7); if (held && see) { const hx = pl.x - held.x, hy = pl.y - held.y, q = Math.hypot(hx, hy) || 1, way = held.dx * hy - held.dy * hx > 0 ? 1 : -1; i.mx = -hy / q * way; i.my = hx / q * way }
    const bad = w.hazards.find(z => Math.hypot(z.x - pl.x, z.y - pl.y) < z.r + .3); if (bad && (t + bad.x * 7) % 10 > 3) { const q = Math.hypot(pl.x - bad.x, pl.y - bad.y) || 1; i.mx = (pl.x - bad.x) / q + .2; i.my = (pl.y - bad.y) / q }
    i.relics = [see && d < 7, see && d < 7]; i.sip = pl.hp < pl.s.maxHp * .45 && (pl.p.brews.mend ?? 0) > 0
    const h = pl.hp; S.step(w, { a: i }, 1 / 60); if (pl.hp < h) took += h - pl.hp; w.events = []
  }
  return { win: !pl.dead && !w.enemies.length, dead: pl.dead, secs: t / 60, killed: n0 - w.enemies.length, n0, took: took / pl.s.maxHp, od, low: pl.hp / pl.s.maxHp, pack: pl.pack.length, lv: pl.p.level }
}
/** Someone keeping pace: gear from the last couple of floors, points spent sensibly. */
export function onCurve(cls: S.ClassId, depth: number, seed: number, level = Math.round(1 + (depth - 1) * 1.3)): S.Profile {
  const r = { s: seed * 77 + depth }, p = S.newProfile(cls, 'T'); p.level = level; p.points = level; if (!process.env.BARE) p.brews = { mend: S.adviceFor(depth).draughts, ember: 1, oil: 1, salve: 1, leaf: 1 }
  if (depth > 1) for (const s of S.SLOTS) { let best: S.Item | null = null; for (let k = 0, got = 0; k < 900 && got < 2 + (s === 'weapon' ? 1 : 0); k++) { const it = S.rollItem(r, Math.max(1, 1 + (depth - 2) * 2), 10); if (it.slot !== (s as string).replace('2', '') || !S.canUse(cls, it)) continue; got++; if (!best || it.power * 2 + it.rarity > best.power * 2 + best.rarity) best = it } if (best && S.rnd(r) < .3 + depth * .12) p.gear[s] = best }
  const arm = +S.CLASSES[cls].startNode[1]!; while (p.points) { const c = S.TREE_NODES.filter(n => S.canAllocate(p, n.id) && n.kind !== 'keystone').sort((a, b) => (a.arm === arm ? 0 : 1) - (b.arm === arm ? 0 : 1) || S.rnd(r) - .5); if (!c.length) break; S.allocate(p, c[0]!.id) }
  return p
}
export function table(name: string, prof: (s: number, d: number) => S.Profile, depths: number[], N = 10) {
  for (const d of depths) { const rs = Array.from({ length: N }, (_, s) => play(prof(s, d), d, s * 991 + d * 13 + 1)), av = (f: (x: typeof rs[0]) => number) => (rs.reduce((a, x) => a + f(x), 0) / N); console.log(name.padEnd(12), `floor ${String(d).padStart(2)}`, `clear ${rs.filter(r => r.win).length}/${N}`, `died ${rs.filter(r => r.dead).length}`, `secs ${av(x => x.secs).toFixed(0)}`, `killed ${av(x => x.killed / x.n0 * 100).toFixed(0)}% of ${av(x => x.n0).toFixed(0)}`, `lives lost ${av(x => x.took).toFixed(1)}`) }
}
if (process.argv[2] === 'user') { const u = JSON.parse(readFileSync(process.argv[3]!, 'utf8')); S.upgrade(u); table('YOU', () => u, [8, 12, 14, 16, 17]) }
if (process.argv[2] === 'curve') table(process.argv[3]!, (s, d) => onCurve(process.argv[3] as S.ClassId, d, s), (process.argv[4] ?? '1,3,5,6,9,12,16').split(',').map(Number), 8)

if (process.argv[2] === 'overdue') { const u = JSON.parse(readFileSync(process.argv[3]!, 'utf8')) as S.Profile; for (const [n, p, d] of [['you', u, 16], ['kept pace', onCurve('wickpriest', 16, 4), 16], ['ravager', onCurve('ravager', 10, 4), 10], ['bulwark', onCurve('bulwark', 10, 4), 10]] as const) for (const k of ['rustling', 'mossback', 'cinderjack'] as const) { let win = 0, secs = 0; for (let s = 0; s < 20; s++) { const pl = S.makePlayer('a', structuredClone(p)), w = S.makeWorld(d, s * 77 + 5, [pl]); w.enemies = []; S.spawn(w, k, pl.x + 2.5, pl.y, 1 + (d - 1) * 2, true); const r = { s }; let t = 0; for (; t < 60 * 120 && !pl.dead && w.enemies.length; t++) { const e = w.enemies[0]!, i = S.noInput(); i.ax = e.x - pl.x; i.ay = e.y - pl.y; const q = Math.hypot(i.ax, i.ay) || 1, f = q > 2.6 ? 1 : q < 1.6 ? -1 : 0; i.mx = i.ax / q * f - i.ay / q * .7; i.my = i.ay / q * f + i.ax / q * .7; i.use = [true, true, true, true]; if (e.state === 'windup' && e.t < .12 && S.rnd(r) < .2) i.dodge = true; S.step(w, { a: i }, 1 / 60); w.events = [] } if (!pl.dead && !w.enemies.length) win++; secs += t / 60 } console.log('overdue', n.padEnd(10), k.padEnd(11), `won ${win}/20 in ${(secs / 20).toFixed(0)}s`) } }
