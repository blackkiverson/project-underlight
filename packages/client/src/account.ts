// Signing in, and the characters that live on the server. Each request opens a short connection of its own.
import type { Down, Profile, Up } from '@underlight/shared'
import { NET_PORT } from '@underlight/shared'

type Ask = Omit<Extract<Up, { k: 'acct' }>, 'k' | 'session'>
export interface OnlineChar { id: string; p: Profile }
const KEY = 'underlight.session.v1', URL = (import.meta.env.VITE_GAME_SERVER as string | undefined) ?? `ws://localhost:${NET_PORT}`
const kept = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const keep = (s: string) => { try { if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY) } catch { /* only for this visit */ } }
export const account = { name: '', chars: [] as OnlineChar[], session: kept(), /** Shown once, after signing up or resetting. */ recovery: '' }
const out = () => { account.name = account.session = account.recovery = ''; account.chars = []; keep('') }

const send = (m: Up): Promise<Down> => new Promise(ok => {
  const ws = new WebSocket(URL); let done = false
  const end = (d: Down) => { if (!done) { done = true; clearTimeout(t); ok(d); ws.close() } }, t = setTimeout(() => end({ k: 'e', why: 'The game server did not answer. It may be waking up, so try again in a moment.' }), 20_000)
  ws.onopen = () => ws.send(JSON.stringify(m)); ws.onmessage = e => { const d = JSON.parse(e.data as string) as Down; if (d.k === 'acct' || d.k === 'e') end(d) }; ws.onclose = () => end({ k: 'e', why: 'The game server did not answer. Try again in a moment.' })
})
/** Resolves to what went wrong in plain words, or null. */
export async function ask(q: Ask): Promise<string | null> {
  const r = await send({ k: 'acct', session: account.session, ...q })
  if (r.k !== 'acct') { const why = r.k === 'e' ? r.why : 'Something went wrong.'; if (why === 'Sign in again.') out(); return why }
  if (q.do === 'leave' || q.do === 'erase') { out(); return null }
  account.name = r.name; account.chars = r.chars; if (r.session) keep(account.session = r.session); if (r.recovery) account.recovery = r.recovery
  return null
}
