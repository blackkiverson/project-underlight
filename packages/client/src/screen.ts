// Filling the whole phone or tablet. Android and iPad let a page ask for it, but only from a tap.
// Safari on iPhone never does; there the only way is to open the game from the Home Screen.
type Old = { webkitRequestFullscreen?: () => void; webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean }
const root = document.documentElement as HTMLElement & Old, doc = document as Document & Old
/** Opened from the Home Screen, with no browser around it. */
export const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !document.fullscreenElement || !!(navigator as { standalone?: boolean }).standalone
export const iPhone = /iPhone|iPod/.test(navigator.userAgent)
const able = () => !iPhone && !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)
const isFull = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement)
/** Whether a full screen button would do anything right now. */
export const canFill = () => able() && !isFull() && !installed()
/** Must be called straight from a tap. Turns the phone sideways too, where the browser allows it. */
export async function fill(): Promise<void> {
  if (!canFill()) return
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else root.webkitRequestFullscreen?.()
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined)?.lock?.('landscape')
  } catch { /* the browser said no; the game plays the same without it */ }
}
export const HOME_STEPS = iPhone && !installed() ? '<p class="home"><b>Full screen on iPhone:</b> Safari keeps its bars, but the Home Screen does not. Tap Share, then Add to Home Screen, leave Open as Web App on if you see it, and start from the new icon. Do this first: the icon keeps its own save, separate from this page.</p>' : ''
const mark = () => document.body.classList.toggle('canfill', canFill())
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, mark)
mark()
