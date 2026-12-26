// Signing up, signing in and looking after online characters. No email is asked for, so a recovery code
// is the only way back in after a forgotten password.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { CLASSES, cleanBank, cleanProfile, newProfile } from '@underlight/shared'
import type { Bank, ClassId, Profile } from '@underlight/shared'
import type { AccountRow, Store } from './store.ts'

export const CHARS_MAX = 8
const DAYS = 90, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', COST = { N: 2 ** 14, r: 8, p: 1 }
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
// one at a time: each takes 16 MB, and the server is small
let turn: Promise<unknown> = Promise.resolve()
const stretch = (pass: string, salt: string): Promise<string> => { const job = turn.then(() => new Promise<string>((ok, no) => scrypt(pass.normalize('NFKC'), salt, 32, COST, (e, k) => e ? no(e) : ok(k.toString('hex'))))); turn = job.catch(() => {}); return job }
export const scramble = async (pass: string) => { const salt = randomBytes(16).toString('hex'); return `${salt}:${await stretch(pass, salt)}` }
const matches = async (pass: string, kept: string) => { const [salt, hash] = kept.split(':') as [string, string]; return same(await stretch(pass, salt), hash) }
const NOBODY = `${'0'.repeat(32)}:${'0'.repeat(64)}`
const code = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-')
const tidy = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** So many tries in so long, for each address or name. */
export class Limit {
  private seen = new Map<string, number[]>(); private most: number; private ms: number
  constructor(most: number, ms: number) { this.most = most; this.ms = ms }
  ok(key: string, now = Date.now()): boolean {
    if (this.seen.size > 5000) for (const [k, v] of this.seen) if (now - v.at(-1)! > this.ms) this.seen.delete(k)
    const v = (this.seen.get(key) ?? []).filter(t => now - t < this.ms); if (v.length >= this.most) { this.seen.set(key, v); return false } v.push(now); this.seen.set(key, v); return true
  }
}
/** Something to tell the player in plain words. */
export class Refusal extends Error {}
export interface OnlineChar { id: string; p: Profile }
export interface Signed { name: string; session?: string; recovery?: string; chars: OnlineChar[] }
/** An account somebody is playing: its strongbox, and the characters waiting to be written down. */
interface Desk { bank: Bank; dirty: Map<string, Profile>; done: Set<string>; job: Promise<void> | null }
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : '')

export class Accounts {
  store: Store; /** Characters in a room right now. */ playing = new Set<string>(); private owner = new Map<string, string>(); private desks = new Map<string, { users: number; desk: Promise<Desk>; now?: Desk }>(); /** Wait between tries, in milliseconds. */ pause = 300; private tries = new Limit(12, 600_000); private byName = new Limit(12, 600_000); private fresh = new Limit(10, 3_600_000)
  constructor(store: Store) { this.store = store }
  private pass(v: unknown) { const p = str(v, 200); if (p.length < 8) throw new Refusal('Use at least 8 characters for the password.'); return p }
  private async signed(a: AccountRow, extra: Partial<Signed> = {}): Promise<Signed> { const session = randomBytes(32).toString('hex'); await this.store.open(digest(session), a.id, new Date(Date.now() + DAYS * 864e5)); return { name: a.name, session, chars: await this.list(a.id), ...extra } }
  private slow(ip: string, key: string) { if (!this.tries.ok(ip) || !this.byName.ok(key)) throw new Refusal('Too many tries. Wait ten minutes, then try again.') }
  private async list(account: string): Promise<OnlineChar[]> { return (await this.store.chars(account)).flatMap(c => { const p = cleanProfile(c.profile); return p ? [{ id: c.id, p }] : [] }) }

  async create(ip: string, name: unknown, pass: unknown): Promise<Signed> {
    const n = str(name, 40).trim().replace(/\s+/g, ' '); if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,14}[\p{L}\p{N}]$/u.test(n)) throw new Refusal('A player name is 3 to 16 letters or numbers.')
    const p = this.pass(pass); if (!this.fresh.ok(ip)) throw new Refusal('Too many new accounts from here. Try again in an hour.')
    const recovery = code(), a = await this.store.add({ name: n, name_key: n.normalize('NFKC').toLowerCase(), pass: await scramble(p), recovery: digest(tidy(recovery)) }); if (!a) throw new Refusal('That player name is taken.')
    return this.signed(a, { recovery })
  }
  async enter(ip: string, name: unknown, pass: unknown): Promise<Signed> {
    const key = str(name, 40).trim().replace(/\s+/g, ' ').normalize('NFKC').toLowerCase(); this.slow(ip, key); const a = key ? await this.store.byName(key) : null
    // the same work either way, so timing does not give away which names exist
    const right = await matches(str(pass, 200), a?.pass ?? NOBODY); if (!a || !right) throw new Refusal('That name and password do not match.')
    return this.signed(a)
  }
  async recover(ip: string, name: unknown, recovery: unknown, pass: unknown): Promise<Signed> {
    const key = str(name, 40).trim().replace(/\s+/g, ' ').normalize('NFKC').toLowerCase(), p = this.pass(pass); this.slow(ip, key); const a = key ? await this.store.byName(key) : null
    if (!a || !same(digest(tidy(str(recovery, 60))), a.recovery)) throw new Refusal('That name and recovery code do not match.')
    const next = code(); await this.store.secrets(a.id, await scramble(p), digest(tidy(next))); return this.signed(a, { recovery: next })
  }
  /** Whose session this is, or null if it has run out. */
  async who(session: unknown): Promise<string | null> { const s = str(session, 64); return /^[0-9a-f]{64}$/.test(s) ? this.store.session(digest(s)) : null }
  private async mine(session: unknown): Promise<string> { const id = await this.who(session); if (!id) throw new Refusal('Sign in again.'); return id }
  async again(session: unknown): Promise<Signed> { const a = await this.store.byId(await this.mine(session)); if (!a) throw new Refusal('Sign in again.'); return { name: a.name, chars: await this.list(a.id) } }
  async leave(session: unknown): Promise<void> { await this.store.shut(digest(str(session, 64))) }
  async born(session: unknown, cls: unknown, name: unknown): Promise<Signed> {
    const id = await this.mine(session); if (typeof cls !== 'string' || !Object.hasOwn(CLASSES, cls)) throw new Refusal('Choose a class.')
    if ((await this.store.chars(id)).length >= CHARS_MAX) throw new Refusal(`You have ${CHARS_MAX} characters already.`)
    const p = cleanProfile({ ...newProfile(cls as ClassId, str(name, 40)), born: Date.now() })!; await this.store.addChar(id, p); return this.again(session)
  }
  async forget(session: unknown, char: unknown): Promise<Signed> { const id = await this.mine(session), c = str(char, 40); if (this.playing.has(c)) throw new Refusal('That character is playing right now.'); if ((await this.store.chars(id)).some(q => q.id === c)) await this.store.dropChar(c, id); return this.again(session) }
  /** Remove the account and everything in it. */
  async erase(ip: string, session: unknown, pass: unknown): Promise<void> {
    const id = await this.mine(session), a = await this.store.byId(id); this.slow(ip, a?.name_key ?? ''); if (!a || !await matches(str(pass, 200), a.pass)) throw new Refusal('That password is not right.')
    if ((await this.store.chars(id)).some(c => this.playing.has(c.id))) throw new Refusal('One of your characters is still playing.'); await this.store.erase(id)
  }
  /** Read a character without claiming it, for the waiting room. */
  async look(session: unknown, char: unknown): Promise<OnlineChar> { const c = (await this.list(await this.mine(session))).find(q => q.id === char); if (!c) throw new Refusal('That character is not yours.'); return c }
  /** Claim a character to play. Only one room can have them at a time. */
  async take(session: unknown, char: unknown): Promise<OnlineChar & { bank: Bank }> {
    const id = await this.mine(session), c = (await this.list(id)).find(q => q.id === char); if (!c) throw new Refusal('That character is not yours.')
    if (this.playing.has(c.id)) throw new Refusal(`${c.p.name} is still in a room. If the line dropped, try again in half a minute.`); this.playing.add(c.id); this.owner.set(c.id, id)
    const d = this.desks.get(id) ?? { users: 0, desk: this.store.bank(id).then((b): Desk => ({ bank: cleanBank(b), dirty: new Map(), done: new Set(), job: null })) }; d.users++; this.desks.set(id, d)
    // read them again now they are claimed: a save may have landed in between
    try { d.now = await d.desk; const p = (await this.list(id)).find(q => q.id === c.id); if (!p) throw new Refusal('That character is not yours.'); return { ...p, bank: d.now.bank } } catch (e) { this.release(c.id); throw e }
  }
  /** They are out of the room, and written down. */
  release(char: string): void {
    const id = this.owner.get(char); this.playing.delete(char); this.owner.delete(char); const d = id && this.desks.get(id); if (d && --d.users <= 0) this.desks.delete(id)
  }
  /** Write a character down, with the strongbox. One write at a time for each account; whatever happens meanwhile goes in the next. */
  save(char: string, p: Profile, done: boolean): void {
    const id = this.owner.get(char), d = id && this.desks.get(id)?.now; if (!d) return
    d.dirty.set(char, p); if (done) d.done.add(char); d.job ??= this.write(id, d).finally(() => { d.job = null; if (d.dirty.size) this.save(...[...d.dirty].map(([c, q]) => [c, q, d.done.has(c)] as const)[0]!) })
  }
  private async write(id: string, d: Desk): Promise<void> {
    while (d.dirty.size) {
      const bank = structuredClone({ items: d.bank.items, gold: d.bank.gold, mats: d.bank.mats }), people = [...d.dirty].map(([c, p]) => ({ id: c, profile: structuredClone(p) })), gone = [...d.done]; d.dirty.clear(); d.done.clear()
      for (let n = 0; ; n++) try { await this.store.keep(id, bank, people); break } catch (e) { if (n >= 5) { console.error('could not save an account:', (e as Error).message); break } await new Promise(r => setTimeout(r, this.pause * 2 ** n)) }
      for (const c of gone) this.release(c)
    }
  }
  /** Everything handed over so far is written, or has been given up on. */
  async settled(): Promise<void> { await Promise.all([...this.desks.values()].map(d => d.now?.job)) }
}
