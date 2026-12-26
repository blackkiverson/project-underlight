// The waiting room: up to six people stand about on the landing in what they are wearing, then go down together.
//
// This file is the screen. It knows nothing about sockets: it is handed a `Hall` and draws whatever is in it.
//
//   openLobby(ui, hall, done)   put the room on the screen. `done(why)` runs once you are out of it, with a reason if
//                               something went wrong rather than you choosing to leave.
//   closeLobby()                take it down without asking the hall for anything (the game is starting).
//
//   Hall.room     the room as last heard, or null before the first word from the server.
//   Hall.hear     set by this screen. Call it with { room } on every change (`room.came` is whoever has just arrived),
//                 { say: [id, n] } when somebody uses a phrase (n is a place in PHRASES), { why } when something was
//                 refused (you stay in the room and are told), and { over: why } when the room is gone.
//   Hall.ready / pick / emote / go / leave   what the screen asks for. Nothing changes here until the hall says so.
//
// net.ts makes a real one from the server's messages. `pretend()` below makes one that needs no server: open the game in
// development with ?waiting in the address.
import { baseOf, biomeOf, CLASSES, newProfile, RARITY_COLOUR, SLOT_NAME, SLOTS, WILD_NAME } from '@underlight/shared'
import type { ClassId, Profile } from '@underlight/shared'
import { lookOf } from './figures.ts'
import { icon } from './portrait.ts'
import { SEATS } from './scene.ts'
import { stage } from './stage.ts'
import { esc } from './ui.ts'
import type { UI } from './ui.ts'

export type Where = 'town' | 'floor' | 'reach'
export interface Mate { id: string; name: string; cls: ClassId; level: number; gear: Profile['gear']; ready: boolean; you: boolean; /** Chooses where to go, and says when. */ lead: boolean; /** Still down there from last time. */ out: boolean; deepest: number }
export interface Room { code: string; where: Where; depth: number; /** Deepest floor the leader may choose. */ top: number; mates: Mate[]; came?: string }
export type Word = { room: Room } | { say: [string, number] } | { why: string } | { over: string }
export interface Hall { room: Room | null; hear: (w: Word) => void; ready(on: boolean): void; pick(where: Where, depth: number): void; emote(n: number): void; go(): void; leave(): void }
export const PHRASES = ['Hello', 'Ready when you are', 'One moment', 'Nice gear', 'Let us go', 'Follow me', 'Good fight', 'Thank you']

let hall: Hall | null = null, ui: UI, done: (why: string) => void = () => {}, note = '', eye = '', talk = false, started = 0, wait = 0
const said = new Map<string, { n: number; until: number }>()
const mates = () => { const m = hall?.room?.mates ?? []; return [...m.filter(q => q.you), ...m.filter(q => !q.you)].slice(0, SEATS) }
export const inviteLink = (code: string) => `${location.origin}${location.pathname}#r=${code}`

export function openLobby(u: UI, h: Hall, after: (why: string) => void): void {
  ui = u; hall = h; done = after; note = eye = ''; talk = false; started = 0; said.clear()
  h.hear = w => {
    if (hall !== h) return
    if ('over' in w) { closeLobby(); done(w.over); return }
    if ('say' in w) { said.set(w.say[0], { n: w.say[1], until: performance.now() + 3400 }); stage.cheer(w.say[0]); setTimeout(show, 3450) } else if ('why' in w) { note = w.why; started = 0 } else { note = ''; if (w.room.came) stage.cheer('') }
    show()
  }
  stage.onSize = show; show()
}
export function closeLobby(): void { hall = null; clearTimeout(wait); stage.onSize = () => {} }
export const inLobby = () => !!hall
export function leaveLobby(): void { const h = hall; closeLobby(); h?.leave(); done('') }

const state = (m: Mate) => m.out ? 'Still down there' : m.lead ? 'Leading' : m.ready ? 'Ready' : 'Not ready yet'
const place = (r: Room) => r.where === 'town' ? 'Lanternreach' : r.where === 'reach' ? WILD_NAME : `Floor ${r.depth}, ${biomeOf(r.depth).name}`
const about = (r: Room) => r.where === 'town' ? 'Trade, bank and rest.' : r.where === 'reach' ? 'Shared with everyone. Past the last marker stone, other players may attack and take a share of what you gathered, never what you wear.' : biomeOf(r.depth).about
function worn(m: Mate): string {
  const kit = SLOTS.map(s => [s, m.gear[s]] as const).filter(([, it]) => it)
  return `<header style="--c:${CLASSES[m.cls].colour}"><b>${esc(m.name)}</b><span>Level ${m.level} ${CLASSES[m.cls].name}. ${m.deepest ? `Deepest floor ${m.deepest}` : 'Has not gone down yet'}</span></header><ul>${kit.map(([s, it]) => `<li style="--q:${RARITY_COLOUR[it!.rarity]}"><canvas width="34" height="34" data-kit="${s}"></canvas><span><small>${SLOT_NAME[s]}</small><b>${esc(it!.name)}</b></span></li>`).join('') || '<li>Wearing nothing worth mentioning.</li>'}</ul>`
}
function show(): void {
  if (!hall || ui.panel !== 'title') return
  const r = hall.room, all = mates(), me = all.find(m => m.you), p = stage.plan('lobby'), now = performance.now(), focus = (document.activeElement as HTMLElement | null)?.dataset?.f, late = all.filter(m => !m.lead && !m.ready && !m.out)
  stage.open('lobby'); stage.party(all.map(m => ({ id: m.id, look: lookOf({ cls: m.cls, gear: m.gear }) })))
  if (eye && !all.some(m => m.id === eye)) eye = ''
  const tall = 196 * p.S, seat = p.seats.map((s, i) => {
    const m = all[i], at = `left:${s.x - s.w / 2}px;top:${s.y - tall}px;width:${s.w}px;--tall:${tall}px`, q = m && said.get(m.id)
    return m ? `<button class="seat ${m.you ? 'you' : ''} ${m.ready || m.lead ? 'set' : ''} ${m.id === eye ? 'eye' : ''}" data-id="${m.id}" data-f="seat${m.id}" style="${at};--c:${CLASSES[m.cls].colour}" aria-expanded="${m.id === eye}">${q && q.until > now ? `<q>${PHRASES[q.n] ?? ''}</q>` : ''}<span class="tag"><b>${esc(m.name)}</b><small>Level ${m.level} ${CLASSES[m.cls].name}</small><em>${state(m)}</em></span></button>` : `<div class="seat none" style="${at}"><span class="tag"><small>Waiting for a friend</small></span></div>`
  }).join('')
  const lead = !!me?.lead, pick = (w: Where, n: string) => `<button data-to="${w}" data-f="to${w}" aria-pressed="${r!.where === w}">${n}</button>`
  ui.box.hidden = false; ui.box.className = 'panel p-title at-lobby'
  ui.box.innerHTML = !r ? '<p class="blank">Opening the waiting room.</p>' : `<header class="ltop"><button class="back" data-f="back">Leave</button><div class="code"><small>Room code</small><b>${r.code}</b><span><button data-copy="code" data-f="code">Copy code</button><button data-copy="link" data-f="link">Copy link</button></span></div></header>${seat}
    <footer class="lbot"><section class="to"><small>${lead ? 'Where to' : `${esc(all.find(m => m.lead)?.name ?? 'The leader')} chose`}</small>${lead ? `<div class="tabs">${pick('floor', 'The shaft')}${pick('reach', 'The Reach')}${pick('town', 'The city')}</div>` : ''}<div class="dest">${lead && r.where === 'floor' ? `<button data-by="-1" data-f="up" aria-label="One floor up" ${r.depth < 2 ? 'disabled' : ''}>&minus;</button>` : ''}<p><b>${place(r)}</b><span>${about(r)}</span></p>${lead && r.where === 'floor' ? `<button data-by="1" data-f="down" aria-label="One floor down" ${r.depth >= r.top ? 'disabled' : ''}>+</button>` : ''}</div></section>
    <section class="now"><p role="status" class="${note ? 'warn' : ''}">${note ? esc(note) : me?.ready || lead ? late.length ? `Waiting for ${ui.list(late.map(m => m.you ? 'you' : esc(m.name)))}.` : lead ? all.length > 1 ? 'Everyone is ready.' : 'Go alone, or wait for friends.' : 'Waiting for the leader.' : 'Say when you are ready.'}</p><div class="pair"><button data-talk data-f="talk" aria-expanded="${talk}">Say</button>${lead ? `<button class="main" data-go data-f="go" ${late.length || started ? 'disabled' : ''}>${started ? 'Going' : 'Start'}</button>` : `<button class="${me?.ready ? '' : 'main'}" data-ready data-f="ready" aria-pressed="${!!me?.ready}">${me?.ready ? 'Not ready' : 'Ready'}</button>`}</div></section></footer>
    ${talk ? `<div class="talk">${PHRASES.map((t, i) => `<button data-n="${i}" data-f="say${i}">${t}</button>`).join('')}</div>` : ''}${eye ? `<aside class="worn" role="region" aria-label="What they are wearing">${worn(all.find(m => m.id === eye)!)}</aside>` : ''}`
  const card = ui.box.querySelector<HTMLElement>('.worn'); if (card) { const m = all.find(q => q.id === eye)!; card.querySelectorAll<HTMLCanvasElement>('[data-kit]').forEach(c => { const it = m.gear[c.dataset.kit as 'weapon']!, b = baseOf(it); if (b) c.getContext('2d')!.drawImage(icon(b.like ?? b.name, it.rarity, 34, 34), 0, 0) }); if (!p.upright) { const s = p.seats[all.indexOf(m)]!, left = s.x > innerWidth / 2; card.style.left = `${Math.max(8, left ? s.x - s.w * .42 - card.offsetWidth : Math.min(innerWidth - card.offsetWidth - 8, s.x + s.w * .42))}px`; card.style.top = `${Math.max(p.low ? 8 : 92, Math.min(innerHeight - card.offsetHeight - 8, s.y - tall))}px` } }
  if (card) card.onclick = () => { eye = ''; stage.hover(''); show() }
  if (focus) ui.box.querySelector<HTMLElement>(`[data-f="${focus}"]`)?.focus({ preventScroll: true })
  const h = hall, mouse = matchMedia('(hover: hover)').matches && !ui.touch, look = (id: string) => { if (id === eye) return; eye = id; talk = false; stage.hover(id); show() }
  ui.on('.back', leaveLobby); ui.on('[data-to]', b => h.pick(b.dataset.to as Where, r!.depth)); ui.on('[data-by]', b => h.pick('floor', r!.depth + +b.dataset.by!))
  ui.on('[data-ready]', () => h.ready(!me?.ready)); ui.on('[data-go]', () => { started = 1; note = ''; show(); clearTimeout(wait); wait = window.setTimeout(() => { if (hall === h && started) { started = 0; show() } }, 9000); h.go() })
  ui.on('[data-talk]', () => { talk = !talk; eye = ''; show() }); ui.on('[data-n]', b => { talk = false; h.emote(+b.dataset.n!); show() })
  ui.on('[data-copy]', b => { const v = b.dataset.copy === 'code' ? r!.code : inviteLink(r!.code), end = (t: string) => { b.textContent = t }; void (navigator.clipboard?.writeText(v) ?? Promise.reject()).then(() => end('Copied'), () => end(b.dataset.copy === 'code' ? 'Write it down' : 'Use the code')) })
  ui.box.querySelectorAll<HTMLElement>('[data-id]').forEach(b => { const id = b.dataset.id!; b.onclick = () => look(eye === id && !mouse ? '' : id); if (mouse) { b.onpointermove = () => look(id); b.onpointerleave = () => look('') } else b.onblur = () => { if (!ui.touch && eye === id && document.contains(b)) look('') } })
}

/** A room with nobody real in it, for working on the screen. Friends wander in, get ready, and one leaves again. */
export function pretend(p: Profile, people = 6): Hall {
  const kinds = Object.keys(CLASSES) as ClassId[], names = ['Ines', 'Tobias Underhill', 'Maro', 'Old Pell', 'Quill', 'Sefa']
  const h: Hall = { room: { code: 'KTRW', where: 'floor', depth: 1, top: 9, mates: [{ id: 'm1', name: p.name || 'Wren', cls: p.cls, level: p.level, gear: p.gear, ready: false, you: true, lead: true, out: false, deepest: p.deepest }] }, hear: () => {}, ready(on) { set(r => { r.mates[0]!.ready = on }) }, pick(where, depth) { set(r => { r.where = where; r.depth = Math.max(1, Math.min(r.top, depth)) }) }, emote(n) { h.hear({ say: ['m1', n] }) }, go() { setTimeout(() => h.hear({ why: 'This room is only pretend, so it goes nowhere.' }), 900) }, leave() { clearInterval(t) } }
  const set = (f: (r: Room) => void) => { h.room = structuredClone(h.room!); delete h.room.came; f(h.room); h.hear({ room: h.room }) }
  let n = 0; const t = setInterval(() => {
    n++; const r = h.room!, i = r.mates.length
    if (i < people && n < 12) { const cls = kinds[(kinds.indexOf(p.cls) + i * 3) % kinds.length]!, q = newProfile(cls, names[i - 1]!); set(o => { o.mates.push({ id: `m${n + 1}`, name: q.name, cls, level: 3 + i * 4, gear: q.gear, ready: false, you: false, lead: false, out: false, deepest: i * 2 }); o.came = `m${n + 1}` }) } else if (n % 3 === 0) { const o = r.mates.find(m => !m.ready && !m.you); if (o) set(q => { q.mates.find(m => m.id === o.id)!.ready = true }); else h.hear({ say: [r.mates[1 + n % (i - 1)]!.id, n % 8] }) }
  }, 1300)
  return h
}
