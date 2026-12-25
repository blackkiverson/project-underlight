// Characters on this device. Each has its own entry, so one bad save cannot take the others with it.
import { CLASSES, cleanCarried, cleanProfile, emptyBank, PACK_MAX, upgrade } from '@underlight/shared'
import type { Bank, DebtorId, Drop, Enemy, Item, Lode, Mats, Profile } from '@underlight/shared'

/** An unfinished trip. Kept so a reload or closed tab costs nothing: the same floor, with the same things dead and dropped. */
export interface Run { depth: number; seed?: number; pack: Item[]; purse: number; hp: number; town?: boolean; x?: number; y?: number; enemies?: Enemy[]; drops?: Drop[]; debtor?: DebtorId | null; nextId?: number; born?: number; burden?: boolean; spared?: boolean; /** Out in open country, and what was still there to dig. */ wild?: boolean; lodes?: Lode[]; sack?: Mats }
export interface Saved { p: Profile; run: Run | null; at: number }
export const SLOTS_MAX = 8
const PRE = 'underlight.char.', OLD = 'underlight.save.v1', OLDRUN = 'underlight.run.v1'
const real = (r: Run | null | undefined): Run | null => (r && Array.isArray(r.pack) && (r.depth > 0 || r.pack.length) ? r : null)
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }

/** Store one character. False if the browser would not take it. */
export function put(p: Profile, run: Run | null, at = Date.now()): boolean {
  while (!p.born) p.born = Date.now()
  try { localStorage.setItem(PRE + p.born, JSON.stringify({ p, run, at } satisfies Saved)); return true } catch { return false }
}
export const remove = (p: Profile) => { try { localStorage.removeItem(PRE + p.born) } catch { /* nothing to remove */ } }
/** Everyone on this device, last played first. */
export function all(): Saved[] {
  // the single save from before there were slots becomes the first of them; the original is set aside, not destroyed
  const old = read(OLD) as Profile | null
  if (old?.v === 1 && CLASSES[old.cls] && put(upgrade(old), real(read(OLDRUN)))) for (const k of [OLD, OLDRUN]) { const v = localStorage.getItem(k); localStorage.removeItem(k); if (v) try { localStorage.setItem(k + '.old', v) } catch { /* already copied */ } }
  const out: Saved[] = []
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!k.startsWith(PRE)) continue; const s = read(k) as Saved | null; if (s?.p?.v === 1 && CLASSES[s.p.cls]) out.push({ p: upgrade(s.p), run: real(s.run), at: s.at || 0 }) } } catch { /* storage is off */ }
  return out.sort((a, b) => b.at - a.at)
}
const BANK = 'underlight.bank.v1'
/** The strongbox shared by everyone on this device. Read afresh each time, in case another tab has used it. */
export const openBank = (): Bank => { const b = read(BANK) as Bank | null; return b && Array.isArray(b.items) ? { items: b.items, gold: b.gold || 0, mats: b.mats ?? {}, rev: 0 } : emptyBank() }
export const putBank = (b: Bank): boolean => { try { localStorage.setItem(BANK, JSON.stringify(b)); return true } catch { return false } }
/** Ask the browser not to clear saves when space runs low or the game has not been opened for a while. */
export const hold = () => { void navigator.storage?.persist?.().catch(() => false) }

// ---- moving between devices: the character as text, squeezed, in a link or on its own
const squeeze = async (b: Blob, s: CompressionStream | DecompressionStream, max = Infinity) => {
  const rd = b.stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader(), parts: BlobPart[] = []; let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) return new Blob(parts); if ((n += value.length) > max) { void rd.cancel(); throw new Error('too big') } parts.push(value as BlobPart) }
}
export async function pack(s: Saved): Promise<string> {
  // the floor itself stays behind: its monsters are drawn afresh on the other side
  const r = s.run, run = r && { depth: r.town || r.wild ? 0 : r.depth, pack: r.pack, sack: r.sack, purse: r.town ? 0 : r.purse, hp: r.hp }
  const bytes = new Uint8Array(await (await squeeze(new Blob([JSON.stringify({ p: s.p, run })]), new CompressionStream('gzip'))).arrayBuffer())
  let t = ''; for (const b of bytes) t += String.fromCharCode(b)
  return 'UL1-' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
/** Null if the text is not a whole, undamaged character. */
export async function unpack(t: string): Promise<Saved | null> {
  const m = t.replace(/\s+/g, '').match(/UL1-([\w-]+)/); if (!m || m[1]!.length > 200_000) return null
  try {
    const bytes = Uint8Array.from(atob(m[1]!.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), raw = JSON.parse(await (await squeeze(new Blob([bytes]), new DecompressionStream('gzip'), 2_000_000)).text()) as { p?: unknown; run?: unknown }
    const p = cleanProfile(raw?.p); return p && { p, run: cleanCarried(raw.run, p.deepest, PACK_MAX), at: Date.now() }
  } catch { return null }
}
const LIVE = 'https://blackkiverson.github.io/project-underlight/'
/** A link to the public game that carries the character. It sits after the #, which browsers never send to a server. */
export const linkFor = (code: string) => (/^(localhost|127\.|\[::1\])/.test(location.hostname) ? LIVE : location.origin + location.pathname) + '#c=' + code
