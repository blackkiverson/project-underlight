// The main menu, its pages, the pause menu and the settings they share.
import { BIOMES, newProfile, CLASSES, ENEMIES, GAME_TITLE, GUILDS, guildRank, xpFor } from '@underlight/shared'
import type { ClassId, GuildId, Profile } from '@underlight/shared'
import { esc } from './ui.ts'
import type { UI } from './ui.ts'
import { EL_COLOUR, lookSprite } from './render.ts'
import { skillPic } from './hud.ts'
import { lookOf, starterLook } from './figures.ts'
import { inLobby, leaveLobby, openLobby, pretend } from './lobby.ts'
import type { Hall } from './lobby.ts'
import { stage } from './stage.ts'
import { applyVolume, volume } from './sound.ts'
import { canFill, fill, HOME_STEPS } from './screen.ts'
import { keepPrefs, prefs } from './prefs.ts'
import { all, linkFor, pack, put, remove, SLOTS_MAX, unpack } from './store.ts'
import type { Saved } from './store.ts'
import { LAGS, LOCAL, ACCOUNTS, ONLINE } from './net.ts'
import { account, ask } from './account.ts'
import type { Lag } from './net.ts'

// ---- records: every character played on this device
interface Mark { born: number; name: string; cls: ClassId; level: number; deepest: number; slain: number }
const KEY = 'underlight.records.v1'
const records = (): Mark[] => { try { const r = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(r) ? r.filter((m: Mark) => m && CLASSES[m.cls]) : [] } catch { return [] } }
const better = (a: Mark, b: Mark) => b.deepest - a.deepest || b.level - a.level || b.slain - a.slain || a.born - b.born
export function record(p: Profile): void {
  p.born ??= Date.now()
  try { localStorage.setItem(KEY, JSON.stringify([...records().filter(m => m.born !== p.born), { born: p.born, name: p.name, cls: p.cls, level: p.level, deepest: p.deepest, slain: p.overdueSlain }].sort(better).slice(0, 25))) } catch { /* not kept */ }
}

// ---- settings
const NAMES = ['All', 'Tempered and up', 'Storied and up']
export const settingsHTML = (ui: UI) => {
  const tick = (k: string, name: string, about: string, on: boolean) => `<button class="set" role="switch" aria-checked="${on}" data-set="${k}"><span><b>${name}</b><small>${about}</small></span><i>${on ? 'On' : 'Off'}</i></button>`
  const turn = (k: string, name: string, about: string, v: string) => `<button class="set" data-set="${k}"><span><b>${name}</b><small>${about}</small></span><i>${v}</i></button>`
  return `<div class="sets"><section><h3>Sound</h3><label class="set"><span><b>Music</b></span><input type="range" min="0" max="1" step=".05" value="${volume.music}" data-lvl="music"></label><label class="set"><span><b>Effects</b></span><input type="range" min="0" max="1" step=".05" value="${volume.effects}" data-lvl="effects"></label>${tick('mute', 'Sound', ui.touch ? 'Everything at once' : 'Everything at once. M does the same', !volume.mute)}</section>
    <section><h3>Picture</h3>${tick('shake', 'Screen shake', 'Heavy hits rattle the camera', prefs.shake)}${canFill() ? turn('full', 'Full screen', 'Hide the browser', 'Enter') : ''}</section>
    <section><h3>Fighting</h3>${tick('numbers', 'Damage numbers', 'Yellow is a weakness, grey is resisted', prefs.numbers)}${turn('names', 'Item names on the ground', 'Hide the common ones when it gets busy', NAMES[prefs.names]!)}</section></div>${HOME_STEPS}`
}
export function bindSettings(ui: UI, again: () => void): void {
  ui.box.querySelectorAll<HTMLInputElement>('[data-lvl]').forEach(r => { r.oninput = () => { volume[r.dataset.lvl as 'music' | 'effects'] = +r.value; applyVolume() } })
  ui.on('[data-set]', b => {
    const k = b.dataset.set!, y = ui.box.scrollTop, redo = () => { again(); ui.box.scrollTop = y; ui.box.querySelector<HTMLElement>(`[data-set=${k}]`)?.focus({ preventScroll: true }) }
    if (k === 'full') { void fill().then(redo); return }
    if (k === 'mute') { volume.mute = !volume.mute; applyVolume() } else if (k === 'names') ui.me.filter = prefs.names = (prefs.names + 1) % 3; else { const n = k as 'shake' | 'numbers'; prefs[n] = !prefs[n] }
    keepPrefs(); redo()
  })
}

// ---- the main menu
export interface Start { begin: (cls: ClassId, name: string) => void; resume: (s: Saved) => void; /** Resolves to what went wrong, or null. */ together: (p: Profile, code: string, depth: number, lag: Lag, wild?: boolean, char?: string, open?: boolean) => Promise<string | null>; /** Into a waiting room, new if there is no code. */ gather: (char: string, code: string) => Promise<Hall | string> }
type Page = 'main' | 'online' | 'chars' | 'move' | 'new' | 'together' | 'guilds' | 'board' | 'friends' | 'shop' | 'settings' | 'help'
const NAV: [Page, string][] = [['new', 'Begin'], ['chars', 'Characters'], ...(ONLINE ? [ACCOUNTS ? ['online', 'Play online'] as [Page, string] : ['together', 'Play together'] as [Page, string]] : []), ['guilds', 'Guilds'], ['board', 'Leaderboard'], ['friends', 'Friends'], ['shop', 'Shop'], ['settings', 'Settings'], ['help', 'How to play']]
const LATER = new Set<Page>(['friends', 'shop'])
let page: Page = 'main', cls: ClassId = 'bulwark', now: Start, cast: Saved[] = [], moving: Saved | null = null, sure = 0, offer: Saved | null = null, note = '', room = '', who1 = '', deep = 'w4', far = 0, busy = false, way: 'enter' | 'create' | 'recover' = 'enter', making = false, leaving = false, hero = '', tried = false
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export function title(ui: UI, s: Start): void { now = s; page = 'main'; clear(); show(ui); if (import.meta.env.DEV && location.search.includes('waiting')) waiting(ui, pretend(cast[0]?.p ?? newProfile(cls, 'Wren'))) }
/** Everybody in a waiting room, before a trip or after one. */
export function waiting(ui: UI, h: Hall): void { page = 'online'; clear(); room = ''; ui.panel = 'title'; openLobby(ui, h, why => { account.name = ''; tried = true; page = 'online'; clear(); note = why; show(ui); void ask({ do: 'again' }).then(w => { if (w && w !== 'Sign in again.') note ||= w; if (ui.panel === 'title' && page === 'online' && !inLobby()) show(ui) }) }) }
/** Esc on a page goes back to the front. */
export function menuBack(ui: UI): void { if (inLobby()) { leaveLobby(); return } if (page !== 'main') { page = (page === 'move' || page === 'new') && cast.length ? 'chars' : page === 'together' && ACCOUNTS ? 'online' : 'main'; clear(); show(ui) } }
const clear = () => { making = leaving = false; dropping = ''; account.recovery = ''; sure = 0; offer = null; note = '' }
/** A character that came in a link or a code. Null means it could not be read. */
export function incoming(ui: UI, s: Saved | null): void { page = 'chars'; clear(); offer = s; if (!s) note = 'That code is damaged or incomplete. Copy the whole thing and try again.'; show(ui) }

/** Someone sent a room code in a link. */
export function invited(ui: UI, code: string): void { if (!ONLINE) return; page = ACCOUNTS ? 'online' : 'together'; clear(); room = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); show(ui) }
let dropping = ''
const told = () => note ? `<p class="warn" role="status">${esc(note)}</p>` : busy ? '<p class="note" role="status">Asking the server. The first time can take a few seconds.</p>' : ''
function onlineHTML(): string {
  const guest = '<h3>Just trying it?</h3><p class="note">Play a copy of a character without an account. Nothing you win or lose is kept.</p><div class="acts"><button data-guest>Play without an account</button></div>'
  if (account.recovery) return `<h2>Keep this safe</h2><p>This code is the only way back in if you forget your password. There is no email to reset it, and it is not shown again.</p><p class="recovery"><b>${account.recovery}</b></p><div class="acts"><button data-copy>Copy code</button><button class="main" data-saved>I have saved it</button></div><p class="said" role="status">${note}</p>`
  if (account.session && !account.name) return `<h2>Play online</h2>${note ? told() : '<p class="blank" role="status">Finding your characters.</p>'}${note ? '<div class="acts"><button class="main" data-again>Try again</button></div>' : ''}${guest}`
  if (!account.name) { const make = way === 'create', lost = way === 'recover'
    return `<h2>${make ? 'New account' : lost ? 'Forgotten password' : 'Play online'}</h2><p>Online characters start fresh, keep what they win, and are waiting on any device you sign in from.</p>
    <form class="sign"><label>Player name <input name="username" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" required></label>${lost ? '<label>Recovery code <input name="code" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>' : ''}<label>${lost ? 'New password' : 'Password'} <input name="password" type="password" minlength="8" maxlength="200" autocomplete="${make || lost ? 'new-password' : 'current-password'}" required></label>${told()}<button class="main" ${busy ? 'disabled' : ''}>${make ? 'Create account' : lost ? 'Set new password' : 'Sign in'}</button></form>
    ${make ? '<p class="note">Use at least 8 characters, and not a password you use anywhere else. Other players see your characters, so pick names you are happy to share. We ask for nothing else about you.</p>' : ''}<div class="acts">${make || lost ? '<button data-way="enter">I have an account</button>' : '<button data-way="create">Create an account</button><button data-way="recover">Forgotten password</button>'}</div>${guest}` }
  if (leaving) return `<h2>Delete your account</h2><p>This removes <b>${esc(account.name)}</b>, all ${plural(account.chars.length, 'online character')} and everything they own. It cannot be undone. Characters saved on this device stay.</p><form class="sign end"><input type="text" name="username" autocomplete="username" value="${esc(account.name)}" hidden><label>Password <input name="password" type="password" autocomplete="current-password" required></label>${told()}<div class="acts"><button ${busy ? 'disabled' : ''}>Delete for good</button><button type="button" class="main" data-keep>Keep my account</button></div></form>`
  if (making || !account.chars.length) return `<h2>${account.chars.length ? 'New online character' : `Welcome, ${esc(account.name)}`}</h2><p>Choose who you are. Everyone online starts at level 1.</p><form class="sign made"><label>Class <select name="cls">${(Object.keys(CLASSES) as ClassId[]).map(k => `<option value="${k}" ${k === cls ? 'selected' : ''}>${CLASSES[k].name}, ${CLASSES[k].tag}</option>`).join('')}</select></label><label>Name <input name="name" maxlength="16" autocomplete="off" required></label>${told()}<div class="acts"><button class="main" ${busy ? 'disabled' : ''}>Begin</button>${account.chars.length ? '<button type="button" data-nomake>Cancel</button>' : ''}</div></form>${account.chars.length ? '' : '<div class="acts"><button data-out>Sign out</button></div>'}`
  const me = account.chars.find(c => c.id === hero) ?? account.chars[0]!; hero = me.id
  return `<h2>Play online <small>${esc(account.name)}</small></h2>${told()}
    <div class="chars" role="radiogroup" aria-label="Character">${account.chars.map(c => `<div class="char ${c.id === hero ? 'on' : ''}" style="--c:${CLASSES[c.p.cls].colour}"><canvas width="48" height="54" data-ohero="${c.id}"></canvas><div><b>${esc(c.p.name)}</b><span>${line({ p: c.p } as Saved)}</span></div><div class="acts">${dropping === c.id ? `<button data-odrop="${c.id}">Delete for good</button><button class="main" data-okeep>Keep</button>` : `<button role="radio" aria-checked="${c.id === hero}" data-opick="${c.id}">${c.id === hero ? 'Chosen' : 'Choose'}</button><button data-odel="${c.id}" aria-label="Delete ${esc(c.p.name)}">Delete</button>`}</div></div>`).join('')}</div>
    <div class="ways big"><section><h3>Waiting room</h3><p>Gather your friends, up to six of you, and go down together. You can also start alone.</p><button class="${room ? '' : 'main'}" data-gather ${busy ? 'disabled' : ''}>Open a waiting room</button><form class="joinf"><label>Have a code? <input maxlength="4" value="${esc(room)}" autocomplete="off" autocapitalize="characters" spellcheck="false" size="6" aria-label="Room code"></label><button class="${room ? 'main' : ''}" ${busy ? 'disabled' : ''}>Join</button></form></section>
    <section><h3>The open Reach</h3><p>Go alone, and meet whoever is out there.</p><p class="note">Past the last marker stone, other players may attack and take a share of what you gathered, never what you wear.</p><button data-open ${busy ? 'disabled' : ''}>Go out alone</button></section></div>
    <p class="note">What you carry is banked when you leave safely. If you fall, it is lost, and an Overdue takes what you are wearing too. Leave in the middle of a fight and you stay in it for ten seconds.</p>
    <div class="acts">${account.chars.length < 8 ? '<button data-make>New character</button>' : ''}<button data-out>Sign out</button><button data-leaveall>Delete account</button></div>${guest}`
}
function bindOnline(ui: UI): void {
  const run = async (q: Parameters<typeof ask>[0], then?: () => void) => { if (busy) return; busy = true; note = ''; show(ui); const why = await ask(q); busy = false; if (why) note = why; else then?.(); if (ui.panel === 'title' && page === 'online') show(ui) }
  const typed = (f: HTMLFormElement, k: string) => (f.elements.namedItem(k) as HTMLInputElement | null)?.value ?? ''
  if (account.session && !account.name && !tried && !busy) { tried = true; void ask({ do: 'again' }).then(why => { if (why && why !== 'Sign in again.') note = why; if (ui.panel === 'title' && page === 'online') show(ui) }) }
  const f = ui.box.querySelector<HTMLFormElement>('.sign'); if (f) f.onsubmit = e => {
    e.preventDefault(); if (f.classList.contains('end')) return void run({ do: 'erase', pass: typed(f, 'password') }, () => { leaving = false; note = 'Your account is gone.' })
    if (f.classList.contains('made')) { cls = typed(f, 'cls') as ClassId; return void run({ do: 'born', cls, name: typed(f, 'name') }, () => { making = false; hero = '' }) }
    const name = typed(f, 'username'); void run({ do: way, name, pass: typed(f, 'password'), recovery: typed(f, 'code') }).then(() => { const g = ui.box.querySelector<HTMLInputElement>('.sign [name=username]'); if (g && !account.name) g.value = name })
  }
  ui.on('[data-way]', b => { way = b.dataset.way as typeof way; note = ''; show(ui) }); ui.on('[data-guest]', () => { page = 'together'; note = ''; show(ui) }); ui.on('[data-again]', () => { tried = false; note = ''; show(ui) })
  ui.on('[data-copy]', () => { void navigator.clipboard?.writeText(account.recovery).then(() => { ui.box.querySelector('.said')!.textContent = 'Copied. Keep it somewhere safe.' }, () => { ui.box.querySelector('.said')!.textContent = 'This browser would not copy it. Write it down.' }) }); ui.on('[data-saved]', () => { account.recovery = ''; note = ''; show(ui) })
  ui.on('[data-out]', () => void run({ do: 'leave' })); ui.on('[data-leaveall]', () => { leaving = true; note = ''; show(ui) }); ui.on('[data-keep]', () => { leaving = false; note = ''; show(ui) })
  ui.on('[data-make]', () => { making = true; note = ''; show(ui) }); ui.on('[data-nomake]', () => { making = false; note = ''; show(ui) })
  ui.box.querySelectorAll<HTMLCanvasElement>('[data-ohero]').forEach(c => { const o = account.chars.find(q => q.id === c.dataset.ohero)!; { const f = lookSprite(lookOf(o.p), 'i0', 1); c.getContext('2d')!.drawImage(f, 24 - f.width / 2, 46 - f.ay) } })
  const field = ui.box.querySelector<HTMLInputElement>('.joinf input'), hold = () => { if (field) room = field.value.toUpperCase().trim() }
  ui.on('[data-opick]', b => { hold(); hero = b.dataset.opick!; show(ui) }); ui.on('[data-odel]', b => { hold(); dropping = b.dataset.odel!; show(ui) }); ui.on('[data-okeep]', () => { dropping = ''; show(ui) }); ui.on('[data-odrop]', b => void run({ do: 'forget', char: b.dataset.odrop! }, () => { dropping = '' }))
  const begin = async (f: (c: (typeof account.chars)[number]) => Promise<Hall | string | null>) => { hold(); const c = account.chars.find(q => q.id === hero)!; busy = true; note = ''; show(ui); const r = await f(c); busy = false; if (r && typeof r === 'object') { if (ui.panel === 'title' && page === 'online') waiting(ui, r); else r.leave() } else if (r) { note = r; if (ui.panel === 'title') show(ui) } else room = '' }
  ui.on('[data-gather]', () => void begin(c => now.gather(c.id, ''))); ui.on('[data-open]', () => void begin(c => now.together(c.p, '', 1, LAGS[0]!, false, c.id, true)))
  const j = ui.box.querySelector<HTMLFormElement>('.joinf'); if (j) j.onsubmit = e => { e.preventDefault(); hold(); if (room.length === 4) void begin(c => now.gather(c.id, room)); else { note = 'A room code has four letters.'; show(ui) } }
}
/** Back from a room: the list may have changed. */
export function returned(ui: UI): void { page = 'online'; clear(); tried = true; account.name = ''; show(ui); const look = (n: number) => void ask({ do: 'again' }).then(why => { if (why && n < 3 && why !== 'Sign in again.') { setTimeout(() => look(n + 1), 1500); return } if (why) note = why; if (ui.panel === 'title' && page === 'online') show(ui) }); setTimeout(() => look(0), 500) }
function togetherHTML(): string {
  const kinds = Object.keys(CLASSES) as ClassId[], pickOf = (v: string, t: string) => `<option value="${v}" ${v === who1 ? 'selected' : ''}>${t}</option>`
  return `<h2>${ACCOUNTS ? 'Play without an account' : 'Play together'}</h2><p>Up to six on a dungeon floor, or eight out in the Reach. It uses a copy of your character: nothing you win, lose or change here is saved.</p>
    <div class="form"><label>Play as <select data-w="who">${cast.map(s => pickOf(String(s.p.born), `${esc(s.p.name)}, level ${s.p.level} ${CLASSES[s.p.cls].name}`)).join('')}${kinds.map(k => pickOf(k, `New ${CLASSES[k].name}`)).join('')}</select></label>
    <label ${LOCAL ? '' : 'hidden'}>Pretend distance to the server <select data-w="far">${LAGS.map((l, i) => `<option value="${i}" ${i === far ? 'selected' : ''}>${l.name}${l.rtt ? `, about ${l.rtt} ms` : ''}</option>`).join('')}</select></label></div>
    <div class="ways"><section><h3>Open a room</h3><label>Where <select data-w="deep"><optgroup label="The Unlit Reach">${[4, 8, 12, 16].map(n => `<option value="w${n}" ${deep === `w${n}` ? 'selected' : ''}>Reach, floor ${n} danger</option>`).join('')}</optgroup><optgroup label="The shaft">${Array.from({ length: BIOMES.length }, (_, i) => `<option value="${i + 1}" ${deep === String(i + 1) ? 'selected' : ''}>Floor ${i + 1}</option>`).join('')}</optgroup></select></label><button class="${room ? '' : 'main'}" data-open ${busy ? 'disabled' : ''}>Open</button></section>
    <form class="joinf"><h3>Join a room</h3><label>Code <input maxlength="4" value="${esc(room)}" autocomplete="off" autocapitalize="characters" spellcheck="false" size="6"></label><button class="${room ? 'main' : ''}" ${busy ? 'disabled' : ''}>Join</button></form></div>
    <p class="${note ? 'warn' : 'note'}" role="status">${note || (LOCAL ? 'To try it alone, open the game in two windows side by side. A window that is covered or minimised stops playing.' : 'Open a room, then send your friend the four letters shown at the top. The number beside them is your delay in milliseconds.')}</p>`
}
function bindTogether(ui: UI): void {
  const pick = (k: string) => ui.box.querySelector<HTMLSelectElement>(`[data-w=${k}]`)!, f = ui.box.querySelector<HTMLFormElement>('.joinf')!, field = f.querySelector('input')!
  const keep = () => { who1 = pick('who').value; far = +pick('far').value; deep = pick('deep').value; room = field.value.toUpperCase().trim() }
  const go = async (code: string) => {
    keep(); const s = cast.find(q => String(q.p.born) === who1), p = s ? structuredClone(s.p) : newProfile(who1 as ClassId, CLASSES[who1 as ClassId].name)
    busy = true; note = ''; show(ui); const why = await now.together(p, code, +deep.replace('w', ''), LAGS[far]!, deep[0] === 'w'); busy = false; if (why) { note = why; if (ui.panel === 'title') show(ui) } else room = ''
  }
  ui.on('[data-open]', () => void go('')); f.onsubmit = e => { e.preventDefault(); keep(); if (room.length === 4) void go(room); else { note = 'A room code has four letters.'; show(ui) } }
}

function pageHTML(ui: UI): string {
  const p = cast[0]?.p, c = CLASSES[cls]
  if (page === 'chars') return charsHTML()
  if (page === 'online') return onlineHTML()
  if (page === 'together') return togetherHTML()
  if (page === 'move') return `<h2>Move ${esc(moving!.p.name)}</h2><p>Open the link on your other device and ${esc(moving!.p.name)} will be waiting there, with all their gear, gold and skill tree. This device keeps its own copy, and from then on the two are separate. Anything in the bank stays here, so take it out first if you want it there.</p><div class="acts"><button class="main" data-share="link">Copy link</button><button data-share="code">Copy code</button>${'share' in navigator && ui.touch ? '<button data-share="send">Send link</button>' : ''}</div><textarea readonly rows="4" aria-label="Character code">Packing</textarea><p class="said" role="status">${note}</p><p class="note"><b>Playing from an iPhone Home Screen icon?</b> A link opens in Safari instead. Copy the code, open the game from its icon, go to Characters and paste it there.</p><p class="note">Anyone with the link or code can load a copy of this character. A floor in progress starts afresh on the other side.</p>`
  if (page === 'new') return `<div class="pick"><button class="back">Back</button><h2>Choose who you are</h2><div class="classes" role="radiogroup" aria-label="Class">${(Object.keys(CLASSES) as ClassId[]).map(k => `<button role="radio" aria-checked="${k === cls}" tabindex="${k === cls ? 0 : -1}" class="cls" data-c="${k}" style="--c:${CLASSES[k].colour}"><b>${CLASSES[k].name}</b><small>${CLASSES[k].tag}</small></button>`).join('')}</div></div>
    <div class="about" style="--c:${c.colour}"><h3>${c.name}</h3><p>${c.blurb}</p><p class="passive">${c.passive}</p><ul>${c.skills.map((k, i) => `<li><i style="background-image:${skillPic(cls, i, k.element === 'random' ? '#f2d25c' : EL_COLOUR[k.element]).replace(/"/g, "'")}"></i><span><b>${k.name}</b>${ui.touch ? '' : `<kbd>${['LMB', 'Q', 'E', 'R'][i]}</kbd>`}<small>${k.text}</small></span></li>`).join('')}</ul><p class="note">Uses ${ui.list([...c.trained.weapon, ...c.trained.off])}. Trained in ${ui.list(c.trained.armour)}.</p></div>
    <div class="row"><input maxlength="16" placeholder="Name" aria-label="Character name" autocomplete="off"><button class="main begin">Begin as ${c.name}</button></div>`
  if (page === 'guilds') return `<h2>Guilds</h2><p class="note">${p?.guild ? `You belong to ${GUILDS[p.guild].name}.` : 'Join one by speaking to Odile Marrow in the city.'} Guild halls you can share with other players will come with online play.</p><div class="halls">${(Object.keys(GUILDS) as GuildId[]).map(k => { const g = GUILDS[k], mine = p?.guild === k; return `<div class="hall ${mine ? 'mine' : ''}" style="--c:${g.colour}"><h3>${g.name}</h3><i>${g.motto}</i><p>${g.about}</p><p class="perk">${g.perk}</p>${mine ? `<b>Rank ${guildRank(p)}, ${p.standing} standing</b>` : ''}</div>` }).join('')}</div>`
  if (page === 'board') { const r = records(); return `<h2>Leaderboard</h2><p class="note">Every character played on this device, deepest first. Other players will appear here once the game is online.</p>${r.length ? `<table class="board"><tr><th></th><th>Name</th><th>Class</th><th>Floor</th><th>Level</th><th>Overdue slain</th></tr>${r.map((m, i) => `<tr class="${p && m.born === p.born ? 'mine' : ''}"><td>${i + 1}</td><td><b>${esc(m.name)}</b></td><td style="color:${CLASSES[m.cls].colour}">${CLASSES[m.cls].name}</td><td>${m.deepest || 'None yet'}</td><td>${m.level}</td><td>${m.slain}</td></tr>`).join('')}</table>` : '<p class="blank">Nobody has gone down yet.</p>'}` }
  if (page === 'friends') return '<h2>Friends</h2><p class="blank">Going down together needs online play, which is not built yet. When it is, you will add friends and join their floor from here.</p>'
  if (page === 'shop') return '<h2>Shop</h2><p class="blank">Nothing is for sale here yet. For weapons and armour, visit Orr in the city with the gold you bring home.</p>'
  return `<h2>Settings</h2>${settingsHTML(ui)}`
}
const where = (s: Saved) => s.run?.wild && !s.run.town ? `Out in the Reach, where you left off` : s.run && !s.run.town && s.run.depth ? `Floor ${s.run.depth}, where you left off` : 'In Lanternreach'
const ago = (t: number) => { const m = (Date.now() - t) / 6e4; return m < 2 ? 'just now' : m < 60 ? `${Math.floor(m)} minutes ago` : m < 1440 ? plural(Math.floor(m / 60), 'hour') + ' ago' : plural(Math.floor(m / 1440), 'day') + ' ago' }
const line = (s: Saved) => `Level ${s.p.level} ${CLASSES[s.p.cls].name}, ${s.p.deepest ? `deepest floor ${s.p.deepest}` : 'not gone down yet'}`
function charsHTML(): string {
  const full = cast.length >= SLOTS_MAX, twin = offer && cast.find(s => s.p.born === offer!.p.born)
  const card = (s: Saved, b: string) => `<div class="char" style="--c:${CLASSES[s.p.cls].colour}"><canvas width="48" height="54" data-who="${s.p.born}"></canvas><div><b>${esc(s.p.name)}</b><span>${line(s)}</span><small>${s === offer ? `${plural(Object.keys(s.p.gear).length, 'item')} worn, ${s.p.stash.length} in the vault, ${s.p.gold} gold` : `${where(s)}. Played ${ago(s.at)}`}</small></div><div class="acts">${b}</div></div>`
  if (offer) return `<h2>Someone has arrived</h2>${card(offer, '')}${twin ? `<p>You already have this character here, at <b>level ${twin.p.level}</b>, deepest floor ${twin.p.deepest}, played ${ago(twin.at)}.</p>` : ''}${full ? `<p class="warn">All ${SLOTS_MAX} places are taken. ${twin ? 'You can still replace the one here.' : 'Delete a character first, then open the link again.'}</p>` : ''}<div class="acts">${twin ? '<button data-take="over">Replace the one here</button>' : ''}${full ? '' : `<button class="main" data-take="add">${twin ? 'Keep both' : 'Add to this device'}</button>`}<button data-take="no">No thanks</button></div>`
  return `<h2>Characters <small>${cast.length} of ${SLOTS_MAX}</small></h2>${note ? `<p class="said" role="status">${note}</p>` : ''}<div class="chars">${cast.map(s => sure === s.p.born ? card(s, '<button data-gone>Delete for good</button><button class="main" data-stay>Keep</button>') : card(s, `<button class="main" data-play="${s.p.born}">Play</button><button data-move="${s.p.born}">Move</button><button data-del="${s.p.born}" aria-label="Delete ${esc(s.p.name)}">Delete</button>`)).join('')}</div>
    <div class="acts"><button class="${cast.length ? '' : 'main'}" data-m="new" ${full ? 'disabled' : ''}>${full ? 'No room for another' : 'New character'}</button></div>
    <h3>Bring one from another device</h3><p class="note">On the other device, open Characters and choose Move. Then open its link here, or paste its code.</p><form class="row bring"><input placeholder="Paste a code or link" aria-label="Character code or link" autocomplete="off" autocapitalize="off" spellcheck="false"><button>Bring in</button></form>`
}
function bindChars(ui: UI): void {
  const find = (b: HTMLElement, k: string) => cast.find(s => String(s.p.born) === b.dataset[k])!
  ui.box.querySelectorAll<HTMLCanvasElement>('[data-who]').forEach(c => { const s = offer ?? cast.find(q => String(q.p.born) === c.dataset.who)!; { const f = lookSprite(lookOf(s.p), 'i0', 1); c.getContext('2d')!.drawImage(f, 24 - f.width / 2, 46 - f.ay) } })
  ui.on('[data-play]', b => now.resume(find(b, 'play'))); ui.on('[data-del]', b => { sure = find(b, 'del').p.born!; show(ui) }); ui.on('[data-stay]', () => { sure = 0; show(ui) })
  ui.on('[data-gone]', () => { const s = cast.find(q => q.p.born === sure); if (s) { remove(s.p); note = `${esc(s.p.name)} is gone.` } sure = 0; show(ui) })
  ui.on('[data-move]', b => { moving = find(b, 'move'); note = ''; page = 'move'; show(ui) })
  ui.on('[data-take]', b => {
    const s = offer!, how = b.dataset.take; offer = null; note = ''
    if (how === 'add' && cast.some(q => q.p.born === s.p.born)) s.p.born = Date.now()
    if (how !== 'no') note = put(s.p, s.run) ? `${esc(s.p.name)} is here.` : 'This browser would not save them.'
    show(ui)
  })
  const f = ui.box.querySelector<HTMLFormElement>('.bring'); if (f) f.onsubmit = e => { e.preventDefault(); const v = f.querySelector('input')!.value; if (v.trim()) void unpack(v).then(s => incoming(ui, s)) }
}
function bindMove(ui: UI): void {
  const area = ui.box.querySelector('textarea')!, said = ui.box.querySelector('.said')!; let code = ''
  void pack(moving!).then(c => { code = c; area.value = c }, () => { area.value = ''; said.textContent = 'This browser is too old to pack a character.' })
  area.onfocus = () => area.select()
  ui.on('[data-share]', b => {
    if (!code) return
    const k = b.dataset.share!, t = k === 'code' ? code : linkFor(code)
    if (k === 'send') { void navigator.share({ title: GAME_TITLE, url: t }).catch(() => { /* closed without sending */ }); return }
    navigator.clipboard.writeText(t).then(() => { said.textContent = k === 'code' ? 'Code copied.' : 'Link copied. Send it to yourself and open it there.' }, () => { area.value = t; area.focus(); area.select(); said.textContent = 'Copy the selected text.' })
  })
}
function show(ui: UI): void {
  cast = all(); const p = cast[0]?.p; ui.panel = 'title'; ui.box.hidden = false; ui.box.className = `panel p-title at-${page}`; ui.box.scrollTop = 0
  if (page === 'help') { ui.box.className = 'panel p-help'; ui.help(); return }
  const nav = `<nav aria-label="Main menu">${p ? `<button class="go resume"><b>Continue</b><small>${esc(p.name)}. ${where(cast[0]!)}</small></button>` : ''}${NAV.filter(([k]) => k !== 'new' || !p).map(([k, n]) => `<button class="${k === page || k === 'chars' && page === 'move' ? 'here' : ''} ${!p && k === 'new' ? 'go' : ''}" data-m="${k}"><b>${n}</b>${LATER.has(k) ? '<em>Later</em>' : ''}</button>`).join('')}</nav>`
  const who = page === 'new' ? starterLook(cls) : p ? lookOf(p) : starterLook(cls), main = page === 'main', [first, ...rest] = GAME_TITLE.split(' '), pick = page === 'new'
  stage.open(main ? 'menu' : pick ? 'pick' : 'page'); stage.solo(who); stage.onSize = () => { if (ui.panel === 'title') seat(ui) }
  ui.box.innerHTML = pick ? pageHTML(ui) : `<div class="front"><header><h1 class="brand"><small>${first}</small>${rest.join(' ')}</h1><p class="lede">The city is bright because something below it is owed. You are the one they send to pay.</p></header>${nav}</div>
    ${main ? `<div class="plaque" style="--c:${CLASSES[who.cls].colour}"><b>${p ? esc(p.name) : CLASSES[who.cls].name}</b><span>${p ? `Level ${p.level} ${CLASSES[p.cls].name}` : CLASSES[who.cls].tag}</span>${p ? `<small>${p.deepest ? `Deepest floor ${p.deepest}` : 'Has not gone down yet'}. ${p.gold} gold</small>` : ''}</div>${HOME_STEPS}` : `<div class="page"><button class="back">Back</button>${pageHTML(ui)}</div>`}`
  seat(ui); ui.on('[data-m]', b => { page = b.dataset.m as Page; clear(); show(ui) }); ui.on('.back', () => menuBack(ui)); ui.on('.resume', () => now.resume(cast[0]!)); if (page === 'chars') bindChars(ui); if (page === 'move') bindMove(ui); if (page === 'together') bindTogether(ui); if (page === 'online') bindOnline(ui)
  if (page === 'settings') bindSettings(ui, () => show(ui))
  if (pick) {
    const field = ui.box.querySelector<HTMLInputElement>('.row input')!, go = () => now.begin(cls, field.value.trim() || 'Nobody')
    const swap = (to: ClassId) => { const n = field.value, y = ui.box.querySelector('.classes')!.scrollLeft; cls = to; show(ui); ui.box.querySelector<HTMLInputElement>('.row input')!.value = n; const l = ui.box.querySelector<HTMLElement>('.classes')!, b = l.querySelector<HTMLElement>(`[data-c=${cls}]`)!; l.scrollLeft = y; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
    ui.on('.cls', b => { const k = b.dataset.c as ClassId; if (k === cls) stage.solo(starterLook(k), true); else swap(k) })
    ui.box.querySelector<HTMLElement>('.classes')!.onkeydown = e => { const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key]; if (!d) return; e.preventDefault(); const ks = Object.keys(CLASSES) as ClassId[]; swap(ks[(ks.indexOf(cls) + d + ks.length) % ks.length]!) }
    ui.on('.begin', go); field.onkeydown = e => { if (e.key === 'Enter') go(); if (e.key === 'Escape') menuBack(ui) }
  }
}
/** The name goes under the feet, wherever the stage has put them. */
function seat(ui: UI): void { const q = ui.box.querySelector<HTMLElement>('.plaque'); if (q) { const p = stage.plan('menu'); q.style.left = `${p.x}px`; q.style.top = `${p.y + 12 * p.S}px` } }

// ---- Esc
export function pause(ui: UI, leave: () => void): void {
  const me = ui.me, p = me.p, w = ui.world, b = p.bounty, deep = w.depth > 0
  ui.box.innerHTML = `<h2>${ui.solo ? 'Paused' : 'Menu'}</h2><p class="where2">${w.wild ? 'The Unlit Reach' : deep ? `Floor ${w.depth}, ${w.left ?? w.enemies.length} left` : 'Lanternreach'}${ui.solo ? '' : '. The world does not wait: others are playing'}</p>
    <div class="pm"><nav><button class="main" data-p="none">Resume</button><button data-p="gear">Gear</button><button data-p="web">Skill tree${p.points > 0 ? ` <em>${p.points}</em>` : ''}</button><button data-p="settings">Settings</button><button data-p="help">How to play</button><button data-leave>${ui.solo ? 'Save and leave' : 'Leave the room'}</button></nav>
    <div class="sum"><h3>${esc(p.name)}</h3><p>Level ${p.level} ${CLASSES[p.cls].name}</p><div class="xpb"><i style="width:${p.xp / xpFor(p.level) * 100}%"></i></div><dl><div><dt>Life</dt><dd>${Math.ceil(me.hp)} of ${me.s.maxHp}</dd></div><div><dt>Gold</dt><dd>${p.gold}</dd></div>${deep ? `<div><dt>Carrying</dt><dd>${me.purse} gold, ${plural(me.pack.length, 'item')}</dd></div>` : ''}<div><dt>Deepest floor</dt><dd>${p.deepest || 'None yet'}</dd></div><div><dt>Guild</dt><dd>${p.guild ? GUILDS[p.guild].name : 'None'}</dd></div>${b ? `<div><dt>Bounty</dt><dd>${ENEMIES[b.enemy].name} ${b.done}/${b.need}</dd></div>` : ''}</dl><p class="note">${deep ? 'Leaving keeps this floor exactly as it is.' : 'Your progress is saved.'}</p></div></div>`
  ui.on('[data-p]', e => ui.open(e.dataset.p as 'none')); ui.on('[data-leave]', leave)
}
export function settings(ui: UI): void { ui.box.innerHTML = `<button class="x" aria-label="Back to the menu">Back</button><h2>Settings</h2>${settingsHTML(ui)}`; bindSettings(ui, () => settings(ui)); ui.on('.x', () => ui.close()) }
