import { downed } from './rescue.ts'
import * as Shared from '@underlight/shared'
import '@fontsource/jersey-10/400.css'
import * as away from './away.ts'
import { fill } from './screen.ts'
import { incoming, invited, record, returned, title, waiting } from './menu.ts'
import { account } from './account.ts'
import { all, hold, openBank, put, putBank, unpack } from './store.ts'
import type { Run } from './store.ts'
import { LAGS, Net } from './net.ts'
import { closeLobby } from './lobby.ts'
import type { Hall } from './lobby.ts'
import type { Lag } from './net.ts'
import { drop, landed, lift, step as loading } from './curtain.ts'
import { stage } from './stage.ts'
import { keepPrefs, prefs } from './prefs.ts'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/700.css'
import './style.css'
import './front.css'
import './bar.css'
import { inHall, skillAt, veiled, dungeonOf, fit, byChance, CITY_GATE, MATS, canFree, perform, retrain, CLASSES, DEBTORS, ENEMIES, GAME_TITLE, reachable, makePlayer, makeWorld, newProfile, noInput, NPCS, refresh, revive, spawn, step } from '@underlight/shared'
import { breach, clearHerald, felled, omen, risen, turned, unleash, word } from './herald.ts'
import type { Act, ClassId, Enemy, Input, Player, Profile, World } from '@underlight/shared'
import { heroSprite, Renderer } from './render.ts'
import { lookOf, starterLook } from './figures.ts'
import { portrait } from './portrait.ts'
import { UI } from './ui.ts'
import { Touch } from './touch.ts'
import { applyVolume, playing, score, sound, volume } from './sound.ts'

document.title = GAME_TITLE
let ME = 'local'
/** Set while playing on a server, which then owns the world. */
let net: Net | null = null
let live = false, seed = 1
/** The floor left behind an open gate, and where you were standing. */
let gate: { world: World; seed: number; x: number; y: number; burden: boolean; spared: boolean } | null = null
let warned = false
const save = () => {
  if (!live || net) return
  const at = world.depth ? { world, seed, x: me.x, y: me.y, burden: me.burden, spared: me.spared } : gate
  const run: Run | null = me.dead ? null : at ? { depth: at.world.depth, seed: at.seed, pack: me.pack, purse: me.purse, hp: me.hp / me.s.maxHp, town: !world.depth, x: at.x, y: at.y, burden: at.burden, spared: at.spared, enemies: at.world.enemies, drops: at.world.drops, debtor: at.world.debtor, wild: at.world.wild, lodes: at.world.lodes, sack: me.sack, nextId: at.world.nextId, born: at.world.born } : me.pack.length ? { depth: 0, pack: me.pack, purse: 0, hp: 1 } : null
  if (put(me.p, run)) record(me.p); else if (!warned) { warned = true; ui.say('This browser is not letting the game save.', 'bad') }
}

const cv = document.getElementById('game') as HTMLCanvasElement
const view = new Renderer(cv), ui = new UI(save), GATE: [number, number] = [34.8, 29.6]
let me: Player = makePlayer(ME, newProfile('bulwark', '')), world: World = makeWorld(0, 1, [me])
/** Floors already seen load at once. A new one takes a moment to draw, so the loading screen comes down first. */
const shown = new WeakSet<object>(); let held = 0
const enter = (w: World) => { clearHerald(); world = w; ui.toast.replaceChildren(); ui.world = w; ui.me = me; if (!w.depth && !net) me.shelf = null; view.gate = !w.depth && gate ? GATE : null; ui.gate = gate?.world.depth ?? 0; ui.gateWild = !!gate?.world.wild; if (live && !shown.has(w.map)) { shown.add(w.map); drop(w.depth, w.wild, lookOf(me.p)); held = 2 } }
/** A fresh floor, or the city. */
const go = (depth: number, wild = false) => {
  if (wild) depth = Math.max(4, me.p.deepest)
  if (depth) gate = null
  seed = (Math.random() * 2 ** 31) | 0; enter(makeWorld(depth, seed, [me], wild))
  if (depth && !wild) { me.p.deepest = Math.max(me.p.deepest, depth); me.p.floor = Math.max(me.p.floor, depth); if (depth === 1 && me.p.level < 3) ui.say('Everything you find is a bet until you open a gate home' + (touch.on ? '.' : ' with T.')) }
  save()
}
const home = () => { gate = null; revive(me); go(0); ui.open('none') }
/** Back through the gate: same floor, same place, same things dead. */
const back = () => { const g = gate; if (!g) return; gate = null; seed = g.seed; g.world.players = { [ME]: me }; me.x = g.x; me.y = g.y; me.tile = -1; me.field = null; me.recall = 0; me.burden = g.burden; me.spared = g.spared; refresh(me); me.hp = Math.min(me.hp, me.s.maxHp); g.world.events = []; enter(g.world); save() }
const restore = (run: Run): World => { const w = makeWorld(run.depth, run.seed!, [], run.wild); if (run.lodes) w.lodes = run.lodes; w.enemies = run.enemies!; w.drops = run.drops!; w.debtor = run.debtor ?? null; w.nextId = run.nextId!; w.born = run.born!; return w }
const begin = (p: Profile, run: Run | null = null) => {
  const made = retrain(p); me = makePlayer(ME, p); me.filter = prefs.names; live = true; gate = null
  if (run) { me.pack = run.pack; me.purse = run.purse; me.sack = run.sack ?? {}; if (run.enemies && run.seed) gate = { world: restore(run), seed: run.seed, x: run.x!, y: run.y!, burden: !!run.burden, spared: !!run.spared } }
  if (gate && !run!.town) { back(); me.hp = Math.max(1, me.s.maxHp * run!.hp) } else if (run?.depth && !gate) { go(run.depth); me.hp = Math.max(1, me.s.maxHp * run.hp) } else go(0)
  if (!world.depth) for (const k in me.sack) { const q = k as keyof typeof MATS; me.p.mats[q] = (me.p.mats[q] ?? 0) + me.sack[q]!; delete me.sack[q] }
  ui.open('none'); if (run && world.depth) ui.say(`${world.wild ? 'Back in the Reach' : `Back on floor ${world.depth}`}, with everything you were carrying.`, 'good'); if (!p.deepest && !run && !p.xp && p.level < 2 && !Object.keys(p.mats).length) ui.open('help')
  for (const [was, now] of made) ui.say(`Classes now have their own gear. Your ${was} became ${now}, just as strong.`, 'good')
}
ui.travel = go; ui.back = back
const touch = new Touch(cv, () => [0, 1, 2, 3, 4, 5].map(i => skillAt(me.p, i)), (x, y) => { if (ui.panel !== 'none') ui.close(); else take = view.labelAt(x, y, 9) || take }, on => { ui.touch = view.touch = on; view.size(); view.mouse = [-99, -99]; if (ui.panel === 'gear' || ui.panel === 'help') ui.open(ui.panel) })
ui.touch = view.touch = touch.on; view.size()
ui.world = world; ui.me = me
/** Listens to a line to the server. The server owns the world from the first floor it sends. */
const listen = (n: Net) => {
  n.onFloor = w => { net = n; ME = n.id; me = n.me; me.filter = prefs.names; live = true; gate = null; ui.solo = false; ui.act = act; const first = ui.panel === 'title'; if (first) closeLobby(); enter(w); if (ui.panel === 'dead' || first) ui.open('none'); if (first) { if (!n.hall && !w.wild) ui.say(`Room ${n.code}. Others can join with that code.`, 'good') } else ui.say(w.wild ? 'Back at the gate.' : w.depth ? `Floor ${w.depth}.` : 'Back in Lanternreach.') }
  n.onProfile = () => { if (net === n && ui.panel === 'gear') ui.open('gear'); if (net === n && ui.panel === 'npc') ui.talk(true); if (net === n && ui.panel === 'yard') ui.yard() }
  n.onEnd = why => { away.hide(); if (net === n) { ui.leave(); if (why) ui.say(why, 'bad') } }; n.onAway = away.count; n.onOut = away.out; return n
}
/** Join a shared floor: with a copy, whose luck is not kept, or with a character that lives on the server. `open` is the Reach that everyone shares. */
const together = (p: Profile, code: string, depth: number, lag: Lag, wild = false, char?: string, open = false): Promise<string | null> => { const n = listen(new Net(lag)); n.kept = !!char; return n.join(p, code, depth, wild, char ? { session: account.session, char } : undefined, open) }
/** Stand in a waiting room. Resolves to the room, or to what went wrong. */
const gather = async (char: string, code: string): Promise<Hall | string> => { const n = listen(new Net(LAGS[0]!)); n.kept = true; return await n.lobby(code, { session: account.session, char }) ?? n.hall! }
/** Menu orders go to the server. Anything that only touches your own things is shown at once. */
const act = (a: Act): boolean => { if (!net || me.dead) return false; if (a.do === 'settle' && a.free && !canFree(me, a.id)) return false; const ok = byChance(a) || perform(world, me, a); if (ok) net.act(a); return ok }
/** Alone, the game does it on the spot. The bank is written down before the character, so nothing is lost between the two. */
const alone = ui.act = a => {
  if (a.do !== 'store' && a.do !== 'fetch' && a.do !== 'gold' && a.do !== 'mats') return perform(world, me, a)
  me.bank = openBank(); if (!perform(world, me, a)) return false
  if (!putBank(me.bank)) ui.say('This browser is not letting the game save.', 'bad'); save(); return true
}
/** The front of the game, before a character is chosen and after leaving one. */
const front = () => { const wide = () => { if (touch.on) void fill(); hold() }; title(ui, { begin: (c, n) => { wide(); begin(newProfile(c, n)) }, resume: s => { wide(); begin(s.p, s.run) }, together: (p, code, depth, lag, wild, char, open) => { wide(); return together(p, code, depth, lag, wild, char, open) }, gather: (char, code) => { wide(); return gather(char, code) } }) }
/** A character arriving in the link. It is only offered, never added without a yes. */
const arrive = async () => {
  if (location.hash.startsWith('#r=') && !live) { const code = location.hash.slice(3, 11); history.replaceState(null, '', location.pathname + location.search); invited(ui, code); return }
  if (!location.hash.startsWith('#c=')) return
  const code = decodeURIComponent(location.hash.slice(3)); history.replaceState(null, '', location.pathname + location.search)
  if (live) { ui.say('Leave to the main menu first, then open that link again.', 'bad'); return }
  incoming(ui, await unpack(code))
}
addEventListener('hashchange', () => void arrive())
ui.leave = () => { save(); const kept = !!net?.kept, hall = net?.waits ? net.hall : null; if (net) { if (hall) net.back(); else net.close(); net = null; ME = 'local'; ui.solo = true; ui.act = alone; ui.net('') } live = false; gate = null; me = makePlayer(ME, newProfile('bulwark', '')); enter(makeWorld(0, 1, [me])); front(); if (hall) waiting(ui, hall); else if (kept) returned(ui); if (held) { held = 0; lift() } }
document.getElementById('ui')!.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.fill')) void fill() })

const keys = new Set<string>(), once = new Set<string>()
let mx = innerWidth / 2, my = innerHeight / 2, down = false, guard = false, take = 0
addEventListener('keydown', e => {
  const el = e.target as HTMLInputElement; if (el.tagName === 'INPUT' && el.type !== 'range') return
  if (['Space', 'Tab'].includes(e.code) && ui.panel === 'none') e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyM') { volume.mute = !volume.mute; applyVolume(); ui.say(volume.mute ? 'Sound off' : 'Sound on'); if (ui.panel === 'help') ui.help(); if (ui.panel === 'settings') ui.open('settings') }
  keys.add(e.code); once.add(e.code)
  if (e.code === 'Escape' && !held) { if (ui.panel === 'none') ui.open('pause'); else ui.close(); return }
  if (ui.panel === 'title' || ui.panel === 'dead') return
  const t = ({ KeyI: 'gear', KeyP: 'web', KeyH: 'help' } as const)[e.code as 'KeyI']
  if (t) ui.panel === t ? ui.close() : ui.open(t)
  if (e.code === 'KeyL' && ui.panel === 'none') { me.filter = prefs.names = (me.filter + 1) % 3; keepPrefs() }
})
addEventListener('keyup', e => keys.delete(e.code))
addEventListener('blur', () => { keys.clear(); down = guard = false; touch.clear() })
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; view.mouse = [mx, my] })
// Mouse events, not pointer events: those stay silent when a second button joins the first.
cv.addEventListener('mousedown', e => { if (touch.on) return; mx = e.clientX; my = e.clientY; if (e.button === 0) { const id = ui.panel === 'none' ? view.labelAt(e.clientX, e.clientY) : 0; if (id) take = id; else { down = true; once.add('LMB') } } if (e.button === 2 && ui.panel === 'none') guard = true; if (ui.panel !== 'none') ui.close() })
addEventListener('mouseup', e => { if (e.button === 0) down = false; if (e.button === 2) guard = false })
// The tap that opens a panel must not also press whatever the panel puts under the finger.
let ghost = false
addEventListener('pointerdown', () => { ghost = false }, true)
addEventListener('click', e => { if (ghost) { ghost = false; e.preventDefault(); e.stopPropagation() } }, true)
cv.addEventListener('contextmenu', e => e.preventDefault())
document.getElementById('ui')!.addEventListener('pointerdown', e => { const at = e.target as HTMLElement, o = at.closest<HTMLElement>('[data-o]')?.dataset.o as 'gear' | undefined; if (o) { ghost = e.pointerType === 'touch'; ui.panel === o ? ui.close() : ui.open(o) } else if (at.closest('.prompt')) { ghost = e.pointerType === 'touch'; once.add('KeyF') } })
addEventListener('beforeunload', save); addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); touch.clear(); if (live && world.depth && ui.panel === 'none' && !me.dead) ui.open('pause') } })

const nearNpc = () => world.map.props.find(p => p.kind === 'npc' && Math.hypot(p.x - me.x, p.y - me.y) < 1.9)
const atExit = () => Math.hypot(world.map.exit[0] - me.x, world.map.exit[1] - me.y) < 1.8
const nameOf = (v: number) => (v < NPCS.length ? NPCS[v]! : DEBTORS[v - NPCS.length]!).name
const atEast = () => !world.depth && Math.hypot(CITY_GATE[0] - me.x, CITY_GATE[1] - me.y) < 2.2
const atGate = () => !world.depth && !!gate && Math.hypot(GATE[0] - me.x, GATE[1] - me.y) < 1.5
function prompt(): string {
  if (ui.panel !== 'none' || me.dead) return ''
  const n = world.depth ? undefined : nearNpc(), at = reachable(world, me)
  if (at?.kind === 'friend') return me.lift ? '' : `Get ${at.who.p.name} back up, and stay still`
  if (at?.kind === 'item') return `Pick up ${at.drop.item!.name}${{ yes: '', half: ' (half armour for you)', no: ' (not for your class)' }[fit(me.p.cls, at.drop.item!)]}`
  if (n) return `Talk to ${nameOf(n.v)}`
  if (net && !world.depth) return atExit() || atEast() ? 'Choose where to go' : ''
  if (atGate()) return gate!.world.wild ? 'Go back to the Reach' : `Go back to floor ${gate!.world.depth}`
  if (atEast()) return 'Leave by the East Gate'
  if (at?.kind === 'lode') return me.dig ? '' : `Dig the ${MATS[at.lode.kind].source}`
  if (world.wild) return atExit() ? net ? 'Unload at the smith\'s cart' : 'Go home to Lanternreach' : ''
  if (at?.kind === 'debtor') return `Speak to ${DEBTORS.find(d => d.id === at.id)!.name}`
  return atExit() ? (world.depth ? `Descend to floor ${world.depth + 1}` : 'Go down beneath the fountain') : ''
}
function read(): Input {
  let thumb: ReturnType<Touch['read']> | null = null
  const i = noInput(), k = (c: string) => keys.has(c) || once.has(c)
  if (ui.panel !== 'none') return i
  i.mx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')); i.my = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'))
  const [x, y] = view.toWorld(mx, my); i.ax = x - me.x; i.ay = y - (me.y - .5)
  if (touch.on) {
    const t = touch.read(world, me, DT)
    if (!i.mx && !i.my) { i.mx = t.mx; i.my = t.my } i.ax = t.ax; i.ay = t.ay; thumb = t
  }
  i.use = [down || once.has('LMB'), k('KeyQ'), k('KeyE'), k('KeyR')]; i.dodge = k('ShiftLeft') || k('ShiftRight'); i.block = guard; i.recall = k('KeyT'); i.interact = once.has('KeyF'); i.take = take; take = 0
  i.relics = [k('Digit1'), k('Digit2')]; i.sip = once.has('Digit3')
  if (thumb) { i.relics = [i.relics[0] || thumb.relics[0], i.relics[1] || thumb.relics[1]]; i.sip ||= thumb.sip; i.use = i.use.map((u, n) => u || thumb!.use[n]!) as Input['use']; i.dodge ||= thumb.dodge; i.recall ||= thumb.recall; i.block ||= thumb.block }
  if (i.interact && !world.depth && reachable(world, me)?.kind !== 'item') { const n = nearNpc(); if (n) { if (!net) me.bank = openBank(); ui.npc = n.v; ui.line++; ui.open('npc') } else if (net) { if (atExit() || atEast()) ui.leave() } else if (atGate()) back(); else if (atEast()) ui.open('reach'); else if (atExit()) ui.open('shaft'); return noInput() }
  if (i.interact && world.depth && !world.wild && atExit() && world.hold?.done && !['item', 'friend'].includes(reachable(world, me)?.kind ?? '') && !down1) { ui.open('below'); return noInput() }
  if (down1) { down1 = false; i.interact = true }
  return i
}
/** Said yes at the stairs. */
let down1 = false; ui.descend = () => { down1 = true }

/** Chooses the music from what is around you. An Overdue drowns out everything, and lingers a little after it is gone. */
let dread = 0, heat = 0
function conduct(dt: number) {
  const fates = Object.values(me.p.folk), kind = fates.reduce((n, f) => n + (f === 'freed' ? 1 : -1), 0), area = dungeonOf(world.depth), quiet = ui.panel !== 'none' && ui.panel !== 'title' && ui.panel !== 'dead'
  if (me.dead && !me.down) { dread = 0; score(null, false); return }
  if (!world.depth || ui.panel === 'title') { dread = heat = 0; score({ mode: 'town', mood: { area: 0, heat: 0, kind: live ? kind : 0, solo: !live } }, quiet); return }
  const away = (e: Enemy) => Math.hypot(e.x - me.x, e.y - me.y), od = world.enemies.filter(e => e.overdue && e.warned).map(e => ({ d: away(e), far: e.hunting ? 45 : 17 })).filter(q => q.d < q.far).sort((a, b) => a.d - b.d)[0]
  dread = od ? 3 : Math.max(0, dread - dt)
  const goal = dread > 0 ? (od ? Math.max(.15, Math.min(1, 1.25 - od.d / 14)) : .15) : Math.min(1, world.enemies.filter(e => e.state !== 'idle' && away(e) < 12).length / 10)
  heat += (goal - heat) * Math.min(1, dt * (goal > heat ? 2.5 : .5))
  const boss = world.enemies.some(e => ENEMIES[e.kind].boss && e.state !== 'idle' && !veiled(world, e)), hushed = !!world.hold?.on && world.hold.rise > 0
  score({ mode: dread > 0 ? 'overdue' : boss ? 'boss' : world.wild ? 'wild' : 'dungeon', mood: { area: world.wild ? 0 : area, heat, kind, solo: false } }, quiet || hushed)
}

/** What the server needs to know differently: which item you meant, and that there is no gate home here. */
const online = (i: Input): Input => {
  if (i.recall && once.has('KeyT')) ui.say(!world.depth ? 'You are already home.' : net?.kept ? 'To go home, open the menu and choose Leave. What you carry is banked.' : 'Gates home are not part of online play yet.')
  i.recall = false; if (i.interact) { const at = reachable(world, me); if (at?.kind === 'item') { i.take = at.drop.id; i.interact = false } }
  return i
}
let last = performance.now(), acc = 0
const DT = 1 / 60
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (now - last) / 1000); last = now
  if (held > 1) { held--; return }
  if (held) { // drawn behind the loading screen, and nothing moves until it lifts
    net?.frame(0); view.draw(world, ME, 0, null); ui.frame(''); conduct(dt); acc = 0; once.clear()
    if (landed()) { held = 0; last = performance.now(); lift() }
    return
  }
  acc += dt
  // Solo play pauses behind panels. A room server would not.
  const paused = ui.solo && (world.depth > 0 && ui.panel !== 'none' && ui.panel !== 'dead' || ui.panel === 'pause' || ui.panel === 'settings')
  while (acc >= DT) { acc -= DT; if (net) { net.tick(online(read())); once.clear() } else if (!paused) { step(world, { [ME]: read() }, DT); once.clear() } }
  if (paused) once.clear()
  const events = net ? net.frame(dt) : world.events; world.events = []
  if (net) ui.net(net.away ? 'Connection lost. Trying again' : `Room ${net.code} · ${net.people} here · ${Math.round(net.rtt)} ms`)
  for (const e of events) {
    view.event(e); sound(e)
    if (e.t === 'say') ui.say(e.text, e.tone)
    else if (e.t === 'sealed') { const b = world.enemies.find(q => q.id === world.hold?.boss); if (b && inHall(world.map, me.x, me.y)) { omen(b.kind); if (ui.panel !== 'none' && ui.panel !== 'dead') ui.open('none') } else ui.say(`${e.name} has woken. A friend is shut in with it.`, 'dread') }
    else if (e.t === 'risen') { const b = world.enemies.find(q => q.id === world.hold?.boss); if (b && inHall(world.map, me.x, me.y, -3)) risen(b.kind) }
    else if (e.t === 'phase') { const b = world.enemies.find(q => ENEMIES[q.kind].name === e.name); if (b) turned(b.kind) }
    else if (e.t === 'felled') felled(e.name)
    else if (e.t === 'unsealed') word('The way opens again. It is whole, and waiting.', '#cfd6ea')
    else if (e.t === 'down') { if (e.id === me.id && ui.panel !== 'none') ui.open('none') }
    else if (e.t === 'raised') ui.say(`${e.name} is back up.`, 'good')
    else if (e.t === 'breach') { breach(e.name, e.level, e.heat, e.lawless) }
    else if (e.t === 'legend') unleash(world, e.id, e.x, e.y)
    else if (e.t === 'shadow') { if (world.sky || net) word('Something very large just passed over you.', '#ff9a6b', 3300) }
    else if (e.t === 'landed') risen('ashwyrm')
    else if (e.t === 'level') { ui.say(`Level ${me.p.level}. A point for the skill tree.`, 'good'); save() }
    else if (e.t === 'overdue') ui.say(`Overdue ${e.name}. Run, or risk everything.`, 'dread')
    else if (e.t === 'pickup') { save(); if (e.item) ui.say(e.item.name, e.item.rarity > 1 ? 'good' : 'plain') }
    else if (e.t === 'home' && net) { ui.open('yard'); if (e.mats || e.gold) ui.say(`Unloaded ${e.mats} material${e.mats === 1 ? '' : 's'}${e.gold ? ` and ${e.gold} gold` : ''}.`, 'good') }
    else if (e.t === 'home') { gate = e.walked ? null : { world, seed, x: me.x, y: me.y, burden: false, spared: me.spared }; revive(me); go(0); ui.open('none'); if (me.pack.length) ui.say(`The vault is full. You are still carrying ${me.pack.length}.`, 'bad'); ui.say(`${e.walked ? 'Home.' : 'Your gate is open.'} Banked ${e.items} item${e.items === 1 ? '' : 's'}, ${e.gold} gold${e.mats ? ` and ${e.mats} material${e.mats === 1 ? '' : 's'}` : ''}.`, 'good') }
    else if (e.t === 'debtor') { ui.held = e.id; ui.open('debtor') }
    else if (e.t === 'returned') ui.say(`${e.name} is dead. Your things are yours again.`, 'good')
    else if (e.t === 'descend') { go(world.depth + 1); break }
    else if (e.t === 'dead') { save(); ui.robbed = !!e.robbed; ui.dead(e.overdue, e.lost, e.gold, e.by, e.mats ?? {}, net ? () => { net?.rise(); ui.open('none') } : home) }
  }
  const n = world.depth ? undefined : nearNpc()
  downed(world, me, () => net?.rise())
  if (ui.panel === 'dead' && !me.dead) ui.open('none') // a friend has stood them back up
  if (ui.panel !== 'none' && touch.on) touch.clear()
  view.mark = touch.on && !me.dead ? touch.mark : null; touch.frame(me, world, ui.panel === 'none' && live)
  if (ui.panel === 'title') stage.tidy(true); else { stage.tidy(false); view.draw(world, ME, paused ? 0 : dt, n ? String(n.v) : null) }
  ui.frame(prompt()); conduct(dt)
}
/** The first load: real work, a piece at a time, so the bar can move between pieces. */
async function boot() {
  const breathe = () => new Promise<void>(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r() })) })
  const jobs: [string, () => unknown][] = [['Finding the letters', () => Promise.race([Promise.all(['20px "Jersey 10"', '16px "Alegreya Sans"', '700 16px "Alegreya Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3000))])], ['Lighting the city', () => view.draw(world, ME, 0, null)],
    ...(Object.keys(CLASSES) as ClassId[]).map((c): [string, () => unknown] => ['Waking the ' + CLASSES[c].name, () => heroSprite(c)]), ['Opening the shaft', () => { const p = all()[0]?.p; for (let f = 0; f < 4; f++) portrait(p ? lookOf(p) : starterLook('bulwark'), f) }]]
  for (const [i, [what, job]] of jobs.entries()) { loading(i / jobs.length, what); await breathe(); try { await job() } catch (e) { console.warn(what, e) } }
  loading(1, 'Ready'); front(); await arrive(); last = performance.now(); requestAnimationFrame(frame); await breathe(); lift()
}
void boot()
if (import.meta.env.DEV) Object.assign(window, { dev: { S: Shared, get net() { return net }, get world() { return world }, get me() { return me }, go, back, home, save, get gate() { return gate }, spawn: (k: Parameters<typeof spawn>[1], over = false) => spawn(world, k, me.x + 3, me.y, 1, over), ui, view, stage, get music() { return playing() } } })

// anything a person does counts as being here; a mouse nobody is holding does not
let lastX = -1, lastY = -1; const touched = () => net?.here()
addEventListener('pointermove', e => { if (e.clientX !== lastX || e.clientY !== lastY) { if (lastX >= 0) touched(); lastX = e.clientX; lastY = e.clientY } }, true)
for (const k of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) addEventListener(k, touched, { capture: true, passive: true })
