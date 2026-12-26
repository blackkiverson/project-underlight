// The stage, running beside the page instead of in it, so the fall never stutters while a floor is being built.
import './noscreen.ts'
import { Scene } from './scene.ts'
import type { Order } from './scene.ts'

let scene: Scene | null = null
const wait: Order[] = [], next = (f: (n: number) => void) => { if (typeof requestAnimationFrame === 'function') requestAnimationFrame(f); else setTimeout(() => f(performance.now()), 16) }
self.onmessage = e => {
  const d = e.data as { cv: HTMLCanvasElement } | Order
  if ('cv' in d) { scene = new Scene(d.cv, r => self.postMessage(r)); for (const o of wait.splice(0)) scene.order(o); const go = (n: number) => { next(go); scene!.frame(n) }; next(go) } else if (scene) scene.order(d); else wait.push(d)
}
