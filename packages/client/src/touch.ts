// Thumbs instead of keys. The left side is a stick, the right side is the attack, three skills and the dash.
// Tap a button and it picks a target for you. Hold and drag it, and you aim it yourself.
import { canPay, SHIELD, solidAt, stamMax } from '@underlight/shared'
import type { Enemy, Player, Skill, World } from '@underlight/shared'
import { EL_COLOUR } from './render.ts'
import { extraPic, skillPic } from './hud.ts'
import { itemPic } from './ui.ts'

const REACH = 46, DEAD = 14, QUEUE = .3
/** Skills that land where you point. The rest happen around you, so they go off the moment you press. */
export const aimed = (s: Skill) => !['buff', 'nova', 'ward', 'tide', 'blitz', 'toll', 'aegis', 'again', 'siphon', 'vigil', 'spears'].includes(s.kind) && !(s.kind === 'zone' && (s.follow || !s.range)) && !(s.kind === 'quake' && !s.arc)
interface Hold { id: number; x: number; y: number; dx: number; dy: number; aim: boolean }
export interface Aim { x: number; y: number; r: number; line: boolean }

export class Touch {
  on = false; root: HTMLElement; /** Where the last shot was going, for a moment after letting go. */ private last: { x: number; y: number; t: number } | null = null
  private stick: (Hold & { t: number; tap: boolean }) | null = null; private held: (Hold | null)[] = [null, null, null, null, null, null]; private queue = [0, 0, 0, 0, 0, 0]; private was = [0, 0, 0, 0, 0, 0]; private toss: ({ x: number; y: number } | null)[] = [null, null, null, null, null, null]
  private dash = 0; private home = false; private guard = 0; private guardBtn: HTMLElement; private sipBtn: HTMLElement; private drink = false; private target = 0; private btn: HTMLElement[]; private dashBtn: HTMLElement; private homeBtn: HTMLElement; private knob: HTMLElement; private ring: HTMLElement; private cls = ''; private shown = ''
  /** Shown on the ground: where a dragged skill will land, or who a tapped one will hit. */ mark: Aim | null = null
  private skills: () => readonly (Skill | undefined)[]
  constructor(cv: HTMLCanvasElement, skills: () => readonly (Skill | undefined)[], tap: (x: number, y: number) => void, changed: (on: boolean) => void) {
    this.skills = skills
    this.root = document.createElement('div'); this.root.className = 'pad'; this.root.hidden = true
    this.root.innerHTML = `<div class="ring"><i></i></div>${[0, 1, 2, 3, 4, 5].map(i => `<div class="tb t${i}" role="button"><span></span></div>`).join('')}<div class="tb dash" role="button" aria-label="Dash"><span>Dash</span></div><div class="tb block" role="button" aria-label="Block"><span>Block</span></div><div class="tb gatehome" role="button" aria-label="Open a gate home"><span>Gate home</span></div><div class="tb sip" role="button" aria-label="Drink a draught"><span></span></div>`
    document.getElementById('ui')!.prepend(this.root)
    this.btn = [0, 1, 2, 3, 4, 5].map(i => this.root.querySelector<HTMLElement>(`.t${i}`)!); this.dashBtn = this.root.querySelector('.dash')!; this.homeBtn = this.root.querySelector('.gatehome')!; this.guardBtn = this.root.querySelector('.block')!; this.ring = this.root.querySelector('.ring')!; this.knob = this.ring.querySelector('i')!
    const use = (on: boolean) => { if (on === this.on) return; this.on = on; document.body.classList.toggle('touch', on); this.clear(); changed(on) }
    addEventListener('pointerdown', e => use(e.pointerType === 'touch'), true)
    if (matchMedia('(pointer: coarse)').matches) use(true)
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return
      const left = e.clientX < innerWidth * .5
      if (left && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, aim: false, t: performance.now(), tap: true }; this.place(e.clientX, e.clientY) } else tap(e.clientX, e.clientY)
    })
    this.btn.forEach((b, i) => b.addEventListener('pointerdown', e => {
      e.preventDefault(); if (this.held[i] || !this.skills()[i]) return
      this.held[i] = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, aim: false }; b.classList.add('down')
      if (i && !aimed(this.skills()[i]!)) { this.queue[i] = QUEUE; this.toss[i] = null }
    }))
    this.sipBtn = this.root.querySelector('.sip')!; this.sipBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.drink = true })
    this.dashBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.dash = QUEUE; this.dashBtn.classList.add('down') })
    this.guardBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.guard = e.pointerId; this.guardBtn.classList.add('down') })
    this.homeBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.home = true })
    addEventListener('pointermove', e => {
      const s = this.stick
      if (s && s.id === e.pointerId) {
        s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; const l = Math.hypot(s.dx, s.dy); if (l > 10) s.tap = false
        // the stick follows a thumb that wanders off
        if (l > REACH) { s.x += s.dx * (1 - REACH / l); s.y += s.dy * (1 - REACH / l); s.dx *= REACH / l; s.dy *= REACH / l; this.place(s.x, s.y) }
        this.knob.style.transform = `translate(${s.dx}px,${s.dy}px)`
      }
      for (const h of this.held) if (h && h.id === e.pointerId) { h.dx = e.clientX - h.x; h.dy = e.clientY - h.y; if (Math.hypot(h.dx, h.dy) > DEAD) h.aim = true }
    })
    const up = (e: PointerEvent, done: boolean) => {
      const s = this.stick
      if (s?.id === e.pointerId) { if (done && s.tap && performance.now() - s.t < 300) tap(s.x, s.y); this.stick = null; this.rest() }
      this.held.forEach((h, i) => { if (h?.id !== e.pointerId) return; this.held[i] = null; this.btn[i]!.classList.remove('down'); if (done && i && this.skills()[i] && aimed(this.skills()[i]!)) { this.queue[i] = QUEUE; this.toss[i] = h.aim ? { x: h.dx, y: h.dy } : null } })
      this.dashBtn.classList.remove('down'); if (this.guard === e.pointerId) { this.guard = 0; this.guardBtn.classList.remove('down') }
    }
    addEventListener('pointerup', e => up(e, true)); addEventListener('pointercancel', e => up(e, false))
    addEventListener('resize', () => this.clear())
  }
  private place(x: number, y: number) { Object.assign(this.ring.style, { left: `${x}px`, top: `${y}px`, bottom: 'auto' }); this.ring.classList.add('live') }
  private rest() { this.ring.removeAttribute('style'); this.ring.classList.remove('live'); this.knob.style.transform = '' }
  /** Lets go of everything, for when a panel opens or the screen turns. */
  clear() { this.stick = null; this.held = [null, null, null, null, null, null]; this.queue = [0, 0, 0, 0, 0, 0]; this.dash = 0; this.home = false; this.guard = 0; this.guardBtn?.classList.remove('down'); this.last = null; this.mark = null; this.btn?.forEach(b => b.classList.remove('down')); if (this.ring) this.rest() }

  /** The nearest enemy worth hitting, in sight. Sticks with the last one unless another is clearly closer. */
  private pick(w: World, me: Player, range: number): Enemy | null {
    let best: Enemy | null = null, score = 1e9
    for (const e of w.enemies) {
      const d = Math.hypot(e.x - me.x, e.y - me.y) - e.r, q = d - (e.id === this.target ? .9 : 0); if (d > range || q >= score) continue
      let clear = true; for (let t = .4; t < d && clear; t += .4) { const k = t / (d + e.r); clear = solidAt(w.map, me.x + (e.x - me.x) * k, me.y + (e.y - me.y) * k) !== 1 }
      if (clear) { best = e; score = q }
    }
    this.target = best?.id ?? 0; return best
  }
  /** Fills in one step of input. */
  read(w: World, me: Player, dt: number) {
    const s = this.stick, sk = this.skills(), l = s ? Math.hypot(s.dx, s.dy) : 0, use = [false, false, false, false, false, false]
    let mx = 0, my = 0; if (s && l > 7) { const k = Math.min(1, l / (REACH * .7)) / l; mx = s.dx * k; my = s.dy * k }
    let aim: [number, number] | null = null; this.mark = null
    const point = (i: number, h: { dx: number; dy: number } | null): [number, number] => {
      const q = sk[i]!, far = q.range || 3
      if (h) { const n = Math.hypot(h.dx, h.dy) || 1, x = h.dx / n, y = h.dy / n, r = far * Math.max(.25, Math.min(1, n / 70)); this.mark = { x: me.x + x * r, y: me.y + y * r, r: q.radius ?? .5, line: true }; return [x * r, y * r] }
      const e = this.pick(w, me, Math.max(far + .6, i ? 0 : 3.5)); if (e) { this.mark = { x: e.x, y: e.y, r: e.r + .25, line: false }; return [e.x - me.x, e.y - me.y] }
      return mx || my ? [mx * far * .7, my * far * .7] : [me.fx * far * .7, me.fy * far * .7]
    }
    const block = this.guard !== 0; if (block && w.depth) { const e = this.pick(w, me, 9); if (e) aim = [e.x - me.x, e.y - me.y] }
    if (w.depth) {
      const h0 = this.held[0]; if (h0) { use[0] = true; aim = point(0, h0.aim ? h0 : null) }
      // a blast of gathered blood goes off when the thumb lifts, so remember where it was pointing
      else if (this.last && (this.last.t -= dt) > 0) aim = [this.last.x, this.last.y]
      if (aim && h0) this.last = { x: aim[0], y: aim[1], t: .2 }
      for (let i = 1; i < 6; i++) {
        if (!sk[i]) { this.queue[i] = 0; continue }
        const h = this.held[i]; if (h?.aim && aimed(sk[i]!)) aim = point(i, h)
        // a cooldown that just jumped up means it went off
        if (me.cds[i]! > this.was[i]! + .01) this.queue[i] = 0; this.was[i] = me.cds[i]!
        if (this.queue[i]! <= 0) continue
        const t = this.toss[i]; aim = point(i, t ? { dx: t.x, dy: t.y } : null); use[i] = me.dash <= 0; this.queue[i] = this.queue[i]! - dt
      }
    } else this.queue.fill(0)
    const dodge = this.dash > 0; this.dash = me.dodgeCd > .5 ? 0 : Math.max(0, this.dash - dt)
    const recall = this.home; this.home = false
    const [ax, ay] = aim ?? (mx || my ? [mx, my] : [me.fx, me.fy])
    const sip = this.drink; this.drink = false; return { mx, my, ax, ay, use, relics: [use[4]!, use[5]!] as [boolean, boolean], sip, dodge, recall, block }
  }
  /** Names, cooldowns and what can be afforded. */
  frame(me: Player, w: World, show: boolean) {
    this.root.hidden = !this.on || !show; if (this.root.hidden) return
    const sk = this.skills(), arms = `${me.p.cls}${me.p.gear.weapon?.id}${me.p.gear.off?.id}`, key = [me.p.brews.mend, me.sipCd.toFixed(1), arms, me.cds.map(c => c.toFixed(1)), me.dodgeCd.toFixed(1), sk.map(q => q && canPay(me, q)), me.wick.toFixed(2), me.gutter > 0, me.recall > 0, w.depth > 0, Math.ceil(me.stam), me.guardDown.toFixed(1), stamMax(me.p)].join()
    if (key === this.shown && this.cls === arms) return
    this.shown = key
    if (this.cls !== arms) { this.cls = arms; this.sipBtn.style.backgroundImage = extraPic('draught', '#7a2a3e'); this.btn.forEach((b, i) => { const q = sk[i]; b.hidden = !q; if (!q) return; b.querySelector('span')!.textContent = q.name; b.setAttribute('aria-label', q.name); const tint = q.element === 'random' ? '#f2d25c' : EL_COLOUR[q.element]; b.style.setProperty('--e', tint); b.style.backgroundImage = i < 4 ? skillPic(me.p.cls, i, tint) : itemPic((i === 4 ? me.p.gear.weapon : me.p.gear.off)!) }); this.dashBtn.style.backgroundImage = extraPic('dash', '#2f7f78'); this.homeBtn.style.backgroundImage = extraPic('gate', '#3a6a78'); this.guardBtn.style.backgroundImage = extraPic('block', '#5f86a8') }
    const cap = stamMax(me.p); this.guardBtn.hidden = !cap; if (cap) this.guardBtn.style.setProperty('--cd', `${(me.guardDown > 0 ? me.guardDown / SHIELD.broken : 1 - me.stam / cap) * 100}%`)
    const n = me.p.brews.mend ?? 0; this.sipBtn.querySelector('span')!.textContent = String(n); this.sipBtn.classList.toggle('dry', !n); this.sipBtn.style.setProperty('--cd', `${Math.min(1, me.sipCd / 6) * 100}%`)
    this.btn.forEach((b, i) => { const q = sk[i]; if (!q) return; b.classList.toggle('dry', !canPay(me, q)); b.style.setProperty('--cd', `${q.kind === 'beam' ? (me.gutter > 0 ? 100 : (1 - me.wick) * 100) : i ? Math.min(1, me.cds[i]! / q.cd) * 100 : 0}%`) })
    this.dashBtn.style.setProperty('--cd', `${me.dodgeCd / .9 * 100}%`); this.root.classList.toggle('safe', !w.depth); this.homeBtn.classList.toggle('lit', me.recall > 0)
  }
}
