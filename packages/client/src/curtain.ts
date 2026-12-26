// Everything that hides a load. The first one is a lamp let down on its chain, drawn by index.html before any of the game
// has arrived. After that somebody leaps from the landing, or falls from one floor to the next, and the stage draws it.
import { biomeIndex, biomeOf, BIOMES, WILD_NAME } from '@underlight/shared'
import type { Look } from './figures.ts'
import { CITY, HOME, MOODS } from './shaft.ts'
import { stage } from './stage.ts'

const el = document.getElementById('boot')!, said = document.getElementById('said')!, q = (s: string, o: HTMLElement = el) => o.querySelector<HTMLElement>(s)!
const TIPS = ['A gate home stays open. You can come back to the same spot.', 'Red glow means Overdue. Running is a plan.', 'Every monster is weak to something. Help lists the ones you have met.', 'A raised shield costs stamina. Raise it late and the attacker is stunned.', 'Dash breaks you out of roots.', 'What an Overdue takes, it wears. Kill it and it is yours again.', 'Armour you never trained in gives half its armour.', 'The people held below remember what you chose. So does the city.', 'Orr restocks each time you come home.', 'The smith can reforge an item five times.', 'Out in the Reach, the best stones lie furthest from the gate.', 'A blow or a step stops you digging. Clear the ground first.', 'Points on the skill tree can be returned for gold. Try things.']
let tip = Math.floor(Math.random() * TIPS.length), was = 0, at = 0, least = 0, marks: HTMLElement[] = []
/** Progress of the first load, 0 to 1. */
export const step = (k: number, what: string) => { marks.length || (marks = [...el.querySelectorAll<HTMLElement>('.tally i')]); marks.forEach((m, i) => m.classList.toggle('lit', i < Math.round(k * marks.length))); el.style.setProperty('--k', String(k)); q('.bwhat').textContent = what }
/** Long enough to be seen, and something was on the screen to see. A floor that takes longer than this to build is waited for. */
export const landed = () => { const t = performance.now() - at; return t > least && (stage.drawn || t > 3000) }
export function lift(): void {
  if (stage.fly) { said.classList.remove('on'); el.classList.add('up'); stage.land(); return }
  // the first time, wait for the landing to be there behind the curtain
  const t = performance.now(), go = () => { if (stage.shown && !stage.drawn && performance.now() - t < 2500) setTimeout(go, 30); else { said.classList.remove('on'); el.classList.add('up') } }; go()
}
/** Down it comes. With somebody's look it is a fall; without one, a plain curtain. */
export function drop(depth: number, wild = false, look?: Look): void {
  tip = (tip + 1) % TIPS.length; const b = depth ? biomeIndex(depth) : -1, to = wild ? -2 : b + 1, m = wild ? HOME : b < 0 ? CITY : MOODS[b % MOODS.length]!
  q('b', said).textContent = wild ? WILD_NAME : depth ? biomeOf(depth).name : 'Lanternreach'; q('.which', said).textContent = wild ? 'Beyond the last lamp' : depth ? `Floor ${depth}` : 'City of the Great Light'
  q('.about', said).textContent = wild ? 'Nobody lights the way out here.' : depth ? biomeOf(depth).about : 'You can put some of it down now.'; q('.advice', said).textContent = TIPS[tip]!
  const rail = q('.deep', said); rail.innerHTML = depth && !wild ? BIOMES.map((_, i) => `<i class="${i === b ? 'here' : i < b ? 'past' : ''}"></i>`).join('') : ''
  for (const o of [el, said]) { o.style.setProperty('--g', m.stone[1]); o.style.setProperty('--d', m.dark); o.style.setProperty('--w', m.lamp); o.style.setProperty('--r', m.rune) }
  el.className = 'fall'; said.classList.remove('on'); said.classList.toggle('wild', wild); void said.offsetWidth; said.classList.add('on')
  const leapt = look ? stage.dive(was, to, look) : false, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; at = performance.now(); least = calm ? 700 : leapt ? wild ? 1700 : 2300 : wild ? 1300 : 950; was = wild ? 0 : b + 1
}
