// What every dungeon floor is made of, worked out pixel by pixel: the ground, the way between rooms, the holes in it, the tops of walls, their faces and the dark behind them.
import type { BiomeId } from '@underlight/shared'
import type { Look } from './looks.ts'
import { rgb } from './pad.ts'
import type { RGB } from './pad.ts'
import { hash, noise } from './scenery.ts'

/** The pixel being worked out: colour, how solid it is (liquid shows through from below), and how much it shines. */
export const O = { r: 0, g: 0, b: 0, a: 255, gl: 0 }
const hex = (c: RGB, k = 1) => { O.r = c[0] * k; O.g = c[1] * k; O.b = c[2] * k }
const set = (p: RGB[], v: number, k = 1) => { const n = p.length, i = Math.floor(v * n); hex(p[i < 0 ? 0 : i >= n ? n - 1 : i]!, k) }
const mix = (c: RGB, q: number) => { O.r += (c[0] - O.r) * q; O.g += (c[1] - O.g) * q; O.b += (c[2] - O.b) * q }

/** Cracked paving: distance to the nearest joint, and which stone. */
const V = { e: 0, id: 0, ox: 0, oy: 0 }
const cells = (x: number, y: number, sw: number, sh: number, s: number, loose = .5) => {
  const gx = Math.floor(x / sw), gy = Math.floor(y / sh); let d1 = 1e9, d2 = 1e9, bi = 0, bj = 0
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = gx + i, b = gy + j, px = (a + .5 + (hash(a, b, s) - .5) * loose + (b & 1) * .5 - .25) * sw, py = (b + .5 + (hash(a, b, s + 1) - .5) * loose) * sh, dx = x - px, dy = (y - py) * sw / sh, e = dx * dx + dy * dy; if (e < d1) { d2 = d1; d1 = e; bi = a; bj = b; V.ox = dx; V.oy = y - py } else if (e < d2) d2 = e }
  V.e = Math.sqrt(d2) - Math.sqrt(d1); V.id = hash(bi, bj, s + 2)
}
/** Cut blocks in courses. */
const K = { id: 0, fx: 0, fy: 0, row: 0, col: 0 }
const brick = (x: number, y: number, w: number, h: number, s: number, shift = .5) => { K.row = Math.floor(y / h); const u = x + Math.floor(K.row * shift * w) % w + 4096 * w; K.col = Math.floor(u / w); K.fx = u - K.col * w; K.fy = y - K.row * h; K.id = hash(K.col, K.row, s) }

export interface Surfaces {
  /** d: pixels to the nearest wall. path and moss: 0 to 1, over .5 means here. */ floor(x: number, y: number, d: number, path: number, moss: number): void
  /** p: how far into the hole. up: the same, a little further up the screen, for the drop at the far side. */ pit: (x: number, y: number, p: number, up: number) => void
  cap(x: number, y: number, d: number): void; /** j counts down from the top of a wall h high. */ face(x: number, j: number, h: number, row: number): void; mass(x: number, y: number, d: number): void
  /** The picture in the middle of a room. Answers whether it covers this pixel. */ mark(u: number, v: number, x: number, y: number, k: number): boolean
  /** Roughness of the edges, width of the wall tops, and how the arrival rings are drawn: 2 round, 9 square, between for the rest. */ rough: number; rim: number; ring: 'round' | 'square' | 'six' | 'star'; /** Reach of the picture in the middle. */ reach: number
}

export function surfaces(L: Look, s: number): Surfaces {
  const F = L.floor.map(rgb), P = L.path.map(rgb), G = L.growth.map(rgb), W = L.wall.map(rgb), C = L.cap.map(rgb), M = L.metal.map(rgb), A = L.accent.map(rgb), Q = L.liquid.map(rgb), GAP = rgb(L.gap), HOT = rgb(L.glow), VOID = rgb(L.void)
  const fine = (x: number, y: number) => hash(x >> 1, y >> 1, 3) - .5, big = (x: number, y: number) => noise(x / 54, y / 46, s) - .5, mid = (x: number, y: number) => noise(x / 12, y / 10, s + 1) - .5
  /** The dark behind the walls. It is made of something too, and that fades but never quite goes. */
  const deep = (seam: (x: number, y: number) => boolean) => (x: number, y: number, d: number) => { const q = Math.max(0, 1 - Math.max(0, d - 8) / 66), n = noise(x / 21, y / 16, s + 60); hex(VOID); mix(W[1]!, q * q * (n > .55 ? .62 : .4) + (n > .6 ? .1 : 0)); if (seam(x, y)) mix(W[2]!, .14 + q * .26) }
  const joints = (w: number, h: number) => (x: number, y: number) => { brick(x, y, w, h, s + 61); return (K.fx < 1 || K.fy < 1) && K.id > .2 }
  const plainMass = deep(joints(40, 24))
  const stoneCap = (x: number, y: number, d: number, n = 11) => { const j = (x + y * 2) % n; set(C, d < 1.5 ? .95 : .66 - d * .035 + (hash(Math.floor(x / n), Math.floor(y / n), 7) - .5) * .2 + fine(x, y) * .16); if (d >= 1.5 && (j < 1 || Math.abs(d - 7) < .6)) set(C, .1) }
  /** Stone kerb round a hole, the drop inside, and then nothing: what is below shows through. */
  const kerb = (ramp: RGB[], drop: RGB[]) => (x: number, y: number, p: number, up: number) => {
    if (p < .6) { const j = hash(x >> 3, y >> 3, 5); set(ramp, p < .53 ? .95 : .62 + (j - .5) * .3 + fine(x, y) * .1); return }
    if (up < .6) { set(drop, .5 - (p - .6) * .8 + fine(x, y) * .2 + ((x + (y >> 2) * 5) % 9 < 1 ? -.3 : 0)); return }
    O.r = drop[0]![0]; O.g = drop[0]![1]; O.b = drop[0]![2]; O.a = p < .68 ? 120 : 24; O.gl = .16
  }
  const soft = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))
  const base = { cap: (x: number, y: number, d: number) => stoneCap(x, y, d), mass: plainMass, pit: kerb(C, W), rough: 0, rim: 10, ring: 'round' as const, reach: 42 }
  const CLOUD = (L.id === 'choir' ? ['#7a4a80', '#b0708c', '#e4a898', '#ffe0b8'] : ['#a8c0e0', '#c8d8ee', '#e6eef8', '#ffffff']).map(rgb)
  /** Beyond the walls of heaven: a bank of cloud, and then nothing but sky, which is painted underneath. */
  const cloudy = (x: number, y: number, d: number) => { cells(x, y, 19, 13, s + 62, .9); const r = Math.hypot(V.ox + 2, (V.oy + 2) * 1.3), far = 15 + noise(x / 23, y / 15, s + 63) * 34; if (d > far + 9 - r) { O.a = 0; return } hex(CLOUD[Math.max(0, Math.min(3, Math.floor(4.4 - r * .22 - d * .045)))]!); O.a = d > far - r ? 150 : 255 }
  /** The same, seen through the floor. */
  const hollow = (x: number, y: number, p: number, up: number) => { if (p < .56) { set(M, p < .525 ? .95 : .5); return } if (up < .55) { set(W, .5 - (p - .55) * .6 + fine(x, y) * .06); return } const n = noise(x / 7, y / 5, s + 66) * .2; if (p < .62 + n) hex(CLOUD[p < .58 + n * .6 ? 3 : 2]!); else O.a = 0 }
  /** Rings, spokes and the like, for the pictures in the middle. */
  const polar = (u: number, v: number) => ({ r: Math.hypot(u, v), a: (Math.atan2(v, u) + Math.PI) / 6.28318 })
  const star = (a: number, n: number, deep: number) => { const f = Math.abs(((a * n) % 1) * 2 - 1); return 1 - deep * (1 - f) }

  const all: Record<BiomeId, () => Surfaces> = {
    // broad ashlar steps going down into still water
    stair: () => ({ ...base,
      floor(x, y, d, path, moss) {
        // two broad steps down into each low place, then the water
        const e = noise(x / 92, y / 68, s + 9), wet = .3, level = (v: number) => v > .43 ? 0 : v > .355 ? 1 : 2, tread = level(e), before = e < .45 ? level(noise(x / 92, (y - 4) / 68, s + 9)) : 0
        brick(x, y, 22, 13, s, .37); const b = big(x, y)
        set(path > .5 ? P : F, .5 + (K.id - .5) * .3 + b * .25 + fine(x, y) * .08 - tread * .1, K.fy < 1 || K.fx < 1 ? 1.1 : K.fy > 10.8 || K.fx > 20.8 ? .92 : 1)
        if (K.fy >= 12 || K.fx >= 21) hex(GAP, 1.12)
        if (tread > before) { O.r *= .52; O.g *= .58; O.b *= .68 } else if (tread < before) set(C, .62)
        const creep = moss * .5 + mid(x, y) * .8 + fine(x, y) * .3 + (d < 10 ? (10 - d) / 26 : 0); if (creep > .56) set(G, creep - .3 + fine(x, y) * .3)
        if (e < wet) { if (e > wet - .006) { set(Q, .95, .9); return } O.r = O.r * .5 + 12; O.g = O.g * .62 + 34; O.b = O.b * .66 + 38; O.a = e < wet - .03 ? 160 : 206; O.gl = .06 }
      },
      face(x, j, h, row) {
        brick(x, j + row * 3, 17, 9, s + 4); const n = noise(x / 13, j / 9 + row, 60), v = .56 + (K.id - .5) * .24 + (n - .5) * .26 - j / h * .22
        if (K.fx < 1 || K.fy > 7.9) set(W, .12); else set(W, v + (K.fy < 1 ? .18 : 0) + fine(x, j) * .1)
        if (j < 4) set(C, j < 1 ? .9 : .5); else if (j === 4) set(W, 0)
        const drip = noise(x / 5, row * 3, 64) * 30 - 8; if (j > 3 && j < drip && fine(x, j) > -.3) set(G, .5 + fine(x, j) * .5 - j / 70); else if (j > h - 5 && n > .52) set(G, .3 + fine(x, j) * .5)
        if (j > h - 3) mix(Q[2]!, .35)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 41) return false; const wave = Math.abs((r + Math.sin(a * 6.283 * 12) * 1.6) % 9 - 4.5)
        if (r > 38.5 || Math.abs(r - 30) < 1 || Math.abs(r - 12) < 1) set(M, .7 + fine(x, y) * .3); else if (r > 31) set((Math.floor(a * 24) & 1) ? C : Q, .55 + fine(x, y) * .15); else if (r > 13) { set(Q, wave < 1.2 ? .75 : .38 + (r / 80) + fine(x, y) * .08) } else { const f = star(a, 8, .55) * 12; if (r < f) set(C, .8 - r * .02); else set(Q, .3) } return true } }),

    // bare cave floor under years of silk
    web: () => ({ ...base, rough: .3, rim: 12,
      mass: deep((x, y) => { cells(x, y, 26, 20, s + 62, .9); return V.e < 1.2 || Math.abs(noise(x / 24, y / 11, s + 63) - .5) < .008 }),
      floor(x, y, d, path, moss) {
        cells(x, y, 15, 11, s, .8); const b = big(x, y); set(path > .5 ? P : F, .46 + (V.id - .5) * .34 + b * .36 + fine(x, y) * .1, V.e < 3.4 && -V.ox * .6 - V.oy > 0 ? 1.1 : 1); if (V.e < 1.5) hex(GAP, 1.1)
        // silk lies thickest along the walls and in the marked places
        const silk = moss * .34 + soft(d, 22, 2) * .42 + noise(x / 26, y / 20, s + 30) * .5, th = Math.abs(noise(x / 15, y / 9, s + 31) - .5) < .024 || Math.abs(noise(x / 8, y / 17, s + 32) - .5) < .02
        if (silk > .69) set(G, .4 + (silk - .69) * 1.5 + (th ? .22 : 0) + fine(x, y) * .1); else if (th && silk > .36) mix(G[2]!, .42 + silk * .4)
      },
      cap(x, y, d) { cells(x, y, 11, 8, s + 5, .9); set(C, d < 1.6 ? .9 : .56 - d * .03 + (V.id - .5) * .34 + fine(x, y) * .14, V.e < 1.4 ? .7 : 1); if (Math.abs(noise(x / 11, y / 6, s + 33) - .5) < .04) set(G, .85) },
      face(x, j, h, row) {
        cells(x, j * 1.1 + row * 40, 12, 10, s + 6, .9); set(W, .52 + (V.id - .5) * .34 - j / h * .2 + (-V.ox * .02 - V.oy * .035) + fine(x, j) * .1); if (V.e < 1.4) set(W, .06)
        const hang = 5 + noise(x / 7, row, 41) * 18 + Math.abs(((x + row * 13) % 28) - 14) * .9 - 8, f = noise(x / 2.2, j / 18, 42); if (j < hang) set(G, .62 + (f - .5) * .5 - j / 70); else if (f > .73 && j < hang + 14) mix(G[2]!, .6)
      },
      mark(u, v) { const { r, a } = polar(u, v); if (r > 42) return false; const n = 11, f = (a * n) % 1, sag = r * (1 - .16 * Math.sin(f * Math.PI)), e = Math.min(f, 1 - f) * r * 6.283 / n; if (e < .7 || Math.abs(((r * r / 42 * .55 + r * .45) + (r - sag) * 1.4) % 7 - 3.5) < .5 + r / 120) { set(G, .92 - r / 160); return true } return false } }),

    // royal burial slabs, each carved, all under snow
    hoar: () => ({ ...base, rim: 11, ring: 'square',
      floor(x, y, d, path, moss) {
        const tw = 34, th = 25; brick(x, y, tw, th, s, .5); const ex = Math.min(K.fx, tw - 1 - K.fx), ey = Math.min(K.fy, th - 1 - K.fy), e = Math.min(ex, ey), b = big(x, y)
        set(path > .5 ? P : F, .5 + (K.id - .5) * .22 + b * .24 + fine(x, y) * .07, K.fx < 2 || K.fy < 2 ? 1.08 : 1)
        if (e < 1) hex(GAP, 1.2); else if (path <= .5 && (Math.abs(e - 4) < .6 || (e > 5 && K.id > .45 && glyph(Math.floor(K.fx / 1.5), Math.floor(K.fy / 1.5), K.id)))) { O.r *= .82; O.g *= .85; O.b *= .9 }
        const snow = noise(x / 24, y / 17, s + 20) * .6 + moss * .24 + soft(d, 26, 1) * .42 + mid(x, y) * .16 - (path > .5 ? .16 : 0); if (snow > .6) set(G, .3 + (snow - .6) * 3.4 + fine(x, y) * .16); else if (snow > .585) { O.r *= .84; O.g *= .87; O.b *= .93 }
      },
      cap(x, y, d) { const n = noise(x / 9, y / 7, s + 22); set(C, d < 1.6 ? 1 : .86 - d * .035 + (n - .5) * .4) },
      face(x, j, h, row) {
        brick(x, j, 24, h, s + row, 0); const u = K.fx, arch = Math.max(0, 9 - Math.sqrt(Math.max(0, 64 - (u - 14) ** 2))), inside = u > 5 && u < 23 && j > 8 + arch
        if (u < 4) set(W, .78 - u * .07 - j / h * .16 + (j > 6 && j < 9 ? .16 : 0) + fine(x, j) * .06); else if (inside) set(W, u < 7 || j < 9.5 + arch ? .16 : .42 - j / h * .16 + fine(x, j) * .06 + (((j - 12) % 6 < 1 && u > 9 && u < 20 && hash(x >> 1, j, row) > .3) ? -.2 : 0)); else set(W, .6 - j / h * .16 + fine(x, j) * .08)
        const hang = 4 + noise(x / 3, row, 44) * 13 * (hash(x >> 1, row, 45) > .4 ? 1 : .35); if (j < hang) set(G, .9 - j / 18); if (j > h - 4 - noise(x / 9, row, 46) * 5) set(G, .75 + fine(x, j) * .3)
      },
      mark(u, v, x, y) { const au = Math.abs(u), av = Math.abs(v); if (au > 40 || av > 40) return false; const e = Math.min(40 - au, 40 - av); if (e < 1.4 || Math.abs(e - 8) < .8) set(M, .8); else if (e < 8) set(Math.floor((au > av ? v + 90 : u + 90) / 5) & 1 ? C : W, .62); else { const crown = v > -4 && v < 12 && au < 18 && v > -4 + Math.abs((au % 12) - 6) * 1.6, gem = Math.hypot(u, v + 14) < 5; set(crown || gem ? A : F, crown ? .7 - v * .02 : gem ? .95 : .8 + fine(x, y) * .1); if (!crown && !gem && Math.abs(Math.hypot(u, v) - 27) < 1) set(W, .4) } return true } }),

    // polished violet squares under a brass lattice, and a runner down every passage
    counting: () => ({ ...base, ring: 'square', mass: deep((x, y) => (x + y) % 36 < 1 || (x - y + 9216) % 36 < 1),
      floor(x, y, d, path, moss) {
        if (path > .3) { if (path < .36) set(M, .75 + fine(x, y) * .3); else if (path < .42) set(P, .2); else if (path < .47) set(M, .6); else { const a = Math.abs(x % 16 - 8) + Math.abs(y % 12 - 6) * 1.3; set(P, a < 2.4 ? .95 : .5 + (Math.abs(a - 7) < 1 ? .25 : 0) + fine(x, y) * .16) } return }
        const u = x + y * 1.35 + 1, v = x - y * 1.35 + 8192, iu = Math.floor(u / 17), iv = Math.floor(v / 17), fu = u % 17, fv = v % 17, w = hash(iu, iv, 9), cross = (fu < 3.4 || fu > 15.6) && (fv < 3.4 || fv > 15.6)
        if (cross) set(M, .75 + fine(x, y) * .3); else if (fu < 1.3 || fv < 1.3) hex(GAP, 1.1); else { set(F, .34 + ((iu + iv) & 1 ? .26 : 0) + (w - .5) * .16 + big(x, y) * .3 + fine(x, y) * .05, fu < 3 ? 1.1 : fu > 15 ? .9 : 1); if (((x + y) % 47) < 2 && w > .5) mix(F[4]!, .4) }
        // drifts of loose pages, each a sheet with a few written lines
        if (moss > .56) { const gx = Math.floor(x / 11), gy = Math.floor(y / 8), px = x - gx * 11 - Math.floor(hash(gx, gy, 81) * 4), py = y - gy * 8 - Math.floor(hash(gx, gy, 82) * 3); if (hash(gx, gy, 83) > .5 && px >= 0 && px < 7 && py >= 0 && py < 6) { if (py === 5) hex(GAP, 1.1); else set(A, py % 2 && px > 0 && px < 5 ? .45 : .8) } }
      },
      cap(x, y, d) { set(C, d < 1.5 ? .95 : .6 - d * .03 + fine(x, y) * .1); if (Math.abs(d - 3.5) < .9) set(M, .8); if (d > 8 && d < 9) set(C, .1) },
      face(x, j, h, row) {
        // drawers from floor to ceiling, one for every debt
        const px = x % 10, py = (j - 5) % 8, id = hash(Math.floor(x / 10), Math.floor((j - 5) / 8) + row * 5, 62), f = fine(x, j)
        if (j < 5 || j > h - 4) { set(M, .9 - ((j < 5 ? j : j - h + 4) * .2) + f * .15); return }
        if (px === 0 || py === 7) set(W, .05); else set(W, .56 - j / h * .18 + (id - .5) * .22 + (px === 1 || py === 0 ? .18 : px === 9 || py === 6 ? -.14 : 0) + f * .08)
        if (px > 3 && px < 8 && py === 3) set(M, .95); if (px > 3 && px < 8 && py === 4) set(M, .3)
        if (id > .88 && px > 1 && px < 9 && py < 3) set(A, .85 - py * .2); if (id < .05 && px > 0 && py < 7) set(W, .02)
      },
      mark(u, v, x, y) { const au = Math.abs(u), av = Math.abs(v), e = Math.min(46 - au, 38 - av); if (e < 0) return false; const r = Math.hypot(u, v); if (e < 2 || Math.abs(e - 7) < .8) set(M, .8); else if (e < 7) set(P, (x + y) % 6 < 3 ? .85 : .15); else if (Math.abs(r - 23) < 1 || (r < 23 && Math.abs(u) < 1 && v > -14 && v < 15)) set(M, .95); else if (r < 23 && ((Math.abs(v + 10) < 1 && au < 15) || (v > 0 && v < 5 && Math.abs(au - 13) < 6 - v))) set(M, .8); else set(P, .4 + (r < 23 ? -.2 : 0) + fine(x, y) * .18 + (Math.abs((au + av) % 14 - 7) < 1 && r > 25 ? .3 : 0)); return true } }),

    // turned earth, wet grass and somebody's old flagstones
    graves: () => ({ ...base, rough: .26, rim: 13, mass: deep((x, y) => Math.abs(noise(x / 28, y / 14, s + 63) - .5) < .012),
      floor(x, y, d, path, moss) {
        const b = big(x, y), g = noise(x / 30, y / 22, s + 11) + mid(x, y) * .3 + moss * .2, blade = hash(x, y >> 2, 5) > .8 && hash(x >> 1, y >> 2, 6) > .5
        set(F, .44 + b * .4 + mid(x, y) * .3 + fine(x, y) * .16)
        if (g > .52) set(G, .3 + (g - .5) * .9 + b * .3 + (blade ? .24 : 0) + fine(x, y) * .12); else if (hash(x >> 1, y >> 1, 9) > .975) set(P, .5)
        if (path > .46) { cells(x, y, 14, 10, s, .8); if (V.e > 2.6 && V.id > .16) set(P, .48 + (V.id - .5) * .3 + b * .3 + fine(x, y) * .1, V.e < 4.6 ? (-V.ox * .6 - V.oy > 0 ? 1.12 : .86) : 1); else if (V.e < 2) hex(GAP, 1.25) }
        const pud = noise(x / 20, y / 11, s + 12); if (pud > .8 && path < .4) { set(Q, .28); mix(P[3]!, pud > .815 ? .16 : .42) }
      },
      cap(x, y, d) { const blade = hash(x, y >> 2, 15) > .6; set(C, (d < 2 ? .86 : .5 - d * .012) + mid(x, y) * .4 + (blade ? .16 : 0) + fine(x, y) * .14) },
      face(x, j, h, row) {
        // a cut bank: turf, then clay, then whoever is in the clay
        const lay = j + noise(x / 16, row, 47) * 6, n = noise(x / 7, j / 4, 48 + row), root = Math.abs(noise(x / 7 + j / 22, row * 3 + j / 40, 49) - .5); set(W, .58 - j / h * .28 + (n - .5) * .4 + (Math.floor(lay / 7) & 1 ? .08 : 0) + fine(x, j) * .12)
        if (hash(x >> 2, (j >> 2) + row * 9, 50) > .93) set(P, .5 - (j % 4) * .08 + (x % 4 < 1 ? .2 : 0)); if (root < .025 && j < 24) set(W, .12)
        const turf = 5 + noise(x / 4, row, 51) * 9 * hash(x, row, 52); if (j < turf) set(C, .74 - j / 18 + fine(x, j) * .2); if (j > h - 3 && n > .4) set(G, .5)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 41 || r < 4) return r < 4 ? (set(A, .9), true) : false; const f = (a * 12 + (r > 28 ? .5 : 0)) % 1, e = Math.min(f, 1 - f) * r * .52; if (r > 27 && r < 29.5) return false; if ((r > 17 && r < 40) && e > 1) { set(P, .55 + (hash(Math.floor(a * 12 + (r > 28 ? .5 : 0)), r > 28 ? 1 : 0, 3) - .5) * .4 + fine(x, y) * .12); return true } const cross = (Math.abs(u) < 3 && v > -13 && v < 14) || (Math.abs(v + 5) < 2.6 && Math.abs(u) < 8); if (r < 16) { set(cross ? A : F, cross ? .8 : .2 + fine(x, y) * .1); return true } return false } }),

    // black pages the size of doors, still being written on
    ledger: () => ({ ...base, mass: deep((x, y) => y % 6 < 1 && x % 90 < 20 + hash(Math.floor(x / 90), y, 64) * 60 && hash(x >> 1, y, 65) > .3),
      floor(x, y, d, path, moss) {
        brick(x, y, 40, 28, s, .5); const e = Math.min(K.fx, 39 - K.fx, K.fy, 27 - K.fy), b = big(x, y); set(path > .5 ? P : F, .46 + (K.id - .5) * .22 + b * .3 + fine(x, y) * .06, K.fy < 2 || K.fx < 2 ? 1.14 : 1)
        if (e < 1) { hex(GAP); return } if (Math.abs(e - 2.5) < .5) { O.r *= .8; O.g *= .8; O.b *= .8 }
        const line = Math.floor((K.fy - 5) / 4), wide = 18 + hash(K.col, K.row * 9 + line, 13) * 13
        if (path <= .5 && e > 4 && (K.fy - 5) % 4 < 1.1 && K.fx > 5 && K.fx < wide && hash(Math.floor(x / 1.5), y, 14) > .26) { const live = hash(K.col, K.row, 15) > .55 && noise(x / 30, y / 30, s + 16) > .46; if (live) { set(G, .72 + fine(x, y) * .4); O.gl = .5 } else mix(F[4]!, .4) }
        const vein = Math.abs(noise(x / 30, y / 24, s + 17) - .5); if (vein < .011 && moss + noise(x / 50, y / 50, s) > .62) { set(G, .5 + fine(x, y) * .4); O.gl = .4 }
      },
      cap(x, y, d) { stoneCap(x, y, d, 23); if (Math.abs(d - 4) < .6) { set(G, .6) } },
      face(x, j, h, row) {
        // black shelves, black books, and whatever has begun to run down them
        const shelf = (j - 5) % 11, u = x + row * 7, bw = 3 + Math.floor(hash(Math.floor(u / 12), row * 3 + Math.floor((j - 5) / 11), 21) * 3), book = Math.floor(u / bw), id = hash(book, row + Math.floor((j - 5) / 11) * 7, 22), tall = 1 + id * 4
        if (j < 5) set(C, .8 - j * .16); else if (shelf >= 9) set(W, shelf >= 10 ? .1 : .66); else if (shelf < tall || id > .93) set(W, .03); else set(id > .8 ? G : id > .66 ? M : W, (id > .66 ? .42 : .5 + (id - .33) * .5) - (u % bw) / bw * .3 + (shelf < tall + 1 ? .2 : 0) - j / h * .12 + ((shelf === 5) && id > .3 ? .2 : 0))
        const run = noise(x / 4, row * 5, 23) * 46 - 20; if (j < run && j > 3) { set(G, .3 + (hash(x, row, 24)) * .5); O.gl = .25 }
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 42) return false; const on = (r > 40 && r < 42) || Math.abs(r - 34) < .8 || Math.abs(r - 15) < .8 || (r > 35.5 && r < 39 && glyph(Math.floor(a * 90), Math.floor(r - 35), .7)) || chord(u, v, 33, 7, 3); if (on) { set(G, .7 + fine(x, y) * .5); O.gl = .75; return true } if (r < 15 && Math.abs(r - 8) < 3 && Math.abs(v) < 5 - Math.abs(u) * .28) { set(G, .9); O.gl = .8; return true } if (r < 40) { set(F, .1 + fine(x, y) * .1); return true } return false },
      pit(x, y, p, up) { if (p < .56) { set(C, p < .52 ? .9 : .5 + fine(x, y) * .2); return } if (up < .56) { set(W, .3 + fine(x, y) * .2); return } hex(Q[1]!); O.a = p < .64 ? 130 : 16; O.gl = .22 } }),

    // firebrick laid in herringbone, with the heat coming up between
    kiln: () => ({ ...base, mass: deep(joints(22, 10)),
      floor(x, y, d, path, moss) {
        const b = big(x, y), soot = noise(x / 34, y / 26, s + 25) + soft(d, 20, 2) * .22
        if (path > .5) { brick(x, y, 15, 11, s); set(P, .5 + (K.id - .5) * .36 + b * .24 + fine(x, y) * .08, K.fy < 1 || K.fx < 1 ? 1.08 : 1); if (K.fx > 13.9 || K.fy > 9.9) hex(GAP, 1.25) }
        else {
          const g = 6, gx = Math.floor(x / g), gy = Math.floor(y / g), k = ((gx - gy) % 4 + 4) % 4, flat = k < 2, lx = flat ? k * g + x % g : x % g, ly = flat ? y % g : (k === 2 ? 0 : g) + y % g, id = flat ? hash(gx - k, gy, s) : hash(gx, gy - (k === 2 ? 0 : 1), s + 1)
          set(F, .48 + (id - .5) * .4 + b * .3 + fine(x, y) * .08, lx < 1 || ly < 1 ? 1.1 : 1); const seam = lx >= (flat ? 11 : 5) || ly >= (flat ? 5 : 11)
          const heat = noise(x / 40, y / 34, s + 77) - .6; if (seam) { hex(GAP, 1.2); if (heat > 0) { mix(HOT, Math.min(.8, .2 + heat * 3.4)); O.gl = Math.min(.5, heat * 2.4) } } else if (heat > .02) mix(HOT, .16)
        }
        if (soot > .74) mix(G[0]!, Math.min(.5, (soot - .74) * 3)); if (moss > .7 && fine(x, y) + mid(x, y) > .34) set(G, .7)
      },
      face(x, j, h, row) {
        brick(x, j + row, 11, 5, s + 4); const n = noise(x / 13, j / 9 + row, 60); if (j < 4) { set(C, j < 1 ? .95 : .6 - j * .08); return } if (K.fx < 1 || K.fy > 3.9) set(W, .1); else set(W, .56 + (K.id - .5) * .36 + (n - .5) * .24 - j / h * .16 + (K.fy < 1 ? .14 : 0)); if (n > .7 && (K.fx < 1 || K.fy > 3.9)) { hex(HOT); O.gl = .5 }
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 40) return false; if (r > 36 || Math.abs(r - 20) < 1.2) set(M, .7 - v / 120 + (Math.floor(a * 36) % 3 === 0 && r > 37 && r < 39 ? .3 : 0)); else if (Math.abs(((u + 100) % 8) - 4) < 1.2 || Math.abs(((v + 100) % 16) - 8) < 1) set(M, .5 + fine(x, y) * .1); else { set(Q, .2 + (1 - r / 40) * .6 + noise(x / 6, y / 5, 5) * .24); O.gl = .7 } return true } }),

    // sheets of green glass over violet dark, sharp enough to see yourself in
    glass: () => ({ ...base, rough: .22, rim: 12, ring: 'six', mass: deep((x, y) => { cells(x, y, 40, 34, s + 62, 1); return V.e < 1.2 || (V.id > .6 && (x + y) % 23 < 2) }),
      floor(x, y, d, path, moss) {
        const b = big(x, y)
        if (path > .5) { const w = noise(x / 14 + y / 40, y / 5, s + 3); set(P, .5 + b * .4 + (w - .5) * .3 + fine(x, y) * .14); if (hash(x >> 1, y >> 1, 8) > .985) set(A, .9); if (path < .56) mix(F[1]!, .5); return }
        cells(x, y, 34, 26, s, .9); const slope = (V.id - .5) * 1.4, sheen = ((x * (V.id > .5 ? 1 : .6) + y * 1.4 + V.id * 90) % 58 + 58) % 58; set(F, .42 + (V.id - .5) * .44 + (V.ox * slope - V.oy) * .009 + b * .24)
        if (sheen < 5) set(F, .84 + (V.id - .5) * .3); else if (sheen > 9 && sheen < 11) set(F, .7)
        if (V.e < 1.3) set(F, .96); else if (V.e < 2.8) hex(GAP, 1.1); if (moss > .56 && V.e > 3 && V.id > .5) mix(G[1]!, .34)
      },
      cap(x, y, d) { cells(x, y, 9, 8, s + 5, 1); set(V.id > .62 ? G : C, (d < 1.6 ? .95 : .58 - d * .02) + (V.id - .5) * .4 + (-V.ox - V.oy) * .035); if (V.e < 1) set(C, .95) },
      face(x, j, h, row) {
        const w = 9, u = x + noise(x / 20, row, 71) * 9, c = Math.floor(u / w), f = u / w - c, id = hash(c, row, 72), top = id * 8, violet = id > .68; if (j < top * .5) { set(C, .8 - j * .04); return } const facet = f < .3 ? .84 : f < .68 ? .56 : .28; set(violet ? G : W, facet + (id - .5) * .2 - j / h * .2 + ((j + x) % 13 < 2 && f < .5 ? .16 : 0)); if (f < .09) set(violet ? G : W, .98); if (f > .93) set(W, .08); if (j > h - 6 && hash(x >> 2, row, 73) > .5) set(G, .9 - (h - j) * .1)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 41) return false; const ring = r > 28 ? 2 : r > 14 ? 1 : 0, n = [6, 12, 12][ring]!, f = (a * n + (ring & 1) * .5) % 1, e = Math.min(f, 1 - f) * r * 6.283 / n, i = Math.floor(a * n + (ring & 1) * .5) % n; if (r > 39.5 || Math.abs(r - 28) < .9 || Math.abs(r - 14) < .9 || e < .8) { set(M, .85); return true } set([G, Q, A][(i + ring) % 3]!, .62 + (f - .5) * .3 - v / 200 + (hash(i, ring, 4) - .5) * .2); O.gl = .12; return true } }),

    // cooled basalt over what has not cooled
    furnace: () => ({ ...base, rough: .16, ring: 'six', mass: deep((x, y) => { cells(x, y, 24, 18, s + 62, .5); return V.e < 1.2 }),
      floor(x, y, d, path, moss) {
        const b = big(x, y), warm = noise(x / 44, y / 36, s + 77)
        if (path > .5) { const gx = x % 16, gy = y % 12; set(P, .46 + b * .3 + (hash(x >> 4, Math.floor(y / 12), 4) - .5) * .16 + (gx < 1 || gy < 1 ? .2 : 0) + fine(x, y) * .06); if (gx > 14.9 || gy > 10.9) hex(GAP, 1.3); else if ((gx + gy * 1.3) % 5 < 1.6 && gx > 2 && gx < 13 && gy > 2 && gy < 9) set(P, .22); if ((gx === 2 || gx === 13) && (gy === 2 || gy === 9)) set(P, .98); return }
        cells(x, y, 17, 13, s, .55); set(F, .48 + (V.id - .5) * .36 + b * .34 + fine(x, y) * .1, V.e < 3.6 && -V.ox * .6 - V.oy > 0 ? 1.14 : 1); if (V.e < 1.6) { hex(GAP); if (warm > .58) { set(Q, .35 + (warm - .58) * 2); O.gl = Math.min(1, .35 + (warm - .58) * 4) } } else if (warm > .62 && V.e < 4) mix(Q[1]!, .28)
        if (moss > .6 && mid(x, y) + fine(x, y) * .5 > .2) set(G, .5 + fine(x, y) * .4)
      },
      face(x, j, h, row) {
        // columns, the way it cools when nobody hurries it
        const u = x + 3, c = Math.floor(u / 8), f = (u % 8) / 8, id = hash(c, row, 72), top = Math.floor(id * 7), joint = (j + Math.floor(id * 40)) % 13; if (j < top) { set(C, j === top - 1 ? .15 : .7 - f * .3); return } set(W, (f < .25 ? .74 : f < .7 ? .5 : .24) + (id - .5) * .16 - j / h * .2 + fine(x, j) * .08); if (f < .1 || joint < 1) set(W, .06); if (j === top) set(C, .9); if (j > h - 8 && f < .12) { hex(HOT, .9); O.gl = .6 }
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v), hexr = r * Math.cos((((a * 6) % 1) - .5) * 1.0472); if (hexr > 36) return false; if (hexr > 32 || Math.abs(hexr - 17) < 1.4) set(M, .62 - v / 110 + (r > 36 ? .3 : 0)); else if (Math.abs((((a * 6) % 1) - .5) * r) < 1.3 || Math.abs(hexr % 5 - 2.5) < .8) set(M, .5); else { set(Q, .85 - r / 60 + noise(x / 5, y / 4, 5) * .2); O.gl = .9 } return true },
      pit(x, y, p, up) { if (p < .55) { cells(x, y, 9, 7, s, .8); set(F, .3 + (V.id - .5) * .3); if (V.e < 1.6 || p > .535) { set(Q, .45); O.gl = .7 } return } if (up < .55) { set(W, .3 + fine(x, y) * .3); if (p > .72) { set(Q, .4); O.gl = .8 } return } hex(Q[2]!); O.a = p < .62 ? 90 : 0; O.gl = 1 } }),

    // pale grass over pale earth over pale roots
    orchard: () => ({ ...base, rough: .3, rim: 14, mass: deep((x, y) => Math.abs(noise(x / 30, y / 18, s + 63) - .5) < .014),
      floor(x, y, d, path, moss) {
        const b = big(x, y), m = mid(x, y), sage = noise(x / 36, y / 28, s + 13) + moss * .16 + m * .3 + soft(d, 24, 4) * .12, blade = hash(x, y >> 2, 5) > .74
        if (path > .5) { set(P, .5 + b * .36 + m * .24 + fine(x, y) * .14); if (hash(x >> 1, y >> 1, 9) > .95) set(P, .95); if (path < .56 && fine(x, y) > -.1) set(F, .5) }
        else if (sage > .5) set(A, .36 + (sage - .5) * .7 + b * .3 + (blade ? .22 : 0) + fine(x, y) * .1); else set(F, .52 + b * .4 + m * .3 + (blade ? .1 : 0) + fine(x, y) * .1)
        const root = Math.abs(noise(x / 34, y / 24, s + 33) - .5), hair = Math.abs(noise(x / 13, y / 10, s + 34) - .5); if (root < .02 && path < .5 && noise(x / 44, y / 38, s + 35) > .5) set(W, noise(x / 34, (y - 2) / 24, s + 33) > noise(x / 34, (y + 2) / 24, s + 33) ? .92 : .7); else if (root < .032 && path < .5 && noise(x / 44, y / 38, s + 35) > .5) hex(GAP, 1.05); else if (hair < .012 && b > .02) set(W, .72)
        const drift = noise(x / 32, y / 22, s + 51); if (hash(x >> 1, y >> 1, 52) > 1.24 - drift * .4 - soft(d, 16, 2) * .16) set(G, .5 + fine(x, y) * .9)
      },
      cap(x, y, d) { const n = noise(x / 5, y / 4, s + 53), m = noise(x / 13, y / 10, s + 54); set(C, .5 + (n - .5) * .7 + (m - .5) * .5 + (d < 2 ? .24 : 0) - Math.max(0, d - 8) * .05) },
      face(x, j, h, row) {
        // white trunks grown so close they became a wall
        const u = x + noise(x / 9, j / 16 + row * 4, 70) * 6, c = Math.floor(u / 9), a = u - c * 9, id = hash(c, row, 71), nick = hash(c, Math.floor((j + id * 9) / 6), 72) > .56 && (j + Math.floor(id * 9)) % 6 < 1 && a > 1.5 && a < 6; set(W, a < 1.2 ? .06 : nick ? .28 : .98 - a * .085 - j / h * .12 + (id - .5) * .14 + fine(x, j) * .08)
        const leaf = 3 + noise(x / 6, row * 5, 73) * 18, n = noise(x / 3, j / 3 + row * 9, 74); if (j < leaf) set(C, .66 + (n - .5) * .8 - j / 40); else if (j > h - 6 && n > .5) set(A, .5 + fine(x, j) * .5)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v), swirl = (a * 5 + r / 26) % 1; if (r > 42) return false; if (r > 9 && swirl < .16 + (1 - r / 42) * .1) { set(W, .9 - swirl * 2); return true } if (r < 9) { set(M, .95 - r * .04); O.gl = .5; return true } if (hash(x >> 1, y >> 1, 77) > .42 + Math.abs(r - 32) * .05) { set(G, .4 + hash(x >> 1, y >> 1, 78) * .6); return true } return false } }),

    // leaf mould, moss, and a trail that somebody keeps open
    wicked: () => ({ ...base, rough: .34, rim: 15,
      floor(x, y, d, path, moss) {
        const b = big(x, y), m = mid(x, y), blade = hash(x, y >> 2, 5) > .78; set(F, .46 + b * .5 + m * .34 + (blade ? .16 : 0) + fine(x, y) * .12)
        if (path + m * .5 > .5) { set(P, .42 + b * .3 + m * .4 + fine(x, y) * .16 - (path > .8 ? 0 : .06)); if (hash(x >> 1, y >> 1, 12) > .975) set(P, .95) }
        const root = Math.abs(noise(x / 30, y / 21, s + 33) - .5) - soft(d, 22, 0) * .014; if (root < .028 && noise(x / 44, y / 38, s + 35) < .5) { /* no root here */ } else if (root < .017) set(W, noise(x / 30, (y - 2) / 21, s + 33) > noise(x / 30, (y + 2) / 21, s + 33) ? .78 : .5); else if (root < .028) hex(GAP)
        // fallen leaves gather in drifts, each a small slanted mark
        const lit = noise(x / 26, y / 20, s + 51) * .62 + moss * .22 + soft(d, 26, 2) * .2, lx = (x + (y >> 1)) >> 1, ly = y >> 1, id = hash(lx, ly, 53); if (id > 1.13 - lit * .62) set(G, .12 + hash(lx, ly, 54) * .85, (x + y) & 1 ? 1 : .88)
      },
      cap(x, y, d) { cells(x, y, 9, 7, s + 5, 1); const m = noise(x / 14, y / 11, s + 54); set(C, .46 + (-V.ox * .035 - V.oy * .07) + (m - .5) * .6 + (hash((x + (y >> 1)) >> 1, y >> 1, 55) - .5) * .3 + (d < 2 ? .1 : -d * .012)); if (V.e < 1) set(C, .05) },
      face(x, j, h, row) {
        // trunks shoulder to shoulder, bark in long ropes
        const u = x + noise(x / 11, j / 13 + row * 4, 70) * 9 - 4, c = Math.floor(u / 15), a = (u / 15 - c), id = hash(c, row, 71), rope = noise(u / 2.6, j / 16 + row, 73); set(W, a < .07 || a > .95 ? .03 : .72 - a * .5 + (id - .5) * .16 + (rope - .5) * .5 - j / h * .1 + fine(x, j) * .06)
        const ivy = noise(x / 5, row * 5, 74) * 26 - 7, lf = hash((x + (j >> 1)) >> 1, j >> 1, 75); if (j < ivy) set(C, .3 + lf * .6 - j / 60); if (j > h - 5 && lf > .5) set(G, .2 + lf * .5)
      },
      mass(x, y, d) { const q = soft(d, 40, 12), t = noise(x / 5, y / 30, s + 61); hex(VOID); mix(C[0]!, q * .7); if (t > .68) mix(W[1]!, q * .6) },
      mark(u, v, x, y, k) { // a face trodden into the ground, looking up
        const { r } = polar(u, v), au = Math.abs(u); if (r > 40) return false; const eye = au > 7 && au < 24 && v > -18 + (au - 7) * -.2 && v < -4 - Math.abs(au - 14) * .5, nose = au < 3.5 - Math.abs(v - 2) * .5, grin = v > 9 + au * -.12 + au * au * -.004 && v < 20 - au * au * .022 && au < 25; if (eye || nose || (grin && (au + 40) % 9 > 1.6)) { if (k > 1) return false; hex(VOID, 1.4); if (eye && Math.hypot(au - 14, v + 9) < 1.6) { hex(HOT); O.gl = .5 } return true } if (k > 1) { const a = Math.atan2(v, u) * 2.6, f = Math.abs(a - Math.round(a)); if (r > 30 && r < 38 && f < .34) { set(P, .92 - f - (r - 30) * .05); return true } if (r > 27 && r < 41 && f < .4) { hex(GAP); return true } } if (r < 33) { O.r *= 1.12; O.g *= 1.08; O.b *= .98 } return false } }),

    // one enormous fungus, and you are walking on it
    rot: () => ({ ...base, rough: .34, rim: 15, mass: deep((x, y) => { cells(x, y, 26, 20, s + 62, 1); return V.e < 1.3 || (V.id > .7 && Math.hypot(V.ox, V.oy) < 3) }),
      floor(x, y, d, path, moss) {
        const b = big(x, y); if (path > .5) { set(P, .5 + b * .36 + mid(x, y) * .4 + fine(x, y) * .16 - (path < .56 ? .14 : 0)); if (hash(x >> 1, y >> 1, 9) > .965) set(P, .12); if (Math.abs(noise(x / 11, y / 9, s + 34) - .5) < .02) set(P, .95) } else {
          cells(x, y, 16, 13, s, 1); const r = Math.hypot(V.ox, V.oy * 1.25); set(F, .62 - r * .032 + (V.id - .5) * .3 + b * .36 + (-V.ox - V.oy) * .012 + fine(x, y) * .06); if (V.e < 1.4) hex(GAP, 1.12); if (V.id > .72 && r < 5) set(G, .7 - r * .1 + (-V.ox - V.oy) * .04); else if (V.id < .3 && r < 1.6) hex(GAP) }
        const slime = noise(x / 28, y / 18, s + 91) + mid(x, y) * .1 + moss * .06 - (path > .5 ? .1 : 0); if (slime > .77) { set(Q, slime < .782 ? .22 : .5 + mid(x, y) * .4); if (slime > .8 && mid(x + 2, y + 3) > .22) set(Q, .95); O.gl = .16 }
      },
      cap(x, y, d) { cells(x, y, 12, 10, s + 5, 1); const r = Math.hypot(V.ox, V.oy); set(C, .74 - r * .05 + (-V.ox * .03 - V.oy * .05) - d * .012 + (d < 2 ? .14 : 0)); if (V.id > .5 && r < 2.4) set(C, .98); if (V.e < 1.1) set(C, .02) },
      face(x, j, h, row) {
        // brackets and gills
        const st = 12, wob = noise(x / 15, row, 70) * 9, jj = j + wob, k = Math.floor(jj / st), f = jj - k * st, bump = Math.abs(((x + k * 11 + row * 5) % 26) - 13) / 13; if (f < 5 - bump * 2.4) set(C, .8 - f * .13 - bump * .2 + fine(x, j) * .08); else if (f < 6 - bump * 2) set(W, .02); else set(W, .56 + ((x + Math.floor(f * .3)) % 3 < 1 ? -.24 : 0) - (f - 5) * .035 + (.5 - bump) * .16 - j / h * .1); if (j > h - 4 - noise(x / 5, row, 74) * 5) { set(Q, .5 + fine(x, j) * .4) }
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v), edge = 38 + Math.sin(a * 6.283 * 7) * 2.4; if (r > edge) return false; if (r > edge - 3) set(C, .85); else if (r < 9) set(Q, .9 - r * .05); else set(C, .3 + (((a * 46) % 1) < .4 ? .3 : 0) + (r % 12 < 1.4 ? .25 : 0) - v / 240 + fine(x, y) * .05); if (r < 9) O.gl = .4; return true } }),

    // a lake that stopped halfway through a sentence
    silence: () => ({ ...base, rough: .26, rim: 13, ring: 'six',
      floor(x, y, d, path, moss) {
        const b = big(x, y), deep = noise(x / 46, y / 30, s + 14); set(F, .52 + b * .5 + (deep - .5) * .5 + ((x + y * 2) % 61 < 3 ? .12 : 0))
        if (deep < .3) mix(A[1]!, soft(deep, .3, .16) * .6) // something dark, a long way down
        const wx = x + mid(x, y) * 7, wy = y + mid(y, x) * 7; cells(wx, wy, 46, 36, s, 1); const main = V.e; if (main < 1.2) mix(GAP, .8); else if (main < 3) mix(GAP, .28); cells(wx, wy, 19, 15, s + 8, 1); if (V.e < .9 && noise(x / 30, y / 30, s + 15) > .6) mix(GAP, .45); if (hash(x >> 1, y >> 1, 16) > .992) hex(G[3]!)
        const snow = noise(x / 28, y / 18, s + 20) * .56 + moss * .2 + soft(d, 12, 1) * .3 + (path > .5 ? .22 : 0) + mid(x, y) * .14; if (snow > .62) { set(path > .5 ? P : G, .3 + (snow - .62) * 2.6 + fine(x, y) * .16) } else if (snow > .6) { O.r *= .8; O.g *= .86; O.b *= .93 }
      },
      cap(x, y, d) { const n = noise(x / 10, y / 7, s + 22); set(C, d < 1.6 ? 1 : .84 - d * .03 + (n - .5) * .5) },
      face(x, j, h, row) {
        const u = x + noise(x / 16, row + j / 60, 70) * 12, c = Math.floor(u / 12), f = u / 12 - c, id = hash(c, row, 71), v = (f < .22 ? .86 : f < .6 ? .6 : .34) + (id - .5) * .2 - j / h * .16; set(W, v + (Math.abs((j * .7 + x) % 19 - 3) < 1 ? .18 : 0)); if (f < .08) set(W, .98); if (f > .95) set(W, .14)
        const hang = 4 + noise(x / 3, row, 44) * 9; if (j < hang) set(C, .95 - j / 26); if (j > h - 3 - noise(x / 8, row, 46) * 6) set(G, .8 + fine(x, j) * .3)
      },
      mass: deep((x, y) => { cells(x, y, 58, 46, s + 62, 1); return V.e < 1.3 || (V.id > .6 && Math.abs(noise(x / 16, y / 12, s + 63) - .5) < .012) }),
      mark(u, v, x, y) { // ribs, under the ice
        const { r } = polar(u, v); if (r > 43) return false; const spine = Math.abs(v - Math.sin(u / 17) * 4) < 2.2 && Math.abs(u) < 38, rib = Math.abs(u) < 26 && (u + 60 + Math.abs(v) * .5) % 8 < 2.4 && Math.abs(v) < 24 - Math.abs(u) * .5, skull = Math.hypot((u - 34) * .8, v - Math.sin(2) * 4) < 8 && Math.hypot(u - 35, v - 2) > 2; if (spine || rib || skull) { mix(A[0]!, .62 - (Math.abs(v) / 60)); return true } if (r < 41) { mix(A[1]!, .22); return true } if (r > 41) { hex(GAP); return true } return false },
      pit(x, y, p, up) { if (p < .6) { set(G, p < .56 ? 1 : .4); return } if (up < .6) { set(W, .8 - (p - .6) * 1.6 + ((x + y) % 7 < 1 ? .14 : 0)); return } hex(Q[1]!); O.a = p < .68 ? 150 : 40; O.gl = .1 } }),

    // a court laid out over nothing at all
    starless: () => ({ ...base, rim: 9, ring: 'star',
      floor(x, y, d, path, moss) {
        const n = path > .5 ? 16 : 24, gx = Math.floor(x / n), gy = Math.floor(y / (n * .75)), fx = x - gx * n, fy = y - gy * n * .75, h = n * .75, id = hash(gx, gy, s), e = Math.min(fx, n - 1 - fx, fy, h - 1 - fy), b = big(x, y)
        if (path > .5) { set(P, .46 + (id - .5) * .22 + b * .2 + fine(x, y) * .05, fx < 1 || fy < 1 ? 1.12 : 1); if (e < .9 && (fx > 2 && fy > 2)) set(P, .05, .7); if (Math.abs(Math.abs(fx - 7.5) + Math.abs(fy - 5.5) * 1.3 - 4) < .7 && id > .6) set(M, .8); return }
        set(F, .46 + (id - .5) * .32 + b * .3 + ((gx + gy) & 1 ? .1 : 0) + fine(x, y) * .04, fx < 2 || fy < 2 ? 1.16 : 1)
        // the joints are open, and the sky is under them
        if (e < 1.4 || (id > .84 && e < 5 && Math.abs(fx - n / 2) + Math.abs(fy - h / 2) * 1.3 > 7)) { hex(GAP); O.a = 0; O.gl = .06; return } if (e < 2.4) set(F, fy < h / 2 ? .95 : .14)
        if (id < .3 && Math.abs(Math.hypot(fx - n / 2, (fy - h / 2) * 1.3) - 5.5) < .7) set(M, .75); if (id < .16 && Math.abs(fx - n / 2) + Math.abs(fy - h / 2) * 1.3 < 2.4) { set(A, .95); O.gl = .4 } if (moss > .66 && hash(x, y, 18) > .985) { hex(HOT); O.gl = .7 }
      },
      cap(x, y, d) { set(C, d < 1.5 ? 1 : .6 - d * .03 + fine(x, y) * .06); if (Math.abs(d - 4) < .7) set(M, .85) },
      face(x, j, h, row) {
        const u = x % 16, id = hash(Math.floor(x / 16), row, 81); if (j < 4) { set(C, .95 - j * .16); return } if (j > h - 4) { set(M, .8 - (j - h + 4) * .2); return } if (u < 3) { set(W, .86 - u * .16 - j / h * .2); return } if (u === 3 || u === 15) { set(W, .04); return } set(W, .4 - j / h * .2 + (u - 9) * -.012 + fine(x, j) * .04); const du = u - 9, dj = j - h * .48, st = Math.abs(du) * Math.abs(dj); if (st < 2.2 && Math.abs(du) + Math.abs(dj) < 6 + id * 2) set(id > .5 ? M : A, .9); if (hash(x, j + row * 40, 82) > .965) set(Q, .95)
      },
      mass(x, y, d) { hex(GAP); O.a = d < 12 ? 150 : 0; O.gl = 0 },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 42) return false; if (r > 40 || Math.abs(r - 33) < .8 || Math.abs(r - 19) < .7) { set(M, .85); return true } if (r > 34 && (Math.floor(a * 120) % 5 === 0 || (Math.floor(a * 120) % 10 < 1))) { set(M, .7); return true } if (chord(u, v, 32, 8, 3)) { set(M, .9); O.gl = .3; return true } const f = star(a, 8, .6) * 17; if (r < f) { set(a * 16 % 2 < 1 ? P : A, .85 - r * .02); return true } if (r > 19) { hex(GAP); O.a = 20; return true } set(F, .1); return true },
      pit(x, y, p, up) { if (p < .54) { set(F, p < .515 ? .98 : .7); return } if (up < .54) { set(W, .55 - (p - .54) * 2.4 + (x % 12 < 1 ? -.3 : 0)); return } hex(GAP); O.a = 0; O.gl = .1 } }),

    // marble, snow on the marble, and one red road to the only chair
    throne: () => ({ ...base, rim: 11, ring: 'square', mass: deep(joints(56, 36)),
      floor(x, y, d, path, moss) {
        if (path > .34) { if (path < .39) set(M, .85 + fine(x, y) * .2); else if (path < .43) set(A, .4); else if (path < .47) set(M, .7); else { const a = Math.abs(x % 24 - 12) + Math.abs(y % 18 - 9) * 1.33; set(P, .46 + (a < 3 ? .3 : Math.abs(a - 10) < 1 ? -.24 : 0) + fine(x, y) * .16 + big(x, y) * .2) } const dust = noise(x / 26, y / 18, s + 20) + fine(x, y) * .16; if (path > .47 && dust > .84) set(C, .3 + (dust - .84) * 4); return }
        const n = 24, gx = Math.floor(x / n), gy = Math.floor(y / 18), fx = x - gx * n, fy = y - gy * 18, id = hash(gx, gy, s), dark = (gx + gy) & 1, vein = Math.abs(noise(x / 13 + id * 9, y / 9 + id * 7, s + 5) - .5); set(F, (dark ? .4 : .74) + (id - .5) * .1 + big(x, y) * .16 + fine(x, y) * .03, fx < 1 || fy < 1 ? 1.06 : 1); if (vein < .018) O.r *= .92, O.g *= .93, O.b *= .96; if (fx > 22.9 || fy > 16.9) hex(GAP, 1.1)
        const snow = noise(x / 28, y / 18, s + 21) * .56 + moss * .2 + soft(d, 20, 1) * .4 + mid(x, y) * .14; if (snow > .66) set(C, .55 + (snow - .66) * 2.4 + fine(x, y) * .16); else if (snow > .645) { O.r *= .87; O.g *= .89; O.b *= .94 }
        if (hash(x >> 1, y >> 1, 52) > 1.02 - soft(noise(x / 40, y / 30, s + 51), .55, .95) * .13) set(hash(x >> 1, y >> 1, 53) > .5 ? G : A, .3 + hash(x >> 1, y >> 1, 54) * .5)
      },
      cap(x, y, d) { const n = noise(x / 10, y / 8, s + 22); set(C, d < 1.6 ? 1 : .8 - d * .035 + (n - .5) * .36); if (Math.abs(d - 9) < .6) set(C, 0) },
      face(x, j, h, row) {
        const u = x % 32; if (j < 5) { set(j === 3 ? M : C, .95 - j * .1); return } if (j > h - 4) { set(W, j > h - 2 ? .3 : .85); return } if (u < 6) { set(W, .98 - u * .1 - j / h * .16); return } if (u === 6) { set(W, .1); return }
        // tall blind windows, lit from nowhere
        const w = (u - 7) % 13, arch = Math.abs(w - 6) * 1.7, inside = w > 1 && w < 11 && j > 7 + arch && j < h - 7; if (inside) { set(w < 3 || j < 8.5 + arch ? W : Q, w < 3 ? .1 : .84 - j / h * .5 + (Math.abs(w - 6) < .6 || (j + w) % 9 < 1 ? -.45 : 0)); if (w >= 3) O.gl = .1 } else set(W, .72 - j / h * .2 + (w <= 1 ? .1 : 0) + fine(x, j) * .06)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 43) return false; if (r > 41 || Math.abs(r - 36) < .8) { set(M, .85); return true } if (r > 36) { set(A, .4 + fine(x, y) * .2); return true } const f1 = star(a, 8, .62) * 36, f2 = star(a + .0625, 8, .66) * 27; if (r < 7) { set(M, .95 - r * .04); O.gl = .2; return true } if (r < f1) { set(((a * 16) % 2) < 1 ? P : A, ((a * 16) % 2) < 1 ? .7 : .5); return true } if (r < f2) { set(M, .75); return true } set(F, .95); return true } }),

    // living loam, veins of light in it, and a way made of flat caps
    glowcap: () => ({ ...base, rough: .34, rim: 14, mass: (x, y, d) => { deep((a, b) => Math.abs(noise(a / 26, b / 18, s + 63) - .5) < .012)(x, y, d); const v = Math.abs(noise(x / 34, y / 24, s + 64) - .5); if (v < .02 && d > 12) mix(HOT, .34 * Math.max(.2, 1 - d / 80)) },
      floor(x, y, d, path, moss) {
        const b = big(x, y), n = mid(x, y), v = Math.abs(noise(x / 36, y / 27, s + 30) - .5), where = noise(x / 60, y / 52, s + 31)
        set(F, .46 + b * .5 + n * .34 + fine(x, y) * .14); if (hash(x >> 1, y >> 1, 12) > .975) set(F, .95)
        const lush = moss * .55 + soft(d, 26, 2) * .4 + n * .5 + fine(x, y) * .3; if (lush > .5) set(G, .06 + (lush - .5) * .8 + (hash(x, y >> 2, 5) > .7 ? .2 : 0), .9)
        if (path > .42) { cells(x, y, 19, 14, s, .5); const r = Math.hypot(V.ox, V.oy * 1.36); if (V.e > 3) { set(P, .78 - r * .05 + (V.id - .5) * .24 + fine(x, y) * .08 - (V.oy > 3 ? .16 : 0)); if (V.id > .55 && r < 2.4) hex(HOT, .9) } else { O.r *= .74; O.g *= .78; O.b *= .84 } }
        else if (v < .02 && where > .46) { mix(HOT, v < .009 ? .9 : .4); O.gl = v < .009 ? .42 : .16 }
      },
      pit(x, y, p, up) { if (p < .58) { set(G, p < .53 ? .9 : .4 + fine(x, y) * .3); O.gl = .2; return } if (up < .58) { set(W, .3 + (p - .58) * 1.4 + fine(x, y) * .2); return } O.r = 10; O.g = 90; O.b = 110; O.a = p < .68 ? 90 : 20; O.gl = .42 },
      cap(x, y, d) { cells(x, y, 9, 7, s + 5, .9); set(C, d < 1.6 ? .92 : .6 - d * .03 + (V.id - .5) * .3 - V.oy * .05 + fine(x, y) * .14); if (V.id > .8 && Math.hypot(V.ox, V.oy) < 1.8) hex(HOT) },
      face(x, j, h, row) { // pleats, like the underside of something enormous, lit from the floor
        const u = x + noise(x / 9, j / 12, 41) * 7, f = ((u % 7) + 7) % 7, k = j / h; set(W, .62 - f * .075 + noise(x / 16, row, 42) * .16 - (1 - k) * .1); mix(HOT, k * k * .3); if (f > 6) { O.r *= .55; O.g *= .6; O.b *= .7 }
        const hang = 4 + noise(x / 4, row, 43) * 12; if (j < hang) set(C, .7 - j / 26 + fine(x, j) * .2); else if (hash(x >> 1, j >> 1, row) > .986) hex(HOT)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v), edge = 40 + Math.sin(a * 6.283 * 9) * 1.6; if (r > edge) return false; const f = Math.abs(((a * 54) % 1) - .5); if (r > edge - 2.4) { hex(HOT); O.gl = .5 } else { set(r < 13 ? A : G, (r < 13 ? .9 - r * .04 : .32 + (f < .2 ? .3 : 0) + Math.sin(r * .5) * .1) + fine(x, y) * .06); if (Math.abs(r - 13) < 1 || Math.abs(r - 27) < 1) hex(HOT, .94); O.gl = r < 13 ? .3 : .12 } return true } }),

    // blown sand over an older pavement
    dunes: () => ({ ...base, rough: .26, rim: 14, mass: (x, y, d) => { const q = Math.max(0, 1 - Math.max(0, d - 8) / 66), w = (y + noise(x / 44, y / 40, s + 62) * 60) % 17; hex(VOID); mix(A[0]!, .22 + q * .2); if (w < 1.4) mix(W[2]!, .16 + q * .4); else if (w > 11) mix(VOID, .5) },
      floor(x, y, d, path, moss) {
        const b = big(x, y), wind = (y + noise(x / 46, y / 38, s + 8) * 46 + noise(x / 13, y / 30, s + 9) * 5) % 8 / 8, sand = .48 + b * .5 + soft(d, 18, 1) * .2 + fine(x, y) * .07 + (wind < .24 ? .17 : wind > .7 ? -.12 : 0)
        const bare = path > .5 ? noise(x / 30, y / 22, s + 20) - .36 : moss > .5 ? .24 - noise(x / 14, y / 12, s + 21) * .4 : -1
        if (bare > .04 && path > .5) { brick(x, y, 27, 17, s, .5); set(P, .54 + (K.id - .5) * .3 + b * .2 + fine(x, y) * .08, K.fy < 1 || K.fx < 1 ? 1.1 : 1); if (K.fx > 25.8 || K.fy > 15.8) hex(GAP, 1.1); else if (K.id > .62 && K.fx > 4 && K.fx < 22 && K.fy > 4 && K.fy < 12 && glyph(Math.floor(K.fx / 1.5), Math.floor(K.fy / 1.5), K.id)) { O.r *= .78; O.g *= .76; O.b *= .8 } }
        else if (bare > .04) { const gx = Math.floor(x / 5), gy = Math.floor(y / 4), id = hash(gx, gy, s); if (x % 5 < 1 || y % 4 < 1) hex(GAP); else set(id > .8 ? M : A, .3 + ((gx + gy) % 3) * .2 + id * .2) }
        else if (bare > 0) set(F, .28); else set(F, sand)
      },
      pit(x, y, p, up) { const v = (p - .5) * 2; if (up < .54) { set(F, .3 - v * .2 + fine(x, y) * .1); return } if (p < .6) { set(F, p < .53 ? .95 : .5); return } O.r = 90; O.g = 62; O.b = 66; O.a = Math.max(0, 210 - v * 330) },
      cap(x, y, d) { const w = (y + noise(x / 30, y / 26, s + 7) * 30) % 7; set(C, d < 1.6 ? .98 : .74 - d * .035 + (w < 1.4 ? .16 : 0) + fine(x, y) * .1) },
      face(x, j, h, row) { // coursed sandstone with a band of small carving, and the sand coming up to meet it
        brick(x, j, 26, 12, s + row, .5); set(W, .6 + (K.id - .5) * .2 - j / h * .2 + fine(x, j) * .08, K.fy < 1 ? 1.1 : 1); if (K.fx < 1 || K.fy > 11) set(W, .2)
        if (j > 12 && j < 24 && K.fx > 2 && K.fx < 24 && glyph(Math.floor(K.fx / 1.6), Math.floor((j - 13) / 1.6), K.id)) set(K.id > .7 ? A : W, .24)
        if (j < 5) set(j === 4 ? W : C, j === 4 ? .1 : .8 - j * .1); const heap = 4 + noise(x / 12, row, 46) * 11; if (j > h - heap) set(F, .5 + (h - j) / heap * .1 + fine(x, j) * .08 + (j < h - heap + 1.5 ? .2 : 0))
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v), ray = r < 24 + star(a, 16, 1) * 17; if (r > 41) return false; if (r > 39) set(M, .8); else if (r < 13) { set(M, .92 - r * .03 + fine(x, y) * .1); if (Math.abs(r - 9) < .7) set(M, .2) } else if (ray) set(M, (Math.floor(a * 32) & 1 ? .5 : .75) + fine(x, y) * .1); else set(A, .3 + r / 90 + fine(x, y) * .1); if (noise(x / 13, y / 10, s + 25) > .66) set(F, .6 + fine(x, y) * .1); return true } }),

    // mud, a little water over it, and boards for people with somewhere to be
    mire: () => ({ ...base, rough: .36, rim: 13, mass: (x, y, d) => { hex(VOID); const q = Math.max(0, 1 - d / 60); mix(W[1]!, q * .5); O.a = Math.min(255, 96 + q * 190); const gx = Math.floor(x / 22), gy = Math.floor(y / 15), u = x - gx * 22 - 5 - hash(gx, gy, 1) * 11, v = (y - gy * 15 - 5 - hash(gx, gy, 2) * 5) * 1.5, r = Math.hypot(u, v); if (hash(gx, gy, 3) > .66 && r < 4.6 && !(u > 0 && Math.abs(v) < u * .5)) { set(G, .3 + (4.6 - r) * .05 + hash(gx, gy, 4) * .2, .7); O.a = 255 } },
      floor(x, y, d, path, moss) {
        const b = big(x, y), n = mid(x, y), wet = noise(x / 40, y / 28, s + 9) - moss * .06 + soft(d, 14, 0) * .12
        if (path > .5) { const row = Math.floor(y / 7), far = x + hash(row, 1, s) * 40, l = Math.floor(far / 34), id = hash(row, l, s + 1), fx = far % 34, fy = y % 7; if (fy < 1 || fx < 1) { hex(VOID); O.a = 190; return } if (id > .06) { set(P, .5 + (id - .5) * .34 + (noise(x / 9, y / 1.4, s + 3) - .5) * .4 - (fy > 5 ? .16 : fy < 2 ? -.12 : 0)); if (fx < 4 && fx > 2 && fy > 2 && fy < 4) hex(GAP, .8); if (n + fine(x, y) * .4 > .4) set(G, .4); return } }
        set(F, .46 + b * .4 + n * .4 + fine(x, y) * .16); const grass = moss * .5 + n * .7 + fine(x, y) * .5 + b * .2; if (grass > .42) set(G, .16 + (grass - .42) * .9 + (hash(x, y >> 2, 5) > .66 ? .26 : 0))
        if (wet < .4) { if (wet > .388) { set(F, .92); return } O.r = O.r * .5 + 4; O.g = O.g * .6 + 12; O.b = O.b * .6 + 14; O.a = wet < .34 ? 150 : 200 }
      },
      pit(x, y, p, up) { if (p < .56) { set(F, p < .525 ? .9 : .3 + fine(x, y) * .2); return } if (up < .55) { set(W, .3); return } O.r = 8; O.g = 26; O.b = 24; O.a = p < .64 ? 120 : 20 },
      cap(x, y, d) { const n = noise(x / 6, y / 5, s + 22); set(C, d < 1.6 ? .92 : .52 - d * .02 + (n - .5) * .7 + fine(x, y) * .2) },
      face(x, j, h, row) { // roots over roots, standing in it
        const a = Math.abs(((x + Math.sin(j * .16 + row) * 5 + 900) % 13) - 6.5), b = Math.abs(((x * .8 - j * .5 + row * 5 + 900) % 17) - 8.5), t = j / h; hex(W[0]!); if (b < 2.4) set(W, .42 - b * .1 + fine(x, j) * .1); if (a < 3.2) set(W, .72 - a * .14 - t * .16 + fine(x, j) * .14)
        const hang = 6 + noise(x / 3, row, 44) * 16 * (hash(x >> 2, row, 45) > .35 ? 1 : .4); if (j < hang) set(C, .72 - j / 30 + fine(x, j) * .24); if (j > h - 5) { mix(Q[1]!, .3 + (j - h + 5) * .12); if (j > h - 2 && hash(x >> 2, row, 5) > .5) set(Q, .9) }
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 41 + Math.sin(a * 44) * .8 || (Math.abs(a - .62) < .035 && r > 7)) return false; const f = Math.abs(((a * 18) % 1) - .5); set(G, r > 38.5 ? .95 : .42 + (f > .46 - r * .002 ? .26 : 0) + Math.sin(r * .3) * .08 - v / 200 + fine(x, y) * .1); if (r > 36.5 && r < 38.5) set(A, .3); if (r < 11) { const k = star(a, 9, .5) * 11; if (r < k) set(A, .95 - r * .05); if (r < 3) set(M, .95) } return true } }),

    // a court: iron rails, ash and black squares, and what is burning underneath
    pit: () => ({ ...base, rim: 11, ring: 'six', mass: (x, y, d) => { const q = Math.max(0, 1 - d / 54); hex(VOID); mix(W[1]!, q * .7); brick(x, y, 30, 20, s + 61); if ((K.fx < 1 || K.fy < 1) && q > .1) mix(W[2]!, q * .6); O.a = 255 * Math.min(1, .16 + q * 1.5) },
      floor(x, y, d, path, moss) {
        const b = big(x, y)
        if (path > .5) { if (path < .6) { set(M, path < .53 ? .9 : .4 + fine(x, y) * .1); if ((x + y) % 9 < 2 && path > .54) set(M, .95); return } const cx = Math.floor(x / 14), cy = Math.floor(y / 11), k = (cx + cy) & 1; set(P, (k ? .6 : .1) + (hash(cx, cy, s) - .5) * .16 + b * .16 + (noise((x + y * 1.4) / 7, (x - y) / 22, s + 2) > .68 ? .14 : 0), x % 14 < 1 || y % 11 < 1 ? 1.12 : 1); if (x % 14 > 12.9 || y % 11 > 9.9) hex(GAP); return }
        brick(x, y, 32, 22, s, .5); set(F, .5 + (K.id - .5) * .22 + b * .34 + fine(x, y) * .09, K.fx < 1 || K.fy < 1 ? 1.12 : 1); if (K.fx > 30 || K.fy > 20) hex(GAP); else if ((K.fx < 5 || K.fx > 27) && (K.fy < 4 || K.fy > 17) && Math.min(K.fx, 31 - K.fx) > 1 && Math.min(K.fy, 21 - K.fy) > 1) set(M, .5 + (K.fx < 4 ? .3 : 0))
        // sentences, counted off on the floor by whoever was waiting
        else if (moss > .55) { const n = Math.floor((K.fx - 6) / 3); if (n >= 0 && n < 6 && K.fy > 6 && K.fy < 15 && (K.fx % 3 < 1 || Math.abs(K.fy - 15 + (K.fx - 6) * .5) < .7)) set(G, .8) }
        if (noise(x / 30, y / 24, s + 70) > .72 && Math.abs(noise(x / 9, y / 8, s + 71) - .5) < .025) { hex(HOT); O.gl = .5 }
      },
      pit(x, y, p, up) { if (p < .56) { set(M, p < .525 ? .95 : .55); return } if (up < .55) { set(W, .4 + fine(x, y) * .1); return } if (x % 9 < 2 || y % 8 < 2) { set(M, x % 9 < 1 || y % 8 < 1 ? .72 : .2); O.gl = .06 } else { O.r = 120; O.g = 24; O.b = 14; O.a = 24; O.gl = .5 } },
      cap(x, y, d) { set(C, d < 1.5 ? .98 : .5 - d * .02 + fine(x, y) * .12); if (d > 3 && d < 7 && (x + y) % 10 < 3) set(C, (x + y) % 10 < 1 ? .95 : .7); if (d > 8.5) set(W, .3) },
      face(x, j, h, row) { // red stone behind a black railing
        brick(x, j + row * 2, 18, 10, s + 4, .5); set(W, .46 + (K.id - .5) * .22 - j / h * .12 + fine(x, j) * .08, K.fy < 1 ? 1.12 : 1); if (K.fx < 1 || K.fy > 8.9) set(W, .1); mix(HOT, Math.max(0, j / h - .55) * .34)
        const f = x % 9, tip = 6 + Math.abs(f - 4) * 2.4; if (Math.abs(f - 4) < 1.6 && j > tip) set(C, f < 4 ? .72 : f < 5 ? .4 : .12); if ((j > 12 && j < 15) || (j > h - 7 && j < h - 4)) set(C, j === 13 || j === h - 6 ? .8 : .24); if (j < 4) set(C, .8 - j * .16)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 42) return false; const n = Math.abs(((a * 24) % 1) - .5); if (r > 33) { if (r > 35 + n * 14) return false; set(M, .8 - n) } else if (r > 30) set(M, .9); else if (r > 24) set(P, Math.floor(a * 28) & 1 ? .5 : .1); else { set(P, .06 + fine(x, y) * .04); const au = Math.abs(u); if ((au < 1.6 && v > -20 && v < 14) || (Math.abs(v - 5) < 1.4 && au < 9) || (au < 2.6 && v > 13 && v < 17) || (Math.abs(v + 12 - au * .5) < 1.2 && au < 14) || (Math.hypot(au - 14, v + 2) < 5 && v > -2)) set(A, .85 - au * .015) } return true } }),

    // marble with the sky under it
    gate: () => ({ ...base, rough: .12, rim: 13, mass: cloudy,
      floor(x, y, d, path, moss) {
        const b = big(x, y)
        if (path > .5) { if (path < .59) { set(M, path < .53 ? .5 : .82 + fine(x, y) * .1); return } const f = y % 10; set(P, .6 + b * .2 + (hash(Math.floor((x + Math.floor(y / 10) * 13) / 26), Math.floor(y / 10), s) - .5) * .16 + (f < 2 ? .22 : f > 8 ? -.42 : 0) + fine(x, y) * .05); return }
        const u = x + y * 1.4, v = x - y * 1.4 + 8192, cu = u % 44, cv = v % 44, id = hash(Math.floor(u / 44), Math.floor(v / 44), s), vein = Math.abs(noise((x + y) / 26, (x - y) / 13, s + 4) - .5) < .02
        set(F, .44 + ((Math.floor(u / 44) + Math.floor(v / 44)) & 1 ? .2 : 0) + (id - .5) * .14 + b * .3 + fine(x, y) * .05); if (vein) { O.r *= .93; O.g *= .95 } if (cu < 1.3 || cv < 1.3) set(M, .62); else if (cu < 2.6 || cv < 2.6) set(F, .98)
        // cloud comes in at the edges and lies where it likes
        const mist = soft(d, 20, 0) * .5 + moss * .34 + noise(x / 17, y / 11, s + 40) * .52; if (mist > .66) set(C, .5 + (mist - .66) * 2.4 + fine(x, y) * .1)
      },
      pit: hollow,
      cap(x, y, d) { cells(x, y, 12, 9, s + 5, .9); set(C, d < 1.6 ? 1 : .86 - Math.hypot(V.ox + 1.6, V.oy + 2) * .055) },
      face(x, j, h, row) { // a colonnade, and daylight behind it
        const f = x % 20, arch = 9 + Math.max(0, 6 - Math.sqrt(Math.max(0, 36 - (f - 14) ** 2))); if (f < 8) set(W, .9 - f * .05 - (f % 2 ? .08 : 0) - j / h * .1 + (j > h - 7 || (j > 7 && j < 10) ? .1 : 0)); else if (j > arch) { set(Q, .3 + (j - 9) / h * .8); if (f === 8 || j < arch + 1.2) set(W, .2) } else set(W, .72 - j / h * .2)
        if (j < 7) set(j === 5 ? M : W, j === 5 ? .75 : .96 - j * .04); const puff = 3 + noise(x / 6, row, 46) * 10; if (j > h - puff) set(C, .96 - (j - h + puff) / puff * .5)
      },
      mark(u, v) { const { r, a } = polar(u, v); if (r > 42) return false; const w = Math.abs(((a * 12) % 1) - .5) * 2; if (r > 40 || Math.abs(r - 16) < 1) set(M, .85); else if (r > 16) { const quill = r < 38 - w * w * 12; set(quill ? P : Q, quill ? .98 - w * .5 : .24 + r / 160); if (quill && w < .07) set(M, .6) } else { const k = star(a, 12, .4) * 13; set(r < k ? M : Q, r < k ? .98 - r * .04 : .2) } return true } }),

    // warm marble, with the windows lying on it in pieces
    choir: () => ({ ...base, rim: 11, ring: 'star', mass: cloudy,
      floor(x, y, d, path, moss) {
        const b = big(x, y)
        if (path > .5) { if (path < .58) { set(M, path < .53 ? .3 : .85); return } const k = Math.abs(x % 24 - 12) + Math.abs(y % 18 - 9) * 1.3; set(P, .5 + b * .24 + fine(x, y) * .07 + (k < 4 ? .34 : 0)); if (Math.abs(k - 9.5) < .7) set(M, .4); return }
        const gx = Math.floor(x / 30), gy = Math.floor(y / 22), u = x - gx * 30 - 15, v = (y - gy * 22 - 11) * 1.36, r = Math.hypot(u, v); set(F, .5 + b * .3 + (hash(gx, gy, s) - .5) * .12 + fine(x, y) * .05 + (r < 13 ? .1 : -.08)); if (Math.abs(r - 13) < .8) set(M, .5); if (r < 2.6) set(M, .8); if (Math.abs(u) > 14 || Math.abs(v) > 14.2) mix(GAP, .5)
        if (moss > .42) { cells(x + y * .4, y, 11, 10, s + 9, .8); if (moss < .5 || V.e < 1.2) mix(GAP, .45); else { mix(A[Math.floor(V.id * 4)]!, .52); O.r *= 1.1; O.g *= 1.1; O.b *= 1.1 } }
      },
      pit: hollow,
      cap(x, y, d) { set(C, d < 1.5 ? 1 : .62 - d * .02 + fine(x, y) * .08); if (Math.abs(d - 4) < .8) set(C, .06); if (d > 5 && d < 8 && (x + y * 2) % 8 < 3) set(C, .98); if (d > 9) set(W, .2) },
      face(x, j, h) { // pipes, rank on rank
        const n = Math.floor(x / 7), f = x % 7, k = Math.abs((n % 9) - 4), top = 5 + k * 2.6, mouth = h - 14 + k * 1.4; if (j < 4) { set(C, .96 - j * .2); return } if (j < top) { set(W, .06); return }
        set(W, [.5, .92, .8, .62, .46, .3, .06][f]! - j / h * .1 + (j < top + 1.4 ? .2 : 0)); if (j > mouth && j < mouth + 4 && f > 1 && f < 5) set(W, j < mouth + 1.4 ? .98 : .02); if (j > h - 5) set(C, .7 - (j - h + 5) * .14)
      },
      mark(u, v, x, y) { const { r, a } = polar(u, v); if (r > 42) return false; const f = (a * 12) % 1, i = Math.floor(a * 12) % 12, w = Math.abs(f - .5) * 2; if (r > 40 || Math.abs(r - 12) < 1) set(M, .88); else if (r > 12) { const q = Math.hypot(w * r * .26, (r - 27) * .62); if (Math.abs(q - 7.6) < .8 || w > .95) set(M, .7); else { hex(A[(i + (q < 7.6 ? 0 : 2)) % 4]!, q < 7.6 ? 1 : .55); O.gl = q < 7.6 ? .08 : 0 } } else if (Math.abs(v) < 8 * (1 - (u / 11) ** 2)) { set(C, .98); const e = Math.hypot(u, v); if (e < 5.4) set(Q, .5 + e * .06); if (e < 2.2) hex(VOID, .6) } else set(M, .5 + fine(x, y) * .1); return true } }),
  }
  return all[L.id]()
}
/** Letters nobody has used for a long time. */
const glyph = (x: number, y: number, id: number) => hash(x >> 1, y >> 1, Math.floor(id * 999)) > .62 && ((x + y) & 1 || hash(x, y, 9) > .5)
/** The lines of an n-pointed star drawn in one stroke, joining every k-th point of a circle. */
function chord(u: number, v: number, R: number, n: number, k: number): boolean {
  for (let i = 0; i < n; i++) { const a = i / n * 6.28318 - 1.5708, b = (i + k) / n * 6.28318 - 1.5708, x0 = Math.cos(a) * R, y0 = Math.sin(a) * R, dx = Math.cos(b) * R - x0, dy = Math.sin(b) * R - y0, l = Math.hypot(dx, dy), t = ((u - x0) * dx + (v - y0) * dy) / l; if (t > 0 && t < l && Math.abs((u - x0) * dy - (v - y0) * dx) / l < .75) return true }
  return false
}
