// Trees, bushes, hedges and flowers. A crown is a few big masses; each mass is covered in small tufts, laid from the
// shaded underside up to the sunlit top left, so the light falls over the whole tree and every tuft still has its own.
import { BLOOM, hash, hx, LEAVES, mix, noise, pick, Pix, ramp, STONE } from './paint.ts'
import type { Col } from './paint.ts'
import type { Solid } from './model.ts'

type Lobe = readonly [number, number, number]
const LEAFLINE = [hx('#1c2b33'), hx('#24372f'), hx('#182733'), hx('#17252f'), hx('#1f2f33'), hx('#222a3c'), hx('#282341')]
const BARK = ramp('#2a2430', '#3d3238', '#574641', '#74604f', '#928066', '#b3a386'), PALE = ramp('#3b3b48', '#595a63', '#82827f', '#aaa699', '#cbc5b2', '#e4dfcb')

/** One tuft: a ragged little dome, light above and dark beneath. */
function tuft(p: Pix, x: number, y: number, r: number, t: number, leaf: Col[], seed: number) {
  const ry = r * .82
  for (let j = Math.floor(-ry); j <= ry + 1; j++) for (let i = Math.floor(-r); i <= r; i++) {
    const a = i / r, b = j / ry, d = a * a + b * b, h = hash(Math.floor(x) + i, Math.floor(y) + j, seed); if (d > 1.08 - h * .42) continue
    p.set(x + i, y + j, pick(leaf, t - b * .25 - a * .13 + (b > .35 ? -.12 : 0) + (h > .86 ? .1 : h < .1 ? -.1 : 0)))
  }
}
/** A mass of leaves. `size` is one tuft; `bloom` scatters clusters of flowers where the light falls. */
export function leafage(p: Pix, seed: number, lobes: readonly Lobe[], leaf: Col[], size = 4.4, line = LEAFLINE[0]!, bloom?: Col[], much = .2) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, r] of lobes) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r * .86); y1 = Math.max(y1, y + r * .86) }
  p.ink = line; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2
  const all: [number, number, number, number][] = []
  lobes.forEach(([lx, ly, r], n) => {
    p.oval(lx, ly + 1, r - 1, r * .84 - 1, () => leaf[0]!)
    const step = size * 1.42
    for (let j = -r; j <= r; j += step * .84) for (let i = -r; i <= r; i += step) {
      const x = i + (hash(i, j, seed + n) - .5) * step, y = (j + (hash(j, i, seed + n + 9) - .5) * step) * .86, a = x / r, b = y / (r * .86), d = a * a + b * b; if (d > .94) continue
      // light on this mass, on the whole crown, and a dark seam where one mass sits behind the next
      const t = .47 - a * .17 - b * .24 - (lx + x - cx) / rx * .09 - (ly + y - cy) / ry * .13 - (d > .62 && b > 0 ? .1 : 0) + (hash(i, j, seed + n + 31) - .5) * .2
      all.push([lx + x, ly + y, t, n])
    }
  })
  // masses in the order given; within one, from the top down, so each tuft shows its bright crown against the shade of the one behind
  all.sort((a, b) => a[3] - b[3] || a[1] + a[0] * .3 - b[1] - b[0] * .3)
  all.forEach(([x, y, t], k) => tuft(p, x, y, size * (.8 + hash(k, 1, seed) * .4), t, leaf, seed + k))
  if (bloom) all.forEach(([x, y, t], k) => { if (t < .3 || hash(k, 5, seed) > much) return; for (let i = 0; i < 3; i++) { const a = Math.floor(x + (hash(k, i, seed + 3) - .5) * 6), b = Math.floor(y + (hash(k, i, seed + 4) - .5) * 5); if (!p.has(a, b) || !p.has(a + 1, b + 1)) continue; p.set(a, b, bloom[2]!); p.set(a + 1, b, bloom[1]!); p.set(a, b + 1, bloom[1]!); if (i % 2) p.set(a + 1, b + 1, bloom[0]!) } })
}
/** A trunk from its roots to where the leaves hide it, leaning by `bend`. */
function trunk(p: Pix, x: number, foot: number, top: number, w: number, bark: Col[], bend = 0, seed = 1) {
  p.ink = hx('#2b2430'); const h = foot - top
  for (let j = 0; j <= h; j++) {
    const u = j / h, flare = Math.pow(1 - u, 6) * w * .9, half = w / 2 * (1 - u * .25) + flare, c = x + Math.sin(u * 1.57) * bend, y = foot - j - (0)
    for (let i = Math.floor(-half); i <= half; i++) { const q = i / half, g = noise((i + 40) / 1.6, j / 7, seed); p.set(c + i, y + (Math.abs(q) > .6 && j < 3 ? 1 : 0), pick(bark, .56 - q * .34 + (g - .5) * .5 - u * .2)) }
  }
  for (const [k, l] of [[-1, 5], [1, 6]] as const) for (let i = 0; i < l; i++) p.set(x + k * (w / 2 + i * .8 + 1), foot + Math.floor(i / 3), bark[i > 3 ? 1 : 2]!)
}
const limb = (p: Pix, x0: number, y0: number, x1: number, y1: number, w: number, bark: Col[]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const u = i / n, q = Math.max(1, w * (1 - u * .75)), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * 3.1) * -1.5; for (let k = 0; k < q; k++) p.set(x - q / 2 + k, y, bark[k < q * .4 ? 3 : k < q * .75 ? 2 : 1]!) } }

/** Town: 0 oak, 1 lime, 2 chestnut, 3 cypress, 4 in blossom. The Reach: 5 bent by the wind, 6 dead, 7 dusk birch, 8 fir, 9 willow. */
export function tree(v: number): Solid {
  const p = new Pix(92, 98), s = v * 71 + 13, F = 92
  const L = LEAVES[[0, 1, 2, 3, 4, 5, 5, 6, 3, 5][v]!]!, line = LEAFLINE[[0, 1, 2, 3, 4, 5, 5, 6, 3, 5][v]!]!
  if (v === 0) { trunk(p, 46, F, 50, 9, BARK, 0, 3); limb(p, 46, 66, 28, 50, 4, BARK); limb(p, 47, 64, 64, 48, 4, BARK); leafage(p, s, [[46, 20, 15], [27, 28, 14], [65, 27, 14], [20, 43, 13], [73, 42, 13], [47, 34, 16], [34, 50, 13], [59, 51, 13]], L, 4.6, line) }
  else if (v === 1) { trunk(p, 46, F, 48, 6, PALE, 0, 5); limb(p, 46, 64, 34, 50, 3, PALE); limb(p, 47, 62, 57, 47, 3, PALE); leafage(p, s, [[47, 21, 12], [34, 30, 12], [60, 31, 12], [30, 45, 11], [63, 45, 11], [47, 42, 14], [46, 55, 10]], L, 4, line) }
  else if (v === 2) { trunk(p, 46, F, 52, 10, BARK, 0, 7); leafage(p, s, [[46, 16, 14], [31, 27, 15], [61, 26, 15], [46, 34, 16], [26, 45, 14], [66, 45, 14], [46, 52, 15], [34, 59, 9], [58, 60, 9]], L, 4.8, line) }
  else if (v === 3) { trunk(p, 46, F, 70, 5, BARK, 0, 9); leafage(p, s, [[46, 22, 4], [46, 30, 7], [44, 40, 9], [49, 50, 10], [43, 60, 11], [48, 70, 12], [45, 77, 11]], L, 3.6, line) }
  else if (v === 4) { trunk(p, 46, F, 52, 7, BARK, 2, 11); limb(p, 46, 68, 30, 52, 3, BARK); limb(p, 47, 66, 62, 50, 3, BARK); leafage(p, s, [[44, 26, 13], [28, 35, 12], [61, 33, 13], [24, 48, 10], [69, 48, 11], [46, 46, 15], [35, 56, 9], [57, 57, 10]], L, 4.4, line, BLOOM[0]!, .2) }
  else if (v === 5) { trunk(p, 36, F, 42, 7, BARK, 20, 13); limb(p, 50, 60, 72, 50, 4, BARK); limb(p, 53, 50, 78, 36, 4, BARK); leafage(p, s, [[52, 27, 9], [64, 24, 10], [76, 30, 9], [62, 36, 10], [78, 48, 8], [68, 52, 7], [50, 38, 8]], L, 3.8, line) }
  else if (v === 6) { trunk(p, 46, F, 46, 9, PALE, -3, 15); for (const [a, b, c, d, w] of [[44, 60, 24, 40, 4], [30, 46, 18, 44, 2], [28, 43, 26, 26, 2], [45, 56, 66, 36, 4], [58, 44, 76, 40, 2], [62, 39, 64, 20, 2], [43, 48, 40, 18, 4], [41, 32, 50, 14, 2], [40, 26, 30, 14, 2], [46, 70, 62, 62, 2]] as const) limb(p, a, b, c, d, w, PALE) }
  else if (v === 7) { trunk(p, 43, F, 44, 5, PALE, 3, 17); trunk(p, 51, F - 1, 50, 4, PALE, 6, 19); for (let i = 0; i < 9; i++) p.rect(42 + hash(i, 1, 4) * 4, 60 + i * 3.4, 2, 1, PALE[0]!); leafage(p, s, [[44, 24, 11], [58, 30, 11], [33, 36, 10], [47, 40, 13], [62, 45, 9], [34, 50, 8], [50, 54, 9]], L, 3.8, line, BLOOM[3]!, .12) }
  else if (v === 8) { trunk(p, 46, F, 74, 6, BARK, 0, 21); for (let k = 6; k >= 0; k--) { const y = 20 + k * 9.6, r = 5 + k * 3.6; p.ink = line; for (let j = -7; j <= 7; j++) for (let i = -r; i <= r; i++) { const e = Math.abs(i) / r, hang = 7 * e * e + hash(i >> 1, k, s) * 4; if (j > hang - 1 || j < hang - 12 + e * 8) continue; p.set(46 + i, y + j, pick(L, .62 - (j + 6) / 14 * .42 - i / r * .2 + (hash(i >> 1, (j + k * 9) >> 1, 3) - .5) * .28)) } } }
  else { trunk(p, 46, F, 46, 9, BARK, 3, 23); leafage(p, s, [[46, 26, 13], [32, 33, 11], [62, 33, 11], [47, 40, 13]], L, 3.8, line); p.ink = line; for (let i = 0; i < 34; i++) { const x = 20 + i * 1.6 + hash(i, 1, 6), y0 = 30 + Math.abs(i - 17) * .5, n = 22 + hash(i, 2, 6) * 24; for (let j = 0; j < n; j++) { const X = x + Math.sin(j / 9 + i) * 1.2 + (i - 17) / 17 * j * .12; p.set(X, y0 + j, pick(L, .6 - j / n * .3 - (i - 17) / 40 + (hash(i, j >> 2, 7) - .5) * .3)) } } }
  return p.done(F + 1)
}
/** 0 to 4 for the town, by what is in flower; 5 heather, 6 bramble, 7 fern for the Reach. */
export function bush(v: number): Solid {
  const p = new Pix(44, 36), s = v * 37 + 5, L = LEAVES[[0, 2, 1, 0, 4, 6, 5, 5][v]!]!, line = LEAFLINE[[0, 2, 1, 0, 4, 6, 5, 5][v]!]!
  if (v === 7) { p.ink = line; for (let i = 0; i < 9; i++) { const a = -2.9 + i * .33, n = 13 + hash(i, 1, 3) * 5; for (let j = 0; j < n; j++) { const x = 22 + Math.cos(a) * j * 1.15, y = 28 + Math.sin(a) * j * 1.2 + j * j * .045; p.set(x, y, L[3]!); const k = Math.max(0, 3 - Math.abs(j - n * .5) * .4); for (let q = 1; q <= k; q++) { p.set(x - q, y + (q >> 1), L[4 + (i & 1)]!); p.set(x + q, y + (q >> 1), L[2]!) } } } return p.done(31) }
  leafage(p, s, v % 2 ? [[14, 20, 7], [29, 21, 7], [22, 17, 8], [22, 24, 7]] : [[13, 22, 8], [30, 23, 7], [21, 18, 9], [23, 26, 6]], L, 3.6, line, [undefined, BLOOM[1], undefined, BLOOM[2], BLOOM[0], BLOOM[3], undefined][v], v === 5 ? .6 : .34)
  return p.done(31)
}
/** One tile of clipped hedge. `v` says which sides carry on: 1 left, 2 right, 4 away, 8 near. */
export function hedge(v: number): Solid {
  const p = new Pix(22, 34), L = LEAVES[2]!, x0 = v & 1 ? 2 : 4, x1 = v & 2 ? 19 : 17, y0 = v & 4 ? 6 : 8, y1 = v & 8 ? 24 : 22; p.ink = LEAFLINE[2]!
  // clipped, but still leaves: small tufts in rows, a lit top and a shaded face
  const t = (x: number, y: number) => y < (v & 8 ? 99 : y1) ? .6 : .36 - (y - y1) / 9 * .16, foot = v & 8 ? y1 : 30
  for (let y = y0; y <= foot; y++) for (let x = x0; x <= x1; x++) if (!((x === x0 || x === x1) && (y === y0 || y === foot))) p.set(x, y, L[y > y1 ? 1 : 2]!)
  for (let j = y0 + 1; j <= foot; j += 2.4) for (let i = x0 + 1; i <= x1; i += 3) { const x = i + (Math.round(j / 2.4) & 1) * 1.5 + hash(i, j, 5) - .5, k = t(i, j) + (hash(i, j, 7 + v) - .5) * .26; for (const [a, b, q] of [[0, 0, .14], [1, 0, .05], [-1, 1, .02], [0, 1, 0], [1, 1, -.1], [0, 2, -.16]] as const) if (p.has(x + a, j + b)) p.set(x + a, j + b, pick(L, k + q)) }
  return p.done(30, .7)
}
/** Small plants, drawn flat on the ground: 0 to 3 the town's flowers, 4 to 7 what grows on the Reach. */
export function flower(v: number): Solid {
  const p = new Pix(24, 20), L = LEAVES[v < 4 ? 1 : 5]!, B = v < 4 ? BLOOM[v]! : [BLOOM[3]!, ramp('#5d6a8a', '#8f9cb8', '#c3cddc'), BLOOM[1]!, ramp('#7a6440', '#b39a56', '#d8c684')][v - 4]!; p.ink = v < 4 ? hx('#33493a') : hx('#2c3a48')
  for (let i = 0; i < 11; i++) { const x = 3 + hash(i, v, 1) * 17, y = 6 + hash(i, v, 2) * 9; p.set(x, y + 1, L[3]!); p.set(x, y + 2, L[2]!); p.set(x - 1, y + 2, L[4]!); p.set(x + 1, y + 1, L[2]!) }
  for (let i = 0; i < 8; i++) { const x = 3 + hash(i, v, 1) * 17, y = 5 + hash(i, v, 2) * 9; if (v === 4) { for (let j = 0; j < 4; j++) p.set(x + (j & 1), y - j, B[j > 2 ? 2 : j ? 1 : 0]!); continue } p.set(x, y, B[1]!); p.set(x + 1, y, B[1]!); p.set(x, y - 1, B[2]!); if (i % 2) { p.set(x - 1, y, B[0]!); p.set(x, y + 1, B[0]!) } }
  return p.done(14, .2)
}
export function reeds(v: number): Solid {
  const p = new Pix(30, 36), L = LEAVES[v ? 1 : 0]!; p.ink = LEAFLINE[1]!
  for (let i = 0; i < 17; i++) { const x = 6 + hash(i, v, 1) * 18, y = 27 + hash(i, v, 2) * 4, n = 12 + hash(i, v, 3) * 13, k = (hash(i, v, 4) - .5) * .5; for (let j = 0; j < n; j++) p.set(x + k * j * j / n, y - j, pick(L, .3 + j / n * .5)); if (i % 4 === 0) p.rect(x + k * n - 1, y - n - 3, 2, 5, hx('#7d5b55')) }
  return p.done(31, .2)
}
/** Ivy hanging or climbing over whatever is already painted. */
export function ivy(p: Pix, x: number, y: number, w: number, h: number, seed: number, bloom?: Col[], clear?: (x: number, y: number) => boolean) {
  const L = LEAVES[0]!
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const edge = Math.min(i, w - i) / w + (1 - j / h) * .3; if (noise(i / 6 + 3, j / 8, seed) + edge * .6 < .62 || !p.has(x + i, y + j) || clear?.(x + i, y + j)) continue; const q = hash((x + i) >> 1, (y + j + (i >> 1 & 1)) >> 1, seed); p.set(x + i, y + j, pick(L, .24 + q * .5 + (1 - i / w) * .12)); if (bloom && q > .93) p.set(x + i, y + j, bloom[1]!) }
}
export const tub = (p: Pix, x: number, y: number, w: number, h: number, c: Col[]) => { p.ink = mix(c[0]!, hx('#2f2c3a'), .4); for (let j = 0; j < h; j++) { const half = w / 2 - (j / h) * w * .14; for (let i = Math.floor(-half); i < half; i++) p.set(x + i, y + j, pick(c, .8 - (i + half) / (half * 2) * .62 - (j === 2 ? .2 : 0) + (j < 2 ? .12 : 0))) } }
export { STONE }
