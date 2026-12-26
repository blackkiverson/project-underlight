// Titles over the game: who has just stood up, what has just been unleashed, and what the room is doing.
import { ENEMIES, LEGENDS } from '@underlight/shared'
import type { EnemyId, Player, World } from '@underlight/shared'
import { lookOf } from './figures.ts'
import { portrait } from './portrait.ts'
import { CLASSES } from '@underlight/shared'
import { omenOf } from './theatre.ts'
const el = document.createElement('div'); el.className = 'herald'; el.setAttribute('aria-live', 'polite'); document.body.append(el)
const show = (cls: string, html: string, ms: number, col = '#ffe7a8') => { el.querySelectorAll('.' + cls.split(' ')[0]).forEach(q => q.remove()); const d = document.createElement('div'); d.className = cls; d.style.setProperty('--q', col); d.innerHTML = html; el.append(d); setTimeout(() => d.remove(), ms); return d }
const lead = (k: EnemyId) => ENEMIES[k]
export const clearHerald = () => el.replaceChildren()
export const omen = (k: EnemyId) => show('omen', `<span>${omenOf(k).line}</span>`, 3400, omenOf(k).b)
export const risen = (k: EnemyId) => { el.querySelector('.omen')?.remove(); show('risen', `<i></i><b>${lead(k).name}</b><span>${lead(k).lore}</span><i></i>`, 4200, omenOf(k).b) }
export const turned = (k: EnemyId) => show('omen', `<span>${lead(k).name} is not finished.</span>`, 2200, '#ff6b84')
export const felled = (name: string) => show('risen felled', `<i></i><b>${name} has fallen</b><span>The way down is open.</span><i></i>`, 4600, '#ffe7a8')
export const word = (text: string, col: string, ms = 2600) => show('omen', `<span>${text}</span>`, ms, col)
/** A stranger has walked into your Reach. Names are other people's words, so they are never read as markup. */
export function breach(name: string, level: number, heat: number, lawless: boolean): void {
  const d = show('risen breach', '<i></i><b></b><span></span><i></i>', 3600, heat ? '#ff6b5a' : lawless ? '#ffb199' : '#9fd8ff')
  d.querySelector('b')!.textContent = 'The Reach folds'; d.querySelector('span')!.textContent = `${name}, level ${level}, is here too.${heat ? ' They are wanted for murder.' : lawless ? ' Nobody keeps the peace this far out.' : ''}`
}
/** A strip across the screen: their face, and the name of what they have just done. */
export function unleash(w: World, id: string, x: number, y: number): void {
  const l = LEGENDS.find(q => q.id === id), p = Object.values(w.players).sort((a: Player, b: Player) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (!l || !p) return
  const d = show('unleash', '<div class="band"><canvas width="240" height="64"></canvas><div><small></small><b></b></div></div>', 1900, CLASSES[p.p.cls].colour), c = d.querySelector('canvas')!.getContext('2d')!, s = portrait(lookOf(p.p), 0)
  c.imageSmoothingEnabled = false; const k = 2.1; c.drawImage(s, 120 - s.width * k / 2, -s.height * .04 * k, s.width * k, s.height * k)
  d.querySelector('small')!.textContent = `${p.p.name}, ${l.name}`; d.querySelector('b')!.textContent = l.skill.name
}
