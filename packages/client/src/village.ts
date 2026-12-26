// What can be dug out of the Reach, built from solid shapes.
import type { MatId } from '@underlight/shared'
import { Model } from './model.ts'
import type { Solid } from './model.ts'

/** Something worth digging, or what is left of it. */
export function lode(kind: MatId, spent: boolean): Solid {
  const m = new Model(64, 64, 0); m.sy = .8
  const rocks = (a: string, b: string, n = 5) => { for (let i = 0; i < n; i++) { const q = i * 2.4, r = i ? 9 : 0; m.ball(Math.cos(q) * r, Math.sin(q) * r * 1.1, 3 + (i ? 0 : 3), 7 - i * .5, 7 - i * .4, (spent ? 3 : 7) - i * .6 + (i ? 0 : 3), i % 2 ? a : b) } }
  const shard = (f: number, s: number, h: number, r: number, col: string, tf = 0, ts = 0) => { m.limb([f, s, 1], [f + tf, s + ts, h], r, r * .35, col, .06) }
  if (kind === 'iron') { rocks('#6f6470', '#857883'); if (!spent) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * 9; m.ball(Math.cos(a) * r + 2, Math.sin(a) * r, 10 - r * .45, 2.6, 2.6, 2, i % 3 ? '#c4662e' : '#f0a868', .08) } }
  else if (kind === 'wood') { m.limb([-17, 0, 6], [spent ? -4 : 17, 3, 6], 7, 6, '#6b4c3a'); if (!spent) { m.lathe(17, 3, 5.8, 6.2, () => 1, '#d9b06a'); m.ball(18, 3, 6, 1.6, 5, 5, '#d9a860'); m.ball(19, 3, 6, 1, 2.6, 2.6, '#a6f08c', .2) } for (let i = 0; i < 5; i++) m.ball(-14 + i * 6 - (spent ? i * 3 : 0), 0, 12, 4, 4, 2, i % 2 ? '#5a9440' : '#7fb04a'); if (!spent) { m.limb([-4, 0, 10], [-9, -9, 22], 2, .8, '#6b4c3a'); for (const f of [-8, 2, 9]) m.orb(f, 5.8, 9, 1.2, '#b8ff9a') } }
  else if (kind === 'glass') { rocks('#5b6478', '#70798c', 4); if (!spent) { shard(0, 0, 28, 4, '#8fe3ff', 2); shard(-6, 4, 19, 3, '#5fc0ea', -4, 3); shard(5, -5, 21, 3.2, '#b9f0ff', 4, -4); shard(3, 7, 13, 2.4, '#5fc0ea', 3, 5); m.orb(1, 0, 14, 1.5, '#ffffff') } }
  else if (kind === 'dusk') { rocks('#4a4260', '#5c5276', 5); if (!spent) { m.slab([0, 0, 2], [2, 0, 21], [0, 1, 0], 7, 3, 4, '#7a55b8'); m.slab([-6, 6, 2], [-9, 8, 13], [0, 1, 0], 4, 2, 2.6, '#9a72d8'); m.slab([6, -7, 2], [9, -9, 14], [0, 1, 0], 4, 2, 2.6, '#5f4296'); m.orb(4.6, 0, 12, 1.5, '#e6c8ff') } }
  else { for (const [z, r, f] of [[3, 11, 0], [8, 9, 1], [12.6, 7, -1], [16.4, 5, .6]] as const) if (!spent || z < 9) m.ball(f, 0, z, r, r * .95, 3.4, z % 2 ? '#9a95a4' : '#807a8c'); if (!spent) { m.ball(0, 0, 20.6, 3, 3, 3, '#8c8590'); m.lathe(0, 0, 9.4, 11, () => 8.8, '#e0b45a', 1, 0, false); m.orb(7.4, 0, 14, 1.6, '#ffe08a') } else for (let i = 0; i < 5; i++) m.ball(Math.cos(i * 2) * 14, Math.sin(i * 2) * 12, 2, 4, 4, 2.4, '#807a8c') }
  return m.done('#25263a', 3.4)
}
