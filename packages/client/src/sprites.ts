// Placeholder art, drawn in code at native pixel size. Each function returns a canvas,
// so a hand-drawn sprite can replace any of these without touching the renderer.
import type { Rng } from '@underlight/shared'
import { rnd } from '@underlight/shared'

export type Sprite = HTMLCanvasElement
export type Ctx = CanvasRenderingContext2D
export const T = 16
export const INK = '#1d1726'

export function make(w: number, h: number, draw: (c: Ctx) => void): Sprite {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const c = cv.getContext('2d', { willReadFrequently: true })!; draw(c)
  return cv
}
export const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))))
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('')
}
/** Hard-edged disc, no anti-aliasing. */
export function disc(c: Ctx, x: number, y: number, rx: number, ry: number, col: string) {
  c.fillStyle = col
  for (let j = -Math.ceil(ry); j <= ry; j++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); if (hw > 0) c.fillRect(Math.round(x - hw), Math.round(y + j), hw * 2, 1) }
}
export function outline(cv: Sprite, col = INK): Sprite {
  const { width: w, height: h } = cv, c = cv.getContext('2d')!, d = c.getImageData(0, 0, w, h).data
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3]! > 100
  c.fillStyle = col
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) c.fillRect(x, y, 1, 1)
  return cv
}
export function tint(cv: Sprite, col: string, a: number): Sprite {
  return make(cv.width, cv.height, c => { c.drawImage(cv, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = a; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height) })
}

// ---- scenery
export function flowers(v: number, dark = false): Sprite {
  const r = { s: v * 13 + 3 }, col = dark ? ['#8ff5e0', '#b8a6ff', '#7fc7ff', '#e9f7f7'][v]! : ['#fff2c9', '#f58fa8', '#ffd45e', '#b9b4ff'][v]!
  return make(16, 14, c => { for (let i = 0; i < 6; i++) { const x = 1 + rnd(r) * 12, y = 2 + rnd(r) * 8; R(c, x, y + 2, 1, 3, dark ? '#1f5a55' : '#2f7a4d'); R(c, x - 1, y, 3, 1, col); R(c, x, y - 1, 1, 3, col) } })
}
/** City landmark: a colossal bronze lamp slung over an open shaft. */
export function shaft(): Sprite {
  return outline(make(128, 150, c => {
    disc(c, 64, 118, 56, 27, '#8d8894'); disc(c, 64, 116, 56, 26, '#c5bdb4'); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.28; R(c, 64 + Math.cos(a) * 50, 116 + Math.sin(a) * 23, 2, 4, '#8d8894') }
    disc(c, 64, 115, 44, 20, '#6b6577'); disc(c, 64, 117, 42, 18, '#1b1a35'); disc(c, 64, 121, 36, 13, '#123846'); disc(c, 64, 125, 26, 8, '#1f7f7c'); disc(c, 64, 127, 15, 4, '#7df0d2')
    for (const x of [8, 112]) { R(c, x, 34, 8, 84, '#6b4636'); R(c, x, 34, 3, 84, '#9a6a4a'); R(c, x - 2, 110, 12, 10, '#a7a0a3'); R(c, x - 2, 60, 12, 3, '#d8a94f') }
    R(c, 4, 26, 120, 9, '#7d5440'); R(c, 4, 26, 120, 3, '#ab7a55'); R(c, 4, 33, 120, 2, '#4e332c')
    for (let i = 0; i < 5; i++) { R(c, 62, 35 + i * 4, 4, 2, '#d8a94f'); R(c, 63, 37 + i * 4, 2, 2, '#8f6a34') }
    R(c, 54, 53, 20, 4, '#e8c26a'); R(c, 48, 57, 32, 5, '#b98a3e'); R(c, 46, 62, 36, 3, '#e8c26a'); R(c, 49, 65, 30, 24, '#ffcf6a'); R(c, 54, 68, 20, 18, '#fff0b8'); disc(c, 64, 77, 6, 8, '#ffffff')
    for (const x of [48, 57, 69, 78]) R(c, x, 65, 2, 24, '#8f6a34'); R(c, 46, 89, 36, 4, '#e8c26a'); R(c, 51, 93, 26, 4, '#8f6a34'); R(c, 61, 97, 6, 4, '#e8c26a')
    for (let i = 0; i < 7; i++) { const x = 14 + i * 16; if (i === 3) continue; R(c, x, 35, 1, 7, '#573a30'); R(c, x - 2, 42, 5, 6, ['#e2607f', '#7be0c4', '#f0c94f'][i % 3]!) }
  }))
}
export function prop(kind: string, v: number, lit = '#7df0d2'): Sprite {
  const r: Rng = { s: v * 41 + 11 }
  switch (kind) {
    case 'lamp': return outline(make(20, 38, c => { R(c, 6, 33, 8, 3, '#3d3a58'); R(c, 8, 17, 4, 17, '#55527a'); R(c, 8, 17, 1, 17, '#8a88b5'); R(c, 4, 13, 12, 4, '#8f6a34'); R(c, 5, 12, 10, 1, '#d8a94f'); disc(c, 10, 8, 4, 5, lit); disc(c, 10, 9, 2, 3, '#ffffff') }))
    case 'streetlamp': return outline(make(18, 44, c => { R(c, 6, 40, 6, 3, '#4e4a5b'); R(c, 8, 14, 2, 27, '#5d5668'); R(c, 4, 4, 10, 2, '#b98a3e'); R(c, 5, 6, 8, 8, '#ffdf8a'); R(c, 7, 8, 4, 5, '#fff8dc'); R(c, 4, 13, 10, 2, '#b98a3e'); R(c, 7, 2, 4, 2, '#b98a3e') }))
    case 'pillar': return outline(make(24, 48, c => { const h = v % 2 ? 0 : 14; R(c, 3, 40, 18, 7, '#5a5a80'); R(c, 6, 6 + h, 12, 35 - h, '#6d6e98'); R(c, 6, 6 + h, 3, 35 - h, '#9a9cc6'); R(c, 14, 6 + h, 2, 35 - h, '#4a4a70'); if (h) for (let i = 0; i < 4; i++) R(c, 6 + i * 3, 4 + h + (i % 2) * 2, 3, 4, '#6d6e98'); else R(c, 3, 3, 18, 5, '#8082ad'); R(c, 3, 40, 18, 1, '#9a9cc6') }))
    case 'crystal': return outline(make(26, 34, c => { for (const [x, h, w] of [[4, 14, 5], [9, 26, 7], [17, 18, 5]] as const) { R(c, x, 32 - h, w, h, shade(lit, -.35)); R(c, x, 32 - h, 2, h, lit); R(c, x + 1, 30 - h, w - 2, 2, shade(lit, .5)) } }))
    case 'urn': return outline(make(18, 24, c => { disc(c, 9, 15, 6, 7, '#5c4a78'); R(c, 5, 6, 8, 3, '#d8a94f'); R(c, 6, 9, 6, 2, '#5c4a78'); R(c, 4, 14, 10, 2, '#d8a94f'); R(c, 5, 11, 2, 8, '#8d79b0') }))
    case 'bones': return outline(make(16, 10, c => { R(c, 2, 6, 9, 2, '#cfc8b8'); disc(c, 11, 5, 3, 3, '#e6dfcc'); R(c, 11, 5, 1, 2, INK); R(c, 13, 5, 1, 2, INK) }))
    case 'rubble': return outline(make(16, 11, c => { for (let i = 0; i < 4; i++) { const x = 1 + rnd(r) * 10, y = 3 + rnd(r) * 4; R(c, x, y, 4, 3, '#5a5a80'); R(c, x, y, 4, 1, '#8082ad') } }))
    case 'barrel': return outline(make(16, 21, c => { R(c, 2, 4, 12, 15, '#8a5733'); R(c, 3, 2, 10, 2, '#b98352'); R(c, 2, 7, 12, 1, '#4e4a5b'); R(c, 2, 14, 12, 1, '#4e4a5b'); R(c, 4, 4, 2, 15, '#b98352') }))
    case 'crate': return outline(make(20, 21, c => { R(c, 2, 5, 16, 14, '#a06a3e'); R(c, 2, 5, 16, 3, '#cf9a60'); R(c, 2, 12, 16, 1, '#6a4329'); R(c, 4, 8, 1, 11, '#6a4329'); R(c, 15, 8, 1, 11, '#6a4329') }))
    case 'forge': return outline(make(30, 40, c => { R(c, 3, 18, 24, 20, '#77727f'); R(c, 3, 18, 24, 3, '#a7a0a3'); R(c, 9, 2, 12, 17, '#5e5a69'); R(c, 9, 2, 4, 17, '#8b8790'); R(c, 8, 25, 14, 10, '#2a1a1f'); R(c, 9, 29, 12, 6, '#ff7a2e'); R(c, 12, 27, 6, 6, '#ffd070') }))
    case 'anvil': return outline(make(20, 18, c => { R(c, 6, 10, 8, 6, '#6b4636'); R(c, 3, 4, 14, 4, '#6d7684'); R(c, 3, 4, 14, 1, '#b5c0c8'); R(c, 7, 8, 6, 2, '#4e5563') }))
    case 'stall': return outline(make(40, 42, c => { R(c, 4, 12, 2, 28, '#6b4636'); R(c, 34, 12, 2, 28, '#6b4636'); R(c, 3, 26, 34, 12, '#8a5733'); R(c, 3, 26, 34, 3, '#c08a50'); for (let i = 0; i < 6; i++) { R(c, 2 + i * 6, 4, 6, 10, i % 2 ? '#f3e6cc' : v ? '#4f8fa8' : '#c8474a'); R(c, 3 + i * 6, 14, 4, 2, i % 2 ? '#f3e6cc' : v ? '#4f8fa8' : '#c8474a') } for (let i = 0; i < 7; i++) disc(c, 7 + i * 4.4, 25, 2, 2, ['#e08a46', '#a3d35c', '#e2607f'][i % 3]!) }))
    case 'stairs': return make(44, 40, c => { disc(c, 22, 20, 21, 17, '#8082ad'); disc(c, 22, 21, 19, 15, '#14122a'); for (let i = 0; i < 5; i++) { R(c, 8 + i * 2, 11 + i * 4, 28 - i * 4, 3, shade('#6d6e98', -i * .17)); R(c, 8 + i * 2, 11 + i * 4, 28 - i * 4, 1, shade('#9a9cc6', -i * .17)) } })
    case 'chest': return outline(make(16, 14, c => { R(c, 2, 4, 12, 8, '#8a5733'); R(c, 2, 4, 12, 2, '#d8a94f'); R(c, 7, 6, 2, 3, '#f0c94f') }))
  }
  return make(1, 1, () => {})
}
