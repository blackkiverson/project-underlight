// The big moments, drawn: a boss room changing, a domain opening, things coming out of the ceiling.
import { ENEMIES, legendOf, RISE, solidAt } from '@underlight/shared'
import type { Burst, EnemyId, GameEvent, GameMap, World, Zone } from '@underlight/shared'
import { disc, R } from './sprites.ts'
import { hash } from './scenery.ts'
import type { Ctx } from './sprites.ts'

const TAU = 6.283
type Flow = 'drip' | 'rise' | 'fall'
/** What the room does before each of them shows itself. `a` dark, `b` bright. */
const OMEN: Partial<Record<EnemyId, { a: string; b: string; flow: Flow; line: string }>> = {
  sexton: { a: '#1d3f49', b: '#6fc3cf', flow: 'drip', line: 'Water is coming up through the floor.' },
  threadmother: { a: '#4b4660', b: '#dcd6ee', flow: 'fall', line: 'Something is lowering itself on a thread.' },
  ossuarch: { a: '#3d4a55', b: '#b9d8da', flow: 'rise', line: 'The bones are standing up.' },
  tallykeeper: { a: '#5a4216', b: '#ffd978', flow: 'fall', line: 'Somebody is counting out loud.' },
  mortmain: { a: '#2c3a2c', b: '#8fd48a', flow: 'rise', line: 'Every grave in the room has opened.' },
  redcreditor: { a: '#5c0d1e', b: '#d32a48', flow: 'drip', line: 'The walls are bleeding.' },
  cruciblehound: { a: '#5a2314', b: '#ff8b3d', flow: 'rise', line: 'The floor is too hot to stand still on.' },
  chandelier: { a: '#3b3a66', b: '#d8e6ff', flow: 'fall', line: 'Glass is falling. There is no ceiling.' },
  stoker: { a: '#541c12', b: '#ff6a2c', flow: 'rise', line: 'The furnace door is opening.' },
  wickersaint: { a: '#54431c', b: '#f2cf63', flow: 'rise', line: 'You can hear bees in the walls.' },
  thornmatriarch: { a: '#23361f', b: '#8fbf5a', flow: 'rise', line: 'Eyes, all round the room.' },
  orchardist: { a: '#4d2438', b: '#ff9fc0', flow: 'fall', line: 'Petals. There are no trees in here.' },
  hushedone: { a: '#2c4a66', b: '#cfeeff', flow: 'fall', line: 'You cannot hear your own feet.' },
  astronomer: { a: '#221c4a', b: '#b9a5ff', flow: 'rise', line: 'There are stars under the floor.' },
  palequeen: { a: '#36476e', b: '#eef6ff', flow: 'fall', line: 'Every lamp in the shaft has gone out.' },
  greatcap: { a: '#0f4a52', b: '#7dffe0', flow: 'rise', line: 'The whole room is glowing. It is breathing, too.' },
  buriedsun: { a: '#6b4718', b: '#ffd36a', flow: 'fall', line: 'Sand is pouring through the ceiling.' },
  mothermire: { a: '#26361f', b: '#9bbf5a', flow: 'rise', line: 'The mud has hands in it.' },
  magistrate: { a: '#5a0f0a', b: '#ff5a2c', flow: 'rise', line: 'All rise.' },
  wingedgate: { a: '#a89a6a', b: '#fff2b8', flow: 'fall', line: 'The doors have opened their eyes.' },
  archangel: { a: '#8f8fc0', b: '#ffffff', flow: 'fall', line: 'The singing has stopped.' }
}
export const omenOf = (k: EnemyId) => OMEN[k] ?? { a: '#2a2440', b: '#c58bff', flow: 'rise' as Flow, line: 'The way is shut.' }
type Glow = [number, number, string, number][]
type Later = { y: number; f: () => void }[]
const ring = (c: Ctx, X: number, Y: number, r: number, col: string, n: number, spin = 0, on = 1, w = 2) => { for (let i = 0; i < n; i++) if (i / n < on) { const a = i / n * TAU + spin; R(c, X + Math.cos(a) * r, Y + Math.sin(a) * r, w, w, col) } }
const streak = (c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke() }

export class Theatre {
  /** How far the room has changed, 0 to 1. It fades again afterwards. */ private q = 0; private kind: EnemyId | null = null; private map: GameMap | null = null; private doors: [number, number, boolean][] = []
  /** The dark that falls when a legend is used. */ private hush = 0; private tone = '#05030c'; private dive: { x: number; y: number; t: number } | null = null
  event(e: GameEvent) { if (e.t === 'legend') { this.hush = 1.5; this.tone = '#05030c' } if (e.t === 'shadow') this.dive = { x: e.x, y: e.y, t: 3.4 } }

  /** The room, before anything stands in it. */
  room(c: Ctx, w: World, dt: number, t: number, ox: number, oy: number, T: number, glow: Glow, list: Later) {
    const h = w.hold, m = w.map.hall
    if (this.map !== w.map) { this.map = w.map; this.q = 0; this.kind = null; this.doors = []; if (m) { for (let x = Math.floor(m.x); x < m.x + m.w; x++) for (const y of [Math.floor(m.y) - 1, Math.floor(m.y + m.h)]) if (!solidAt(w.map, x + .5, y + .5)) this.doors.push([x + .5, y + .5, true]); for (let y = Math.floor(m.y); y < m.y + m.h; y++) for (const x of [Math.floor(m.x) - 1, Math.floor(m.x + m.w)]) if (!solidAt(w.map, x + .5, y + .5)) this.doors.push([x + .5, y + .5, false]) } }
    if (!m || !h) return
    const b = w.enemies.find(e => e.id === h.boss); if (b) this.kind = b.kind
    const goal = h.on ? h.rise > 0 ? 1 - h.rise / RISE : 1 : 0; this.q += h.on ? (goal - this.q) * Math.min(1, dt * 6) : -Math.min(this.q, dt * .25); const q = this.q
    if (q < .01 || !this.kind) return
    const o = omenOf(this.kind), gore = this.kind === 'redcreditor', x0 = m.x * T + ox, y0 = m.y * T + oy, W = m.w * T, H = m.h * T
    // what comes up through the floor, from the edges in
    const n = gore ? 46 : 26
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, far = .98 - (i / n) * (gore ? .75 : .45), px = m.x + m.w / 2 + Math.cos(a) * m.w * .5 * far, py = m.y + m.h / 2 + Math.sin(a) * m.h * .5 * far; if (solidAt(w.map, px, py)) continue
      const g = Math.max(0, Math.min(1, q * 1.6 - (1 - far))), r = g * (gore ? 11 + hash(i, 2, 9) * 17 : 6 + hash(i, 2, 9) * 11), X = px * T + ox, Y = py * T + oy; if (r < 1) continue
      c.globalAlpha = gore ? .82 : .42; for (let k = 0; k < 3; k++) disc(c, X + (hash(i, k, 3) - .5) * r, Y + (hash(i, k, 4) - .5) * r * .7, r * (.6 + hash(i, k, 5) * .4), r * (.4 + hash(i, k, 6) * .25), o.a)
      c.globalAlpha = gore ? .7 : .5; const s = Math.sin(t * 1.4 + i) * .5 + .5; disc(c, X - r * .25, Y - r * .15, r * .35 * s + 1, r * .16 * s + 1, o.b)
    }
    c.globalAlpha = 1
    if (o.flow === 'drip') for (let i = 0; i * 5 < W; i++) { // down the walls, slowly, and then faster
      const u = hash(i, 1, 7), len = Math.max(0, q * 1.5 - u * .6) * (20 + u * 26), X = x0 + i * 5 + u * 4, w0 = 1 + Math.round(u * 2); if (len < 1) continue
      R(c, X, y0 - 26, w0, len, o.a); R(c, X, y0 - 26, 1, len * .8, o.b); disc(c, X + w0 / 2, y0 - 26 + len, w0 * .8 + .6, w0 + .8, o.b)
      const f = (t * (.5 + u) + u * 7) % 1.8; if (f < 1 && len > 14) R(c, X, y0 - 26 + len + f * f * 26, 1, 3, o.b)
    }
    for (let i = 0; i < 44 * q; i++) { const u = hash(i, 5, 1), v = (t * (.18 + u * .22) + u * 5) % 1, X = x0 + hash(i, 6, 2) * W + Math.sin(t * 1.5 + i) * 5, d = o.flow === 'rise' ? 1 - v : v; c.globalAlpha = Math.sin(v * 3.14) * .8; if (gore) R(c, X, y0 - 20 + v * (H + 10), 1, 4, o.b); else R(c, X, y0 - 14 + d * H, i % 3 ? 1 : 2, i % 3 ? 1 : 2, o.b) } c.globalAlpha = 1
    // the way out
    if (h.on) for (const [x, y, flat] of this.doors) { glow.push([x, y - .4, o.b, 34]); list.push({ y: y + (flat ? .3 : .5), f: () => { const X = x * T + ox, Y = y * T + oy + 8; for (let i = 0; i < 16; i++) { const u = hash(i, Math.floor(x), Math.floor(y)), v = (t * (.35 + u * .5) + u * 3) % 1; c.globalAlpha = (1 - v) * .75 * q; R(c, X - 8 + u * 15 + Math.sin(t * 2 + i) * 2, Y - 30 * v - 6, 3, 8 + u * 8, i % 3 ? o.a : o.b) } c.globalAlpha = .55 * q; for (let k = 0; k < 3; k++) R(c, X - 8, Y - 6 - k * 9 + Math.sin(t * 3 + k + x) * 2, 16, 1, o.b); c.globalAlpha = 1 } }) }
    if (b) glow.push([b.x, b.y - 1, o.b, Math.round(60 + q * 60)])
  }
  /** Her shadow, circling in on somebody. */
  sky(c: Ctx, w: World, dt: number, t: number, ox: number, oy: number, T: number) {
    const d = this.dive; if (!d) return; d.t -= dt; if (d.t <= -.3) { this.dive = null; return }
    const at = w.sky?.diving ? w.sky : d, k = Math.max(0, d.t) / 3.4, X = at.x * T + ox + Math.cos(t * 1.8) * k * 150, Y = at.y * T + oy + Math.sin(t * 1.8) * k * 90, s = 1 + k * .8, f = Math.sin(t * 5) * 5
    c.globalAlpha = .3 + (1 - k) * .3; c.fillStyle = '#05060f'; c.beginPath(); const an = t * 1.8 + 1.57; c.save(); c.translate(X, Y); c.rotate(an); c.moveTo(-46 * s, 0); c.lineTo(-10 * s, -5 * s); c.lineTo(-18 * s, (-34 - f) * s); c.lineTo(10 * s, (-22 - f) * s); c.lineTo(16 * s, -6 * s); c.lineTo(38 * s, -3 * s); c.lineTo(38 * s, 3 * s); c.lineTo(16 * s, 6 * s); c.lineTo(10 * s, (22 + f) * s); c.lineTo(-18 * s, (34 + f) * s); c.lineTo(-10 * s, 5 * s); c.closePath(); c.fill(); c.restore(); c.globalAlpha = 1
  }
  /** A domain: the ground belongs to somebody for a while. True if it was one of these. */
  domain(c: Ctx, z: Zone, t: number, X: number, Y: number, T: number, glow: Glow, list: Later): boolean {
    const st = z.style; if (st !== 'clock' && st !== 'blades' && st !== 'blizzard' && st !== 'gloom' && st !== 'blood' && st !== 'wood') return false
    const age = z.max - z.life, open = Math.min(1, age * 3), fade = Math.min(1, z.life * 2.5), r = z.r * T * (1 - (1 - open) ** 3), k = z.max > 0 ? age / z.max : 0
    const base: Record<typeof st, [string, string, number]> = { clock: ['#0c1430', '#cfe2ff', .72], blades: ['#1a2036', '#e8f2ff', .22], blizzard: ['#3a1222', '#ff8fa0', .5], gloom: ['#05030f', '#a77be0', .88], blood: ['#4a0a18', '#ff4a55', .86], wood: ['#12240f', '#9bd66a', .7] }, [dark, lit, al] = base[st]
    c.globalAlpha = al * fade; disc(c, X, Y, r, r, dark); c.globalAlpha = fade; ring(c, X, Y, r, lit, Math.round(r * .9), t * .3, 1, 1); c.globalAlpha = .5 * fade; ring(c, X, Y, r - 4, lit, Math.round(r * .3), -t * .5)
    c.globalAlpha = fade; glow.push([z.x, z.y, lit, Math.round(Math.min(260, r * 1.3) / 10) * 10])
    if (st === 'clock') {
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0; streak(c, X + Math.cos(a) * r * (big ? .82 : .9), Y + Math.sin(a) * r * (big ? .82 : .9), X + Math.cos(a) * r * .95, Y + Math.sin(a) * r * .95, big ? '#ffffff' : '#7f93c8', big ? 2 : 1) }
      const tick = Math.floor(age * 4) / 4; for (const [a, l, w] of [[tick * 1.57 - 1.57, .78, 2], [tick * .3 - 1.57, .5, 4]] as const) streak(c, X, Y, X + Math.cos(a) * r * l, Y + Math.sin(a) * r * l, '#ffffff', w); disc(c, X, Y, 4, 4, '#ffffff')
      for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / 26) * r * .9; R(c, X + Math.cos(a) * d, Y + Math.sin(a) * d - 12 - i % 5 * 5, 2, 1, '#dfe9ff') } // dust, hung in the air
    } else if (st === 'blades') {
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 3.2, bx = X + Math.cos(a) * r * .82, by = Y + Math.sin(a) * r * .82; list.push({ y: z.y + Math.sin(a) * z.r * .82, f: () => { c.globalAlpha = fade; for (let g = 3; g > 0; g--) { c.globalAlpha = fade * .13 * (4 - g); const b = a - g * .16; streak(c, X + Math.cos(b) * r * .82, Y + Math.sin(b) * r * .82 - 6, X + Math.cos(b) * r * .82, Y + Math.sin(b) * r * .82 - 46, '#9fc4ff', 4) } c.globalAlpha = fade; streak(c, bx, by - 4, bx, by - 48, '#3a4a78', 7); streak(c, bx, by - 5, bx, by - 47, '#e8f2ff', 4); streak(c, bx - 1, by - 8, bx - 1, by - 46, '#ffffff', 1); R(c, bx - 6, by - 14, 12, 3, '#e0b45a'); c.globalAlpha = 1 } }) }
    } else if (st === 'blizzard') {
      for (let i = 0; i < 120; i++) { const u = hash(i, 3, 3), a = i * 2.4 + t * (1.2 + u * 1.6), d = Math.sqrt((i + .5) / 120) * r, l = 4 + u * 9, x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d * .95 - u * 26; streak(c, x, y, x - Math.sin(a) * l, y + Math.cos(a) * l, i % 4 ? '#ffd9df' : '#ff5c78', 1) }
      for (let i = 0; i < 14; i++) { const a = i * 2.4 + 1, d = Math.sqrt((i + .5) / 14) * r * .9; disc(c, X + Math.cos(a) * d, Y + Math.sin(a) * d, 8, 3, '#e8c6cf') }
    } else if (st === 'gloom') {
      for (let i = 0; i < 90; i++) { const u = hash(i, 8, 1), v = 1 - (t * (.3 + u * .4) + u * 4) % 1, a = i * 2.4 + (1 - v) * 3, d = v * r; streak(c, X + Math.cos(a) * d, Y + Math.sin(a) * d, X + Math.cos(a - .12) * d * 1.09, Y + Math.sin(a - .12) * d * 1.09, i % 3 ? '#6b4fae' : '#d9c2ff', 1) }
      list.push({ y: z.y + 40, f: () => { const R0 = 26 + k * 12 + Math.sin(t * 9) * 1.5, my = Y - 92; c.globalAlpha = fade; for (let g = 5; g > 0; g--) { c.globalAlpha = fade * .1; disc(c, X, my, R0 + g * 6, R0 + g * 6, '#a77be0') } c.globalAlpha = fade; disc(c, X, my, R0 + 2, R0 + 2, '#e9d9ff'); disc(c, X, my, R0, R0, '#020108'); ring(c, X, my, R0 + 8, '#d9c2ff', 26, t * 2); c.globalAlpha = 1 } })
    } else if (st === 'blood') {
      for (let i = 0; i < 9; i++) { const v = (age * .35 + i / 9) % 1; c.globalAlpha = fade * (1 - v) * .5; ring(c, X, Y, v * r, '#e0304e', Math.round(v * r * .8) + 4, i, 1, 1) } c.globalAlpha = fade
      for (let i = 0; i < 46; i++) { const u = hash(i, 4, 4), a = i * 2.4, d = Math.sqrt((i + .5) / 46) * r * .94, bx = X + Math.cos(a) * d, by = Y + Math.sin(a) * d, v = (t * (1 + u) + u * 9) % 1; if (i % 4) { disc(c, bx, by, 5 + u * 7, 2 + u * 2, i % 3 ? '#7d1127' : '#a81c35'); R(c, bx, by - v * 16, 2, 3, v < .5 ? '#ffb04a' : '#e0304e') } else list.push({ y: z.y + Math.sin(a) * d / T, f: () => { const hh = (14 + u * 20) * open * (.8 + Math.sin(t * 5 + i) * .2); c.globalAlpha = fade; for (let q = 0; q < hh; q += 2) { const n = (1 - q / hh) * 5 + 1; R(c, bx - n / 2 + Math.sin(t * 7 + q * .3 + i) * 2, by - q, n, 2, q < hh * .4 ? '#8d1a35' : q < hh * .75 ? '#e0304e' : '#ffb04a') } c.globalAlpha = 1 } }) }
    } else {
      for (let i = 0; i < 30; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / 30) * r * .95, bx = X + Math.cos(a) * d, by = Y + Math.sin(a) * d, u = hash(i, 9, 9), hh = (26 + u * 40) * Math.min(1, age * 2.2 - u * .3) * fade; if (hh > 2) list.push({ y: z.y + Math.sin(a) * d / T, f: () => { for (let q = 0; q < hh; q++) { const n = (1 - q / hh) * 5 + 1; R(c, bx - n / 2 + Math.sin(q * .13 + i) * 4, by - q, n, 1, q % 7 === 3 ? '#8a6a48' : i % 2 ? '#4a3626' : '#5b4430') } if (hh > 22) for (let g = 0; g < 4; g++) disc(c, bx + Math.cos(g * 1.7 + i) * 8 + Math.sin(hh * .13 + i) * 4, by - hh + Math.sin(g * 1.7) * 5, 7, 5, g % 2 ? '#2f5a34' : '#4f8a4a') } }) }
    }
    c.globalAlpha = 1; return true
  }
  /** Things on their way down, q from 0 to 1. True if it was one of these. */
  fall(c: Ctx, b: Burst, q: number, X: number, Y: number, rr: number, t: number): boolean {
    const w0 = 1 - q, st = b.style, big = b.r > 3
    if (st === 'spear') { const L = big ? 190 : 78, n = big ? 9 : 3, y = Y - w0 * w0 * 420; c.globalAlpha = .25; R(c, X - n * 1.6, y - L - 260, n * 3.2, 260, '#ffe9a8'); c.globalAlpha = 1; for (let i = 0; i < L; i++) { const k = i / L, ww = i < 16 * (big ? 2 : 1) ? i / (16 * (big ? 2 : 1)) * n * 1.5 : n * (1 - k * .5); R(c, X - ww, y - i, ww * 2, 1, i < 30 ? '#ffffff' : '#ffe08a'); if (ww > 2) R(c, X - ww, y - i, 1, 1, '#c98a2a') } R(c, X - n * 3, y - L * .3, n * 6, 3, '#e0b45a'); return true }
    if (st === 'bell') { const y = Y - 34 - w0 * w0 * 300, s = Math.sin(t * 7) * 5 * q; for (let i = 0; i < 74; i++) { const k = i / 74, ww = 14 + Math.sin(Math.min(1, k * 1.1) * 1.5) * 18 + (k > .86 ? (k - .86) * 90 : 0); R(c, X - ww + s * (1 - k), y - 74 + i, ww * 2, 1, k > .9 ? '#7a5420' : i % 19 < 2 ? '#8a6420' : '#c9973f'); R(c, X - ww * .6 + s * (1 - k), y - 74 + i, 4, 1, '#ffe9b0') } disc(c, X - s, y + 4, 6, 6, '#4a3414'); disc(c, X + s, y - 78, 6, 6, '#8a6420'); return true }
    if (st === 'cuts') { const n = Math.round(q * 46); for (let i = 0; i < n; i++) { const u = hash(i, 2, 2), a = u * TAU, d = Math.sqrt(hash(i, 3, 2)) * rr * .8, x = X + Math.cos(i * 2.4) * d, y = Y + Math.sin(i * 2.4) * d, l = 26 + u * 70; streak(c, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, i % 3 ? '#cfe2ff' : '#ffffff', i % 4 ? 1 : 2) } return true }
    if (st === 'bloom') { for (let i = 0; i < 34; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / 34) * rr * .92, s = Math.max(0, q * 1.5 - hash(i, 1, 1) * .5) * (5 + hash(i, 6, 1) * 7), x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d; if (s < 1) continue; for (let p = 0; p < 6; p++) disc(c, x + Math.cos(p * 1.047 + i) * s, y + Math.sin(p * 1.047 + i) * s * .8, s * .55, s * .45, i % 3 ? '#ff9fc0' : '#fff0f4'); disc(c, x, y, s * .4, s * .35, '#ffd45e') } return true }
    if (st === 'collapse') { const n = 60 * w0 + 4; disc(c, X, Y - 40, n + 3, n + 3, '#e9d9ff'); disc(c, X, Y - 40, n, n, '#020108'); for (let i = 0; i < 40; i++) { const a = i * 2.4 + t * 6, d = n + (1 - (t * 2 + i * .618) % 1) * 80; R(c, X + Math.cos(a) * d, Y - 40 + Math.sin(a) * d * .8, 2, 2, '#c58bff') } return true }
    if (st === 'gout') { for (let i = 0; i < 40; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / 40) * rr * .9, s = Math.max(0, q * 1.4 - hash(i, 5, 5) * .4) ** 3 * 90, x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d; for (let k = 0; k < s; k += 3) R(c, x - 3 + Math.sin(k * .2 + t * 12 + i) * 2, y - k, 6 * (1 - k / s) + 2, 3, k > s * .7 ? '#ffb04a' : i % 3 ? '#b8203f' : '#e0304e') } return true }
    return false
  }
  /** What is left the instant it lands. */
  land(c: Ctx, kind: string, X: number, Y: number, r: number, q: number): boolean {
    const col = ({ spear: '#fff0b0', bell: '#ffe08a', cuts: '#ffffff', bloom: '#ffb3cf', collapse: '#d9c2ff', gout: '#ff4a55' } as Record<string, string>)[kind]; if (!col) return false
    c.globalAlpha = (1 - q) * .8; if (q < .22) disc(c, X, Y, r, r, '#ffffff'); c.strokeStyle = col; c.lineWidth = 7 * (1 - q) + 1; c.beginPath(); c.arc(X, Y, r * (.4 + Math.sqrt(q) * .9), 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(X, Y, r * Math.sqrt(q) * .7, 0, 7); c.stroke()
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = r * (.3 + q * (1 + hash(i, 1, 2))); R(c, X + Math.cos(a) * d, Y + Math.sin(a) * d - Math.sin(q * 3.14) * 22, 3, 3, i % 3 ? col : '#ffffff') } c.globalAlpha = 1; return true
  }
  /** Over everything: the light going out of the room. */
  mood(c: Ctx, w: World, dt: number, W: number, H: number) {
    this.hush = Math.max(0, this.hush - dt); const h = w.hold, wait = h?.on && h.rise > 0 ? Math.min(1, (RISE - h.rise) * 1.2) * Math.min(1, h.rise * 2) * .42 : 0, a = Math.max(wait, Math.min(.62, this.hush * .8)); if (a > .01) { c.globalAlpha = a; R(c, 0, 0, W, H, this.tone); c.globalAlpha = 1 }
  }
}
export { ENEMIES, legendOf }
