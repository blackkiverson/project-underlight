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
export function prop(kind: string, v: number, lit = '#7df0d2'): Sprite {
  const r: Rng = { s: v * 41 + 11 }
  switch (kind) {
    case 'lamp': return outline(make(20, 38, c => { R(c, 6, 33, 8, 3, '#3d3a58'); R(c, 8, 17, 4, 17, '#55527a'); R(c, 8, 17, 1, 17, '#8a88b5'); R(c, 4, 13, 12, 4, '#8f6a34'); R(c, 5, 12, 10, 1, '#d8a94f'); disc(c, 10, 8, 4, 5, lit); disc(c, 10, 9, 2, 3, '#ffffff') }))
    case 'pillar': return outline(make(24, 48, c => { const h = v % 2 ? 0 : 14; R(c, 3, 40, 18, 7, '#5a5a80'); R(c, 6, 6 + h, 12, 35 - h, '#6d6e98'); R(c, 6, 6 + h, 3, 35 - h, '#9a9cc6'); R(c, 14, 6 + h, 2, 35 - h, '#4a4a70'); if (h) for (let i = 0; i < 4; i++) R(c, 6 + i * 3, 4 + h + (i % 2) * 2, 3, 4, '#6d6e98'); else R(c, 3, 3, 18, 5, '#8082ad'); R(c, 3, 40, 18, 1, '#9a9cc6') }))
    case 'crystal': return outline(make(26, 34, c => { for (const [x, h, w] of [[4, 14, 5], [9, 26, 7], [17, 18, 5]] as const) { R(c, x, 32 - h, w, h, shade(lit, -.35)); R(c, x, 32 - h, 2, h, lit); R(c, x + 1, 30 - h, w - 2, 2, shade(lit, .5)) } }))
    case 'urn': return outline(make(18, 24, c => { disc(c, 9, 15, 6, 7, '#5c4a78'); R(c, 5, 6, 8, 3, '#d8a94f'); R(c, 6, 9, 6, 2, '#5c4a78'); R(c, 4, 14, 10, 2, '#d8a94f'); R(c, 5, 11, 2, 8, '#8d79b0') }))
    case 'bones': return outline(make(16, 10, c => { R(c, 2, 6, 9, 2, '#cfc8b8'); disc(c, 11, 5, 3, 3, '#e6dfcc'); R(c, 11, 5, 1, 2, INK); R(c, 13, 5, 1, 2, INK) }))
    case 'rubble': return outline(make(16, 11, c => { for (let i = 0; i < 4; i++) { const x = 1 + rnd(r) * 10, y = 3 + rnd(r) * 4; R(c, x, y, 4, 3, '#5a5a80'); R(c, x, y, 4, 1, '#8082ad') } }))
    case 'barrel': return outline(make(16, 21, c => { R(c, 2, 4, 12, 15, '#8a5733'); R(c, 3, 2, 10, 2, '#b98352'); R(c, 2, 7, 12, 1, '#4e4a5b'); R(c, 2, 14, 12, 1, '#4e4a5b'); R(c, 4, 4, 2, 15, '#b98352') }))
    case 'crate': return outline(make(20, 21, c => { R(c, 2, 5, 16, 14, '#a06a3e'); R(c, 2, 5, 16, 3, '#cf9a60'); R(c, 2, 12, 16, 1, '#6a4329'); R(c, 4, 8, 1, 11, '#6a4329'); R(c, 15, 8, 1, 11, '#6a4329') }))
    case 'stairs': return make(44, 40, c => { disc(c, 22, 20, 21, 17, '#8082ad'); disc(c, 22, 21, 19, 15, '#14122a'); for (let i = 0; i < 5; i++) { R(c, 8 + i * 2, 11 + i * 4, 28 - i * 4, 3, shade('#6d6e98', -i * .17)); R(c, 8 + i * 2, 11 + i * 4, 28 - i * 4, 1, shade('#9a9cc6', -i * .17)) } })
    case 'chest': return outline(make(16, 14, c => { R(c, 2, 4, 12, 8, '#8a5733'); R(c, 2, 4, 12, 2, '#d8a94f'); R(c, 7, 6, 2, 3, '#f0c94f') }))
  }
  return make(1, 1, () => {})
}
