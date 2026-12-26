// "Still there?" The countdown before somebody who has gone quiet is taken out of an online room.
import { GAME_TITLE } from '@underlight/shared'
import { nudge } from './sound.ts'
const box = document.createElement('div'); box.id = 'away'; box.hidden = true; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'Still there?'); document.body.append(box)
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
export function hide(): void { box.hidden = true; document.title = GAME_TITLE }
/** One tick of the countdown. It also shows in the tab's name, for somebody looking at another tab. */
export function count(left: number): void {
  if (!left) { hide(); return }
  if (box.hidden || !box.querySelector('b')) box.innerHTML = '<h2>Still there?</h2><b></b><p>Move, tap or press any key to stay. Otherwise you will leave the room, and your place goes to someone else.</p>'
  box.className = left <= 30 ? 'soon' : ''; box.hidden = false; box.querySelector('b')!.textContent = clock(left); document.title = `${clock(left)} Still there?`
  if (left % 30 === 0 || left <= 10) nudge(left <= 10)
}
/** Taken out. This stays up until it is read, however long that is. */
export function out(why: string): void {
  box.className = 'out'; box.innerHTML = '<h2>You were away</h2><p></p><button>Back to the menu</button>'; box.querySelector('p')!.textContent = why; box.hidden = false; document.title = GAME_TITLE
  box.querySelector('button')!.onclick = hide
}
