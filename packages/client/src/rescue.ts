// On the ground, and waiting for a friend. The clock over your own head, and the marks that lead your friends to you.
import type { Player, World } from '@underlight/shared'
const box = document.createElement('div'); box.id = 'downed'; box.hidden = true; box.setAttribute('role', 'status'); document.body.append(box)
box.innerHTML = '<h2>You are down</h2><b></b><i><u></u></i><p></p><button>Give up</button>'
const [num, bar, note, quit] = ['b', 'u', 'p', 'button'].map(q => box.querySelector<HTMLElement>(q)!) as [HTMLElement, HTMLElement, HTMLElement, HTMLButtonElement]
let sure = 0
/** Call every frame. `stop` is what giving up does. */
export function downed(w: World, me: Player, stop: () => void): void {
  const d = me.dead ? me.down : null; if (box.hidden !== !d) { box.hidden = !d; sure = 0; quit.textContent = 'Give up' } if (!d) return
  const by = Object.values(w.players).find(p => p.lift === me.id), say = by ? `${by.p.name} is getting you up.` : 'Friends can see where you are. Crawl towards them. If nobody comes in time, you lose what you are carrying.', n = String(Math.max(0, Math.ceil(d.t)))
  if (num.textContent !== n) num.textContent = n; if (note.textContent !== say) note.textContent = say; bar.style.width = `${(by ? d.got : d.t / d.of) * 100}%`; box.className = by ? 'held' : d.t < 8 ? 'soon' : ''
  quit.onclick = () => { if (performance.now() - sure < 4000) { sure = 0; stop() } else { sure = performance.now(); quit.textContent = 'Lose what you carry?' } }
  if (sure && performance.now() - sure > 4000) { sure = 0; quit.textContent = 'Give up' }
}
