// The page's end of the stage. scene.ts does the drawing, in a worker where the browser allows it, so the fall into the
// shaft never stutters while a floor is being built. Everything here only sends orders, and nothing is built until asked.
import type { Look } from './figures.ts'
import { plan, Scene } from './scene.ts'
import type { Guest, Order, Plan, Reply, View } from './scene.ts'

const calm = matchMedia('(prefers-reduced-motion: reduce)')
class Stage {
  el: HTMLCanvasElement | null = null; view: View = 'menu'; shown = false; /** Drawn away from the page. */ apart = false; /** Something is on the canvas. */ drawn = false; /** Falling, or about to land. */ fly = false; onSize: () => void = () => {}
  private send: (o: Order) => void = () => {}; private n = 0; private ears: ((r: Reply) => void)[] = []
  private start() {
    if (this.el) return; const cv = this.el = document.createElement('canvas'); cv.id = 'stage'; cv.setAttribute('aria-hidden', 'true'); cv.hidden = true; document.body.append(cv)
    const hear = (r: Reply) => { if (r.k === 'gone' && r.n === this.n) { this.fly = this.shown = false; cv.hidden = true } if (r.k === 'drawn') this.drawn = true; if (r.k === 'time') for (const f of this.ears.splice(0)) f(r) }
    if ('transferControlToOffscreen' in cv && typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('2d') && !location.search.includes('nowork')) {
      const w = new Worker(new URL('./stagework.ts', import.meta.url), { type: 'module' }), off = cv.transferControlToOffscreen(); this.apart = true; w.onmessage = e => hear(e.data as Reply); w.onerror = e => console.error('stage', e.message); w.postMessage({ cv: off }, [off]); this.send = o => w.postMessage(o)
    } else { const s = new Scene(cv, hear), go = (n: number) => { requestAnimationFrame(go); s.frame(n) }; this.send = o => s.order(o); requestAnimationFrame(go) }
    addEventListener('resize', () => { this.size(); this.onSize() }); this.size(); this.send({ k: 'still', on: calm.matches }); calm.addEventListener('change', () => this.send({ k: 'still', on: calm.matches }))
  }
  private size() { const p = this.plan(); Object.assign(this.el!.style, { width: `${p.W * p.S}px`, height: `${p.H * p.S}px` }); this.send({ k: 'size', view: this.view, vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio }) }
  /** Where the feet are, for putting words near them. */
  plan(view = this.view): Plan { return plan(view, innerWidth, innerHeight, devicePixelRatio) }
  /** Put the landing on the screen, behind the menus. */
  open(view: View) {
    this.start(); const was = this.view; this.view = view; const p = this.plan(); Object.assign(this.el!.style, { width: `${p.W * p.S}px`, height: `${p.H * p.S}px` })
    if (!this.shown || this.fly) { this.fly = false; this.shown = true; this.drawn = false; this.el!.hidden = false; this.el!.className = 'front'; this.send({ k: 'show', on: false }); this.size(); this.send({ k: 'show', on: true }) } else if (was !== view) this.send({ k: 'view', view })
  }
  /** Who stands there. `show` asks them to do their piece. */
  solo(look: Look, show = false) { this.start(); this.send({ k: 'solo', look, show }) }
  /** The people in the room, you first. Anyone new drops in, anyone missing steps back into the dark. */
  party(list: Guest[]) { this.start(); this.send({ k: 'party', list }) }
  hover(id: string) { this.send({ k: 'hover', id }) }
  cheer(id: string) { this.send({ k: 'cheer', id }) }
  act(name: string) { this.send({ k: 'act', name }) }
  /** Into the shaft. 0 is the city, then the floors; -2 is the road to the Reach. True if somebody leapt from the landing. */
  dive(from: number, to: number, look: Look): boolean {
    this.start(); const first = this.shown && !this.fly && this.drawn; if (!this.shown) this.drawn = false; this.fly = this.shown = true; const el = this.el!; el.hidden = false; el.className = 'dive'; if (!first) { this.send({ k: 'show', on: false }); this.send({ k: 'show', on: true }); this.drawn = false }
    this.send({ k: 'dive', n: ++this.n, from, to, first, look }); return first
  }
  /** Open the floor. */
  land() { if (!this.fly) return; if (this.drawn) this.send({ k: 'open' }); else { this.fly = false; this.hide() } }
  /** Off the screen, unless somebody is still falling. */
  hide() { if (this.el && this.shown && !this.fly) { this.shown = false; this.el.hidden = true; this.send({ k: 'show', on: false }) } }
  /** Called every frame: the landing belongs behind the menus and nowhere else. */
  tidy(menus: boolean) { if (!menus) this.hide() }
  time() { return new Promise<Reply>(ok => { this.ears.push(ok); this.send({ k: 'time' }) }) }
}
export const stage = new Stage()
export type { Guest, Plan, View }
