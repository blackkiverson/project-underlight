import '@fontsource/jersey-10/400.css'
import { fill } from './screen.ts'
import { record, title } from './menu.ts'
import { drop, lift, step as loading } from './curtain.ts'
import { keepPrefs, prefs } from './prefs.ts'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/700.css'
import './style.css'
import { retrain, CLASSES, DEBTORS, ENEMIES, GAME_TITLE, reachable, upgrade, makePlayer, makeWorld, newProfile, noInput, NPCS, refresh, revive, spawn, step } from '@underlight/shared'
import type { ClassId, DebtorId, Drop, Enemy, Input, Item, Player, Profile, World } from '@underlight/shared'
import { heroSprite, Renderer } from './render.ts'
import { lookOf, starterLook } from './figures.ts'
import { portrait } from './portrait.ts'
import { UI } from './ui.ts'
import { unspin } from './turn.ts'
import { Touch } from './touch.ts'
import { applyVolume, playing, score, sound, volume } from './sound.ts'
import { areaOf } from './dungeon.ts'

document.title = GAME_TITLE
const KEY = 'underlight.save.v1', ME = 'local'
const load = (): Profile | null => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return p?.v === 1 ? upgrade(p) : null } catch { return null } }
/** An unfinished trip. Kept so a reload or closed tab costs nothing: the same floor, with the same things dead and dropped. */
interface Run { depth: number; seed?: number; pack: Item[]; purse: number; hp: number; town?: boolean; x?: number; y?: number; enemies?: Enemy[]; drops?: Drop[]; debtor?: DebtorId | null; nextId?: number; born?: number; burden?: boolean; spared?: boolean }
const RUN = 'underlight.run.v1'
const loadRun = (): Run | null => { try { const r = JSON.parse(localStorage.getItem(RUN) ?? 'null'); return r && Array.isArray(r.pack) && (r.depth > 0 || r.pack.length) ? r : null } catch { return null } }
let live = false, seed = 1
/** The floor left behind an open gate, and where you were standing. */
let gate: { world: World; seed: number; x: number; y: number; burden: boolean; spared: boolean } | null = null
const save = () => {
  if (!live) return
  try {
    record(me.p); localStorage.setItem(KEY, JSON.stringify(me.p))
    const at = world.depth ? { world, seed, x: me.x, y: me.y, burden: me.burden, spared: me.spared } : gate
    if (at && !me.dead) localStorage.setItem(RUN, JSON.stringify({ depth: at.world.depth, seed: at.seed, pack: me.pack, purse: me.purse, hp: me.hp / me.s.maxHp, town: !world.depth, x: at.x, y: at.y, burden: at.burden, spared: at.spared, enemies: at.world.enemies, drops: at.world.drops, debtor: at.world.debtor, nextId: at.world.nextId, born: at.world.born } satisfies Run))
    else if (me.pack.length && !me.dead) localStorage.setItem(RUN, JSON.stringify({ depth: 0, pack: me.pack, purse: 0, hp: 1 } satisfies Run)); else localStorage.removeItem(RUN)
  } catch { /* storage unavailable: play on without saving */ }
}

const cv = document.getElementById('game') as HTMLCanvasElement
const view = new Renderer(cv), ui = new UI(save), GATE: [number, number] = [34.8, 29.6]
const ANGLED = 'underlight.angled.v1'; try { view.angled = ui.angled = localStorage.getItem(ANGLED) !== '0' } catch { /* use the default */ }
let me: Player = makePlayer(ME, newProfile('bulwark', '')), world: World = makeWorld(0, 1, [me])
/** Floors already seen load at once. A new one takes a moment to draw, so the loading screen comes down first. */
const shown = new WeakSet<object>(); let held = 0, since = 0
const enter = (w: World) => { world = w; ui.toast.replaceChildren(); ui.world = w; ui.me = me; if (!w.depth) ui.shelf = null; view.gate = !w.depth && gate ? GATE : null; ui.gate = gate?.world.depth ?? 0; if (live && !shown.has(w.map)) { shown.add(w.map); drop(w.depth); held = 2; since = performance.now() } }
/** A fresh floor, or the city. */
const go = (depth: number) => {
  if (depth) gate = null
  seed = (Math.random() * 2 ** 31) | 0; enter(makeWorld(depth, seed, [me]))
  if (depth) { me.p.deepest = Math.max(me.p.deepest, depth); me.p.floor = Math.max(me.p.floor, depth); if (depth === 1 && me.p.level < 3) ui.say('Everything you find is a bet until you open a gate home' + (touch.on ? '.' : ' with T.')) }
  save()
}
const home = () => { gate = null; revive(me); go(0); ui.open('none') }
/** Back through the gate: same floor, same place, same things dead. */
const back = () => { const g = gate; if (!g) return; gate = null; seed = g.seed; g.world.players = { [ME]: me }; me.x = g.x; me.y = g.y; me.tile = -1; me.field = null; me.recall = 0; me.burden = g.burden; me.spared = g.spared; refresh(me); me.hp = Math.min(me.hp, me.s.maxHp); g.world.events = []; enter(g.world); save() }
const restore = (run: Run): World => { const w = makeWorld(run.depth, run.seed!, []); w.enemies = run.enemies!; w.drops = run.drops!; w.debtor = run.debtor ?? null; w.nextId = run.nextId!; w.born = run.born!; return w }
const begin = (p: Profile, run: Run | null = null) => {
  const made = retrain(p); me = makePlayer(ME, p); me.filter = prefs.names; live = true; gate = null
  if (run) { me.pack = run.pack; me.purse = run.purse; if (run.enemies && run.seed) gate = { world: restore(run), seed: run.seed, x: run.x!, y: run.y!, burden: !!run.burden, spared: !!run.spared } }
  if (gate && !run!.town) { back(); me.hp = Math.max(1, me.s.maxHp * run!.hp) } else if (run?.depth && !gate) { go(run.depth); me.hp = Math.max(1, me.s.maxHp * run.hp) } else go(0)
  ui.open('none'); if (run && world.depth) ui.say(`Back on floor ${world.depth}, with everything you were carrying.`, 'good'); if (!p.deepest) ui.open('help')
  for (const [was, now] of made) ui.say(`Classes now have their own gear. Your ${was} became ${now}, just as strong.`, 'good')
}
ui.travel = go; ui.back = back
const flip = (quiet = false) => { view.angled = ui.angled = !view.angled; try { localStorage.setItem(ANGLED, view.angled ? '1' : '0') } catch { /* not remembered */ } if (!quiet) ui.say(view.angled ? 'Angled view' : 'Straight view') }
ui.flip = flip
const touch = new Touch(cv, () => CLASSES[me.p.cls].skills, (x, y) => { if (ui.panel !== 'none') ui.close(); else take = view.labelAt(x, y, 9) || take }, on => { ui.touch = view.touch = on; view.size(); view.mouse = [-99, -99]; if (ui.panel === 'gear' || ui.panel === 'help') ui.open(ui.panel) })
ui.touch = view.touch = touch.on; view.size()
ui.world = world; ui.me = me
/** The front of the game, before a character is chosen and after leaving one. */
const front = () => { const saved = load(), run = saved && loadRun(), wide = () => { if (touch.on) void fill() }; title(ui, { saved, floor: run && !run.town ? run.depth : 0, begin: (c, n) => { wide(); begin(newProfile(c, n)) }, resume: () => { wide(); begin(saved!, run) } }) }
ui.leave = () => { save(); live = false; gate = null; me = makePlayer(ME, newProfile('bulwark', '')); enter(makeWorld(0, 1, [me])); front() }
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
  if (e.code === 'KeyV' && ui.panel === 'none' && world.depth) flip()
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
const atGate = () => !world.depth && !!gate && Math.hypot(GATE[0] - me.x, GATE[1] - me.y) < 1.5
function prompt(): string {
  if (ui.panel !== 'none' || me.dead) return ''
  const n = world.depth ? undefined : nearNpc(), at = reachable(world, me)
  if (at?.kind === 'item') return `Pick up ${at.drop.item!.name}`
  if (n) return `Talk to ${nameOf(n.v)}`
  if (atGate()) return `Go back to floor ${gate!.world.depth}`
  if (at?.kind === 'debtor') return `Speak to ${DEBTORS.find(d => d.id === at.id)!.name}`
  return atExit() ? (world.depth ? `Descend to floor ${world.depth + 1}` : 'Go down the shaft') : ''
}
function read(): Input {
  let thumb: ReturnType<Touch['read']> | null = null
  const i = noInput(), k = (c: string) => keys.has(c) || once.has(c)
  if (ui.panel !== 'none') return i
  i.mx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')); i.my = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'))
  const [x, y] = view.toWorld(mx, my), [px, py] = view.at(me.x, me.y); i.ax = x - px; i.ay = y - (py - .5)
  if (view.turned) { [i.ax, i.ay] = unspin(i.ax, i.ay);[i.mx, i.my] = unspin(i.mx, i.my) }
  if (touch.on) {
    const t = touch.read(world, me, DT, (x, y) => view.turned ? unspin(x, y) : [x, y])
    if (!i.mx && !i.my) { i.mx = t.mx; i.my = t.my } i.ax = t.ax; i.ay = t.ay; thumb = t
  }
  i.use = [down || once.has('LMB'), k('KeyQ'), k('KeyE'), k('KeyR')]; i.dodge = k('ShiftLeft') || k('ShiftRight'); i.block = guard; i.recall = k('KeyT'); i.interact = once.has('KeyF'); i.take = take; take = 0
  if (thumb) { i.use = i.use.map((u, n) => u || thumb!.use[n]!) as Input['use']; i.dodge ||= thumb.dodge; i.recall ||= thumb.recall; i.block ||= thumb.block }
  if (i.interact && !world.depth && reachable(world, me)?.kind !== 'item') { const n = nearNpc(); if (n) { ui.npc = n.v; ui.line++; ui.open('npc') } else if (atGate()) back(); else if (atExit()) ui.open('shaft'); return noInput() }
  return i
}

/** Chooses the music from what is around you. An Overdue drowns out everything, and lingers a little after it is gone. */
let dread = 0, heat = 0
function conduct(dt: number) {
  const fates = Object.values(me.p.folk), kind = fates.reduce((n, f) => n + (f === 'freed' ? 1 : -1), 0), area = areaOf(world.depth), quiet = ui.panel !== 'none' && ui.panel !== 'title' && ui.panel !== 'dead'
  if (me.dead) { dread = 0; score(null, false); return }
  if (!world.depth || ui.panel === 'title') { dread = heat = 0; score({ mode: 'town', mood: { area: 0, heat: 0, kind: live ? kind : 0, solo: !live } }, quiet); return }
  const away = (e: Enemy) => Math.hypot(e.x - me.x, e.y - me.y), od = world.enemies.filter(e => e.overdue && e.warned).map(e => ({ d: away(e), far: e.hunting ? 45 : 17 })).filter(q => q.d < q.far).sort((a, b) => a.d - b.d)[0]
  dread = od ? 3 : Math.max(0, dread - dt)
  const goal = dread > 0 ? (od ? Math.max(.15, Math.min(1, 1.25 - od.d / 14)) : .15) : Math.min(1, world.enemies.filter(e => e.state !== 'idle' && away(e) < 12).length / 10)
  heat += (goal - heat) * Math.min(1, dt * (goal > heat ? 2.5 : .5))
  const boss = world.enemies.some(e => ENEMIES[e.kind].boss && e.state !== 'idle')
  score({ mode: dread > 0 ? 'overdue' : boss ? 'boss' : 'dungeon', mood: { area, heat, kind, solo: false } }, quiet)
}

let last = performance.now(), acc = 0
const DT = 1 / 60
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (now - last) / 1000); last = now
  if (held > 1) { held--; return }
  if (held) { // drawn behind the loading screen, and nothing moves until it lifts
    view.draw(world, ME, 0, null); ui.frame(''); conduct(dt); acc = 0; once.clear()
    if (performance.now() - since > 450) { held = 0; last = performance.now(); lift() }
    return
  }
  acc += dt
  // Solo play pauses behind panels. A room server would not.
  const paused = ui.solo && (world.depth > 0 && ui.panel !== 'none' && ui.panel !== 'dead' || ui.panel === 'pause' || ui.panel === 'settings')
  while (acc >= DT) { acc -= DT; if (!paused) { step(world, { [ME]: read() }, DT); once.clear() } }
  if (paused) once.clear()
  const events = world.events; world.events = []
  for (const e of events) {
    view.event(e); sound(e)
    if (e.t === 'say') ui.say(e.text, e.tone)
    else if (e.t === 'level') { ui.say(`Level ${me.p.level}. A point for the web.`, 'good'); save() }
    else if (e.t === 'overdue') ui.say(`Overdue ${e.name}. Run, or risk everything.`, 'dread')
    else if (e.t === 'pickup') { save(); if (e.item) ui.say(e.item.name, e.item.rarity > 1 ? 'good' : 'plain') }
    else if (e.t === 'home') { gate = { world, seed, x: me.x, y: me.y, burden: false, spared: me.spared }; revive(me); go(0); ui.open('none'); if (me.pack.length) ui.say(`The vault is full. You are still carrying ${me.pack.length}.`, 'bad'); ui.say(`Your gate is open. Banked ${e.items} item${e.items === 1 ? '' : 's'} and ${e.gold} gold.`, 'good') }
    else if (e.t === 'debtor') { ui.held = e.id; ui.open('debtor') }
    else if (e.t === 'returned') ui.say(`${e.name} is dead. Your things are yours again.`, 'good')
    else if (e.t === 'descend') { go(world.depth + 1); break }
    else if (e.t === 'dead') { save(); ui.dead(e.overdue, e.lost, e.gold, e.by, home) }
  }
  const n = world.depth ? undefined : nearNpc()
  if (ui.panel !== 'none' && touch.on) touch.clear()
  view.mark = touch.on && !me.dead ? touch.mark : null; touch.frame(me, world, ui.panel === 'none' && live)
  view.draw(world, ME, paused ? 0 : dt, n ? String(n.v) : null)
  ui.frame(prompt()); conduct(dt)
}
/** The first load: real work, a piece at a time, so the bar can move between pieces. */
async function boot() {
  const breathe = () => new Promise<void>(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r() })) })
  const jobs: [string, () => unknown][] = [['Finding the letters', () => Promise.race([Promise.all(['20px "Jersey 10"', '16px "Alegreya Sans"', '700 16px "Alegreya Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3000))])], ['Lighting the city', () => view.draw(world, ME, 0, null)],
    ...(Object.keys(CLASSES) as ClassId[]).map((c): [string, () => unknown] => ['Waking the ' + CLASSES[c].name, () => heroSprite(c)]), ['Opening the shaft', () => { const p = load(); for (let f = 0; f < 4; f++) portrait(p ? lookOf(p) : starterLook('bulwark'), f) }]]
  for (const [i, [what, job]] of jobs.entries()) { loading(i / jobs.length, what); await breathe(); try { await job() } catch (e) { console.warn(what, e) } }
  loading(1, 'Ready'); front(); last = performance.now(); requestAnimationFrame(frame); await breathe(); lift()
}
void boot()
if (import.meta.env.DEV) Object.assign(window, { dev: { get world() { return world }, get me() { return me }, go, back, home, save, get gate() { return gate }, spawn: (k: Parameters<typeof spawn>[1], over = false) => spawn(world, k, me.x + 3, me.y, 1, over), ui, view, get music() { return playing() } } })
