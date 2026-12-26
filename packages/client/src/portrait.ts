// The close-up character and item art for the gear screen. Item models are shared: what sits in a slot
// is the same shape the character is wearing.
import { BASES, CLASSES, RARITY_COLOUR, shapeOf } from '@underlight/shared'
import type { ClassId, Rarity } from '@underlight/shared'
import { Clay, mat } from './clay.ts'
import type { Mat } from './clay.ts'
import type { Look } from './figures.ts'
import { STAFF } from './cast.ts'
import { hash, noise } from './scenery.ts'
import type { Sprite } from './sprites.ts'

const PI = Math.PI
// ---- materials
const worn = (s: number, k = .1) => (x: number, y: number) => (noise(x / 5, y / 5, s) - .5) * k + (hash(x, y, s) > .965 ? -.12 : 0)
const STEEL = mat('#8c9cb0', 1, worn(3)), DARK = mat('#5a677c', .8, worn(4)), EDGE = mat('#d5e0e4', 1), BRASS = mat('#b98a3a', .9, worn(5)), GOLD = mat('#e6b84c', 1)
const WOOD = mat('#74492f', .1, (x, y) => (noise(x / 2.2, y / 9, 7) - .5) * .3), LEATHER = mat('#73492f', .25, worn(8, .16)), HIDE = mat('#4c3329', .15, worn(9, .16)), LINEN = mat('#d8c8a4', 0, (x, y) => ((x + y) % 3 ? .02 : -.05)), INKY = mat('#1a1426'), BONE = mat('#e4d8bc', .3)
const MAIL = mat('#8794a6', .5, (x, y) => { const q = (x + (y >> 1 & 1) * 2) & 3, r = y & 1; return r ? (q === 0 ? -.3 : q === 2 ? .12 : -.06) : (q === 1 || q === 3 ? .1 : -.16) })
const FLAME = mat('#ffb347', 0, undefined, true), CORE = mat('#fff1b8', 0, undefined, true)
const weave = (hex: string) => mat(hex, 0, (x, y) => (noise(x / 4, y / 7, 11) - .5) * .12 + ((x ^ y) & 1 ? .012 : -.012))
const hairOf = (hex: string) => mat(hex, .35, (x, y) => Math.sin(x * 1.5 + noise(x / 6, y / 12, 2) * 9) * .11)
const fur = (hex: string) => mat(hex, 0, (x, y) => (hash(x, y >> 1, 5) - .5) * .34)
const trimOf = (r: Rarity, plain: Mat = BRASS) => r ? mat(RARITY_COLOUR[r], .9) : plain
const both = (f: (s: 1 | -1) => void) => { f(-1); f(1) }
const flame = (C: Clay, x: number, y: number, k = 1, f = 0) => { const s = [0, .8, .2, -.7][f]!; C.tube([[x, y, 2.6 * k], [x + s * .4 * k, y - 4 * k, 2.1 * k], [x + s * k, y - 9 * k, .4 * k]], FLAME); C.tube([[x, y, 1.2 * k], [x + s * .4 * k, y - 4 * k, .7 * k]], CORE) }

// ---- weapons. Drawn along +x from the grip. [furthest back, furthest forward, half height]
const SPAN: Record<string, [number, number, number]> = { 'Bell Mace': [-13, 62, 15], 'Long Edge': [-15, 80, 12], 'Splitting Axe': [-16, 60, 22], 'Weighted Purse': [-6, 48, 14], 'Lamp Rod': [-68, 62, 12], 'Crooked Staff': [-72, 62, 20], 'Letting Knife': [-14, 46, 9], 'Brass Censer': [-6, 52, 14], 'Knotted Wraps': [-24, 24, 24], Broadsword: [-18, 76, 15], 'Storm Staff': [-70, 70, 10], 'Frost Staff': [-70, 70, 10], 'Ember Staff': [-70, 70, 10] }
function weapon(C: Clay, base: string, rar: Rarity, f = 0) {
  const trim = trimOf(rar), grip = (a: number, b: number) => { C.tube([[a, 0, 2], [b, 0, 2]], LEATHER); for (let x = a + 1.5; x < b; x += 3) C.tube([[x - .7, -1.9, .5], [x + .7, 1.9, .5]], HIDE) }
  const gem = (x: number, y: number, r: number) => { C.ell(x, y, r + 1.1, r + 1.1, trim); C.ell(x, y, r, r, mat(rar ? RARITY_COLOUR[rar] : '#6fb7b0', 1, undefined, rar > 2)) }
  switch (base) {
    case 'Bell Mace':
      C.tube([[-9, 0, 1.9], [38, 0, 1.9]], WOOD); grip(-8, 9); C.ell(-11, 0, 3, 3, BRASS); for (const x of [14, 32]) C.poly([[x, -2.8], [x + 3, -2.8], [x + 3, 2.8], [x, 2.8]], DARK)
      C.ell(58, 0, 4, 3.6, DARK); C.poly([[36, -4], [40, -7], [48, -8.5], [54, -13.5], [58, -14.5], [58, 14.5], [54, 13.5], [48, 8.5], [40, 7], [36, 4]], BRASS, { bevel: 5 })
      C.poly([[53, -13.4], [55.4, -14.2], [55.4, 14.2], [53, 13.4]], trim); C.poly([[41, -7.6], [43, -8], [43, 8], [41, 7.6]], trim); for (const y of [-6, 0, 6]) C.tube([[46, y * .8, .7], [51, y, .7]], INKY, { flush: true }); gem(38, 0, 1.6); break
    case 'Long Edge':
      grip(-10, 3); gem(-12.5, 0, 2); C.poly([[5, -3.6], [66, -2.6], [79, 0], [66, 2.6], [5, 3.6]], STEEL, { bevel: 3.4 }); C.poly([[8, -.8], [52, -.6], [52, .6], [8, .8]], DARK, { bevel: .5, flush: true, dv: -.05 }); C.tube([[8, 3, .5], [66, 2.3, .4]], EDGE, { flush: true, dv: .1 })
      for (let x = 14; x < 34; x += 5) C.tube([[x, -1.4, .5], [x + 2, 1.4, .5]], trim, { flush: true }); C.tube([[7, -11, 1.5], [4, -6, 1.8], [4, 6, 1.8], [7, 11, 1.5]], trim); both(s => C.ell(7.5, s * 11, 2, 2, trim)); C.ell(4, 0, 2.6, 2.8, GOLD); break
    case 'Splitting Axe':
      C.tube([[-14, 0, 2], [56, 0, 2.1]], WOOD); grip(-12, 6); C.tube([[-15, 0, 2.6], [-14, 0, 2.6]], DARK)
      C.poly([[36, -1], [40, 8], [32, 17], [29, 20], [42, 22], [56, 20], [60, 17], [52, 9], [51, -1]], STEEL, { bevel: 2 }); C.poly([[29, 20], [30.5, 17], [44, 18.6], [59, 15.6], [60, 17.5], [56, 20.5], [43, 22.6]], EDGE, { bevel: 1 })
      C.poly([[39, -2], [36, -8], [43, -11], [51, -8], [48, -2]], DARK, { bevel: 2 }); C.poly([[37, -3.6], [50, -3.6], [50, 3.6], [37, 3.6]], trim); gem(43.5, 0, 1.7); C.tube([[40, 9, .7], [44, 12, .7], [48, 9.5, .7]], trim, { flush: true }); for (let x = 30; x < 35; x += 2) C.tube([[x, -2.2, .7], [x, 2.2, .7]], LEATHER); break
    case 'Weighted Purse':
      for (let i = 0; i < 9; i++) C.ell(i * 2.7 - 2, i % 2 ? .4 : -.4, 1.9, i % 2 ? .9 : 1.7, i % 2 ? BRASS : GOLD); C.poly([[20, -5], [25, -2.4], [29, -7], [36, -12], [44, -11.5], [48, -4], [48, 4], [44, 11.5], [36, 12], [29, 7], [25, 2.4], [20, 5], [21.5, 0]], LEATHER, { soft: true, bevel: 9 })
      for (const y of [-7, 0, 7]) C.tube([[28, y * .5, .5], [36, y, .5]], HIDE, { flush: true }); C.tube([[25, -3, 1.4], [25, 3, 1.4]], trim); C.ell(38, 0, 4.6, 4.6, GOLD); C.ell(38, 0, 3.2, 3.2, BRASS); C.tube([[36.6, 0, .6], [39.6, 0, .6]], EDGE); C.ell(45, 6, 2.4, 1.6, GOLD); C.ell(46, -5, 2.2, 1.7, GOLD); break
    case 'Lamp Rod':
      C.tube([[-66, 0, 1.7], [36, 0, 1.8]], WOOD); grip(-8, 9); C.tube([[-68, 0, 2.4], [-62, 0, 2.2]], DARK); for (const x of [-40, -20, 24]) C.tube([[x, 0, 2.6], [x + 2, 0, 2.6]], trim)
      C.poly([[36, -4], [40, -8], [54, -8], [54, 8], [40, 8], [36, 4]], mat('#ffcf6a', 0, undefined, true), { bevel: 5 }); C.ell(47, 0, 5, 3.6, CORE); for (const y of [-7.6, -2.6, 2.6, 7.6]) C.tube([[39, y * .8, .8], [54, y, .8]], BRASS); C.poly([[34, -5], [39, -9], [40.5, -9], [40.5, 9], [39, 9], [34, 5]], trim); C.poly([[53, -10], [55.5, -10], [60, -3], [60, 3], [55.5, 10], [53, 10]], BRASS); C.ell(61, 0, 2, 2, trim); break
    case 'Crooked Staff':
      C.tube([[-71, 0, 1.6], [-40, 1, 2], [-10, -1, 2.1], [24, 1, 2.3], [42, -2, 2.4], [54, 1, 2.3], [59, 8, 2], [55, 15, 1.7], [47, 15, 1.2]], WOOD); for (const [x, y] of [[-30, 2.4], [16, -2.4], [35, 2]] as const) C.ell(x, y, 2, 1.4, WOOD, { dv: -.08 }); grip(-8, 8)
      C.tube([[30, 2, .8], [38, -3.5, .8], [46, 2, .8], [53, -2, .8]], mat('#5f8f4c')); for (const [x, y] of [[34, -4], [44, -4.6], [51, -3]] as const) C.ell(x, y, 2.6, 1.3, mat('#7fae5c'), {}, .8); C.tube([[47, 15, .5], [41, 15, .5]], BRASS); C.ell(37, 15, 5.2, 4.4, mat('#a5e88a', 0, undefined, true)); C.ell(37, 15, 2.6, 2, mat('#f2ffe0', 0, undefined, true)); C.poly([[42, 11.5], [43.4, 11.5], [43.4, 18.5], [42, 18.5]], trim); C.poly([[30.8, 12.5], [32, 12.5], [32, 17.5], [30.8, 17.5]], trim); break
    case 'Broadsword':
      grip(-12, 3); C.ell(-14.5, 0, 3.4, 3.4, trim); C.poly([[5, -7], [60, -5.6], [75, 0], [60, 5.6], [5, 7]], STEEL, { bevel: 4.6 }); C.poly([[8, -1.8], [46, -1.2], [46, 1.2], [8, 1.8]], DARK, { bevel: .5, flush: true, dv: -.06 }); C.tube([[8, 6, .6], [60, 4.8, .5]], EDGE, { flush: true, dv: .1 })
      C.poly([[1, -14], [6, -13], [7, 0], [6, 13], [1, 14], [2.4, 0]], trim, { bevel: 1.6 }); gem(4.4, 0, 2.2); for (let x = 14; x < 40; x += 8) C.ell(x, 0, 1, 1, trim); break
    case 'Storm Staff': case 'Frost Staff': case 'Ember Staff': {
      const e = STAFF[base]!, lit = mat(e, 0, undefined, true); C.tube([[-58, 0, 2], [58, 0, 2]], WOOD); grip(-14, 14)
      both(s => { for (const x of [22, 40]) C.tube([[s * x, 0, 2.8], [s * (x + 2), 0, 2.8]], trim); C.tube([[s * 26, -1.4, .7], [s * 30, 1.4, .7], [s * 34, -1.4, .7], [s * 38, 1.4, .7]], lit, { flush: true }); C.poly([[s * 52, -3.4], [s * 58, -6.6], [s * 60, 0], [s * 58, 6.6], [s * 52, 3.4]], trim, { bevel: 1.6 }); C.ell(s * 64, 0, 5.4, 5, lit); C.ell(s * 64, 0, 2.6, 2.4, CORE) }); break }
    case 'Letting Knife':
      grip(-9, 3); gem(-11, 0, 1.8); C.poly([[5, -3.4], [18, -4.6], [32, -4], [46, 3], [30, 2.6], [16, 2], [5, 3]], STEEL, { bevel: 2.6 }); C.tube([[8, 1.8, .6], [28, 1.6, .5], [43, 2, .4]], EDGE, { flush: true }); C.tube([[9, -1.6, .8], [30, -1.6, .6]], mat('#c42b48', .8), { flush: true }); C.tube([[30, 0, 1.4], [38, 1.6, .8]], mat('#d8304f', 1), { flush: true }); C.tube([[3, -6, 1.3], [5, 0, 1.6], [2, 6, 1.3]], trim); C.ell(46, 4, 1.2, 1.6, mat('#d8304f', 1)); break
    case 'Brass Censer':
      for (const y of [-1, 1]) for (let i = 0; i < 9; i++) C.ell(i * 2.8 - 2, y * i * .75, 1.3, .8, i % 2 ? BRASS : GOLD); C.ell(38, 0, 12, 12, BRASS); C.poly([[36.6, -12], [39.4, -12], [39.4, 12], [36.6, 12]], trim); for (const y of [-7, 0, 7]) { C.ell(32, y, 2, 1.6, FLAME); C.ell(44, y * .8, 2, 1.6, FLAME) } for (const y of [-7, 0, 7]) C.ell(32, y, .9, .7, CORE); C.poly([[23, -4], [27, -7], [27, 7], [23, 4]], GOLD); C.ell(51, 0, 2.2, 2.2, trim); break
    default: // Knotted Wraps: a pair of bound fists
      both(s => { C.tube([[-20, s * 11, 6], [-4, s * 11, 7]], LINEN); C.ell(8, s * 11, 11, 9, LINEN); for (let i = 0; i < 7; i++) C.tube([[-19 + i * 4.4, s * 11 - 6.4, .6], [-15 + i * 4.4, s * 11 + 6.4, .6]], LEATHER, { flush: true, dv: .1 }); for (let i = 0; i < 4; i++) C.ell(16, s * 11 - 5.6 + i * 3.7, 2.8, 2, LINEN); C.tube([[2, s * 11 - 8, 1.3], [2, s * 11 + 8, 1.3]], trim); C.tube([[-20, s * 11 + 3, 1.2], [-24, s * 11 + 8, .8]], LINEN) })
  }
  void f
}

// ---- helms, centred on the head. The head is about 26 tall.
function helm(C: Clay, base: string, rar: Rarity, main: string, open = false, f = 0) {
  const trim = trimOf(rar), cloth = weave(main)
  if (base === 'Slit Helm') {
    for (let i = 0; i < 9; i++) C.tube([[-1 + i * .4, -13 + i * .2, 2.6], [-6 - i * .9, -19 + i * 1.4, 2.4], [-11 - i * .7, -15 + i * 3.4, 1.2]], fur(main))
    C.poly([[-11, 6], [-13, 14], [0, 18], [14, 14], [12, 6]], DARK, { curve: .7 }); C.poly([[-12, -4], [-10, -11], [-3, -15.5], [4, -15.5], [10, -11], [12.5, -4], [12, 8], [6, 14], [1, 14], [-10, 10]], STEEL, { curve: .85, bevel: 2 })
    C.poly([[-4, -2.6], [12.4, -2.6], [12, 9], [6, 14.6], [3, 14.6], [-3, 8]], STEEL, { curve: .5, ridge: .22, bevel: 1.6, dv: .04 }); C.poly([[-3.4, -1.8], [12, -1.8], [12, .8], [-3.4, .8]], INKY, { bevel: 0, dv: -.2 }); C.poly([[3.6, -14], [5.6, -14], [6, 13], [4.2, 13]], trim, { bevel: 1 }); C.poly([[-12.2, -5.4], [12.6, -5.4], [12.6, -3], [-12.4, -3]], trim, { bevel: 1, curve: .7 })
    for (const y of [4, 6.5, 9]) both(s => C.tube([[4.9 + s * 3.4, y, .6], [4.9 + s * 4.8, y - .3, .6]], INKY, { dv: -.2 })); C.ell(-7, 0, 1.6, 1.6, trim); C.ell(-11, 7, 1, 1, GOLD)
  } else if (base === 'Ring Coif') {
    if (open) C.ell(1.4, 1, 8.6, 10, INKY, { dv: -.1 })
    const ring: [number, number][] = [], out: [number, number][] = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * PI * 2 - PI / 2; ring.push([2 + Math.cos(a) * 8, .6 + Math.sin(a) * 9.6]); out.push([Math.cos(a) * 12.6, Math.sin(a) * 14 + (Math.sin(a) > .3 ? 5 : 0)]) }
    C.poly([...out, ...ring.reverse()], MAIL, { curve: .55, bevel: 3 }); C.poly([[-12.6, -6.4], [-11.4, -9], [0, -11], [11.6, -9], [12.6, -6.4], [0, -8]], LEATHER, { curve: .7 }); C.poly([[-12.4, -6.6], [0, -8.4], [12.4, -6.6], [12.4, -5.4], [0, -7], [-12.4, -5.4]], trim, { curve: .5 }); C.poly([[2, -12], [5, -8.6], [2, -4.6], [-1, -8.6]], trim); C.ell(2, -8.4, 1.2, 1.5, mat(rar ? RARITY_COLOUR[rar] : '#6fb7b0', 1))
  } else {
    if (open) { C.ell(1.6, 1, 9, 11, INKY, { dv: -.2 }); both(s => C.ell(2 + s * 3.4, 0, 1.2, 1, mat('#ffd978', 0, undefined, true))) }
    const inn: [number, number][] = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * PI * 2 - PI / 2; inn.push([2 + Math.cos(a) * 8.6, .8 + Math.sin(a) * 10.6]) }
    C.poly([[2, -13.6], [-3, -20], [-9, -23], [-9, -15], [-13, -6], [-14, 6], [-12, 15], [0, 19], [13, 15], [13, 4], [11, -7], [2, -13.6], ...inn.reverse()], cloth, { curve: .6, bevel: 3, fold: [7, .16] })
    for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; C.ell(2 + Math.cos(a) * 9.2, .8 + Math.sin(a) * 11.2, .9, .9, trim) } C.tube([[-9, -21, 1.6], [-9, -25, 1.5]], BONE); flame(C, -9, -27, .8, f); C.poly([[-3, 15], [3, 15], [4, 20], [0, 22], [-4, 20]], trim)
  }
}

// ---- body armour. Origin at the base of the throat, W is half the shoulder width.
function plate(C: Clay, W: number, main: string, trim: Mat, steel = STEEL) {
  C.poly([[-W * .72, 34], [W * .72, 34], [W * .92, 54], [W * .3, 50], [0, 56], [-W * .3, 50], [-W * .92, 54]], MAIL, { curve: .7 })
  both(s => { for (const k of [2, 1, 0]) C.poly([[s * 2, 36 + k * 6], [s * W * .8, 35 + k * 6], [s * (W * .88 + k), 44 + k * 6], [s * 5, 46 + k * 6]], steel, { bevel: 2, curve: .3 }) ; C.tube([[s * W * .94, 56, .8], [s * 6, 58.4, .8]], trim) })
  for (const k of [3, 2, 1]) C.poly([[-W * .66, 20 + k * 4.6], [W * .66, 20 + k * 4.6], [W * .7, 27 + k * 4.6], [0, 29 + k * 4.6], [-W * .7, 27 + k * 4.6]], steel, { curve: .8, bevel: 1.4 })
  C.poly([[-W * .5, -1], [-W * .86, 5], [-W * .88, 16], [-W * .66, 26], [0, 31], [W * .66, 26], [W * .88, 16], [W * .86, 5], [W * .5, -1], [0, 4]], steel, { curve: .8, ridge: .16, bevel: 2.4 })
  C.tube([[-W * .5, 0, 1.1], [0, 4.6, 1.1], [W * .5, 0, 1.1]], trim); C.tube([[-W * .62, 25, .8], [0, 29.6, .8], [W * .62, 25, .8]], trim); both(s => { C.tube([[s * 3, 8, .6], [s * W * .5, 12, .6], [s * W * .56, 20, .6]], DARK, { flush: true, dv: -.12 }); C.ell(s * W * .72, 8, 1, 1, GOLD) })
  C.poly([[0, 9], [4.4, 14], [0, 21], [-4.4, 14]], trim); C.ell(0, 14.6, 2, 2.6, mat(main, .8))
  C.poly([[-5, 40], [5, 40], [6.4, 74], [0, 80], [-6.4, 74]], weave(main), { fold: [5, .2], curve: .3 }); C.poly([[-4, 72], [4, 72], [0, 78]], trim); C.poly([[-W * .74, 37], [W * .74, 37], [W * .76, 41], [-W * .76, 41]], LEATHER, { curve: .7 }); C.poly([[-4, 36], [4, 36], [4, 42], [-4, 42]], trim)
}
const pauldrons = (C: Clay, W: number, trim: Mat, steel = STEEL) => both(s => { for (const k of [2, 1]) C.poly([[s * (W - 7), 8 + k * 5], [s * (W + 6), 6 + k * 5], [s * (W + 6.5), 13 + k * 5], [s * (W - 3), 15 + k * 5]], steel, { bevel: 1.6, curve: .5 }); C.ell(s * W, 6, 10, 9, steel); C.tube([[s * (W - 9), 9, 1], [s * W, 14, 1.1], [s * (W + 9), 9, 1]], trim); C.ell(s * W, 5, 2, 2, trim); C.tube([[s * (W - 6), -1, 1.4], [s * (W - 2), -5, 1.4], [s * (W + 3), -4, 1]], steel) })
function mail(C: Clay, W: number, main: string, trim: Mat) {
  C.poly([[-W * .5, 0], [-W * .98, 5], [-W * .84, 20], [-W * .72, 36], [-W * .98, 66], [-W * .4, 69], [0, 60], [W * .4, 69], [W * .98, 66], [W * .72, 36], [W * .84, 20], [W * .98, 5], [W * .5, 0], [0, 4]], MAIL, { curve: .75, bevel: 2 }); C.tube([[-W * .98, 66, .9], [-W * .4, 69, .9], [0, 60, .9], [W * .4, 69, .9], [W * .98, 66, .9]], trim)
  C.poly([[-W * .4, 1], [0, 5], [W * .4, 1], [W * .36, 34], [6.5, 58], [0, 60], [-6.5, 58], [-W * .36, 34]], weave(main), { curve: .5, fold: [6, .12] }); both(s => C.tube([[s * W * .4, 2, .8], [s * W * .36, 34, .8], [s * 6.6, 58, .8]], trim)); C.poly([[0, 10], [5, 16], [0, 26], [-5, 16]], trim); C.poly([[0, 13], [2.6, 16.4], [0, 22], [-2.6, 16.4]], weave(main), { dv: -.12 })
  C.tube([[-W * .8, 6, 2], [W * .7, 33, 2]], LEATHER, { flat: .6 }); C.poly([[-W * .76, 33], [W * .76, 33], [W * .78, 38.5], [-W * .78, 38.5]], LEATHER, { curve: .7 }); C.poly([[-3.6, 32], [3.6, 32], [3.6, 39.6], [-3.6, 39.6]], trim); C.poly([[-1.6, 34], [1.6, 34], [1.6, 37.6], [-1.6, 37.6]], INKY); C.poly([[W * .4, 38], [W * .4 + 8, 38], [W * .4 + 7, 48], [W * .4 + 1, 48]], LEATHER, { soft: true, bevel: 3 }); C.ell(W * .4 + 4, 43, 1, 1, trim)
}
const spaulder = (C: Clay, W: number, trim: Mat) => both(s => { for (const k of [1, 0]) C.poly([[s * (W - 8), 1 + k * 6], [s * W, -2 + k * 6], [s * (W + 8), 5 + k * 6], [s * (W + 7), 13 + k * 6], [s * (W - 5), 11 + k * 6]], LEATHER, { bevel: 3, curve: .4, soft: true }); for (let i = 0; i < 3; i++) C.ell(s * (W - 3 + i * 4), 9 + Math.abs(i - 1), .9, .9, trim) })
function coat(C: Clay, W: number, trim: Mat, sway = 0) {
  const c = weave('#6e4a34'), l = weave('#8b6244')
  both(s => C.poly([[s * 3, 2], [s * W * .92, 4], [s * W * .74, 34], [s * (W * 1.16 + sway), 104], [s * (W * .5 + sway), 109], [s * 6, 60]], c, { curve: .4, fold: [5, .26], bevel: 2 }))
  both(s => { C.tube([[s * 4, 8, 1], [s * 5, 56, 1], [s * (W * .5 + sway), 108, 1.1]], trim); for (let i = 0; i < 5; i++) C.ell(s * 7.5, 14 + i * 8, 1.4, 1.4, GOLD); C.poly([[s * 8, 44], [s * W * .74, 42], [s * W * .78, 47], [s * 8.4, 49]], l) ; C.poly([[s * 1, 2], [s * 9, -5], [s * W * .7, 2], [s * 10, 18], [s * 4, 13]], l, { bevel: 2.4 }); C.tube([[s * W * .7, 2, .7], [s * 10, 18, .7]], trim) })
  C.poly([[-W * .72, 34], [W * .72, 34], [W * .74, 38.5], [-W * .74, 38.5]], LEATHER, { curve: .7 }); C.poly([[-3, 33], [3, 33], [3, 39.6], [-3, 39.6]], trim); C.tube([[W * .5, 38, .6], [W * .5, 43, .6]], BRASS); C.poly([[W * .5 - 4, 44], [W * .5 + 4, 44], [W * .5 + 4, 53], [W * .5 - 4, 53]], mat('#ffcf6a', 0, undefined, true), { bevel: 3 }); for (const y of [43.4, 53]) C.tube([[W * .5 - 4, y, 1], [W * .5 + 4, y, 1]], BRASS); C.tube([[W * .5, 44, .6], [W * .5, 53, .6]], BRASS)
}

// ---- charms, about 40 across
function charm(C: Clay, base: string, rar: Rarity, f = 0) {
  const trim = trimOf(rar); C.tube([[-12, -26, 1], [-7, -16, 1], [0, -12, 1], [7, -16, 1], [12, -26, 1]], LEATHER)
  if (base === 'Bent Penny') { C.ell(0, 3, 15, 14, GOLD, {}, .3); C.ell(0, 3, 12, 11, BRASS, { flat: .5 }, .3); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; C.ell(Math.cos(a) * 13.2, 3 + Math.sin(a) * 12.2, .9, .9, trim) } C.tube([[-4, 8, 1.2], [-4, 0, 1.2], [0, -4, 1.2], [4, 0, 1.2], [4, 8, 1.2]], GOLD); C.ell(0, 2, 2, 3, EDGE); C.tube([[-15, 9, 1], [-3, 4, .7], [14, -4, 1]], INKY, { flush: true, dv: .12 }) }
  else if (base === 'Wick Stub') { C.ell(0, 15, 14, 5, BRASS); C.ell(0, 13.6, 11.5, 3.6, DARK); C.poly([[-8, -4], [8, -4], [9, 14], [-9, 14]], BONE, { curve: .85 }); C.tube([[-6, -3, 2], [-6, 6, 1.7]], BONE); C.tube([[5, -3, 2], [5, 2, 1.7]], BONE); C.ell(0, -4, 8, 2.4, BONE, { dv: .1 }); C.tube([[0, -5, .7], [0, -8, .7]], INKY); flame(C, 0, -10, 1.3, f); C.ell(15, 14, 3.4, 3.4, trim); C.ell(15, 14, 1.5, 1.5, INKY) }
  else { C.poly([[-8, -9], [8, -9], [9, -1], [5, 10], [-2, 21], [-5, 20], [-5, 8], [-9, 0]], BONE, { soft: true, bevel: 7 }); C.tube([[-4, -2, .6], [-3, 10, .5]], LEATHER, { flush: true, dv: .1 }); C.poly([[-9, -11], [9, -11], [9, -5], [-9, -5]], trim, { curve: .7 }); C.ell(0, -13, 3, 3, trim); C.ell(0, -13, 1.2, 1.2, INKY); both(s => { C.tube([[s * 13, -14, .6], [s * 14, -8, .6]], LEATHER); C.ell(s * 14, -5, 2.4, 3, mat(s > 0 ? '#c8474a' : '#4f8a86', .8)) }) }
}
function gloves(C: Clay, base: string, rar: Rarity) {
  const trim = trimOf(rar), steel = base === 'Anvil Mitts', m = steel ? STEEL : base === 'Grip Wraps' ? LEATHER : weave('#8a4660')
  both(s => C.sub(s * 13, 2, 1, s * .16, () => {
    C.poly([[-8, 6], [8, 6], [11, 25], [-11, 25]], m, { curve: .75, bevel: 2 }); C.poly([[-11, 22], [11, 22], [11.4, 26], [-11.4, 26]], trim, { curve: .7 }); C.tube([[-s * 7, 4, 3.4], [-s * 11, -4, 2.8], [-s * 9, -9, 2.4]], m)
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 4; C.tube([[x, -4, 2.3], [x * 1.05, -13 - (i % 3 ? 3 : 0), 2.2], [x * 1.05, -18 - (i % 3 ? 3 : 0), 1.9]], m); if (steel) for (const y of [-9, -14]) C.tube([[x - 1.6, y, .6], [x + 1.6, y, .6]], DARK, { flush: true, dv: -.1 }) } C.poly([[-8.5, -6], [8.5, -6], [8, 8], [-8, 8]], m, { curve: .6, bevel: 3 })
    if (steel) { C.poly([[-8, -7], [8, -7], [8.6, -2], [-8.6, -2]], STEEL, { bevel: 2 }); for (let i = 0; i < 4; i++) C.ell((i - 1.5) * 4, -4.6, 1.5, 1.5, trim); C.poly([[0, 0], [5, 4], [0, 9], [-5, 4]], trim) }
    else if (base === 'Grip Wraps') { for (let i = 0; i < 5; i++) C.tube([[-9, 6 + i * 3.6, 1], [9, 4 + i * 3.6, 1]], LINEN); C.poly([[-6, -4], [6, -4], [5, 3], [-5, 3]], MAIL); C.ell(0, 0, 1.6, 1.6, trim) }
    else { C.tube([[0, -3, .6], [0, 7, .6]], trim); C.tube([[-4, -3, .5], [-4, 4, .5]], trim); C.tube([[4, -3, .5], [4, 4, .5]], trim); for (const y of [12, 17]) C.ell(0, y, 1.3, 1.3, GOLD); C.poly([[-2.4, 7], [0, 4.6], [2.4, 7], [0, 9.6]], trim) }
  }))
}

// ---- off-hand. Shield and book are centred; the lantern hangs from its ring; the dirk is held like a weapon.
function offhand(C: Clay, base: string, rar: Rarity, f = 0) {
  const trim = trimOf(rar)
  if (base === 'Door Shield') {
    const m = mat('#6b4631', .1, (x, y) => (noise(x / 1.8, y / 12, 7) - .5) * .3 + (x % 6 === 0 ? -.2 : 0))
    C.poly([[-16, -34], [0, -39], [16, -34], [16, 24], [0, 40], [-16, 24]], rar ? trim : DARK, { bevel: 3 }); C.poly([[-13, -31], [0, -35.6], [13, -31], [13, 22], [0, 36], [-13, 22]], m, { curve: .5, bevel: 1.6 })
    for (const y of [-24, 0, 18]) { C.poly([[-14, y - 2], [14, y - 2], [14, y + 2], [-14, y + 2]], BRASS, { curve: .5 }); for (const x of [-11, 11]) C.ell(x, y, 1.2, 1.2, GOLD) } C.ell(0, -11, 7, 7, trim); C.ell(0, -11, 4.4, 4.4, DARK); C.ell(0, -11, 2.2, 2.2, mat('#7fe3d2', 0, undefined, true)); C.tube([[9, 5, .8], [9, 10, .8]], INKY, { dv: -.2 }); C.ell(9, 6, 1.6, 1.6, GOLD)
  } else if (base === 'Tally Book') {
    C.poly([[-13, -16], [13, -16], [13, 18], [-13, 18]], mat('#5c2a3c', .3, worn(21)), { bevel: 2 }); C.poly([[-10, 15], [14, 15], [14, 19], [-10, 19]], LINEN, { bevel: 1 }); for (const y of [16.4, 18]) C.tube([[-9, y, .4], [13, y, .4]], LEATHER, { flush: true }); C.poly([[-13, -16], [-8, -16], [-8, 19], [-13, 19]], mat('#40202f', .3), { curve: .7 })
    for (const y of [-10, 10]) C.tube([[-13, y, 1], [-8, y, 1]], trim); for (const [x, y] of [[11, -14], [11, 16]] as const) C.poly([[x - 4, y - 2], [x + 2, y - 2], [x + 2, y + 2], [x - 4, y + 2]], trim); C.ell(2, -2, 6.4, 6.4, trim); C.ell(2, -2, 4.6, 4.6, DARK); for (let i = 0; i < 4; i++) C.tube([[-.6 + i * 1.7, -4.6, .5], [-.6 + i * 1.7, .6, .5]], EDGE); C.tube([[-1.6, 0, .5], [5.8, -4, .5]], mat('#e2607f'), {}); C.poly([[5, 18], [8, 18], [8, 27], [6.5, 25], [5, 27]], mat('#c8474a')); C.poly([[12, -2], [16, -2], [16, 4], [12, 4]], trim)
  } else if (base === 'Hand Lantern') {
    C.tube([[-6, 8, .9], [-5, 1, .9], [0, -2, .9], [5, 1, .9], [6, 8, .9]], BRASS); C.poly([[-3, 4], [3, 4], [9, 11], [-9, 11]], trim, { curve: .6 }); C.poly([[-8, 11], [8, 11], [8, 28], [-8, 28]], mat('#ffcf6a', 0, undefined, true), { bevel: 5 }); flame(C, 0, 25, 1.1, f); for (const x of [-8, 0, 8]) C.tube([[x, 11, .8], [x, 28, .8]], BRASS); C.tube([[-8, 19.5, .6], [8, 19.5, .6]], BRASS); C.poly([[-10, 27.5], [10, 27.5], [8.5, 32], [-8.5, 32]], trim, { curve: .6 }); C.ell(0, 33, 3, 1.6, BRASS)
  } else {
    C.tube([[-9, 0, 1.9], [3, 0, 1.9]], HIDE); C.ell(-11, 0, 2.4, 2.4, trim); C.poly([[5, -2.8], [26, -2], [38, 0], [26, 2], [5, 2.8]], STEEL, { bevel: 2.6 }); C.tube([[7, 0, .6], [28, 0, .5]], DARK, { flush: true, dv: -.1 }); C.tube([[12, -9, 1], [6, -8, 1.5], [3.6, 0, 2], [6, 8, 1.5], [12, 9, 1]], trim); C.ell(4, 0, 2.6, 2.6, GOLD)
  }
}
function boots(C: Clay, base: string, rar: Rarity) {
  const trim = trimOf(rar), steel = base === 'Gate Sabatons', m = steel ? STEEL : base === 'Drover Boots' ? mat('#6b442c', .35, worn(6, .16)) : weave('#4f6b74')
  for (const [ox, oy] of [[-10, -4], [8, 3]] as const) C.sub(ox, oy, 1, 0, () => {
    C.poly([[-8, -22], [6, -22], [6, 6], [-7, 8]], m, { curve: .75, bevel: 2 }); C.poly([[-8, 2], [5, 0], [13, 9], [18, 13], [18, 18], [-8, 18]], m, { soft: true, bevel: 5 }); C.poly([[-8, 16.6], [18, 16.6], [18, 20], [2, 20], [1, 18.6], [-3, 18.6], [-3, 20.6], [-8, 20.6]], INKY)
    if (steel) { C.poly([[-9.4, -25], [7.4, -25], [6.4, -18], [-8.4, -18]], STEEL, { curve: .7 }); C.tube([[-9, -25, 1], [7, -25, 1]], trim); for (const [x, y, u, v] of [[3, 5, 6, 14], [8, 8, 10, 15], [12, 11, 14, 16]] as const) C.tube([[x, y, .8], [u, v, .8]], DARK, { flush: true, dv: -.12 }); C.poly([[-1, -14], [3, -8], [-1, -2], [-4, -8]], trim) }
    else if (base === 'Drover Boots') { C.poly([[-9.4, -25], [7.4, -25], [7, -17], [-9, -17]], MAIL, { curve: .7 }); for (const y of [-12, -5, 2]) { C.tube([[-7.6, y, 1.1], [5.8, y - .6, 1.1]], LEATHER); C.ell(1, y - .4, 1.7, 1.7, trim) } }
    else { C.poly([[-10, -24], [8, -26], [7, -17], [-9, -16]], weave('#78949a'), { fold: [5, .3], curve: .6 }); C.tube([[-7.4, -9, .8], [5.6, -4, .8]], trim); C.tube([[-7.4, -4, .8], [5.6, -9, .8]], trim); C.tube([[-7, 2, 1.1], [5, 0, 1.1]], trim); C.ell(9, 10, 1.4, 1.4, trim) }
  })
}
function ring(C: Clay, base: string, rar: Rarity) {
  const band = base === 'Tin Promise' ? STEEL : base === 'Coal Band' ? DARK : GOLD, trim = trimOf(rar, band), out: [number, number][] = [], inn: [number, number][] = []
  for (let i = 0; i <= 28; i++) { const a = i / 28 * PI * 2; out.push([Math.cos(a) * 17, 6 + Math.sin(a) * 16]); inn.push([Math.cos(a) * 11.5, 6 + Math.sin(a) * 10.5]) } C.poly([...out, ...inn.reverse()], trim, { bevel: 2.8 })
  if (base === 'Tin Promise') { C.poly([[-6, -14], [0, -10], [6, -14], [9, -9], [0, -1], [-9, -9]], EDGE, { soft: true, bevel: 3 }); C.tube([[0, -9, .6], [2, -6, .6], [0, -3, .6]], INKY, { flush: true }) }
  else if (base === 'Coal Band') { C.poly([[-8, -8], [-5, -16], [5, -17], [9, -9], [5, -3], [-5, -3]], mat('#3a2f3a', .6), { bevel: 3 }); for (const [x, y, u, v] of [[-4, -12, 0, -8], [0, -8, 5, -12], [0, -8, 1, -4]] as const) C.tube([[x, y, .9], [u, v, .9]], FLAME); C.ell(0, -8.4, 1.4, 1.4, CORE) }
  else if (base === 'Cut Signet') { C.poly([[-10, -14], [10, -14], [11, -5], [6, 0], [-6, 0], [-11, -5]], trim, { bevel: 2.4 }); C.poly([[-7, -12], [7, -12], [7, -6], [0, -2], [-7, -6]], mat('#a8323e', .9), { bevel: 1.6 }); C.tube([[-5, -4, .7], [6, -11, .7]], EDGE) }
  else { for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; C.ell(Math.cos(a) * 4, -9 + Math.sin(a) * 4, 3.8, 3.8, mat('#6fbf6a', .8)) } C.ell(0, -9, 1.8, 1.8, GOLD) }
}

// ---- the people
interface Who { skin: string; main: string; legs: string; boots: string; W: number; iris: string; robe?: boolean }
const WHO: Record<ClassId, Who> = {
  bulwark: { skin: '#c68e6c', main: '#4a83ad', legs: '#465064', boots: '#38424f', W: 24, iris: '#6f94b0' }, duellist: { skin: '#cf9672', main: '#a8323e', legs: '#3b3651', boots: '#33283a', W: 19, iris: '#6b4a8c' },
  ravager: { skin: '#94634a', main: '#6d4230', legs: '#574433', boots: '#3a2a20', W: 25, iris: '#4f8a86' }, coinwright: { skin: '#e2b592', main: '#2f7560', legs: '#483a52', boots: '#30263a', W: 19, iris: '#c9962e' },
  hedgewitch: { skin: '#bd8e72', main: '#5f4c8b', legs: '#3b3050', boots: '#2f2740', W: 18.5, iris: '#6fae4c', robe: true }, haemancer: { skin: '#dfc9c6', main: '#2f2740', legs: '#3b3046', boots: '#221c2e', W: 19, iris: '#d8304f' },
  wickpriest: { skin: '#84563f', main: '#dccdaa', legs: '#6b4636', boots: '#4b3226', W: 20, iris: '#d8a43f', robe: true }, stillhand: { skin: '#a97150', main: '#cc7030', legs: '#584659', boots: '#d8c6a4', W: 21, iris: '#5b3a2c' },
}
const PW = 164, PH = 200, CX = 78, NECK = 66, GROUND = 190
export const PORTRAIT = { w: PW, h: PH }

function face(C: Clay, w: Who, brow: Mat, f: number) {
  const s = mat(w.skin, .12), lip = mat(w.skin, 0)
  C.ell(-9.6, 1.5, 2.4, 3.6, s); C.poly([[-9.5, -8], [-4, -12.6], [5, -12.6], [10, -7], [10.6, 1], [8.6, 8], [4.6, 12.6], [.6, 12.6], [-6, 8], [-9.6, 2]], s, { soft: true, curve: .5, bevel: 4, dv: .1 })
  C.poly([[-6, 3], [-1, 6], [-2, 10], [-6, 7]], s, { flush: true, dv: -.02, bevel: 0 })
  for (const x of [-2.4, 6.4]) { C.poly([[x - 3, -2.6], [x + 2.6, -2.6], [x + 2.6, 1.2], [x - 3, 1.2]], s, { flush: true, dv: -.06, bevel: 1.4 }); if (f === 3) C.tube([[x - 2, .2, .5], [x + 2, .2, .5]], INKY, { flush: true }); else { C.poly([[x - 2.6, -1], [x + 2.2, -1], [x + 2.2, 1.4], [x - 2.6, 1.4]], mat('#efe6da'), { flush: true, bevel: 0, dv: .1 }); C.poly([[x - .8, -1.4], [x + 1.4, -1.4], [x + 1.4, 1.6], [x - .8, 1.6]], mat(w.iris, .4), { flush: true, bevel: 0 }); C.poly([[x, -1], [x + 1, -1], [x + 1, .8], [x, .8]], INKY, { flush: true, bevel: 0, dv: -.4 }); C.tube([[x - 2.8, -1.6, .6], [x + 2.4, -1.8, .6]], INKY, { flush: true }) } C.tube([[x - 3.2, -3.8, .8], [x + 2.6, -4.8 + (x > 0 ? 1 : 0), .7]], brow, { flush: true, dv: -.1 }) }
  C.tube([[2.8, -2, 1.1], [3.8, 3, 1.5]], s, { flush: true, dv: .18 }); C.tube([[2, 4.7, .5], [4.6, 4.7, .5]], lip, { flush: true, dv: -.3 }); C.tube([[.6, 8, .5], [5.6, 7.8, .5]], lip, { flush: true, dv: -.36 }); C.tube([[1.6, 9.4, .5], [4.6, 9.4, .5]], lip, { flush: true, dv: .1 })
}

function draw(C: Clay, l: Look, f: number) {
  const g = l.gear, off = g.off, w = WHO[l.cls], W = w.W, cls = l.cls, b = [0, 0, 1, 1][f]!, sway = [0, 1, 1.4, .5][f]!, main = weave(w.main), skin = mat(w.skin, .12), Y = NECK + b
  const armour = g.body ? BASES.find(q => q.name === g.body!.base)!.weight! : cls === 'bulwark' ? 'plate' : null, trim = trimOf(g.body?.rarity ?? 0), bareHead = !g.helm
  const HY = 47 + b, head = (fn: () => void) => { C.at(CX + 1, HY); fn() }, torso = (fn: () => void) => { C.at(CX, Y); fn() }
  // behind the body
  torso(() => {
    if (cls === 'duellist') for (const i of [0, 1]) C.poly([[-6, 0], [-20, 6 + i * 5], [-38 - sway * 2, 20 + i * 12], [-50 - sway * 3, 44 + i * 15], [-42 - sway * 2, 46 + i * 14], [-26, 26 + i * 8], [-10, 12]], weave(i ? '#e2ad4e' : '#b9822f'), { soft: true, bevel: 5, fold: [4, .2] })
    if (cls === 'haemancer') { C.poly([[-W, 4], [W, 4], [W + 13 + sway, 116], [W - 4, 122], [0, 112], [-W + 2, 122], [-W - 15 - sway, 114]], weave('#571a30'), { fold: [11, .4], curve: .4 }); for (const [x, y, r] of [[-41, 6, 4], [-46, 34, 3], [-36, 62, 3.6], [38, -14, 3], [-28, -20, 2.4]] as const) { const d = Math.sin(f * 1.6 + x) * 2; C.ell(x, y + d, r, r * 1.15, mat('#cf2646', 1)); C.ell(x - r * .3, y + d - r * .4, r * .3, r * .3, mat('#ffb3bf', 0, undefined, true)) } }
    if (cls === 'wickpriest' || cls === 'bulwark') C.poly([[-W + 3, 2], [W - 3, 2], [W + 8 + sway, 112], [0, 118], [-W - 8 - sway, 112]], weave(cls === 'bulwark' ? '#35618a' : '#7d3443'), { fold: [10, .34], curve: .4 })
    if (cls === 'stillhand') C.tube([[-4, -20, 2.4], [-20 - sway, -14, 2], [-32 - sway * 3, 2, 1.4]], weave('#8d3f4d'))
  })
  if (bareHead && !['bulwark', 'stillhand', 'ravager', 'wickpriest', 'duellist'].includes(cls)) head(() => { const [col, len] = ({ coinwright: ['#d6cbe2', 34], hedgewitch: ['#b9b29c', 40], haemancer: ['#e4dbe6', 24] } as Record<string, [string, number]>)[cls]!; for (let i = -5; i <= 5; i++) C.tube([[i * 2, -4, 4], [i * 2.7, 10, 3.8], [i * 3 - sway * .5, len - Math.abs(i) * 1.6, 1.4]], hairOf(col), { dv: -.06 }) })
  // legs
  C.at(CX, NECK); const plated = armour === 'plate', lm = plated ? STEEL : weave(w.legs), baggy = cls === 'stillhand' || cls === 'ravager' ? 1.6 : 0, barefoot = cls === 'stillhand' && !plated
  both(s => {
    C.tube([[s * 8, 44, W * .4], [s * 11, 64, 8 + baggy], [s * 11.5, 84, 6 + baggy], [s * 13, 98, 6.2], [s * 13.5, 113, 4]], lm); const gb = g.boots?.base, bm = gb === 'Gate Sabatons' ? STEEL : gb === 'Drover Boots' ? mat('#6b442c', .35, worn(6)) : gb ? weave('#4f6b74') : null, bare = barefoot && !gb, bt = bm ?? (plated ? STEEL : barefoot ? skin : mat(w.boots, .3, worn(6))), kt = trimOf(g.boots?.rarity ?? 0)
    C.tube([[s * 12.6, plated ? 92 : 94, 6.8], [s * 13.6, 114, 5]], bare ? LINEN : bt); C.poly([[s * 8, 112], [s * 18, 112], [s * 25, 119], [s * 26, 123], [s * 8, 123]], bt, { soft: true, bevel: 4 }); if (!bare) C.poly([[s * 8.6, 121.6], [s * 25.6, 121.6], [s * 25.6, 124], [s * 8.6, 124]], INKY)
    if (gb) {
      C.tube([[s * 12.6 - 7, 93, gb === 'Gate Sabatons' ? 1.4 : 2.4], [s * 12.6 + 7, 93, gb === 'Gate Sabatons' ? 1.4 : 2.4]], gb === 'Drover Boots' ? MAIL : gb === 'Soft Soles' ? weave('#78949a') : kt); if (gb === 'Gate Sabatons') { C.ell(s * 11.6, 87, 6.6, 6, STEEL); C.ell(s * 11.6, 87, 2, 2, kt); for (const y of [113, 117]) C.tube([[s * 10, y, .8], [s * 20, y + 2, .8]], DARK) }
      for (const y of [101, 108]) { C.tube([[s * 13 - 6, y, .8], [s * 13 + 6, y, .8]], gb === 'Drover Boots' ? LEATHER : kt); C.ell(s * 13, y, 1.3, 1.3, kt) }
    } else if (bare) for (let i = 0; i < 5; i++) C.tube([[s * 13 - 6, 95 + i * 4, .6], [s * 13 + 6, 97 + i * 4, .6]], LEATHER, { flush: true, dv: .12 })
    else if (plated) { C.ell(s * 11.6, 86, 7, 6.4, STEEL); C.poly([[s * 11.6, 81], [s * 11.6 + 3, 86], [s * 11.6, 91], [s * 11.6 - 3, 86]], trim); for (const y of [113, 117]) C.tube([[s * 10, y, .8], [s * 20, y + 2, .8]], DARK); C.tube([[s * 13, 94, .7], [s * 13.8, 111, .7]], EDGE, { flush: true }) }
    else { C.tube([[s * 12.6 - 7, 94, 1.8], [s * 12.6 + 7, 94, 1.8]], mat(w.boots, .3), { dv: .12 }); for (const y of [101, 107]) { C.tube([[s * 13 - 6, y, .8], [s * 13 + 6, y, .8]], LEATHER, { dv: .06 }); C.ell(s * 13, y, 1.2, 1.2, BRASS) } }
  })
  // clothes beneath
  torso(() => {
    if (w.robe) C.poly([[-W * .68, 32], [W * .68, 32], [W * 1.12 + sway, 108], [W * .5, 113], [0, 109], [-W * .5, 113], [-W * 1.12 + sway, 108]], main, { fold: [12, .34], curve: .55, bevel: 2 })
    const chest: [number, number][] = [[-W * .46, 0], [-W * .95, 4], [-W * .86, 18], [-W * .7, 34], [-W * .8, 48], [0, 53], [W * .8, 48], [W * .7, 34], [W * .86, 18], [W * .95, 4], [W * .46, 0], [0, 3]]
    C.tube([[1, -11, 5.4], [0, 2, 6.4]], skin, { dv: -.12 }); C.poly(chest, cls === 'ravager' ? skin : cls === 'coinwright' && !armour ? LINEN : main, { curve: .8, bevel: 2, fold: cls === 'ravager' ? undefined : [5, .1] })
    if (armour === 'plate') plate(C, W, w.main, trim, STEEL); else if (armour === 'mail') mail(C, W, w.main, trim); else if (armour === 'cloth') coat(C, W, trim, sway)
    else if (cls === 'duellist') {
      C.poly([[-W * .84, 44], [W * .84, 44], [W * 1.1, 62], [3, 58], [-W * 1.1, 62]], main, { fold: [9, .3], curve: .5 }); for (let i = -2; i <= 2; i++) if (i) C.tube([[i * 5.4, 5, .5], [i * 4.4, 33, .5]], mat('#6e1f2e'), { flush: true }); C.tube([[0, 4, .9], [0, 52, .9]], GOLD); for (let i = 0; i < 6; i++) C.ell(2.6, 8 + i * 5, 1.2, 1.2, GOLD)
      C.poly([[-W * .72, 33], [W * .72, 32], [W * .76, 40], [-W * .76, 41]], weave('#e2ad4e'), { fold: [3, .2], curve: .6 }); C.poly([[-W * .5, 39], [-W * .2, 39], [-W * .3 - sway, 64], [-W * .62 - sway, 62]], weave('#e2ad4e'), { fold: [3, .3] }); C.poly([[-13, -3], [0, 3], [14, -4], [12, 6], [0, 11], [-13, 6]], weave('#e2ad4e'), { fold: [5, .3], soft: true, bevel: 3 }); C.tube([[-W * .8, 8, 1.5], [W * .66, 34, 1.5]], LEATHER)
    } else if (cls === 'ravager') {
      both(s => { C.poly([[s * 1, 8], [s * W * .76, 8], [s * W * .7, 17], [s * 2, 19]], skin, { soft: true, bevel: 5, flush: true }); for (const y of [24, 30]) C.ell(s * 4.6, y, 4, 2.8, skin, { flush: true }) }); for (const [x, y] of [[-12, 12], [-9, 14], [-6, 16]] as const) C.tube([[x, y, .5], [x + 4, y + 7, .5]], mat('#4f8a86'), { flush: true })
      C.poly([[-W * .82, 40], [W * .82, 40], [W * 1.05, 74], [W * .5, 68], [W * .2, 78], [-W * .3, 70], [-W * .7, 79], [-W * 1.05, 72]], fur('#6d4a35'), { curve: .5, fold: [7, .2] }); C.tube([[-W * .7, 4, 2.4], [W * .66, 38, 2.4]], LEATHER); C.ell(0, 20.6, 3.8, 3.8, BRASS); C.ell(0, 20.6, 1.8, 1.8, DARK); C.poly([[-W * .8, 36], [W * .8, 36], [W * .82, 43], [-W * .82, 43]], LEATHER, { curve: .7 }); C.ell(0, 39.6, 5.4, 5, BONE); both(s => C.ell(s * 2, 39, 1.2, 1.4, INKY)); C.tube([[0, 41.6, .5], [0, 43, .5]], INKY)
    } else if (cls === 'coinwright') {
      C.poly([[-W * .74, 34], [W * .74, 34], [W * 1.02 + sway, 78], [4, 60], [-4, 60], [-W * 1.02 + sway, 78]], main, { fold: [9, .3], curve: .5 }); both(s => { C.poly([[s * 3.4, 6], [s * W * .5, 0], [s * W * .92, 4], [s * W * .72, 35], [s * 2, 39]], main, { curve: .5, bevel: 2 }); C.tube([[s * 3.4, 6, .7], [s * 2, 39, .7]], GOLD); C.poly([[s * 2, 5], [s * 9, -2], [s * 12, 6], [s * 5, 15]], mat('#245a4b'), { bevel: 2 }) }); for (let i = 0; i < 4; i++) C.ell(3.4, 17 + i * 5, 1.2, 1.2, GOLD); C.poly([[-3, 2], [5, 2], [4, 12], [0, 15], [-3, 10]], weave('#c8474a'), { fold: [3, .3] })
      C.poly([[-W * .74, 35], [W * .74, 35], [W * .76, 39], [-W * .76, 39]], LEATHER, { curve: .7 }); for (let i = -4; i <= 4; i++) { C.tube([[i * 3.4, 39, .4], [i * 3.4, 42 + (i & 1) * 2, .4]], BRASS); C.ell(i * 3.4, 44 + (i & 1) * 2, 2.1, 2.2, GOLD); C.ell(i * 3.4, 44 + (i & 1) * 2, .8, .8, BRASS) }
    } else if (cls === 'hedgewitch') {
      C.poly([[-W * .72, 32], [W * .72, 31], [W * .74, 37], [-W * .74, 38]], WOOD, { curve: .6 }); for (const [x, m] of [[-10, '#a5e88a'], [-3, '#d98fc0'], [9, '#e8c26a']] as const) { C.tube([[x, 38, .5], [x, 43, .5]], LEATHER); C.tube([[x, 46, 2.6], [x, 50, 3]], mat(m, .9)); C.tube([[x - 1, 43, 1], [x + 1, 43, 1]], WOOD) }
      C.poly([[-W * .4, -3], [-W * 1.1, 5], [-W * 1.12, 20], [-W * .5, 24], [0, 30], [W * .5, 24], [W * 1.12, 20], [W * 1.1, 5], [W * .4, -3], [0, 5]], mat('#54803f', 0, (x, y) => (hash(x >> 1, y >> 1, 4) - .5) * .4), { curve: .6, bevel: 3 }); for (let i = -7; i <= 7; i++) C.tube([[i * 2.7, 20 + 6 - Math.abs(i) * .6, 1.3], [i * 2.8, 27 + 6 - Math.abs(i) + (i & 1) * 3, .6]], mat(i % 3 ? '#6d9c4c' : '#8fbf62')); for (const [x, y] of [[-12, 8], [8, 14], [14, 7], [-4, 19]] as const) { C.ell(x, y, 2.2, 1.4, mat('#c8474a', .5)); C.ell(x, y - .4, .6, .5, BONE) }
    } else if (cls === 'haemancer') {
      both(s => { C.poly([[s * 2, 38], [s * W * .74, 34], [s * (W * 1.1) + sway, 104], [s * W * .6 + sway, 108]], main, { fold: [4, .3], curve: .3 }); C.tube([[s * 2, 38, .8], [s * W * .6 + sway, 107, .8]], mat('#c42b48', .4)) }); both(s => C.poly([[s * 1, 4], [s * W * .5, 0], [s * W * .74, 5], [s * 6, 26], [s * 1, 34]], mat('#b3243f', .2), { bevel: 2 })); C.poly([[-4, 3], [4, 3], [2, 30], [-2, 30]], INKY); for (let i = 0; i < 5; i++) C.tube([[-3, 8 + i * 4.6, .5], [3, 10 + i * 4.6, .5]], mat('#ece4ec'))
      C.poly([[-W * .72, 33], [W * .72, 33], [W * .74, 38], [-W * .74, 38]], HIDE, { curve: .7 }); for (const x of [-11, -6, 8]) { C.tube([[x, 41, 1.9], [x, 49, 1.9]], mat('#cf2646', 1)); C.tube([[x - 1.4, 39.6, 1], [x + 1.4, 39.6, 1]], BRASS) } C.ell(0, 35.4, 3, 3, BRASS); C.ell(0, 35.4, 1.7, 1.7, mat('#ff4a68', 0, undefined, true))
    } else if (cls === 'wickpriest') {
      C.poly([[-W * .5, -1], [-W * 1.08, 6], [-W * 1.02, 24], [0, 32], [W * 1.02, 24], [W * 1.08, 6], [W * .5, -1], [0, 5]], weave('#efe2c2'), { curve: .7, fold: [8, .16] }); C.tube([[-W * 1.02, 24, .9], [0, 32, .9], [W * 1.02, 24, .9]], GOLD); both(s => { C.poly([[s * 2, 3], [s * 9, 0], [s * 8.6, 90], [s * 2.6, 92]], weave('#8d2f42'), { bevel: 1.4 }); for (let i = 0; i < 5; i++) { const y = 16 + i * 17; C.poly([[s * 5.6, y - 4], [s * 5.6 + 2.6, y], [s * 5.6, y + 4], [s * 5.6 - 2.6, y]], GOLD) } C.poly([[s * 2.6, 88], [s * 8.6, 86], [s * 8.6, 91], [s * 2.6, 93]], GOLD) }); C.tube([[-W * .7, 36, 1.3], [W * .7, 36, 1.3]], GOLD); C.tube([[W * .3, 37, 1], [W * .34, 58, 1]], GOLD); C.ell(W * .34, 60, 2, 3, GOLD)
    } else if (cls === 'stillhand') {
      C.poly([[2, 3], [W * .5, 0], [W * .9, 4], [W * .72, 22], [-4, 34], [-6, 26]], skin, { bevel: 3, curve: .3 }); C.poly([[W * .3, 10], [W * .8, 12], [W * .6, 20], [W * .2, 19]], skin, { flush: true, bevel: 4 }); C.tube([[W * .46, 0, 1.1], [2, 22, 1.1], [-7, 35, 1.1]], GOLD); C.poly([[-W * .76, 33], [W * .76, 33], [W * .8, 42], [-W * .8, 42]], weave('#8d3f4d'), { fold: [4, .16], curve: .7 }); C.poly([[-3, 41], [8, 41], [11 + sway, 78], [3 + sway, 80]], weave('#8d3f4d'), { fold: [4, .3] }); for (let i = 0; i < 13; i++) { const a = i / 12 * PI; C.ell(Math.cos(a) * W * .66, 3 + Math.sin(a) * 19, 2.5, 2.5, mat(i === 6 ? '#e6b84c' : '#3f7d78', .9)) }
    }
  })
  // arms
  const hx = W + 8, hy = 48, sleeve = plated ? STEEL : armour === 'mail' ? MAIL : armour === 'cloth' ? weave('#6e4a34') : cls === 'coinwright' ? LINEN : main, bare = !armour && (cls === 'ravager' || cls === 'stillhand'), gl = g.hands?.base, gt = trimOf(g.hands?.rarity ?? 0), big = cls === 'ravager' || cls === 'bulwark' ? 1.2 : 1
  const hand = (s: number) => {
    const m = gl === 'Anvil Mitts' || (!gl && cls === 'bulwark') ? STEEL : gl === 'Grip Wraps' ? LEATHER : gl ? weave('#8a4660') : skin, X = s * hx
    if (gl || plated || cls === 'bulwark') { C.tube([[s * (W + 7), 35, 5.4 * big], [X, 43, 4.4]], gl ? m : STEEL); C.tube([[s * (W + 7) - 5, 34.6, 1.2], [s * (W + 7) + 5, 35.4, 1.2]], gt); if (gl === 'Grip Wraps') for (const y of [38, 41]) C.tube([[X - 5, y, .8], [X + 4, y + 1, .8]], LINEN) } else if (!bare) C.tube([[s * (W + 7) - 4.6, 41, 1.7], [s * (W + 7) + 5, 42, 1.7]], cls === 'haemancer' ? mat('#b3243f') : cls === 'wickpriest' ? GOLD : cls === 'hedgewitch' ? mat('#54803f') : main)
    C.ell(X, hy, 4.8 * big, 5.2, m); for (let i = 0; i < 4; i++) C.tube([[X - s * 3.4, hy - 3 + i * 2.4, 1.5], [X + s * 1.8, hy - 2.6 + i * 2.4, 1.5]], m); C.tube([[X - s * 3, hy - 4, 1.7], [X + s * 1, hy - 1, 1.5]], m)
    if (gl === 'Anvil Mitts') for (let i = 0; i < 3; i++) C.ell(X + s * 2.4, hy - 2 + i * 2.6, 1, 1, gt)
    if (g.weapon?.base === 'Knotted Wraps') { const wt = trimOf(g.weapon.rarity); C.tube([[s * (W + 7), 34, 5.6], [X, 43, 5.2]], LINEN); C.ell(X, hy, 6, 6, LINEN); for (let i = 0; i < 5; i++) C.tube([[X - 5.6, 36 + i * 3.6, .5], [X + 5.6, 38 + i * 3.6, .5]], LEATHER, { flush: true, dv: .14 }); C.tube([[X - 5.4, 45, 1], [X + 5.4, 45, 1]], wt); C.tube([[X - s * 3, 40, 1.8], [X - s * 7, 50, 1.7], [X - s * 6 + sway, 60, 1.4]], LINEN) }
  }
  const held = () => { const [x, y, a] = ({ 'Door Shield': [-hx - 3, 52, .05], 'Tally Book': [-hx - 1, 42, -.14], 'Hand Lantern': [-hx, 51 , sway * .03], 'Parrying Dirk': [-hx, hy, PI * .66] } as Record<string, [number, number, number]>)[off!.base]!; C.sub(x, y, off!.base === 'Door Shield' || off!.base === 'Parrying Dirk' ? 1 : .85, a, () => offhand(C, off!.base, off!.rarity, f)) }
  const arm = (s: number) => {
    const wide = w.robe && !armour ? 2.6 : 0; C.tube([[s * (W - 3), 7, 7.4 * big], [s * (W + 3), 18, 6.6 * big], [s * (W + 5), 26, 5.4 * big]], bare ? skin : sleeve); C.tube([[s * (W + 5), 26, 5.4 * big], [s * (W + 7), 34, (5 + wide) * big], [s * hx, 44, 3.8 + wide]], bare ? skin : armour === 'mail' ? LEATHER : sleeve)
    if (plated) { C.ell(s * (W + 5), 27, 6, 5.4, STEEL); C.ell(s * (W + 5), 27, 2, 2, trim) } if (bare) { C.tube([[s * (W + 3) - 6, 17, 1.4], [s * (W + 3) + 6, 18, 1.4]], cls === 'ravager' ? BRASS : LINEN); C.tube([[s * (W + 6) - 5, 35, 2.6], [s * (W + 7) + 5, 37, 2.6]], LEATHER) } hand(s); const rg = s > 0 ? g.ring : g.ring2; if (rg) { C.ell(s * hx - s * 2.6, hy + .4, 1.9, 1.9, trimOf(rg.rarity, GOLD)); C.ell(s * hx - s * 2.6, hy, .8, .8, EDGE) }
  }
  torso(() => {
    if (off?.base === 'Parrying Dirk') held()
    arm(-1)
    if (off && off.base !== 'Parrying Dirk') held()
    if (armour === 'plate') pauldrons(C, W, trim); else if (armour === 'mail') spaulder(C, W, trim)
  })
  torso(() => {
    if (g.weapon && g.weapon.base !== 'Knotted Wraps') { const a = ({ 'Bell Mace': -1.25, Broadsword: 1.12, 'Storm Staff': -PI / 2, 'Frost Staff': -PI / 2, 'Ember Staff': -PI / 2, 'Long Edge': 1.12, 'Splitting Axe': -1.3, 'Weighted Purse': PI / 2 - .06 + sway * .03, 'Lamp Rod': -PI / 2, 'Crooked Staff': -PI / 2, 'Letting Knife': .95, 'Brass Censer': PI / 2 - .06 + sway * .04 } as Record<string, number>)[g.weapon.base]!; C.sub(hx, hy, 1, a, () => weapon(C, g.weapon!.base, g.weapon!.rarity, f)) }
    arm(1); if (armour === 'plate') C.sub(0, 0, 1, 0, () => { C.ell(W, 6, 10, 9, STEEL); C.tube([[W - 9, 9, 1], [W, 14, 1.1], [W + 9, 9, 1]], trim); C.ell(W, 5, 2, 2, trim) }); else if (armour === 'mail') C.poly([[W - 8, 1], [W, -2], [W + 8, 5], [W + 7, 13], [W - 5, 11]], LEATHER, { bevel: 3, curve: .4, soft: true })
    if (!armour && cls === 'ravager') for (let i = -13; i <= 13; i++) C.tube([[i * 2.2, -1 + Math.abs(i) * .35, 4], [i * 2.45, 10 + Math.abs(i) * .5 + hash(i, 2, 3) * 5, 1.2]], fur(i % 3 ? '#8a6a4c' : '#6d5139'))
    if (g.charm) { C.tube([[-8, 0, .6], [1, 14, .6], [9, 0, .6]], LEATHER); C.sub(1, 18, .3, 0, () => charm(C, g.charm!.base, g.charm!.rarity, f)) }
  })
  // head
  head(() => {
    const hc = { bulwark: '#5c4634', duellist: '#46365f', ravager: '#c4562a', coinwright: '#d6cbe2', hedgewitch: '#b9b29c', haemancer: '#e4dbe6', wickpriest: '#cfc7ba', stillhand: '#3b2a24' }[cls], H = hairOf(hc)
    if (g.helm?.base !== 'Slit Helm' && !(cls === 'bulwark' && bareHead)) face(C, w, H, f)
    const beard = () => {
      if (cls === 'ravager' && g.helm?.base !== 'Slit Helm') { C.poly([[-6, 4], [0, 7], [2, 6.4], [6, 6.4], [9.6, 3], [9, 13], [5, 24], [1, 25], [-4, 16]], H, { soft: true, bevel: 5 }); C.tube([[1, 8.4, .5], [5.6, 8.2, .5]], INKY, { flush: true }); C.tube([[2, 20, 2], [3, 24, 2]], BRASS) }
      if (cls === 'wickpriest' && g.helm?.base !== 'Slit Helm') C.poly([[-5, 6], [1, 6.8], [6, 6.6], [9, 4], [7.6, 14], [4, 22], [0, 16]], H, { soft: true, bevel: 4 })
    }
    if (g.helm) { helm(C, g.helm.base, g.helm.rarity, w.main, false, f); beard(); return }
    beard()
    if (cls === 'bulwark') { C.poly([[-10, 6], [-14, 15], [0, 20], [15, 15], [11, 6]], BRASS, { curve: .7 }); C.poly([[-11, 10], [-11.6, -4], [-8, -13], [1, -21], [8, -13], [12, -4], [11, 10], [4, 14]], STEEL, { curve: .85, bevel: 2 }); { const pl = mat('#4a9fd0', 0, (x, y) => Math.sin(x * 1.3 + y * .5) * .09); for (const [x, y, u, v, r] of [[-7, -35, -24, -27, 3], [-6, -38, -22, -34, 3.2], [-3, -40, -16, -41, 3.4]] as const) C.tube([[1, -23, 2.4], [x, y + 3, r + 1.4], [(x + u) / 2, (y + v) / 2, r], [u, v + 3, .8]], pl) } C.ell(1, -22, 3, 3.4, BRASS); C.poly([[1.6, -18], [4, -14], [4.8, 13], [2.6, 13]], BRASS, { bevel: 1 }); C.poly([[-11.6, -4.6], [12, -4.6], [12, -2], [-11.6, -2]], BRASS, { curve: .7 }); C.poly([[-6, -1.4], [11.8, -1.4], [11.6, 1.4], [-6, 1.4]], INKY, { dv: -.2, bevel: 0 }); for (const y of [5, 7.6]) for (const x of [-4, -1, 7, 10]) C.tube([[x, y, .6], [x, y + .8, .6]], INKY) }
    if (cls === 'duellist') { C.poly([[-11, 4], [-12.4, -6], [-7, -14.6], [3, -16.6], [10, -12], [11, -5], [6, -9], [0, -7], [-5, -9], [-8, -2]], H, { soft: true, bevel: 4 }); for (const [x, y, u, v] of [[-6, -13, -13, -17], [-1, -15, -5, -22], [4, -15, 5, -22], [8, -12, 13, -17], [6, -11, 11, -5], [-1, -11, 3, -4]] as const) C.tube([[x, y, 3], [(x + u) / 2, (y + v) / 2 - 1, 2.2], [u, v, .6]], H); C.tube([[-10, -4, 2.6], [-12, 6, 1]], H); C.tube([[-4, 1.6, .5], [-1, 6, .5]], mat('#a8544a'), { flush: true }) }
    if (cls === 'ravager') { for (let i = -4; i <= 4; i++) C.tube([[i * 2.2, -9, 3.4], [i * 2.8 - 2, -17, 2.6], [i * 3.4 - 5, -24 + Math.abs(i) * 1.6, .7]], H); C.poly([[-10.6, -7], [0, -10], [10.6, -6.6], [10.6, -4], [0, -7], [-10.6, -4]], mat('#3f7d78', .3), { curve: .5 }); C.ell(3, -8.4, 1.6, 1.6, BRASS); C.tube([[-9, -4, 2.6], [-11, 12, 1.4]], H); C.tube([[-11.4, 8, 1.6], [-11.4, 9.6, 1.6]], BRASS); C.tube([[6, 1, .7], [9, 4, .7]], mat('#4f8a86'), { flush: true }) }
    if (cls === 'coinwright') { C.poly([[-10, 2], [-11.6, -7], [0, -12], [11, -7], [10.6, -3], [3, -8], [-6, -5]], H, { soft: true }); C.tube([[-10, -4, 3], [-12, 12, 2.4], [-11, 28, 1]], H); C.ell(.6, -8.6, 19, 4.6, mat('#245a4b'), {}, -.06); C.poly([[-9, -9], [-8, -22], [9, -23], [11, -10], [0, -7]], mat('#2f7560'), { curve: .8, bevel: 2 }); C.poly([[-9, -12.6], [10.6, -13.4], [11, -9.6], [0, -7.4], [-9.2, -9]], GOLD, { curve: .7, bevel: 1 }); C.ell(6, -14, 4, 4.6, GOLD); C.ell(6, -14, 2.4, 2.8, BRASS); C.tube([[-6, -13, 1], [-14, -24, 1.6], [-20, -22, .6]], mat('#e2607f')) }
    if (cls === 'hedgewitch') { C.tube([[-10, -4, 3.4], [-13, 14, 2.6], [-12, 32, 1]], H); C.tube([[9.6, -5, 2.4], [12.6, 12, 2], [12, 28, .8]], H); C.poly([[-21, -4], [-20, -12], [-12, -21], [1, -25], [14, -21], [22, -11], [22, -4], [12, -6], [0, -7.4], [-12, -5]], mat('#97406f', .35, worn(12, .14)), { soft: true, curve: .7, bevel: 6 }); C.poly([[-20, -5], [0, -8.4], [21, -5], [11, -3.4], [0, -5], [-11, -3]], mat('#d9bfa6', 0, (x) => x % 2 ? -.12 : .04), { soft: true }); for (const [x, y, r] of [[-12, -13, 2.8], [-2, -20, 3.2], [9, -15, 3], [16, -9, 1.8], [2, -12, 1.8], [-17, -8, 1.4]] as const) C.ell(x, y, r, r * .8, BONE) }
    if (cls === 'haemancer') { C.poly([[-10.6, 4], [-12, -7], [-5, -15.6], [4, -15.6], [11.4, -8], [11, -2], [7, -8], [2, -10], [-4, -3], [-7, 5]], H, { soft: true, bevel: 5 }); C.tube([[-9, -5, 3.4], [-12, 10, 2.4], [-11, 21, .8]], H); C.tube([[9.6, -7, 2.4], [12.4, 5, 1.8], [11, 15, .7]], H); C.tube([[7.6, 2, .5], [7.2, 6, .4]], mat('#c42b48'), { flush: true }); both(s => C.poly([[s * 7, 20], [s * 12, 8], [s * 17, 7], [s * 16, 21]], mat('#b3243f', .2), { bevel: 2 })) }
    if (cls === 'wickpriest') { C.poly([[-10.6, -6], [-9, -9], [10, -9], [11.4, -5.6], [0, -3.4]], GOLD, { curve: .7 }); C.poly([[-8.4, -9], [-7.6, -30], [7.6, -31], [9, -9], [0, -7]], BONE, { curve: .85, bevel: 2 }); for (const [x, y] of [[-6, 9], [-2, 5], [4, 12], [7, 6]] as const) C.tube([[x, -29, 1.8], [x, -29 + y, 1.6]], BONE, { dv: .08 }); C.ell(0, -30.4, 7.6, 2, BONE, { dv: .12 }); C.poly([[1, -23], [4.4, -18], [1, -12], [-2.4, -18]], GOLD); C.tube([[0, -31, .6], [0, -33, .6]], INKY); flame(C, 0, -35, 1.05, f) }
    if (cls === 'stillhand') { C.poly([[-10.4, -4], [-9, -11], [-2, -14.4], [5, -14.2], [10.4, -8.4], [10.6, -5]], mat(w.skin, .5), { soft: true, curve: .6, bevel: 5 }); C.poly([[-10.6, -7.6], [0, -10], [10.8, -7], [10.8, -3.8], [0, -6.4], [-10.6, -4]], weave('#8d3f4d'), { curve: .6 }); C.ell(3, -8, 1.8, 1.8, GOLD); C.tube([[-10, -5, 1.8], [-14 - sway, 0, 1.2]], weave('#8d3f4d')); C.ell(-9.6, 6, 1.2, 1.8, GOLD) }
  })
}

const memo = new Map<string, Sprite>(), once = (k: string, f: () => Sprite) => { let s = memo.get(k); if (!s) { if (memo.size > 400) memo.clear(); memo.set(k, (s = f())) } return s }
/** Four frames of breathing. Drawn on demand, then kept. */
export const portrait = (l: Look, f: number): Sprite => once(`p${l.key}${f}`, () => { const C = new Clay(PW, PH); draw(C, l, f); return C.bake() })
export const portraitGround = GROUND

/** `long` stands a weapon upright for the tall slot; otherwise it lies corner to corner. */
export const icon = (named: string, rar: Rarity, w: number, h: number, long = false): Sprite => once(`i${named}${rar}${w}x${h}${long}`, () => {
  // most items borrow the picture of another, and every screen that shows one asks by its own name
  const base = shapeOf(named), C = new Clay(w, h), b = BASES.find(q => q.name === base)!, m = Math.min(w, h)
  if (b.slot === 'weapon') {
    const [a, z, hw] = SPAN[base]!, short = base === 'Weighted Purse' || base === 'Brass Censer', wraps = base === 'Knotted Wraps', ang = wraps ? -PI / 2 : long ? (short ? PI / 2 : -PI / 2) : short ? PI / 4 : -PI / 4
    const room = long ? h - 8 : m * (wraps ? .86 : 1.26), k = Math.min(1.5, room / (z - a), (long ? w - 6 : m * .8) / (hw * 2)); const mid = (a + z) / 2 * k; C.at(w / 2 - Math.cos(ang) * mid, h / 2 - Math.sin(ang) * mid, k, ang); weapon(C, base, rar)
  } else if (b.slot === 'helm') { C.at(w / 2 + (base === 'Slit Helm' ? 3 : 0) * m / 50, h / 2 + (base === 'Wick Hood' ? m * .1 : 0), m / (base === 'Wick Hood' ? 58 : 44)); helm(C, base, rar, base === 'Wick Hood' ? '#6d5a98' : '#a8323e', true) }
  else if (b.slot === 'body') { const tall = b.weight === 'plate' ? 88 : b.weight === 'mail' ? 78 : 118, k = Math.min((h - 4) / tall, (w - 4) / 66); C.at(w / 2, h / 2 - (tall / 2 - 6) * k, k); const t = trimOf(rar); if (b.weight === 'plate') { plate(C, 21, '#a8323e', t); pauldrons(C, 21, t) } else if (b.weight === 'mail') { both(s => C.tube([[s * 18, 7, 7], [s * 25, 24, 6.6]], MAIL)); mail(C, 21, '#4f7690', t); spaulder(C, 21, t) } else { both(s => C.tube([[s * 18, 8, 7], [s * 26, 30, 6], [s * 27, 44, 5.4]], weave('#6e4a34'))); C.poly([[-14, 2], [14, 2], [12, 60], [-12, 60]], INKY); coat(C, 21, t) } }
  else if (b.slot === 'hands') { C.at(w / 2, h / 2, m / 58); gloves(C, base, rar) }
  else if (b.slot === 'boots') { C.at(w / 2 - m * .03, h / 2 + m * .04, m / 56); boots(C, base, rar) }
  else if (b.slot === 'ring') { C.at(w / 2, h / 2 + m * .02, m / 46); ring(C, base, rar) }
  else if (b.slot === 'off') {
    if (base === 'Parrying Dirk') { const k = Math.min(long ? 1.5 : 1.3, (long ? h - 10 : m * 1.15) / 52), an = long ? -PI / 2 : -PI / 4; C.at(w / 2 - Math.cos(an) * 13 * k, h / 2 - Math.sin(an) * 13 * k, k, an) } else { const [cy, tall, wide] = ({ 'Door Shield': [0, 84, 36], 'Tally Book': [4, 50, 36], 'Hand Lantern': [15, 42, 26] } as Record<string, [number, number, number]>)[base]!, k = Math.min(1.7, (h - 4) / tall, (w - 4) / wide); C.at(w / 2, h / 2 - cy * k, k) } offhand(C, base, rar)
  } else { C.at(w / 2, h / 2 + m * .06, m / 58); charm(C, base, rar) }
  return C.bake('#58d9c4', .35)
})

/** The alcove behind the character: old stone, a carved arch and light from underneath. */
export const alcove = (cls: ClassId, w: number, h: number): Sprite => once(`a${cls}${w}x${h}`, () => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!, cx = CX, img = c.createImageData(w, h), n = parseInt(CLASSES[cls].colour.slice(1), 16), K = [n >> 16, n >> 8 & 255, n & 255]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const row = Math.floor(y / 13), bx = (x + (row & 1) * 12) % 24, seam = y % 13 === 0 || bx === 0, arch = Math.hypot((x - cx) / 66, Math.min(0, y - 78) / 70), inside = arch < 1 && y < GROUND - 6, ring = arch >= 1 && arch < 1.13 && y < GROUND - 6
    let v = .2 + (noise(x / 7, y / 7, 3) - .5) * .12 + (hash(Math.floor((x + (row & 1) * 12) / 24), row, 5) - .5) * .06 - (seam ? .1 : 0), glow = Math.max(0, 1 - Math.hypot((x - cx) / 62, (y - GROUND) / 120)) ** 1.6 * .5 + Math.max(0, 1 - Math.hypot((x - cx) / 52, (y - 80) / 74)) ** 1.5 * .3
    if (inside) v = .1 + (noise(x / 9, y / 9, 8) - .5) * .06 - (seam ? .025 : 0); if (ring) { const a = Math.atan2(Math.min(0, y - 78) / 70, (x - cx) / 66); v = .34 + (noise(x / 3, y / 3, 9) - .5) * .12 - (Math.abs(Math.sin(y > 78 ? y * .22 : a * 9)) < .1 ? .16 : 0) }
    if (y >= GROUND - 6) { const e = Math.hypot((x - cx) / 62, (y - GROUND) / 9); v = .24 + (noise(x / 8, y / 3, 6) - .5) * .14; if (Math.abs(e - .84) < .07) glow += .5 } if (y >= GROUND - 6 && y < GROUND - 4) v += .1
    v = Math.round((v + ((x + y) & 1 ? .008 : -.008)) * 22) / 22; glow = Math.round(glow * 12) / 12
    const o = (y * w + x) * 4, D = img.data; D[o] = Math.min(255, v * 170 + glow * K[0]! * .75); D[o + 1] = Math.min(255, v * 160 + glow * K[1]! * .75); D[o + 2] = Math.min(255, v * 215 + glow * K[2]! * .75); D[o + 3] = 255
  }
  c.putImageData(img, 0, 0); return cv
})
/** The same figure before it is baked, for rig.ts, which bends it into other poses. */
export const sculpt = draw
