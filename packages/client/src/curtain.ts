// The loading screen. It is in index.html, so it shows before any of the game has arrived, and comes back between floors.
import { DUNGEONS, WILD_NAME } from '@underlight/shared'
const el = document.getElementById('boot')!, q = (s: string) => el.querySelector<HTMLElement>(s)!
const TIPS = ['A gate home stays open. You can come back to the same spot.', 'Red glow means Overdue. Running is a plan.', 'Every monster is weak to something. Help lists the ones you have met.', 'A raised shield costs stamina. Raise it late and the attacker is stunned.', 'Dash breaks you out of roots.', 'What an Overdue takes, it wears. Kill it and it is yours again.', 'Armour you never trained in gives half its armour.', 'The people held below remember what you chose. So does the city.', 'Orr restocks each time you come home.', 'The smith can reforge an item five times.', 'Out in the Reach, the best stones lie furthest from the gate.', 'A blow or a step stops you digging. Clear the ground first.']
let tip = Math.floor(Math.random() * TIPS.length)
/** Progress of the first load, 0 to 1. */
export const step = (k: number, what: string) => { q('.bfill').style.transform = `scaleX(${k})`; q('.bwhat').textContent = what }
export const lift = () => el.classList.add('up')
export function drop(depth: number, wild = false): void {
  tip = (tip + 1) % TIPS.length
  q('h1').textContent = wild ? WILD_NAME : depth ? DUNGEONS[Math.floor((depth - 1) / 3) % DUNGEONS.length]! : 'Lanternreach'; q('.bsub').textContent = wild ? 'Beyond the last lamp' : depth ? `Floor ${depth}` : 'City of the Great Lamp'; q('.bwhat').textContent = TIPS[tip]!
  el.className = `floor d${wild ? 'w' : depth ? Math.floor((depth - 1) / 3) % DUNGEONS.length : 'c'}`
  const f = q('.bfill'); f.style.transition = 'none'; f.style.transform = 'scaleX(.06)'; void f.offsetWidth; f.style.transition = 'transform .8s ease-out'; f.style.transform = 'scaleX(1)'
}
