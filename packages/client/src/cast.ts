// Everyone who walks: heroes with their real gear, townsfolk, and every creature below. Built on model.ts.
import { BASES, ENEMIES, RARITY_COLOUR } from '@underlight/shared'
import type { ClassId, EnemyId, Rarity } from '@underlight/shared'
import { Model } from './model.ts'
import type { Solid, V3 } from './model.ts'
import type { Look } from './figures.ts'
import { hash } from './scenery.ts'

const STEEL = '#9fb0c0', BRASS = '#c8953e', WOOD = '#7d5338', LEATHER = '#84563a', INKY = '#1a1228', BONE = '#d6cba8'
const PI2 = Math.PI * 2, sin = Math.sin, cos = Math.cos
export const DIRS = 8
/** Nearest of the eight facings to a direction. */
export const facing = (x: number, y: number) => (Math.round(Math.atan2(y, x) / PI2 * DIRS) + DIRS) % DIRS

// ---------------------------------------------------------------- weapons
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
/** The light at the ends of a monk's staff. */
export const STAFF: Record<string, string> = { 'Storm Staff': '#ecc92a', 'Frost Staff': '#3fa8f0', 'Ember Staff': '#ff5a1c' }
function weapon(m: Model, base: string, rar: Rarity, h: V3, d: V3, t: number) {
  const at = (k: number, up = 0): V3 => { const p = add(h, d, k); return [p[0] - d[2] * up, p[1], p[2] + Math.hypot(d[0], d[1]) * up] }, trim = rar ? RARITY_COLOUR[rar] : '#caa25a', bar = (a: number, b: number, r0: number, r1: number, col: string, u0 = 0, u1 = 0) => m.limb(at(a, u0), at(b, u1), r0, r1, col)
  switch (base) {
    case 'Bell Mace': bar(-4, 13, .9, .9, WOOD); bar(12, 18, 2.4, 4.8, BRASS); bar(18, 19, 5.2, 5, trim); m.ball(...at(20), 1.7, 1.7, 1.7, STEEL); break
    case 'Long Edge': bar(-4, 1, 1, 1, LEATHER); m.slab(at(2), at(22), [-d[2], 0, Math.hypot(d[0], d[1]) || .01], 1.9, .7, .5, '#c3d2dc', .12); m.slab(at(1.5, -4), at(1.5, 4), d, .9, .9, .9, trim); break
    case 'Splitting Axe': bar(-5, 19, .9, .9, WOOD); m.slab(at(14, 1), at(14, 8.5), d, 2, 6, .8, STEEL, .06); m.slab(at(14, 8), at(14, 9), d, 6, 6.4, .5, '#eaf2f2', .16); m.ball(...at(14, -1.5), 2, 2, 2, trim); break
    case 'Weighted Purse': bar(0, 9, .5, .5, BRASS); m.ball(...at(13), 4.6, 4.6, 4.8, LEATHER); m.ball(...at(9.5), 2, 2, 1.4, trim); m.orb(...at(13, 3.4), 1.1, '#ffe08a'); break
    case 'Lamp Rod': bar(-10, 14, .9, .9, WOOD); m.orb(...at(17), 2.7, '#ffd978'); bar(14, 14.8, 3.2, 3.2, BRASS); bar(20, 21.5, 2.8, 1.2, trim); break
    case 'Crooked Staff': bar(-12, 15, 1, 1, WOOD); bar(15, 20, 1, 1, WOOD, 0, 3); bar(20, 17, 1, .8, WOOD, 3, 7); m.orb(...at(13, 7), 2.4, '#a6f08c'); m.ball(...at(16, 7), 1.3, 1.3, 1.3, trim); break
    case 'Broadsword': bar(-5, 1, 1.1, 1.1, LEATHER); m.slab(at(2), at(21), [-d[2], 0, Math.hypot(d[0], d[1]) || .01], 3.1, 2.2, .7, '#b4c4d0', .12); m.slab(at(1.5, -5), at(1.5, 5), d, 1.2, 1.2, 1.1, trim); m.ball(...at(-6), 1.6, 1.6, 1.6, trim); break
    case 'Storm Staff': case 'Frost Staff': case 'Ember Staff': { const e = STAFF[base]!; bar(-17, 17, 1.5, 1.5, '#a8703e'); bar(-3, 3, 1.8, 1.8, LEATHER); for (const s of [-1, 1]) { bar(s * 12.5, s * 15, 2.3, 2.3, trim); m.orb(...at(s * 18), 3.3, e) } break }
    case 'Letting Knife': bar(-3, 1, .9, .9, '#4b3b60'); m.slab(at(2), at(12, 1.6), [-d[2], 0, Math.hypot(d[0], d[1]) || .01], 1.7, .5, .5, '#c3d2dc', .12); bar(1.4, 1.8, 1.8, 1.8, trim); m.orb(...at(9), .9, '#e0405e'); break
    case 'Brass Censer': bar(0, 9, .4, .4, BRASS); m.ball(...at(12.5), 3.9, 3.9, 3.7, BRASS); m.ball(...at(12.5), 4.2, 4.2, .8, trim); m.orb(...at(12.5, 2.8), 1.5, '#ffb84a'); break
    case 'Knotted Wraps': m.ball(...h, 3, 3, 3, '#e4d6b4'); m.ball(...h, 3.2, 3.2, .7, trim); break
  }
}
function offhand(m: Model, base: string, rar: Rarity, h: V3) {
  const trim = rar ? RARITY_COLOUR[rar] : '#caa25a', [f, s, z] = h
  if (base === 'Door Shield') { m.slab([f + 3, s - 1, z - 10], [f + 3, s - 1, z + 9], [.35, 1, 0], 4.5, 6, .9, WOOD); for (const k of [-7, 0, 6]) m.slab([f + 3.6, s - 1.2, z + k], [f + 3.6, s - 1.2, z + k + 1.6], [.35, 1, 0], 6.2, 6.2, 1.1, BRASS); m.ball(f + 5, s - 1.5, z, 2, 2, 2, trim) }
  else if (base === 'Tally Book') { m.slab([f + 1, s, z - 3], [f + 1, s, z + 6], [1, .2, 0], 3.8, 3.8, 1.5, '#8a3f56'); m.slab([f + 1, s, z - 2.4], [f + 1, s, z + 5.4], [1, .2, 0], 4.1, 4.1, .9, '#efe4c8'); m.ball(f + 1, s - 1.8, z + 1.5, 1.5, .8, 1.5, trim) }
  else if (base === 'Hand Lantern') { m.limb([f, s, z], [f, s, z - 4], .4, .4, BRASS); m.orb(f, s, z - 7, 2.3, '#ffd978'); m.lathe(f, s, z - 4.8, z - 3.6, t => 2.9 - t * 1.6, trim); m.lathe(f, s, z - 10.4, z - 9.4, () => 2.8, trim) }
  else { m.slab([f + 1, s, z], [f + 11, s - 1, z + 2], [0, 0, 1], 1.4, .5, .5, '#c3d2dc', .1); m.slab([f + 1, s, z - 2.6], [f + 1, s, z + 2.6], [1, 0, 0], .8, .8, .8, trim) }
}

// ---------------------------------------------------------------- people
interface Dress { skin: string; main: string; second: string; legs: string; boots: string; w: number; robe?: boolean; plate?: boolean; size?: number; head: (m: Model, z: number, sw: number) => void; back?: (m: Model, sw: number) => void; over?: (m: Model) => void }
const HZ = 31
const hair = (m: Model, col: string, z: number, long = 0) => { m.ball(-1.2, 0, z + 1.6, 6.1, 6.4, 5.6, col); if (long) for (let i = -2; i <= 2; i++) m.limb([-4.5, i * 2.2, z], [-6.2, i * 2.5, z - long], 1.9, 1, col) }
const eyes = (m: Model, z: number, col = INKY) => { for (const s of [-2.2, 2.2]) m.ball(5.3, s, z - .2, .7, .8, 1.2, col, -.3) }
const skull = (m: Model, col: string, z: number) => m.ball(0, 0, z, 5.8, 5.6, 6, col)
export const DRESS: Record<ClassId, Dress> = {
  bulwark: { skin: '#cf9a78', main: '#5f8ba6', second: '#d29a45', legs: '#4b586b', boots: '#5c6a7c', w: 7.4, plate: true,
    head: (m, z) => { m.lathe(0, 0, z - 6, z + 2, t => 6.6 - t * .2, STEEL); m.ball(0, 0, z + 2, 6.5, 6.5, 6, STEEL); m.lathe(0, 0, z - 6.6, z - 4.6, () => 7.2, BRASS); m.box(6.2, 0, z - .6, 1.6, 9, 1.8, INKY, -.3); m.slab([7, 0, z - 4], [7, 0, z], [0, 1, 0], .7, .7, .4, INKY, -.3); m.limb([0, 0, z + 7], [-1, 0, z + 9.5], 1.2, 1.2, BRASS); for (let i = 0; i < 5; i++) m.ball(-i * 2.1, 0, z + 10 - i * i * .28, 2, 1.3, 2.4, '#4f8fc0') } },
  duellist: { skin: '#dba682', main: '#c2434c', second: '#eebd5e', legs: '#443f5e', boots: '#33293f', w: 5.7,
    back: (m, sw) => { for (const s of [-1.6, 1.6]) for (let i = 0; i < 5; i++) m.ball(-5 - i * 2.6, s + sin(sw + i * .8) * 1.2, 25 - i * (1.4 - Math.min(1, sw * .1)), 2, 1.6, 1.4, i > 3 ? '#c98f3d' : '#eebd5e') },
    head: (m, z) => { skull(m, '#dba682', z); hair(m, '#64498c', z); m.ball(-6, 0, z + 3, 3, 2.4, 2.6, '#64498c'); for (const s of [-3, 0, 3]) m.limb([2, s, z + 6], [5.4, s * 1.2, z + 4], 1.7, .8, '#7659a2'); eyes(m, z) }, over: m => m.lathe(0, 0, 23.5, 26.5, t => 5.4 - t, '#eebd5e', 1.1) },
  ravager: { skin: '#a8714f', main: '#a8714f', second: '#d18b3a', legs: '#6d5238', boots: '#46301f', w: 8,
    head: (m, z) => { skull(m, '#a8714f', z); for (let i = 0; i < 6; i++) m.ball(4 - i * 2, 0, z + 5.4 - Math.max(0, i - 3) * 1.6, 2.2, 1.6, 3, '#e0692e'); m.ball(4, 0, z - 4, 2.8, 4, 3.6, '#c9572a'); m.slab([5.4, 0, z + .2], [5.4, 0, z + 1.4], [0, 1, 0], 4.4, 4.4, .5, '#3fa39a'); eyes(m, z) },
    over: m => { for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; m.limb([cos(a) * 4, sin(a) * 6.5, 26], [cos(a) * 7, sin(a) * 10.5, 22.5], 2.1, 1, i % 2 ? '#8a6c4c' : '#a98a62') } m.limb([4.6, -5, 25], [5.2, 4, 16], .9, .9, LEATHER) } },
  coinwright: { skin: '#f0c7a4', main: '#3c9274', second: '#f2ca4c', legs: '#574560', boots: '#3a2c42', w: 5.8,
    head: (m, z) => { skull(m, '#f0c7a4', z); hair(m, '#e6def0', z - 1, 9); eyes(m, z - .6); m.lathe(0, 0, z + 2.6, z + 3.8, () => 10.2, '#2c7560'); m.lathe(-.6, 0, z + 3.6, z + 10, t => 5.6 - t * .5, '#3c9274'); m.lathe(-.6, 0, z + 4, z + 5.6, () => 5.9, '#f2ca4c'); m.ball(4.6, 3.6, z + 6, 1.2, 2, 2.4, '#ffe08a', .15) }, over: m => { for (let i = 0; i < 5; i++) m.ball(5.2, -4 + i * 2, 14.6, .8, 1, 1, '#ffd75e', .15) } },
  hedgewitch: { skin: '#cf9f80', main: '#7560a8', second: '#86b85e', legs: '#443659', boots: '#33283f', w: 5.8, robe: true,
    head: (m, z) => { skull(m, '#cf9f80', z); hair(m, '#d9d2bf', z - 1, 11); eyes(m, z - 1); m.lathe(0, 0, z + 1.6, z + 3, () => 10.6, '#b2558c'); m.ball(0, 0, z + 3, 8.8, 8.8, 5.6, '#b2558c'); for (const [a, r] of [[.4, 6], [2, 5.4], [3.6, 6.4], [5.2, 5], [1.2, 1.6]] as const) m.ball(cos(a) * r, sin(a) * r, z + 3 + Math.sqrt(Math.max(0, 1 - (r / 8.8) ** 2)) * 5.4, 1.7, 1.7, 1, '#f7e6d6', .1) }, over: m => { m.lathe(0, 0, 20, 26, (t, a) => 8.4 - t * 4 + sin(a * 7) * .7, '#66a052') } },
  haemancer: { skin: '#eedad6', main: '#3e3350', second: '#d32c4c', legs: '#4a3c56', boots: '#291f36', w: 5.7,
    back: (m, sw) => { m.lathe(-3.5, 0, 6, 25, (t, a) => (cos(a) > .25 ? 0 : 7.4 - t * 3.4 + sin(a * 6) * .5), '#6d1c36', 1, 0, false, t => -(1 - t) * (2 + sw)); for (let i = 0; i < 3; i++) { const a = sw * .7 + i * 2.09; m.orb(cos(a) * 11, sin(a) * 11, 25 + sin(a * 2) * 2.4, 1.6, '#f03c5c') } },
    head: (m, z) => { skull(m, '#eedad6', z); hair(m, '#f3ecf4', z, 7); eyes(m, z, '#d3183c'); for (const s of [-1, 1]) m.limb([-3, s * 5.5, z - 6], [-4.4, s * 7.6, z - .5], 1.8, .7, '#d32c4c') }, over: m => m.slab([5.3, 0, 14], [4.6, 0, 25], [0, 1, 0], 1.2, 1.2, .5, '#d32c4c') },
  wickpriest: { skin: '#935f47', main: '#efe1bf', second: '#dca640', legs: '#7a5140', boots: '#573a2a', w: 6, robe: true,
    head: (m, z) => { skull(m, '#935f47', z); eyes(m, z); m.ball(4, 0, z - 4.6, 2.4, 3.2, 3.8, '#ece4d6'); m.lathe(0, 0, z + 2.2, z + 4, () => 6.8, BRASS); m.lathe(0, 0, z + 3, z + 11, () => 4.8, '#f7edd2'); m.limb([3.5, 3, z + 11], [4.2, 3.4, z + 6], 1.2, 1.4, '#fffaf0'); m.limb([0, 0, z + 11], [0, 0, z + 12.4], .5, .5, INKY) }, over: m => { m.slab([5.9, 0, 5], [4.7, 0, 25], [0, 1, 0], 2, 1.7, .5, '#a8414f'); for (const z of [9, 15, 21]) m.ball(6, 0, z, .9, 1, 1.2, '#f2ca5c', .1) } },
  stillhand: { skin: '#c4875d', main: '#e08336', second: '#9c4152', legs: '#6b5670', boots: '#e0cfaa', w: 6.1,
    back: (m, sw) => { for (const s of [-1, 1]) m.limb([-5.4, s, 34], [-12, s * 2.4 + sin(sw) * 2, 31 - sin(sw * .8)], 1.2, .8, '#b23f55') },
    head: (m, z) => { skull(m, '#c4875d', z); m.lathe(0, 0, z + 1.6, z + 3.8, () => 6.3, '#b23f55'); eyes(m, z) }, over: m => { for (let i = 0; i < 11; i++) { const a = i / 11 * PI2; m.ball(cos(a) * 5.4, sin(a) * 6, 24.4 - cos(a) * 1.6, 1.4, 1.4, 1.4, '#3fa39a') } } },
}
const TOWN = (skin: string, main: string, second: string, head: Dress['head'], x: Partial<Dress> = {}): Dress => ({ skin, main, second, legs: '#5a4a5e', boots: '#4a3526', w: 5.8, head, ...x })
export const FOLK: Record<string, Dress> = {
  odile: TOWN('#c98f6d', '#7f4a72', '#e2b85a', (m, z) => { skull(m, '#c98f6d', z); hair(m, '#b9b2c2', z); m.ball(-5, 0, z + 5, 3.4, 3.4, 3.4, '#b9b2c2'); eyes(m, z); for (const s of [-2.2, 2.2]) m.ball(6, s, z - .2, .5, 1.6, 1.6, '#f2dc90') }, { robe: true }),
  brannoch: TOWN('#8d5a40', '#a8663a', '#4b3b34', (m, z) => { skull(m, '#8d5a40', z); m.ball(3.4, 0, z - 4.4, 3.4, 4.6, 4.4, '#3b2a2a'); eyes(m, z) }, { w: 8.2, over: m => m.slab([6.2, 0, 7], [5.6, 0, 22], [0, 1, 0], 5, 4, .6, '#4b3b34') }),
  pim: TOWN('#dfae86', '#4f93b0', '#f0c94f', (m, z) => { skull(m, '#dfae86', z); hair(m, '#8a4f2c', z); eyes(m, z); m.lathe(0, 0, z + 4, z + 8, t => 6.4 - t * 3, '#c4553f') }, { size: .74 }),
  sister: TOWN('#d9c1b8', '#e3dee8', '#7f8fb5', (m, z) => { skull(m, '#d9c1b8', z); m.ball(-1, 0, z + .6, 6.8, 7, 7, '#e3dee8'); m.ball(3, 0, z - .6, 4, 4.6, 5, '#d9c1b8'); eyes(m, z) }, { robe: true }),
  maren: TOWN('#a56d4d', '#3f6f8e', '#d9b25a', (m, z) => { skull(m, '#a56d4d', z); hair(m, '#57483f', z, 8); eyes(m, z); m.lathe(-1, 0, z + 4, z + 5, () => 7.8, '#d9b25a'); m.lathe(-1, 0, z + 5, z + 9, t => 5.4 - t * 1.4, '#d9b25a') }, { w: 6.6 }),
  orr: TOWN('#e2b797', '#8f5b3a', '#f2b84b', (m, z) => { skull(m, '#e2b797', z); m.ball(3.6, 0, z - 4, 3, 4.2, 4.6, '#d5cdc8'); for (const s of [-1, 1]) m.ball(-1, s * 5, z + 1, 3, 2, 3.4, '#d5cdc8'); eyes(m, z); m.orb(5, 0, z + 5, 1.6, '#ffdf8a'); m.lathe(0, 0, z + 3.4, z + 4.8, () => 6, LEATHER) }),
  wenna: TOWN('#a56d4d', '#d9a3b0', '#7fa06a', (m, z) => { skull(m, '#a56d4d', z); hair(m, '#57483f', z, 9); eyes(m, z); for (let i = 0; i < 5; i++) { const a = i * 1.3 - 2.6; m.limb([cos(a) * 4, sin(a) * 4, z + 4], [cos(a) * 8, sin(a) * 8, z + 9 + i % 2 * 3], .8, .4, '#d9d2c4'); m.ball(cos(a) * 8, sin(a) * 8, z + 10 + i % 2 * 3, 1.6, 1.6, 1.4, '#ffc2d4', .1) } }, { size: .9 }),
  ilse: TOWN('#d8b49a', '#5a5f6e', '#e8c65a', (m, z) => { skull(m, '#d8b49a', z); hair(m, '#8d8794', z); m.ball(-5.4, 0, z + 3, 2.8, 2.8, 2.8, '#8d8794'); eyes(m, z) }, { w: 6.8, over: m => m.slab([6.4, 0, 5], [5.4, 0, 22], [0, 1, 0], 4.6, 3.6, .6, '#d9b765') }),
  corin: TOWN('#c98f6d', '#6f8a7a', '#e2b85a', (m, z) => { skull(m, '#c98f6d', z); hair(m, '#4a3a44', z); eyes(m, z); m.limb([-2, 3, z + 4], [-4, 5, z + 10], .9, .5, '#d9d2c4'); m.ball(-4, 5, z + 11, 2, 2, 1.7, '#ffc2d4', .1); m.ball(-1, 6, z + 7, 1.6, 1.6, 1.3, '#fff0ee', .1) }),
  pell: TOWN('#b98262', '#c98a3c', '#6b8f5a', (m, z) => { skull(m, '#b98262', z); hair(m, '#2f2436', z, 6); eyes(m, z) }, { size: .68, over: m => m.lathe(0, 0, 22, 26, t => 6.4 - t * 1.6, '#6b8f5a') }),
}
const NAMES = ['#c2664e', '#5f7fa8', '#7f9a58', '#a8658f', '#c79a4c', '#5d9a94']
/** Unnamed townsfolk. Same seed, same person. */
export const towns = (n: number): Dress => { const sk = ['#e0b08c', '#a56d4d', '#80503a', '#c98f6d', '#f0c7a4'][n % 5]!, hr = ['#3b2a2a', '#8a4f2c', '#c9a25a', '#8d8794', '#57344a'][(n * 3) % 5]!; return TOWN(sk, NAMES[n % 6]!, NAMES[(n + 2) % 6]!, (m, z) => { skull(m, sk, z); hair(m, hr, z, n % 2 ? 9 : 0); eyes(m, z); if (n % 4 === 2) { m.lathe(0, 0, z + 3, z + 4, () => 9, '#d8c08a'); m.lathe(0, 0, z + 4, z + 7.6, t => 5.4 - t, '#d8c08a') } }, { robe: n % 3 === 0, size: n % 7 === 6 ? .68 : 1 }) }

type Style = 'swing' | 'poke' | 'punch' | 'fling'
const STYLE: Record<string, Style> = { 'Bell Mace': 'swing', 'Long Edge': 'swing', 'Splitting Axe': 'swing', 'Weighted Purse': 'fling', 'Lamp Rod': 'poke', 'Crooked Staff': 'poke', 'Letting Knife': 'fling', 'Brass Censer': 'fling', 'Knotted Wraps': 'punch', 'Broadsword': 'swing', 'Storm Staff': 'swing', 'Frost Staff': 'swing', 'Ember Staff': 'swing' }
const n3 = (a: number, b: number, c: number): V3 => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
const HANG = new Set(['Weighted Purse', 'Brass Censer'])

/** pose: i0-i3 idle, w0-w5 walk, a0-a3 strike, f back across, o overhead, p thrust, s spin, g behind a shield, r rolled up, c0 c1 arms raised, b0 b1 arm held out */
export function person(D: Dress, gear: Look['gear'], pose: string, dir: number, w = 76, h = 74): Solid {
  const n = +pose[1]!, act = pose[0]!, walk = act === 'w' || act === 'g' && n < 6, hit = 'afops'.includes(act), t = walk ? n / 6 * PI2 : n / 4 * PI2, wp = gear.weapon, style = wp ? STYLE[wp.base] ?? 'swing' : 'punch', m = new Model(w, h, dir / DIRS * PI2, D.size ?? 1)
  const lift = walk ? Math.abs(sin(t)) * 1.5 : sin(t) * .45, sw = walk ? t : n * 1.5, body = gear.body, kind = body ? BASES.find(b => b.name === body.base)?.weight ?? null : D.plate ? 'plate' : null, trim = body?.rarity ? RARITY_COLOUR[body.rarity] : D.second
  // legs stay on the ground while the body rides above them
  const gb = gear.boots, shoe = !gb ? D.boots : gb.base === 'Gate Sabatons' ? STEEL : gb.base === 'Drover Boots' ? LEATHER : '#6f98a4', leg = kind === 'plate' ? STEEL : D.legs
  for (const s of [-1, 1]) { const st = walk ? sin(t) * s : hit ? -s * .5 : 0, up = walk ? Math.max(0, cos(t) * s) * 3 : 0, f = st * 5.6; m.limb([0, s * 3, 12 + lift], [f * .5 + 1, s * 3.2, 7 + up * .8], 3, 2.6, leg); m.limb([f * .5 + 1, s * 3.2, 7 + up * .8], [f, s * 3.3, 2.4 + up], 2.5, 2.1, leg); m.ball(f + 1.4, s * 3.4, 1.7 + up, 3.6, 2.3, 2, shoe); if (gb) m.lathe(f, s * 3.3, 4 + up, 6 + up, () => 2.9, gb.rarity ? RARITY_COLOUR[gb.rarity] : '#e0b45a') }
  m.dz = lift; m.lean = walk ? .07 : hit ? [-.06, .1, .2, .1][n]! : 0
  const B = D.w / 6, cloth = kind === 'cloth' ? (body!.base.includes('Coat') ? '#7a5f8f' : D.main) : D.main
  if (D.robe || kind === 'cloth') m.lathe(0, 0, 2.4, 15, (q, a) => (8.4 - q * 3.4) * B + sin(a * 6 + sw) * .5, cloth, 1.08, 0, false, q => walk ? -(1 - q) * 1.6 : 0)
  m.lathe(0, 0, 11, 25.5, q => (4.9 + sin(q * 2.4) * .9 - q * .5) * B, cloth, 1.3); m.lathe(0, 0, 11.6, 13.8, () => 5.5 * B, D.second, 1.28)
  if (kind === 'plate') { m.lathe(.2, 0, 13.6, 25.6, q => (5.7 + sin(q * 2.8) * 1.2 - q * .8) * B, STEEL, 1.26); m.lathe(0, 0, 9, 14, q => (7.2 - q * 1.5) * B, STEEL, 1.15, -.04); m.slab([6.7 * B, 0, 6], [6 * B, 0, 14], [0, 1, 0], 2.2, 2, .5, D.main); m.lathe(.2, 0, 17.6, 18.6, () => 6.9 * B, trim, 1.26); for (const s of [-1, 1]) { m.ball(0, s * (7.6 * B + 1), 24.6, 4.4, 4.1, 3.9, STEEL); m.ball(0, s * (7.8 * B + 1), 23.4, 4.7, 4.3, 1.1, trim) } }
  else if (kind === 'mail') { m.lathe(0, 0, 9, 25, (q, a) => (6.8 - q * 1.2) * B + (Math.floor(a * 9 + q * 9) % 2 ? .25 : 0), '#8794a4', 1.26); m.lathe(0, 0, 12, 13.6, () => 6.9 * B, LEATHER, 1.24); for (const s of [-1, 1]) m.ball(0, s * (7 * B), 24.4, 3.4, 3.2, 3, trim) }
  else D.over?.(m)
  if (gear.charm) m.orb(5.6 * B, 0, 22.4, .9, gear.charm.rarity ? RARITY_COLOUR[gear.charm.rarity] : '#ffd978')
  D.back?.(m, sw)
  // arms
  let R: V3 = [2, 9 * B, 14], d: V3 = HANG.has(wp?.base ?? '') ? [.1, .05, -1] : style === 'poke' ? n3(.15, .05, 1) : n3(.55, .25, .8), L: V3 = [2, -9 * B, 14]
  if (walk) { R = [2 - sin(t) * 4, 9 * B, 14.5]; L = [2 + sin(t) * 4, -9 * B, 14.5] }
  if (hit) {
    const F = act === 'f' ? ([[9, -8, 22, .3, -.9, .2], [13, -2, 20, .8, -.5, .1], [10, 9, 20, .6, .8, .1], [-1, 12, 22, -.4, .9, .2]] as const)[n]! : act === 'o' ? ([[-4, 4, 34, -.6, 0, .8], [2, 3, 37, 0, 0, 1], [13, 2, 20, .9, 0, -.3], [13, 1, 11, .9, 0, -.4]] as const)[n]! : act === 'p' ? ([[-6, 7, 20, 1, 0, 0], [2, 5, 20, 1, 0, 0], [16, 2, 20, 1, 0, 0], [12, 3, 19, 1, 0, 0]] as const)[n]! : act === 's' ? ([8, 10, 20, .5, .9, .1] as const) : ({ swing: [[-5, 9, 29, -.5, .4, .8], [7, 11, 27, .5, .7, .55], [13, 1, 17, .92, -.2, -.1], [7, -6, 14, .4, -.9, -.1]], poke: [[-1, 9, 22, .2, .1, 1], [8, 7, 22, .7, 0, .7], [14, 3, 20, .95, 0, .25], [8, 6, 19, .5, 0, .86]], fling: [[-6, 8, 30, -.7, 0, .7], [5, 8, 32, .4, 0, .9], [13, 3, 22, 1, -.1, 0], [9, 0, 15, .6, -.3, -.7]], punch: [[2, 7, 18, 1, 0, 0], [12, 4, 20, 1, 0, 0], [16, 1, 20, 1, 0, 0], [6, 5, 18, 1, 0, 0]] } as const)[style][n]!
    R = [F[0], F[1], F[2]]; d = n3(F[3], F[4], F[5]); L = act === 'o' && !gear.off ? [R[0] - 1, -3, R[2] - 2] : act === 's' ? [4, -11, 19] : style === 'punch' ? [n > 1 ? -4 : 6, -7, 18] : [-2, -10, 17]
  }
  if (pose[0] === 'c') { R = [4, 9, 32 + n * 2]; L = [4, -9, 34 - n * 2]; d = n3(.3, 0, 1) } else if (pose[0] === 'b') { R = [13, 4, 22 + n]; d = [.1, 0, -1]; L = [3, -9, 15] }
  if (gear.off?.base === 'Door Shield' && !hit) L = [L[0] + 3, -7 * B, 16]
  const long = wp && STAFF[wp.base]; if (long && !hit) d = n3(.12, .3, 1); if (long && hit) L = add(R, d, -7)
  if (act === 'g') { R = [-2, 9 * B, 15]; L = [10, -2, 19] } else if (act === 'r') { R = [7, 5, 17]; L = [7, -5, 17]; d = n3(.2, .9, .3) }
  const sleeve = kind === 'plate' ? STEEL : kind === 'mail' ? '#8794a4' : cloth, hg = gear.hands && BASES.find(b => b.name === gear.hands!.base)?.weight, hc = hg === 'plate' ? STEEL : hg === 'mail' ? LEATHER : hg ? '#8a4a78' : D.skin
  for (const [H, s] of [[R, 1], [L, -1]] as const) { const sh: V3 = [0, s * 6.6 * B, 23.4], el: V3 = [(H[0] + sh[0]) / 2 - 1.5, (H[1] + sh[1]) / 2 + s * 1.8, (H[2] + sh[2]) / 2 - 1]; m.limb(sh, el, 2.9, 2.5, sleeve); m.limb(el, H, 2.4, 2, kind || D.robe ? sleeve : D.plate ? sleeve : D.skin); m.ball(...H, hg === 'plate' ? 3.2 : 2.6, hg === 'plate' ? 3.2 : 2.6, 2.6, hc); if (hg) m.lathe(H[0] * .85 + el[0] * .15, H[1] * .85 + el[1] * .15, H[2] + 1.4, H[2] + 2.6, () => 3, gear.hands!.rarity ? RARITY_COLOUR[gear.hands!.rarity] : '#e0b45a') }
  if (wp) { weapon(m, wp.base, wp.rarity, long ? add(R, d, hit ? 9 : 5) : R, d, t); if (wp.base === 'Knotted Wraps') weapon(m, wp.base, wp.rarity, L, d, t) }
  if (gear.off) offhand(m, gear.off.base, gear.off.rarity, L)
  // head
  const helm = gear.helm, hw = helm && BASES.find(b => b.name === helm.base)?.weight, ht = helm?.rarity ? RARITY_COLOUR[helm.rarity] : '#e0b45a'
  if (hw === 'plate') { m.lathe(0, 0, HZ - 6, HZ + 2, () => 6.6, STEEL); m.ball(0, 0, HZ + 2, 6.6, 6.6, 6, STEEL); m.box(6.3, 0, HZ - .6, 1.6, 9, 1.8, INKY, -.3); m.lathe(0, 0, HZ + 2.4, HZ + 4, () => 6.9, ht); m.ball(-1, 0, HZ + 8, 3.6, 1, 2, ht) }
  else if (hw === 'mail') { m.ball(0, 0, HZ, 5.6, 5.4, 5.8, D.skin); m.ball(-1.2, 0, HZ + .6, 6.6, 6.8, 6.8, '#8794a4'); m.ball(3, 0, HZ - .4, 3.8, 4.4, 4.6, D.skin); eyes(m, HZ); m.lathe(0, 0, HZ + 2.6, HZ + 4.2, () => 6.7, ht) }
  else if (hw) { m.ball(0, 0, HZ, 5.6, 5.4, 5.8, D.skin); m.ball(-1.4, 0, HZ + .8, 7, 7, 7.2, '#5a4a80'); m.limb([-4, 0, HZ + 5], [-9, 0, HZ + 3], 3, 1, '#5a4a80'); m.ball(3.4, 0, HZ - .6, 3.4, 4.2, 4.4, INKY, -.2); for (const s of [-1.8, 1.8]) m.orb(6.4, s, HZ, .7, ht) }
  else D.head(m, HZ, sw)
  return m.done()
}
export const hero = (l: Look, pose: string, dir: number) => STAFF[l.gear.weapon?.base ?? ''] ? person(DRESS[l.cls], l.gear, pose, dir, 112, 100) : person(DRESS[l.cls], l.gear, pose, dir)

// ---------------------------------------------------------------- creatures
/** pose 0-5 moving, 6-9 idling, 10-11 winding up, 12 striking, 13 holding an attack */
export const POSES = 14
interface P { t: number; move: boolean; wind: number; hit: boolean; g: number; i: number }
const SIZE: Partial<Record<EnemyId, number>> = { mossback: 84, bellows: 80, auditor: 76, ossuarch: 150, tallykeeper: 150, stoker: 160, rootwarden: 92, orchardist: 164 }
/** Two arms and two legs, for anything built like a person. */
function frame(m: Model, p: P, o: { col: string; r: number; hip: number; sh: number; foot?: string; wide?: number; step?: number }) { for (const s of [-1, 1]) { const st = p.move ? sin(p.t) * s : p.hit ? -s * .6 : 0, up = p.move ? Math.max(0, cos(p.t) * s) * 3 : 0, f = st * (o.step ?? 5), w = o.wide ?? 3; m.limb([0, s * w, o.hip], [f * .5 + 1, s * (w + .4), o.hip * .5 + up], o.r, o.r * .85, o.col); m.limb([f * .5 + 1, s * (w + .4), o.hip * .5 + up], [f, s * (w + .4), 2 + up], o.r * .85, o.r * .7, o.col); m.ball(f + 1.3, s * (w + .5), 1.5 + up, o.r * 1.4, o.r, 1.6, o.foot ?? o.col) } }
const arm = (m: Model, a: V3, h: V3, r: number, col: string, s: number) => { const e: V3 = [(a[0] + h[0]) / 2 - 1, (a[1] + h[1]) / 2 + s * 2, (a[2] + h[2]) / 2]; m.limb(a, e, r, r * .85, col); m.limb(e, h, r * .85, r * .7, col) }
const fire = (m: Model, f: number, s: number, z: number, r: number, i: number, cold = false) => { for (let k = 0; k < 4; k++) { const q = (k * .27 + i * .19) % 1; m.orb(f + sin(k * 2.1 + i * 1.7) * r * .5 * q - q * 1.5, s + cos(k * 1.7 + i * 2.3) * r * .5 * q, z + q * r * 2.6, r * (1 - q * .75), (cold ? ['#e4fff8', '#7df0d2', '#2fa593'] : ['#fff0b0', '#ffc04e', '#ff7a35'])[Math.min(2, Math.floor(q * 3))]!) } }

const CREATURE: Record<EnemyId, (m: Model, p: P) => void> = {
  // ---- Drowned Ossuary: drowned bone, verdigris, cold light
  rustling: (m, p) => { // a small skeleton in rusted scraps, sword out
    m.lean = p.move ? .14 : .05; frame(m, p, { col: BONE, r: 1.4, hip: 10, sh: 20 }); m.dz = p.move ? Math.abs(sin(p.t)) : p.g * .3
    m.lathe(0, 0, 9, 12, () => 3.4, '#8a4a30', 1.2); m.limb([0, 0, 10], [0, 0, 20], 1.2, 1.2, BONE); for (const z of [14, 16.4, 18.8]) m.lathe(0, 0, z, z + 1.1, () => 4.2, BONE, 1.25, 0, false)
    m.ball(0, -5.4, 20.4, 3.4, 3.2, 2.6, '#b5613c'); const w = p.wind, H: V3 = p.hit ? [12, 0, 15] : w ? [-4, 8, 26] : [5, 7, 14]; arm(m, [0, 5, 19.6], H, 1.4, BONE, 1); arm(m, [0, -5, 19], [4, -7, 13], 1.4, BONE, -1); m.slab(H, add(H, p.hit ? n3(1, -.4, -.1) : w ? n3(-.5, .2, .9) : n3(.8, .2, .5), 14), [0, .3, 1], 1.5, .6, .5, '#b7c0b8', .1)
    m.ball(1.2, 0, 25.4, 4.8, 4.5, 4.7, '#e6dcba'); m.box(4, 0, 20.6, 3, 4.4, 2, '#cfc39c'); for (const s of [-1.9, 1.9]) { m.ball(5, s, 25, 1.2, 1.3, 1.5, INKY, -.3); m.orb(5.8, s, 25, .6, '#7df0d2') } m.lathe(0, 0, 27.4, 29.8, t => 5 - t * 1.6, '#a3573a')
  },
  gravebow: (m, p) => { // a tall hooded archer
    m.lean = .04; frame(m, p, { col: '#8f8a72', r: 1.6, hip: 13, sh: 26 }); m.dz = p.move ? Math.abs(sin(p.t)) : p.g * .4; m.lathe(0, 0, 6, 26, (t, a) => 7 - t * 2.6 + sin(a * 5) * .6, '#2f6f68', 1.1, 0, true, t => -(1 - t) * (1 + p.g))
    m.ball(0, 0, 31, 5.8, 5.8, 6.4, '#2a625e'); m.limb([-3, 0, 34], [-8, 0, 31], 2.6, .8, '#2a625e'); m.ball(3, 0, 30.4, 3.6, 4, 4.4, INKY, -.2); for (const s of [-1.7, 1.7]) m.orb(6, s, 31, .8, '#9dffe6')
    const pull = p.wind ? 7 : 0; arm(m, [0, -5, 24], [11, -2, 23], 1.7, BONE, -1); arm(m, [0, 5, 24], [9 - pull * 1.4, 3, 23], 1.7, BONE, 1); let q: V3 = [11, -2, 11]; for (let i = 1; i <= 8; i++) { const u = i / 8, b: V3 = [11 + sin(u * Math.PI) * 5 - 1, -2, 11 + u * 25]; m.limb(q, b, 1, 1, '#a9773e'); q = b } const nock: V3 = [9.5 - pull * 1.4, 0, 23]; m.limb([10, -2, 11], nock, .35, .35, '#eef8ee', .3); m.limb([10, -2, 36], nock, .35, .35, '#eef8ee', .3)
    if (!p.hit) { m.limb(nock, [19 - pull, -1.6, 23], .5, .5, '#e8dcb4', .2); if (p.wind) m.orb(19 - pull, -1.6, 23, 1.7, '#9dffe6') } for (let i = 0; i < 4; i++) m.limb([-5, 2 + i * .8, 14], [-7, 4 + i * 1.2, 29], .6, .6, i % 2 ? '#e8dcb4' : '#b0483e')
  },
  gulper: (m, p) => { // a fat toad
    const y = p.move ? Math.max(0, sin(p.t)) * 5 : 0, puff = p.wind ? 2.4 + p.wind : p.hit ? -1 : p.g * .5, s0 = '#3f9478'; for (const s of [-1, 1]) { m.limb([-5, s * 8, 6 + y], [-9 + y, s * 12, 3 + y * .5], 4.4, 3, s0); m.ball(-6 + y, s * 13, 1.4, 5, 2.4, 1.6, '#2f7462'); m.limb([6, s * 7, 6 + y], [9, s * 9, 1.6 + y * .4], 2.6, 1.8, s0); m.ball(10.4, s * 9.4, 1.2 + y * .4, 3, 2.4, 1.2, '#2f7462') }
    m.dz = y; m.ball(-1, 0, 9, 12, 11.4, 8.6, s0); m.ball(5, 0, 7 - puff * .2, 7.4 + puff, 8 + puff, 5.6 + puff * .6, '#e2dea0'); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = Math.sqrt(i / 12) * 8; m.ball(-3 + cos(a) * r, sin(a) * r, 9 + Math.sqrt(Math.max(0, 1 - (r / 12) ** 2)) * 8.2, 1.6, 1.6, 1.1, i % 3 ? '#66b88e' : '#d8c25a') }
    for (const s of [-1, 1]) { m.ball(6, s * 5.4, 16, 3.6, 3.4, 3.8, s0); m.ball(8, s * 6, 16.6, 2.3, 2.3, 2.5, '#ffd65e', .12); m.ball(9.8, s * 6.3, 16.7, .8, .7, 2, INKY, -.3) } if (p.wind || p.hit) { m.ball(10.6, 0, 10, 3, 5.6, p.hit ? 3.6 : 2, '#7d2440', -.1); if (p.wind) m.orb(12, 0, 10, 2, '#8ff5e0') } else m.slab([12.6, -6, 10.6], [12.6, 6, 10.6], [0, 0, 1], .4, .4, .5, INKY, -.3)
  },
  mossback: (m, p) => { // boulders walking on boulders, a garden on its shoulders
    const st = '#8a8f9c', dk = '#696d7c', lift = p.wind ? 14 + p.wind * 2 : p.hit ? -8 : 0; for (const s of [-1, 1]) { const f = p.move ? sin(p.t) * s * 5 : 0; m.ball(f, s * 7, 4 + (p.move ? Math.max(0, cos(p.t) * s) * 3 : 0), 6, 5.4, 5, dk) } m.dz = p.move ? Math.abs(sin(p.t)) * 1.4 : p.g * .5
    m.ball(0, 0, 16, 11, 13.4, 10, st); m.ball(3, -5, 19, 8, 8, 7.4, '#9aa0ac'); m.ball(2, 7, 18, 7.4, 7.4, 7, dk); for (const s of [-1, 1]) { const H: V3 = p.hit ? [13, s * 9, 5] : p.wind ? [2, s * 14, 20 + lift] : [5, s * 18, 8 + (p.move ? sin(p.t) * s * 2 : 0)]; m.ball((H[0]) / 2, (s * 13 + H[1]) / 2, (19 + H[2]) / 2 + 1, 5, 5, 5, dk); m.ball(...H, 6.8, 6.4, 6.6, st) }
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(i / 22) * 11; m.ball(cos(a) * r * .85 - 2, sin(a) * r, 17 + Math.sqrt(Math.max(0, 1 - (r / 13) ** 2)) * 9.4, 2.7, 2.7, 1.8, i % 3 ? '#62a848' : '#83c65a') } for (const [a, b, c] of [[-4, 6, '#ff9fbd'], [-6, -3, '#ffe27a'], [1, -8, '#ffffff'], [-1, 2, '#ff9fbd']] as const) m.ball(a, b, 27.4, 1.5, 1.5, 1.3, c, .15)
    m.ball(9, 0, 17, 4.6, 6.4, 5, st); for (const s of [-2.6, 2.6]) m.orb(13, s, 18, 1.3, p.wind || p.hit ? '#ff6a4a' : '#ffd65e')
  },
  rimecaller: (m, p) => { // a drifting ice saint with a crown of spikes
    m.dz = 3 + p.g * 1.4; m.lathe(0, 0, -1, 24, (t, a) => 8 - t * 3.6 + sin(a * 6 + p.t) * .8 * (1 - t), '#4f9cc4', 1.05, 0, true, t => -(1 - t) * (p.move ? 4 : 1)); m.lathe(0, 0, 20, 26, t => 8.4 - t * 3, '#dff4fa', 1.1)
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [2, s * 11, 33] : p.hit ? [13, s * 5, 22] : [7, s * 8, 17 + p.g]; arm(m, [0, s * 6, 23], H, 2, '#8fd2ec', s); m.ball(...H, 2, 2, 2, '#e9fbff'); if (p.wind) m.orb(H[0], H[1], H[2] + 4, 1.6 + p.wind, '#d8f8ff') } m.ball(0, 0, 30, 5.6, 5.4, 6, '#e6f6fa'); for (const s of [-2, 2]) m.ball(5, s, 30, .9, 1.2, 1.9, '#1d4a6e', -.2); m.ball(5.2, 0, 26.6, .8, 1.3, p.wind || p.hit ? 2 : .8, '#1d4a6e', -.2)
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI2, k = i % 2 ? 8 : 12; m.limb([cos(a) * 4.6, sin(a) * 4.6, 33], [cos(a) * 8.6 - 1, sin(a) * 8.6, 33 + k], 1.5, .3, i % 2 ? '#9fe3ff' : '#d8f8ff', .08) } for (let i = 0; i < 3; i++) { const a = p.t + i * 2.1; m.ball(cos(a) * 12, sin(a) * 12, 12 + i * 4, 1.3, 1.3, 2.4, '#bff0ff', .12) }
  },
  ossuarch: (m, p) => { // a crab made of a giant skull
    const b = '#ddd2ae', d = '#a79d7e'; m.dz = 0; for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, k = i % 3 - 1, a = p.move ? sin(p.t + i * 2.1) : 0, up = Math.max(0, a) * 6, kn: V3 = [k * 15, s * 29, 26 + up], ft: V3 = [k * 21 + a * 6, s * 42, up]; m.limb([k * 9, s * 16, 17], kn, 4.4, 3.4, d); m.ball(...kn, 4.2, 4.2, 4.2, b); m.limb(kn, ft, 3.4, 1, b) }
    m.dz = p.g * 1.2 + (p.wind ? -3 : 0); m.ball(-8, 0, 21, 22, 24, 17, d); for (let i = 0; i < 9; i++) { const a = 1.9 + i / 8 * 2.5, f = cos(a) * 21 - 6, s = sin(a) * 23; m.ball(f, s, 28, 5.4, 5.4, 5.4, i % 2 ? '#c9bd98' : '#e8dfc2'); m.ball(f + cos(a) * 4.6, s + sin(a) * 4.6 + 1.4, 28.6, 1.4, 1.4, 1.8, INKY, -.3); m.ball(f + cos(a) * 4.6 + 1.6, s + sin(a) * 4.6 - 1, 28.6, 1.4, 1.4, 1.8, INKY, -.3) }
    m.ball(6, 0, 29, 19, 18, 16.4, b); m.ball(20, 0, 18, 8, 11, 6, '#cdc19c'); for (const s of [-1, 1]) { m.ball(20.6, s * 7.6, 30, 5.4, 5.4, 6, INKY, -.3); m.orb(24.8, s * 7.4, 30, 2.6, p.wind ? '#ff8a6a' : '#7df0d2') } m.ball(25, 0, 23.6, 1.6, 2, 2.4, INKY, -.3); const jaw = p.wind || p.hit ? 5 : 1; for (let i = -3; i <= 3; i++) { m.box(26.6 - i * i * .4, i * 2.8, 16, 1.6, 2, 3, '#fff6dc', .1); m.box(25 - i * i * .4, i * 2.6, 11.6 - jaw, 1.6, 2, 2.6, '#fff6dc', .05) } m.ball(17, 0, 10.6 - jaw, 9, 9, 3, d)
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [16, s * 32, 52] : p.hit ? [44, s * 9, 14] : [31, s * 27, 21 + p.g * 2 * s], el: V3 = [16, s * 34, p.wind ? 36 : 27]; m.limb([4, s * 19, 22], el, 5, 5, d); m.limb(el, H, 5, 6, b); m.ball(...H, 7.4, 6.6, 7, b); const o = p.wind ? 5 : 2; m.limb([H[0] + 3, H[1] + s * 2, H[2] + 2], [H[0] + 17, H[1] + s * o - s * 3, H[2] + o], 5, 1.2, b); m.limb([H[0] + 3, H[1] - s * 3, H[2] - 2], [H[0] + 15, H[1] - s * o - s * 3, H[2] - o], 4, 1, '#c9bd98') }
    for (let i = 0; i < 6; i++) { const f = -8 + (i % 3) * 8, s = i < 3 ? -7 : 7; m.lathe(f, s, 40, 46 + i % 2 * 3, () => 2.4, '#f0e6cc'); fire(m, f, s, 48 + i % 2 * 3, 2.2, p.i + i, true) } for (let i = 0; i < 7; i++) m.limb([-16 + i * 5, 21, 20], [-18 + i * 5, 24, 6 + hash(i, 1, 1) * 8], 1.3, .7, '#4f9468')
  },
  // ---- Violet Counting House: ink, brass, paper
  snuffer: (m, p) => { // a robed thing with a candle snuffer for a head and a long hooked chain
    m.dz = 1.5 + p.g; m.lathe(0, 0, 0, 25, (t, a) => 8.4 - t * 4 + sin(a * 5 + p.t) * .9 * (1 - t), '#5f55a8', 1, 0, true, t => -(1 - t) * (p.move ? 4 : 1)); m.lathe(0, 0, 24, 40, t => 8 - t * 6.8, BRASS); m.lathe(0, 0, 23.4, 25.6, () => 8.6, '#eec46a'); m.ball(0, 0, 41, 1.8, 1.8, 1.8, '#eec46a'); m.ball(1.6, 0, 22.4, 5.6, 5.4, 4, INKY, -.3); for (const s of [-2.2, 2.2]) m.orb(6.6, s, 22.6, 1.1, '#e0a8ff')
    const H: V3 = p.wind ? [-6, 10, 27] : p.hit ? [14, 2, 19] : [7, 8, 15]; arm(m, [0, 5, 20], H, 2, '#5f55a8', 1); arm(m, [0, -5, 20], [6, -7, 14], 2, '#5f55a8', -1); let q = H; for (let i = 1; i < 7; i++) { const b: V3 = p.hit ? [14 + i * 3.4, 2 + sin(i) * 1, 19 - i * .7] : p.wind ? [H[0] - i * 1.6, 10 + sin(i + p.i) * 3, 27 - i * 2.6] : [7 + sin(i * .9 + p.t) * 1.4, 8 + i * .4, 15 - i * 2]; m.limb(q, b, .7, .7, '#c9b7e8'); q = b } m.limb(q, [q[0] + 3, q[1], q[2] + 3], 1.3, .5, '#eef0ff', .1)
  },
  repossessor: (m, p) => { // top hat, tailcoat, sack over the shoulder
    frame(m, p, { col: '#2f2645', r: 1.7, hip: 14, sh: 26, foot: '#e2607f', step: 7 }); m.dz = p.move ? Math.abs(sin(p.t)) * 1.4 : p.g * .4; m.lean = p.move ? .14 : .04; const c = '#6b4f96'; m.lathe(0, 0, 12, 26, t => 4.6 + t * .4, c, 1.25); for (const s of [-1, 1]) m.slab([-3.4, s * 3, 13], [-7 - p.g, s * 4, 4], [0, 1, 0], 2.6, 1, .6, c); m.slab([5, 0, 14], [5, 0, 25], [0, 1, 0], 1.8, 2.4, .4, '#f7eee2'); m.slab([5.5, 0, 17], [5.4, 0, 24], [0, 1, 0], .8, .8, .4, '#e03a52')
    m.ball(-8, -5, 24, 7.4, 7.4, 8, '#b98c52'); m.lathe(-6, -4, 30, 33, t => 2.4 + t, '#cfa468'); m.orb(-9, -8, 29, 1.5, '#ffdc6a'); m.orb(-5, -10, 27, 1.2, '#ffdc6a'); arm(m, [0, -5, 24], [-3, -6, 29], 1.9, c, -1); const H: V3 = p.wind ? [0, 11, 33] : p.hit ? [17, 1, 21] : [9, 7, 17]; arm(m, [0, 5, 24], H, 1.9, c, 1); for (let i = -1; i < 3; i++) m.limb(H, [H[0] + 5, H[1] + i * 1.7, H[2] + (p.wind ? 4 : -1)], .8, .3, '#fff6ff', .1)
    m.ball(0, 0, 31, 5, 4.8, 5.4, '#f7f0f8'); for (const s of [-2, 2]) m.ball(4.6, s, 31.4, .7, 1.1, .8, INKY, -.3); m.slab([4.8, -2.6, 28.6], [4.8, 2.6, 28.6], [0, 0, 1], .6, .6, .4, '#b01c3e'); m.lathe(0, 0, 34, 35.2, () => 8.2, '#37294f'); m.lathe(0, 0, 35, 44, t => 5 + t * .6, '#37294f'); m.lathe(0, 0, 35.4, 37.2, () => 5.4, '#e2607f')
  },
  inkling: (m, p) => { // a blot with eyes
    const q = p.wind ? 1.3 : p.hit ? .75 : 1 + p.g * .1, r = 7.4 / Math.sqrt(q), hop = p.move ? Math.max(0, sin(p.t)) * 5 : 0; for (let i = 0; i < 7; i++) { const a = i / 7 * PI2 + .3; m.ball(cos(a) * (r + 2), sin(a) * (r + 2), .9, 2.8, 2.8, 1, '#3a2f7a') } m.dz = hop; m.lathe(0, 0, 0, 16 * q, t => r * Math.sqrt(Math.max(0, 1 - t * t)) * (1.05 - t * .1), '#4a3da0', 1, 0, false); m.limb([-2, 0, 14 * q], [-6 - p.g * 2, 0, 19 * q], 2.4, .6, '#4a3da0'); m.ball(-2, -3, 13 * q, 2, 1.4, 1, '#c3b5ff', .2)
    for (const s of [-1, 1]) { m.ball(5.6, s * 3, 9 * q, 2.2, 2.5, 3, '#fff8e6', .16); m.ball(7.6, s * 2.8, 9 * q, .8, 1.1, 1.6, INKY, -.3) } if (p.wind || p.hit) m.ball(7, 0, 4.6, 1.4, 3, 1.8, '#ff6f96')
  },
  auditor: (m, p) => { // a robe carrying one enormous eye
    m.dz = 2 + p.g; m.lathe(0, 0, 0, 27, (t, a) => 9.6 - t * 3.6 + sin(a * 6) * .5, '#96486e', 1.1, 0, true, t => -(1 - t) * (p.move ? 3 : .6)); m.slab([9.6, 0, 1], [6.4, 0, 26], [0, 1, 0], 2.6, 2.2, .6, '#f2e4bc'); for (let i = 0; i < 5; i++) m.slab([9.4 - i * .55, 0, 4 + i * 4.4], [9.4 - i * .55, 0, 5 + i * 4.4], [0, 1, 0], 1.6, 1.6, .9, '#9a3a4c'); m.lathe(0, 0, 23, 27.4, t => 9 - t * 3, BRASS, 1.15)
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [5, s * 11, 34] : [8, s * 10, 16 + p.g * s]; arm(m, [0, s * 7, 23], H, 2.5, '#96486e', s); m.ball(...H, 2.1, 2.1, 2.1, '#f7eee2') } m.ball(0, 0, 37, 10, 10, 10, '#f7f0e2'); m.lathe(-1, 0, 34.6, 38.6, () => 10.6, BRASS, 1, 0, false); m.ball(7, 0, 37, 4.6, 6, 6, p.wind || p.hit ? '#ffcf4e' : '#a05cf0', .06); m.ball(10.4, 0, 37, 1.7, 2.8, 2.8, INKY, -.3); m.orb(11, -2, 39.4, 1.1, '#ffffff'); if (p.wind || p.hit) m.orb(12, 0, 37, 1.6 + p.wind, '#fff3b0'); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2 + p.t * .5; m.ball(cos(a) * 13, sin(a) * 13, 44 + sin(a * 2) * 2, 1.3, 1.3, 1.3, '#ffd978', .1) }
  },
  quillhand: (m, p) => { // a clerk with a fan of quills, throwing pens
    frame(m, p, { col: '#3f3860', r: 1.6, hip: 11, sh: 22 }); m.dz = p.move ? Math.abs(sin(p.t)) : p.g * .4; m.lean = .1; m.lathe(0, 0, 7, 22, (t, a) => 6.6 - t * 1.8, '#4f7fb0', 1.15); m.slab([6, 0, 8], [5, 0, 21], [0, 1, 0], 2, 2, .4, '#f2e4bc'); for (let i = -3; i <= 3; i++) { m.slab([-4, i, 20], [-9 - Math.abs(i) * -.6, i * 4.6, 36 - Math.abs(i) * 2.4], [0, 1, .2], .6, 2.2, .4, i % 2 ? '#f7f0ff' : '#d9a0ff', .08) }
    const H: V3 = p.wind ? [-5, 9, 29] : p.hit ? [14, 2, 19] : [6, 7, 14]; arm(m, [0, 5, 20], H, 1.8, '#4f7fb0', 1); arm(m, [0, -5, 20], [7, -6, 15], 1.8, '#4f7fb0', -1); m.slab([7, -6, 13], [7, -6, 19], [1, 0, 0], 2.6, 2.6, .8, '#8a3f56'); if (!p.hit) for (const k of [-1, 0, 1]) m.limb(H, [H[0] + (p.wind ? -3 : 5), H[1] + k * 2, H[2] + 6], .6, .3, '#ffffff', .2)
    m.ball(0, 0, 27, 5.2, 5, 5.4, '#e8d9c8'); m.ball(-1, 0, 29, 5.6, 5.6, 4.6, '#3f3860'); for (const s of [-2.2, 2.2]) { m.ball(5, s, 27, .8, 1.9, 1.9, '#fff3b0', .15); m.ball(5.8, s, 27, .5, .7, .8, INKY, -.3) } m.limb([6, 0, 24.6], [8, 0, 24], 1, .6, '#d9a88c')
  },
  tallykeeper: (m, p) => { // the abacus giant
    m.dz = p.g * 1.4 + 2; m.lathe(0, 0, -2, 44, (t, a) => 27 - t * 10 + sin(a * 8 + p.t * .5) * 1.2 * (1 - t), '#5a4694', 1.1, 0, true, t => -(1 - t) * (p.move ? 4 : 0)); for (let i = 0; i < 26; i++) { const a = i * 2.4, z = 4 + (i * 7) % 26, r = 27.4 - z / 46 * 10; m.slab([cos(a) * r, sin(a) * r * 1.1, z], [cos(a) * (r - 1.4), sin(a) * (r - 1.4) * 1.1, z + 6], [-sin(a), cos(a), 0], 2.4, 2.4, .5, i % 3 ? '#efe2c2' : '#d2c0a0') }
    for (const s of [-1, 1]) m.limb([14, s * 17, 20], [9, s * 17, 58], 2.4, 2.4, '#8a5a42'); for (let j = 0; j < 5; j++) { const z = 24 + j * 7.4, f = 14.4 - j * 1.1; m.limb([f, -17, z], [f, 17, z], .8, .8, '#f0cd7a'); const sh = sin(p.t + j * 1.3) * 3 + (p.hit ? 4 : 0); for (let i = 0; i < 5; i++) m.ball(f + .8, -11 + i * 4 + sh + (i > 2 ? 4 : 0), z, 2.7, 1.9, 2.9, ['#f0617f', '#ffd24f', '#6fe6c4', '#d08bff', '#fff3dc'][j]!, .06) }
    m.limb([6, -20, 58], [6, 20, 58], 4, 4, '#8a5a42'); for (const s of [-1, 1]) { m.ball(0, s * 22, 54, 9, 8, 8, '#8a5a42'); const H: V3 = p.wind ? [12, s * 32, 74] : p.hit ? [40, s * 14, 20] : [20, s * 34, 30 + p.g * 3 * s], el: V3 = [6, s * 34, p.wind ? 60 : 42]; m.limb([0, s * 24, 53], el, 6.4, 5.4, '#6d56ac'); m.limb(el, H, 5.4, 5, '#6d56ac'); m.ball(...H, 6.6, 6.6, 6.2, BRASS); for (let i = -2; i < 3; i++) m.limb([H[0] + 3, H[1] + i * 2.4, H[2]], [H[0] + 11, H[1] + i * 3, H[2] - 5], 1.9, .7, '#eec46a') }
    m.ball(2, 0, 72, 13, 14, 14, BRASS); m.lathe(2, 0, 68, 76, () => 14.8, '#8d7040'); for (let i = 0; i < 10; i++) { const a = i / 10 * PI2; m.ball(2 + cos(a) * 15, sin(a) * 15, 72, 1.6, 1.6, 1.6, '#ffe08a') } m.ball(11, 0, 72, 6, 8.4, 8.4, INKY, -.25); for (let i = 0; i < 4; i++) { const a = p.t * .5 + i * 1.571; m.limb([16.6, 0, 72], [16, cos(a) * 10, 72 + sin(a) * 10], 1.5, 1.2, '#5fe6c4', .1) } m.orb(17.6, 0, 72, 2.8 + p.wind, '#d8fff2'); for (let i = -2; i < 3; i++) m.limb([-3, i * 4, 84], [-6, i * 6.4, 93 - Math.abs(i) * 2], 1.6, .7, '#eec46a')
  },
  // ---- The Kiln Below: brick, glass, live fire
  cinderjack: (m, p) => { // a lean burning hound
    const f = '#5a3a44', r = p.move ? sin(p.t) : 0; for (const [a, s, ph] of [[8, -1, 0], [8, 1, 3.14], [-8, -1, 3.6], [-8, 1, .5]] as const) { const q = p.move ? sin(p.t + ph) : p.hit ? (a > 0 ? 1 : -1) : 0; m.limb([a, s * 3.6, 10], [a + q * 4 - 1, s * 4, 5.4], 2.4, 1.7, f); m.limb([a + q * 4 - 1, s * 4, 5.4], [a + q * 6, s * 4, 1 + Math.max(0, p.move ? cos(p.t + ph) : 0) * 2], 1.6, 1.4, '#ff8b3d') } m.dz = Math.abs(r) * 1.6 - (p.wind ? 2.4 : 0) + (p.hit ? 3 : 0)
    m.limb([-9, 0, 12], [8, 0, 13], 4.4, 5.6, f); for (let i = 0; i < 6; i++) { const x = -9 + i * 3.6; fire(m, x, 0, 16, 2.4, p.i + i) } for (let i = 0; i < 4; i++) m.lathe(-6 + i * 3.6, 0, 9, 9.8, () => .1, '#ff8b3d'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.limb([-6 + i * 3.8, s * 4.6, 15], [-5 + i * 3.8, s * 5.2, 9.6], .7, .6, '#ffb04a', .3)
    const hz = p.wind ? 13 : 18; m.limb([9, 0, 14], [14, 0, hz], 4, 4, f); m.ball(15, 0, hz, 5.2, 4.6, 4.6, f); m.limb([18, 0, hz - 1], [23, 0, hz - 1.4], 2.8, 1.9, f); m.limb([18, 0, hz - 3], [21, 0, hz - (p.wind || p.hit ? 6 : 4)], 1.6, 1.2, '#ff9b3d', .2); for (const s of [-1, 1]) { m.limb([13, s * 3, hz + 3], [10.6, s * 4.4, hz + 8.6], 1.9, .5, f); m.orb(18.4, s * 2.8, hz + 1, 1, '#fff0b0') } fire(m, -13, 0, 13, 2.6, p.i + 3); m.lathe(10.6, 0, 12, 14, () => 5.6, '#a8aebb')
  },
  potling: (m, p) => { // a clay pot that runs
    for (const s of [-1, 1]) { const q = p.move ? sin(p.t) * s * 4 : 0; m.limb([0, s * 3, 5], [q, s * 3.4, 1.6 + (p.move ? Math.max(0, cos(p.t) * s) * 3 : 0)], 1.7, 1.6, '#7a4030'); m.ball(q + 1, s * 3.4, 1.2, 2.6, 1.8, 1.3, '#7a4030') } m.dz = p.move ? Math.abs(sin(p.t)) * 2 : p.g * .3; m.lathe(0, 0, 3, 17, t => 5 + sin(t * 2.7) * 4.4 - t * .6, '#cf6f44'); m.lathe(0, 0, 16.6, 19, t => 5.4 + t, '#e58a58'); m.lathe(0, 0, 12.6, 14, () => 9.1, '#8a4030', 1, 0, false); m.ball(0, 0, 18.8, 4.8, 4.8, .6, '#ffb347', .3); fire(m, 0, 0, 19, 3, p.i)
    for (const s of [-1, 1]) { m.ball(7.8, s * 3, 11, 1.6, 1.9, 2.4, INKY, -.3); m.orb(9, s * 3, 11.4, .8, '#ffe08a'); m.limb([0, s * 8.4, 10], [p.hit ? 8 : 3, s * (p.wind ? 11 : 11.4), p.wind ? 18 : 6], 1.5, 1.3, '#7a4030') } m.ball(8.4, 0, 7, .9, 2.4, p.wind || p.hit ? 1.9 : .8, '#ffb347', .3); for (const [a, z, b, y] of [[.9, 13, 1.3, 7], [-1.1, 6, -.7, 12], [2.4, 14, 2.7, 6], [4, 12, 3.6, 5]] as const) m.limb([cos(a) * 9, sin(a) * 9, z], [cos(b) * 9, sin(b) * 9, y], .6, .5, '#ffb347', .4)
  },
  bellows: (m, p) => { // a walking bellows: leather lungs, brass snout
    const q = p.wind ? 5 : p.hit ? -4 : p.g * 1.5; for (const s of [-1, 1]) { const st = p.move ? sin(p.t) * s * 4 : 0; m.limb([0, s * 7, 9], [st, s * 8, 3], 4.4, 4, '#5a4a58'); m.ball(st + 1.4, s * 8.2, 2, 5.4, 4.2, 2.2, '#463c50') } m.dz = p.move ? Math.abs(sin(p.t)) : 0; for (let i = 0; i < 5; i++) m.ball(-2, 0, 11 + i * (4 + q * .3), 11 - Math.abs(i - 2) * .8 + q * .5, 13 - Math.abs(i - 2) * .8 + q * .5, 3.6, i % 2 ? '#a0583e' : '#c0724e'); const top = 11 + 5 * (4 + q * .3); m.lathe(-2, 0, top - 2, top + 1, () => 10.6, '#8a5f42', 1.15); m.lathe(-2, 0, top + .6, top + 1.6, () => 8.6, BRASS, 1.15); for (const s of [-1, 1]) m.limb([-6, s * 7, top + 1], [-10, s * 9, top + 8 + q * .4], 1.8, 1.6, '#8a5f42')
    m.limb([8, 0, 17], [16, 0, 15], 5, 4, BRASS); m.limb([16, 0, 15], [22, 0, 14.6], 3.4, 4.8, '#eec46a'); m.orb(23.6, 0, 14.6, p.wind || p.hit ? 3.8 : 2.8, p.wind || p.hit ? '#fff0b0' : '#ff8b3d'); for (const s of [-1, 1]) { m.ball(8.6, s * 5, 25, 2.4, 2.6, 2.8, '#fff3dc', .12); m.ball(10.8, s * 5, 25, .7, 1.1, 1.5, INKY, -.3) }
  },
  glasswright: (m, p) => { // a slim glass figure with fire inside and a blowpipe
    const g = '#7fdcc8'; frame(m, p, { col: g, r: 1.7, hip: 13, sh: 26, step: 6 }); m.dz = p.move ? Math.abs(sin(p.t)) : p.g * .5; m.lathe(0, 0, 12, 26, t => 3.4 + Math.abs(t - .35) * 4, g, 1.25); m.orb(3.6, 0, 20.4, 2.7, '#ff9b4a'); m.orb(5, 0, 20.6, 1.4, '#fff0b0'); m.ball(0, 0, 31, 5, 4.8, 5.4, g); m.orb(3.6, 0, 31, 2.2, '#ffb35a'); for (let i = 0; i < 7; i++) { const a = i / 7 * PI2; m.limb([cos(a) * 3, sin(a) * 3, 34], [cos(a) * 6.4 - 2, sin(a) * 6.4, 42 + i % 2 * 3], 1.5, .3, i % 2 ? '#c8fff0' : '#ff9b6a', .08) }
    const H: V3 = p.wind ? [2, 9, 32] : p.hit ? [14, 2, 23] : [8, 6, 19]; arm(m, [0, 5, 24], H, 1.6, g, 1); arm(m, [0, -5, 24], [H[0] - 3, H[1] - 7, H[2] - 2], 1.6, g, -1); const d = p.wind ? n3(-.2, 0, 1) : p.hit ? n3(1, 0, -.05) : n3(.8, 0, .5); m.limb(add(H, d, -9), add(H, d, 11), .8, .8, STEEL); const e = add(H, d, 14); m.orb(...e, p.wind ? 4 + p.wind * .5 : 3, '#ffc45e'); m.orb(...add(e, [0, 0, 1.6]), 1.5, '#fff6d8')
  },
  // ---- The Pale Orchard: white bark, blossom, golden fruit
  windfall: (m, p) => { // fallen fruit with a face, on twig legs
    const gold = '#f0b83e', hop = p.move ? Math.max(0, sin(p.t)) * 4 : p.hit ? 7 : 0, sq = p.wind ? .72 : 1; for (const s of [-1, 1]) for (const k of [-1, 1]) { const q = p.move ? sin(p.t + k) * s * 3 : 0; m.limb([k * 4, s * 5, 5 * sq + hop], [k * 8 + q, s * 9, hop * .4 + 1], 1.1, .7, '#cfc6b4') } m.dz = hop
    m.ball(0, 0, 9 * sq, 7.6, 7.8, 7.4 * sq, gold); m.ball(-3, -3, 12 * sq, 3.4, 3, 2.4, '#ffe08a', .15); m.ball(-3.4, 4, 8 * sq, 3.6, 3.2, 3.6, '#9a5a3a'); m.limb([0, 0, 15 * sq], [-2, 1, 20 * sq], .9, .7, '#8d7a66'); m.slab([-2, 1, 19 * sq], [-7, 4, 21 * sq], [0, 1, 0], 2.4, .8, .4, '#ffc2d4')
    for (const s of [-1, 1]) { m.ball(6.4, s * 2.8, 10.4 * sq, 1.7, 1.7, 2.1, INKY, -.3); m.orb(7.8, s * 2.8, 10.8 * sq, .7, '#fff6d8') } m.ball(7, 0, 6 * sq, 1.4, 2.8, p.wind || p.hit ? 2.2 : .8, '#6e2338', -.2)
  },
  hivewife: (m, p) => { // a veiled keeper whose skirt is a hive
    m.dz = p.g * .5; for (let i = 0; i < 6; i++) m.lathe(0, 0, i * 3.6, i * 3.6 + 3.8, () => 10.6 - i * 1.05, i % 2 ? '#d9a648' : '#b9823a', 1.05); m.ball(9.4, 0, 7, 2, 3, 3.4, INKY, -.3); m.orb(10.6, 0, 7, 1.3, '#ffcf5e'); m.lathe(0, 0, 21, 29, t => 4.6 + t, '#f0e8dc', 1.2)
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [3, s * 12, 34] : p.hit ? [13, s * 7, 25] : [6, s * 9, 17]; arm(m, [0, s * 6, 27], H, 1.9, '#f0e8dc', s); m.ball(...H, 2, 2, 2, '#e8c8a8') } m.ball(0, 0, 34, 5, 4.8, 5.4, '#d9cdc4'); m.lathe(0, 0, 28, 38, t => 8.4 - t * 1.6, '#e9e2da', 1, .06); for (const s of [-2.4, 2.4]) m.orb(7.6, s, 34, .9, '#ff9b3d'); m.lathe(0, 0, 38, 39.4, () => 11.4, '#c9a25a'); m.lathe(0, 0, 39, 44, t => 6 - t * 1.6, '#c9a25a')
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + p.i * .9, r = 13 + i % 3 * 2; m.ball(cos(a) * r, sin(a) * r, 14 + i * 4, 1.3, .9, .9, i % 2 ? '#ffd24a' : '#3a2a2a', .15) }
  },
  strawman: (m, p) => { // a scarecrow that came down from its pole
    const st = '#d8bd72'; m.lean = p.move ? .3 : 0; frame(m, p, { col: '#6b6274', r: 1.8, hip: 15, sh: 29, foot: st, step: 9 }); m.dz = p.move ? Math.abs(sin(p.t)) * 2 : 0; m.lathe(0, 0, 12, 29, (t, a) => 6 - t * .8 + sin(a * 7) * .5, '#7d5f78', 1.2); m.slab([6, 2, 17], [5.6, 2, 22], [0, 1, 0], 2, 2, .5, '#b58a4e'); m.limb([0, -17, 27], [0, 17, 27], 1.3, 1.3, WOOD)
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [2, s * 12, 38] : p.hit ? [15, s * 4, 22] : p.move ? [12, s * 8, 27] : [0, s * 19, 27]; m.limb([0, s * 6, 27], H, 2.6, 2.2, '#7d5f78'); for (let i = 0; i < 5; i++) { const a = i * 1.26; m.limb(H, [H[0] + (p.hit || p.move ? 6 : 1), H[1] + s * (p.hit || p.move ? 0 : 5) + cos(a) * 2.6, H[2] + sin(a) * 2.6 - (p.hit ? 2 : 1)], .8, .4, st, .05) } }
    m.ball(1, 0, 35, 6.4, 6.4, 6.4, '#e2cf9f'); m.lathe(0, 0, 28.6, 31, () => 4.4, st); for (const s of [-1, 1]) { m.ball(5, s * 2.3, 36, 1.4, 1.8, 2, INKY, -.35); if (p.move || p.wind || p.hit) m.orb(6.2, s * 2.3, 36, .9, '#ff5a4a') } for (let i = -3; i <= 3; i++) m.limb([5.7, i, 31.8 + Math.abs(i) * .5], [5.7, i, 33.2 + Math.abs(i) * .5], .4, .4, INKY, -.3); m.lathe(-2, 0, 40, 41, () => 7.4, '#8a6a4e'); m.lathe(-2.4, 0, 41, 49, t => 5 - t * 4, '#8a6a4e'); for (let i = 0; i < 7; i++) m.limb([-2, i * 2 - 6, 40], [-3, i * 2.7 - 8, 36.5], .8, .4, st)
  },
  nursebloom: (m, p) => { // a white flower bowed over like someone at a cradle
    const o = p.wind ? 1.2 : p.hit ? 1.35 : 1 + p.g * .06; for (let i = 0; i < 7; i++) { const a = i / 7 * PI2 + (p.move ? sin(p.t + i) * .2 : 0); m.limb([0, 0, 4], [cos(a) * 9, sin(a) * 9, .8], 1.9, .8, '#7d9a6a') } let q: V3 = [-2, 0, 3]; for (let i = 1; i <= 7; i++) { const u = i / 7, b: V3 = [-3 - sin(u * 3) * 4 + u * u * 10, 0, 3 + sin(u * 1.9) * 29]; m.limb(q, b, 2.3, 2.1, '#8fae74'); q = b } for (const s of [-1, 1]) m.slab([-4, s * 2, 14], [2, s * 13, 15 + p.g * 2], [1, 0, 0], 3.4, 1, .6, '#7d9a6a')
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI2, tip: V3 = [q[0] + 6 + cos(a) * 1.5, sin(a) * 11 * o, q[2] - 1 + cos(a) * 10 * o]; m.slab([q[0] + 1, 0, q[2]], tip, [0, cos(a), -sin(a)], 1.6, 3.8, .7, i % 2 ? '#fff3f0' : '#ffd0dc', .06) } m.ball(q[0] + 4, 0, q[2], 4, 4.4, 4.4, '#ffd978', .1); m.orb(q[0] + 7, 0, q[2], p.wind ? 3 : 1.8, '#fff2b8'); for (let i = 0; i < 6; i++) { const u = (i * .27 + p.i * .12) % 1; m.orb(q[0] + 7 + u * 3, sin(i * 2.4) * 9 * u, q[2] - u * 18, .8, '#ffe79a') }
  },
  rootwarden: (m, p) => { // a pale uprooted trunk, with other people's hands
    const b = '#d4ccbd', d = '#8d8478'; for (let i = 0; i < 8; i++) { const a = i / 8 * PI2, q = p.move ? sin(p.t + i * 1.7) * 3 : 0; m.limb([cos(a) * 6, sin(a) * 6, 8], [cos(a) * (15 + q), sin(a) * (15 + q), 1.4 + Math.max(0, q)], 3.4, 1.3, i % 2 ? d : b) } m.dz = p.move ? Math.abs(sin(p.t)) : p.g * .4
    m.lathe(0, 0, 4, 38, (t, a) => 11 - t * 3.4 + sin(a * 5 + t * 6) * 1 + Math.pow(1 - t, 3) * 3, b, 1.12); for (let i = 0; i < 14; i++) { const a = i * 2.4, z = 9 + (i * 5) % 26; m.box(cos(a) * (10.6 - z * .1), sin(a) * (11.6 - z * .1), z, 1.6, 4, 1.1, '#3a3036', -.2) } m.ball(8.6, 0, 27, 3, 4.4, 6, INKY, -.35); for (const s of [-1.8, 1.8]) m.orb(10.8, s, 29, 1.1, p.wind || p.hit ? '#ff7a5a' : '#ffd978'); m.ball(10.4, 0, 23.4, 1.2, 2.4, 1.4, '#6e2338')
    for (const s of [-1, 1]) { const H: V3 = p.wind ? [6, s * 17, 46] : p.hit ? [17, s * 9, 5] : [10, s * 19, 16 + p.g * s]; arm(m, [0, s * 9, 31], H, 4.2, b, s); for (let i = -2; i <= 2; i++) m.limb(H, [H[0] + 6, H[1] + i * 2.2, H[2] + (p.wind ? 4 : -4)], 1.2, .5, d) } for (let i = 0; i < 6; i++) { const a = i * 1.05, e: V3 = [cos(a) * 13 - 2, sin(a) * 14, 47 + i % 2 * 5]; m.limb([cos(a) * 4, sin(a) * 4, 36], e, 1.9, .7, b); m.ball(...e, 4.4, 4.4, 3.2, i % 2 ? '#ffc2d4' : '#fff0ee', .04) }
  },
  orchardist: (m, p) => { // a gardener grown into its own tree, arms full of baskets and shears
    const b = '#ddd5c6', d = '#978d80'; for (let i = 0; i < 12; i++) { const a = i / 12 * PI2, q = p.move ? sin(p.t + i * 2) * 4 : 0; m.limb([cos(a) * 14, sin(a) * 14, 12], [cos(a) * (32 + q), sin(a) * (34 + q), 2 + Math.max(0, q)], 6, 1.8, i % 3 ? b : d) } m.dz = p.g * 1.2
    m.lathe(0, 0, 4, 52, (t, a) => 21 - t * 7 + sin(a * 7 + t * 8) * 1.5 + Math.pow(1 - t, 3) * 6, b, 1.14); m.slab([21, 0, 8], [15.4, 0, 44], [0, 1, 0], 13, 9, 1, '#6f8a5c'); m.slab([22, 0, 20], [20, 0, 31], [0, 1, 0], 7, 7, 1, '#58704a'); for (let i = 0; i < 5; i++) m.orb(22, -5 + i * 2.6, 32 + i % 2, 1.8, '#ffc94e')
    for (const [s, z, fan] of [[-1, 47, 0], [1, 47, 1], [-1, 36, 1], [1, 36, 0]] as const) { const hi = z > 40, H: V3 = p.wind ? [12, s * (hi ? 32 : 38), hi ? 76 : 50] : p.hit ? [38, s * (hi ? 12 : 24), hi ? 24 : 18] : [22, s * (hi ? 37 : 29), (hi ? 42 : 22) + p.g * 2 * s]; arm(m, [2, s * 16, z], H, 5.4, b, s * 3); m.ball(...H, 5, 5, 5, d); if (fan) { const e: V3 = p.wind ? [-.3, 0, 1] : p.hit ? [1, 0, -.1] : [.8, 0, .5]; for (const k of [-1, 1]) m.slab(add(H, e, 3), add(add(H, e, 23), [0, k * (p.wind ? 7 : 3), 0]), [0, 1, 0], 2.6, .8, .7, STEEL, .1) } else { m.lathe(H[0] + 4, H[1], H[2] - 9, H[2] - 1, t => 6 + t * 3, '#b58a4e'); for (let i = 0; i < 6; i++) { const a = i * 1.05; m.orb(H[0] + 4 + cos(a) * 5, H[1] + sin(a) * 5, H[2], 2.6, i % 2 ? '#ffc94e' : '#ffe08a') } } }
    m.ball(6, 0, 61, 11, 11, 12, '#efe6da'); m.ball(11, 0, 58, 7.4, 8, 8, '#e0d4c6'); for (const s of [-1, 1]) { m.ball(15, s * 4.4, 63, 2.6, 2.8, 3.4, INKY, -.3); m.orb(17.4, s * 4.4, 63, 1.4, p.wind ? '#ff7a5a' : '#ffd978') } m.ball(17, 0, 55.4, 1.8, 5.4, p.wind || p.hit ? 4 : 1.2, '#6e2338', -.1); m.lathe(4, 0, 68, 70, () => 19, '#c9a25a'); m.lathe(4, 0, 69, 77, t => 11 - t * 3, '#c9a25a')
    for (let i = 0; i < 11; i++) { const a = i / 11 * PI2, r = 17 + i % 3 * 5, e: V3 = [cos(a) * r - 9, sin(a) * r * 1.25, 82 + i % 4 * 4]; m.limb([-6 + cos(a) * 5, sin(a) * 7, 66], e, 2.8, 1, b); for (let k = 0; k < 3; k++) m.ball(e[0] + cos(k * 2.1 + i) * 4, e[1] + sin(k * 2.1 + i) * 4.6, e[2] + k * 1.6, 5.4, 5.4, 4, (i + k) % 3 ? '#fff0ee' : '#ffc2d4', .03); if (i % 2) m.orb(e[0] + 2, e[1], e[2] - 8, 2.4, '#ffc94e') }
  },
  stoker: (m, p) => { // a brick furnace with arms
    const br = '#b0583c', ir = '#5d5768'; for (const s of [-1, 1]) { const st = p.move ? sin(p.t) * s * 6 : 0; m.limb([0, s * 13, 16], [st, s * 15, 6], 8, 7.4, ir); m.ball(st + 3, s * 15.4, 3.4, 10, 7.6, 4, '#403a4c') } m.dz = p.move ? Math.abs(sin(p.t)) * 1.6 : p.g
    m.lathe(0, 0, 12, 60, (t, a) => { const z = 12 + t * 48, row = Math.floor(z / 5), k = ((a / PI2 * 26 + (row % 2) * .5) % 1 < .12 || z % 5 < .9) ? -.8 : 0; return 19 + sin(t * 2.7) * 9.5 - t * 4 + k }, br, 1.12); m.lathe(0, 0, 11, 15, () => 21, BRASS, 1.12); m.lathe(0, 0, 57, 60, t => 17 - t * 3, BRASS, 1.12)
    m.ball(19, 0, 36, 9, 15, 15, ir); m.ball(23, 0, 36, 7.4, 12, 12, '#ff7a2e', .3); m.ball(26, 0, 33, 5.4, 8, 7.4, '#ffd25e', .4); for (let i = -2; i <= 2; i++) m.limb([30.6 - i * i * .8, i * 4.6, 25], [30.6 - i * i * .8, i * 4.6, 47], 1.1, 1.1, '#2a2236'); m.limb([30.8, -12, 36], [30.8, 12, 36], 1, 1, '#2a2236'); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; m.ball(26, cos(a) * 14, 36 + sin(a) * 14, 1.7, 1.7, 1.7, '#eec46a') }
    for (const s of [-1, 1]) { m.limb([-9, s * 13, 56], [-11, s * 15, 80], 4.6, 4.2, ir); m.lathe(-11, s * 15, 78, 82, () => 5.8, BRASS); fire(m, -11, s * 15, 83, 4.4, p.i + (s > 0 ? 2 : 0)) } m.ball(6, 0, 66, 11, 11.4, 9.4, ir); m.lathe(6, 0, 70, 78, t => 10.4 - t * 6, '#4a4456'); m.lathe(6, 0, 68, 70.4, () => 12, BRASS); m.box(16, 0, 62.6, 3, 16, 4.6, INKY, -.3); for (const s of [-3.8, 3.8]) m.orb(18, s, 65, 2, p.wind ? '#fff0b0' : '#ff9b3d')
    for (const s of [-1, 1]) { const H: V3 = s > 0 ? (p.wind ? [2, 36, 78] : p.hit ? [44, 8, 26] : [22, 36, 30 + p.g * 2]) : p.hit ? [14, -36, 30] : [18, -37, 26 - p.g * 2], el: V3 = [2, s * 39, (H[2] + 50) / 2]; m.ball(0, s * 27, 52, 9.4, 8.4, 9, ir); m.limb([0, s * 28, 51], el, 7.6, 6.4, ir); m.limb(el, H, 6.4, 6, br); m.ball(...H, 7.4, 7, 7, '#403a4c'); if (s > 0) { const d = p.wind ? n3(-.6, 0, .8) : p.hit ? n3(1, -.1, -.35) : n3(.5, .1, .85); m.limb(add(H, d, -18), add(H, d, 24), 1.9, 1.9, WOOD); const e = add(H, d, 26); m.slab(e, add(e, d, 11), [0, 1, 0], 7, 6, 1.4, STEEL); m.ball(...add(e, d, 6), 4.6, 5, 3, '#ff9b3d', .4) } }
  },
}
export const creatureSize = (id: EnemyId) => SIZE[id] ?? 68
/** Shown at about three quarters of model size: readable, and small enough for a crowd. */
export function creature(id: EnemyId, pose: number, dir: number): Solid {
  const boss = !!ENEMIES[id]?.boss, n = creatureSize(id), m = new Model(n, n, dir / DIRS * PI2, boss ? .86 : .92), move = pose < 6, i = move ? pose : pose - 6, t = move ? pose / 6 * PI2 : i / 4 * PI2
  CREATURE[id](m, { t, move, i: pose, wind: pose === 10 ? 1 : pose === 11 ? 2 : 0, hit: pose >= 12, g: sin(t) })
  return m.done('#120c1e', boss ? 4.5 : 3.2)
}
