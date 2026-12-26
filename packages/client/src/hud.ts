// The skill pictures, and the plates that titles are written on. The bar itself is in garden.ts.
import { CLASSES, paysInBlood } from '@underlight/shared'
import type { ClassId, Player, Skill } from '@underlight/shared'
import { dressGarden } from './garden.ts'
import { hash, noise } from './paint.ts'
import { disc, make, outline, R, shade } from './sprites.ts'
import type { Ctx } from './sprites.ts'

const TAU = Math.PI * 2
const line = (c: Ctx, x: number, y: number, x1: number, y1: number, w: number, col: string) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x, y1 - y))); for (let i = 0; i <= n; i++) R(c, x + (x1 - x) * i / n - w / 2, y + (y1 - y) * i / n - w / 2, w, w, col) }
const arc = (c: Ctx, x: number, y: number, r: number, a: number, b: number, w: number, col: string, thin = true) => { const n = Math.ceil(Math.abs(b - a) * r * 1.4); for (let i = 0; i <= n; i++) { const u = i / n, q = Math.max(1, thin ? w * Math.sin(u * Math.PI) : w), t = a + (b - a) * u; R(c, x + Math.cos(t) * r - q / 2, y + Math.sin(t) * r - q / 2, q, q, col) } }
const star = (c: Ctx, x: number, y: number, n: number, r: number, col: string, w = 2, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; line(c, x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35, x + Math.cos(a) * r, y + Math.sin(a) * r, w, col) } }
const coin = (c: Ctx, x: number, y: number, r: number, sq = 1) => { disc(c, x, y, r * sq + 1, r + 1, '#5a3a12'); disc(c, x, y, r * sq, r, '#d99a2b'); disc(c, x - 1, y - 1, r * sq * .75, r * .75, '#f7d767'); if (r > 3) R(c, x - 1, y - r * .4, 2, r * .8, '#8a5a18') }
const man = (c: Ctx, x: number, y: number, col: string, lean = 0) => { disc(c, x + lean * 2, y - 8, 2.5, 2.5, col); line(c, x + lean, y - 5, x, y + 1, 4, col); line(c, x, y + 1, x - 3, y + 6, 2, col); line(c, x, y + 1, x + 3, y + 6, 2, col) }
const shield = (c: Ctx, x: number, y: number, k: number) => { for (let j = -10; j <= 11; j++) { const w = j < 3 ? 8 : 8 * Math.sqrt(Math.max(0, 1 - ((j - 3) / 9) ** 2)); R(c, x - w * k - 1, y + j * k, w * k * 2 + 2, k + .6, '#23293a'); R(c, x - w * k, y + j * k, w * k, k + .6, '#a9bccb'); R(c, x, y + j * k, w * k, k + .6, '#6d8296') } R(c, x - 1, y - 8 * k, 2, 17 * k, '#e6b84c'); R(c, x - 6 * k, y - 2, 12 * k, 2, '#e6b84c'); disc(c, x, y - 1, 2.6, 2.6, '#fff0b8') }
const hill = (c: Ctx, y: number, col: string) => { for (let x = 0; x < 32; x++) R(c, x, y + Math.round(noise(x / 5, 3, 7) * 4), 1, 32, col) }

/** What each skill looks like, in its own colours. 32 pixels square. */
const PICTURE: Record<ClassId, ((c: Ctx) => void)[]> = {
  bulwark: [
    c => { arc(c, 13, 20, 13, -2.6, .5, 5, '#dff0ff'); line(c, 6, 27, 18, 13, 3, '#74492f'); disc(c, 21, 10, 6, 6, '#8a6420'); disc(c, 20, 9, 5, 5, '#e0b45a'); R(c, 17, 6, 3, 2, '#fff0b8') },
    c => { arc(c, 13, 14, 9, 0, 5.2, 4, '#cfe2ee', false); arc(c, 13, 14, 4, 1, 6, 3, '#7ea4bd', false); hill(c, 25, '#4a3d34'); star(c, 24, 24, 7, 8, '#ffe2a0', 2, Math.PI); line(c, 26, 25, 22, 31, 1, '#ffd27a') },
    c => { hill(c, 22, '#4a3d34'); for (const [x, h] of [[5, 6], [11, 10], [18, 15], [26, 20]] as const) for (let j = 0; j < h; j++) { const w = (1 - j / h) * 4 + .6; R(c, x - w, 26 - j, w, 1, '#f1e2c2'); R(c, x, 26 - j, w, 1, '#8b7355') } line(c, 1, 28, 30, 28, 1, '#ffd27a') },
    c => { for (let i = 22; i > 0; i--) disc(c, 11 + i * .9, 20 - i * .95, 6.5 * (1 - i / 26), 6.5 * (1 - i / 26), i > 15 ? '#7a2a2e' : i > 8 ? '#e2542f' : '#ffb04a'); disc(c, 11, 20, 6, 6, '#4a2a2e'); disc(c, 9, 19, 4, 4, '#7d4a3e'); R(c, 11, 21, 3, 2, '#ffd27a'); arc(c, 11, 29, 9, 3.4, 6, 2, '#ffe9a8') }],
  duellist: [
    c => { arc(c, 10, 24, 18, -1.7, .1, 4, '#ffffff'); arc(c, 24, 6, 18, 1.5, 3.2, 3, '#ffb0a0') },
    c => { for (let i = 0; i < 4; i++) line(c, 1, 9 + i * 5, 17 - i * 2, 9 + i * 5, 1, '#9fe3ff'); line(c, 8, 24, 27, 7, 3, '#e9fbff'); line(c, 10, 24, 28, 8, 1, '#62b4dc'); star(c, 26, 8, 6, 6, '#ffffff', 1) },
    c => { for (const [x, y, a] of [[11, 11, 0], [21, 20, 2]] as const) { arc(c, x, y, 7, a, a + 3.6, 4, '#f2e27a'); arc(c, x, y, 4, a + 3, a + 6, 2, '#ffffff') } },
    c => { let x = 4, y = 4; for (const [a, b] of [[14, 11], [8, 16], [22, 20], [16, 24], [29, 30]] as const) { line(c, x, y, a, b, 4, '#8a6bff'); line(c, x, y, a, b, 2, '#fff6b8'); x = a; y = b } for (const [a, b] of [[23, 7], [6, 24], [27, 14]] as const) star(c, a, b, 4, 5, '#fff6b8', 1) }],
  ravager: [
    c => { arc(c, 15, 22, 15, -3, .1, 6, '#ffb057'); arc(c, 15, 22, 11, -2.8, 0, 4, '#e2542f'); line(c, 15, 28, 21, 12, 2, '#74492f'); for (let i = 0; i < 7; i++) R(c, 19 + i, 7 + i * .4, 2, 9 - i, '#c4d2dc') },
    c => { for (let i = 0; i < 16; i++) { disc(c, 21 - i * .7, 21 - i * 1.1, 6 * (1 - i / 18), 6 * (1 - i / 18), i < 5 ? '#ffd27a' : i < 10 ? '#ff8b3d' : '#a5362c') } hill(c, 27, '#4a2a26'); man(c, 21, 19, '#2a1218', .8) },
    c => { disc(c, 11, 12, 6, 6, '#c42b48'); disc(c, 20, 12, 6, 6, '#c42b48'); for (let j = 0; j < 13; j++) R(c, 5 + j * .85, 14 + j, 21 - j * 1.7, 1, '#a51f3a'); line(c, 9, 6, 17, 16, 2, '#ffb0b0'); line(c, 17, 16, 13, 26, 2, '#ffb0b0'); disc(c, 10, 10, 2, 2, '#ff8095') },
    c => { hill(c, 19, '#4a2a26'); for (const [a, l] of [[3.5, 12], [4.2, 15], [4.71, 18], [5.2, 15], [5.9, 12]] as const) { line(c, 16, 24, 16 + Math.cos(a) * l, 24 + Math.sin(a) * l, 4, '#e2542f'); line(c, 16, 24, 16 + Math.cos(a) * l * .7, 24 + Math.sin(a) * l * .7, 2, '#ffd27a') } disc(c, 16, 25, 6, 3, '#fff0b8') }],
  coinwright: [
    c => { coin(c, 21, 10, 6, .7); line(c, 3, 28, 16, 15, 1, '#f7d767'); line(c, 6, 29, 18, 17, 1, '#c78bff'); star(c, 27, 5, 4, 4, '#fff6b8', 1) },
    c => { coin(c, 11, 15, 8); disc(c, 22, 18, 8, 8, '#2a1a3e'); disc(c, 22, 18, 7, 7, '#8a5fc0'); R(c, 19, 16, 2, 2, '#ffffff'); R(c, 24, 16, 2, 2, '#ffffff'); arc(c, 22, 24, 4, 3.6, 5.8, 1, '#ffffff', false) },
    c => { for (const [x, y, n] of [[4, 6, 5], [16, 14, 3]] as const) { R(c, x - 1, y - 1, 15, 15, '#2a1f14'); R(c, x, y, 13, 13, '#f3e6c8'); R(c, x, y + 10, 13, 3, '#cdb98e'); for (const [a, b] of n === 5 ? [[3, 2], [9, 2], [6, 5], [3, 8], [9, 8]] : [[3, 2], [6, 5], [9, 8]]) R(c, x + a! - 1, y + b!, 2, 2, '#a02a3c') } },
    c => { R(c, 7, 12, 19, 17, '#15121f'); R(c, 8, 13, 17, 15, '#5f5785'); R(c, 8, 13, 17, 2, '#9a90bd'); disc(c, 16, 21, 5, 5, '#b98a35'); disc(c, 16, 21, 2.5, 2.5, '#fff0b8'); for (const [x, y] of [[5, 5], [14, 3], [23, 6], [28, 13], [3, 15]] as const) coin(c, x, y, 3, .8) }],
  hedgewitch: [
    c => { disc(c, 16, 17, 8, 8, '#2f4a2c'); disc(c, 15, 16, 6, 6, '#8fc26a'); star(c, 16, 17, 10, 13, '#dff0b8', 1); disc(c, 13, 14, 2, 2, '#f0ffd0') },
    c => { disc(c, 16, 20, 14, 8, '#24404a'); disc(c, 16, 20, 11, 6, '#3f7480'); disc(c, 16, 20, 6, 3, '#7fc4cf'); for (const [x, y, r] of [[9, 14, 2.5], [21, 11, 3.5], [15, 6, 2]] as const) { disc(c, x, y, r, r, '#9fe3d8'); R(c, x - 1, y - 1, 1, 1, '#ffffff') } },
    c => { arc(c, 13, 16, 9, .4, 5.9, 4, '#c58bff', false); for (let i = 0; i < 4; i++) { R(c, 20 + i * 3, 8 + i * 4 % 9, 1, 9, '#ead0ff'); R(c, 18 + i * 3, 12 + i * 3 % 7, 5, 1, '#c58bff') } disc(c, 12, 15, 2.5, 2.5, '#ffffff') },
    c => { for (let j = 0; j < 11; j++) { const w = 11 - Math.max(0, j - 5) * 1.2; R(c, 16 - w, 18 + j, w * 2, 1, j ? '#2b2433' : '#6c5d7c') } disc(c, 16, 18, 10, 3, '#9be06a'); for (const [x, y, r] of [[9, 12, 3], [17, 9, 4], [23, 13, 2.5], [13, 4, 2], [21, 3, 1.6]] as const) { disc(c, x, y, r, r, '#6fbf4c'); disc(c, x - .5, y - .5, r * .6, r * .6, '#e4ffc0') } R(c, 10, 30, 3, 2, '#ff8b3d'); R(c, 18, 29, 3, 3, '#ffb84a') }],
  haemancer: [
    c => { for (let i = 0; i < 34; i++) { const a = i * .42, r = 14 - i * .36; disc(c, 16 + Math.cos(a) * r, 16 + Math.sin(a) * r, 2.2 - i * .02, 2.2 - i * .02, i % 3 ? '#c42b48' : '#ff8095') } disc(c, 16, 16, 5, 5, '#8d1a35'); disc(c, 15, 15, 3, 3, '#ff5c78') },
    c => { for (let j = 0; j < 17; j++) { const w = j < 9 ? j * .75 : 7 * Math.sqrt(Math.max(0, 1 - ((j - 9) / 8) ** 2)); R(c, 16 - w - 1, 9 + j, w * 2 + 2, 1, '#4a0c1e'); R(c, 16 - w, 9 + j, w * 2, 1, '#d8304f') } disc(c, 13, 19, 2, 3, '#ff9aac'); for (const x of [8, 22]) for (let j = 0; j < 9; j++) R(c, x + j * .15, 1 + j, Math.max(1, 4 - j * .4), 1, '#fff4e4') },
    c => { for (let i = 0; i < 6; i++) { const a = i * 1.047 - .5; disc(c, 16 + Math.cos(a) * 8, 16 + Math.sin(a) * 8, 5, 5, '#6a1228'); disc(c, 15 + Math.cos(a) * 8, 15 + Math.sin(a) * 8, 3.4, 3.4, '#c42b48') } disc(c, 16, 16, 5, 5, '#ff5c78'); arc(c, 16, 16, 14, 0, TAU, 1, '#ff9aac', false) },
    c => { for (let k = 0; k < 3; k++) for (let x = 0; x < 32; x++) { const y = 10 + k * 7 + Math.sin(x * .33 + k * 2) * 3; R(c, x, y, 1, 32, ['#ff8095', '#c42b48', '#7a1730'][k]!); R(c, x, y, 1, 1, '#ffd0d8') } disc(c, 23, 7, 4, 4, '#ff5c78') }],
  wickpriest: [
    c => { for (let i = 0; i < 26; i++) { R(c, 5 + i, 24 - i * .75 - 2, 2, 5, '#ffcf6a'); R(c, 5 + i, 24 - i * .75, 2, 2, '#fffbe0') } R(c, 3, 21, 5, 10, '#efe4c8'); R(c, 3, 21, 2, 10, '#ffffff'); disc(c, 5, 18, 3, 4, '#ffb84a'); disc(c, 5, 19, 1.5, 2, '#fffbe0') },
    c => { star(c, 16, 15, 12, 14, '#ffdf8a', 1); disc(c, 16, 15, 8, 8, '#ffcf6a'); R(c, 14, 9, 5, 13, '#fffbe0'); R(c, 10, 13, 13, 5, '#fffbe0') },
    c => { arc(c, 16, 17, 12, 0, TAU, 2, '#ffe9a8', false); arc(c, 16, 17, 9, 3.4, 5, 2, '#ffffff'); disc(c, 16, 19, 3, 5, '#ffb84a'); disc(c, 16, 21, 1.5, 3, '#fffbe0') },
    c => { for (let k = 0; k < 4; k++) R(c, 9 + k * 2, 0, 15 - k * 4, 26, ['#a8752e', '#e0a84a', '#ffdf8a', '#fffbe0'][k]!); disc(c, 16, 26, 14, 4, '#ffcf6a'); disc(c, 16, 26, 9, 2.4, '#fffbe0'); for (const x of [3, 27]) { R(c, x, 20, 2, 6, '#efe4c8'); R(c, x, 17, 2, 3, '#ffb84a') } }],
  stillhand: [
    c => { palm(c, 14, 18, '#f3c08a', '#a5683a'); for (const r of [11, 14]) arc(c, 14, 17, r, -.9, .7, 2, '#ffffff') },
    c => { for (let i = 0; i < 3; i++) man(c, 7 + i * 8, 18, ['#6a5a2a', '#b89a3c', '#fff0a0'][i]!, 1); for (let i = 0; i < 3; i++) line(c, 1, 12 + i * 5, 12, 12 + i * 5, 1, '#f2e27a') },
    c => { for (let j = 0; j < 11; j++) { const w = 11 * Math.sqrt(Math.max(0, 1 - (j / 11) ** 2)); R(c, 16 - w, 15 + j, w, 1, '#efe0c4'); R(c, 16, 15 + j, w, 1, '#b79a74') } disc(c, 16, 15, 11, 3, '#5d4530'); R(c, 12, 25, 8, 3, '#b79a74'); arc(c, 16, 9, 7, 3.4, 6, 1, '#ffffff', false) },
    c => { for (const [x, y, k] of [[6, 24, 0], [26, 24, 0], [9, 11, 0], [24, 11, 0]] as const) { disc(c, x, y, 4, 4, '#9c6236'); disc(c, x - 1, y - 1, 2.6, 2.6, '#dfa56c'); void k } palm(c, 15, 18, '#ffe0a8', '#c9742a') }]
}
function palm(c: Ctx, x: number, y: number, a: string, b: string) { for (const [d, col] of [[1, b], [0, a]] as const) { disc(c, x, y + 3, 6 + d, 6 + d, col); for (const [i, l] of [[-4, 8], [-1, 11], [2, 11], [5, 8]] as const) line(c, x + i, y, x + i * 1.1, y - l, 2.4 + d * 1.6, col); line(c, x + 5, y + 4, x + 10, y - 1, 2.6 + d * 1.6, col) } }
const EXTRA: Record<string, (c: Ctx) => void> = {
  block: c => { shield(c, 16, 15, 1.1) },
  dash: c => { for (const [i, col] of [[0, '#2f6f70'], [1, '#4fb0a4'], [2, '#dffff4']] as const) for (let j = -8; j <= 8; j++) R(c, 7 + i * 7 + (8 - Math.abs(j)) * .8, 16 + j, 4, 1, col) },
  draught: c => { R(c, 13, 4, 6, 4, '#8a6a48'); R(c, 14, 8, 4, 5, '#cfe2ee'); disc(c, 16, 20, 9, 9, '#dff0ff'); disc(c, 16, 21, 7, 7, '#b8203f'); disc(c, 14, 19, 3, 3, '#ff8b9c'); R(c, 12, 15, 2, 2, '#ffffff') },
  gate: c => { disc(c, 16, 17, 9, 14, '#1d4b4f'); disc(c, 16, 17, 7, 12, '#4fc0ae'); disc(c, 16, 17, 4.5, 9, '#c8fff0'); arc(c, 16, 17, 13, 3.3, 6.1, 2, '#e0b45a', false) },
  gear: c => { shield(c, 11, 17, .8); line(c, 27, 5, 16, 27, 3, '#d5e0e4'); line(c, 14, 20, 24, 25, 2, '#e0b45a') },
  tree: c => { line(c, 16, 28, 16, 15, 3, '#a8772e'); line(c, 15, 28, 15, 15, 1, '#e0b04e'); for (const [x, y, x1, y1] of [[16, 19, 8, 13], [16, 17, 24, 11], [16, 15, 16, 6], [8, 13, 5, 7], [24, 11, 27, 17]] as const) line(c, x, y, x1, y1, 2, '#a8772e'); for (const [x, y, k] of [[16, 5, 1], [5, 7, 0], [8, 14, 1], [24, 11, 1], [27, 18, 0]] as const) { disc(c, x, y, 3.6, 3.6, '#0a0910'); disc(c, x, y, 2.6, 2.6, k ? '#7df0d2' : '#4b5570'); if (k) R(c, x - 1, y - 1, 1, 1, '#ffffff') } },
  help: c => { R(c, 5, 7, 22, 19, '#3a2a1e'); R(c, 6, 8, 10, 16, '#efe0c4'); R(c, 16, 8, 10, 16, '#cdb98e'); for (let i = 0; i < 4; i++) { R(c, 8, 11 + i * 3, 6, 1, '#7a6248'); R(c, 18, 11 + i * 3, 6, 1, '#7a6248') } }
}
const urls = new Map<string, string>()
const back = (c: Ctx, tint: string) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 16, y - 16) / 22; R(c, x, y, 1, 1, shade(tint, -.42 - d * .45 + (noise(x / 4, y / 4, 5) - .5) * .16)) } }
/** A picture as a CSS image. */
export function picture(key: string, tint: string, draw: (c: Ctx) => void): string { let u = urls.get(key); if (!u) urls.set(key, u = `url(${make(32, 32, c => { back(c, tint); draw(c) }).toDataURL()})`); return u }
export const skillPic = (cls: ClassId, i: number, tint: string) => picture(cls + i, tint, PICTURE[cls][i]!)
export const extraPic = (k: string, tint = '#5a6a88') => picture(k, tint, EXTRA[k]!)

/** Everything a skill does, in a few short facts for its card. */
export const facts = (s: Skill, p: Player): string[] => [s.cost ? `${s.cost} ${paysInBlood(p) ? 'life' : 'focus'}` : '', s.chain ? `${s.chain.length} blows in a chain` : '', s.cd >= 1 ? `${s.cd} seconds to return` : '', s.kind === 'sky' ? `Lands after ${s.delay} seconds` : ''].filter(Boolean)

// ---------------------------------------------------------------- carved frames
/** A long title plate with pointed ends. */
const plate = () => `url(${make(96, 24, c => { for (let y = 0; y < 24; y++) for (let x = 0; x < 96; x++) { const e = Math.min(x, 95 - x) - Math.abs(y - 11.5) * .8, v = Math.min(y, 23 - y); if (e < 0) continue; R(c, x, y, 1, 1, e < 1.2 || v < 1 ? '#0a0910' : e < 3 || v < 2 ? '#e6c06a' : v < 3 || e < 4.5 ? '#6b4c1e' : shade('#4a3719', .1 - Math.abs(y - 8) * .035 + (hash(x, y, 9) - .5) * .1)) } }).toDataURL()})`
export function dressPage() { dressGarden(); document.documentElement.style.setProperty('--plate', plate()) }
