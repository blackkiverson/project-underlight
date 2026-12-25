// Where accounts and online characters are kept: Supabase when the server is given a key, or a plain file
// on the computer the game is being made on. Nothing here knows about passwords, only their scrambled form.
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export interface AccountRow { id: string; name: string; name_key: string; pass: string; recovery: string }
export interface CharRow { id: string; account: string; profile: unknown }
export interface Store {
  byName(key: string): Promise<AccountRow | null>
  byId(id: string): Promise<AccountRow | null>
  /** Null if the name is taken. */ add(a: Omit<AccountRow, 'id'>): Promise<AccountRow | null>
  /** New password and recovery code. Signs every device out. */ secrets(id: string, pass: string, recovery: string): Promise<void>
  erase(id: string): Promise<void>
  open(hash: string, account: string, until: Date): Promise<void>
  session(hash: string): Promise<string | null>
  shut(hash: string): Promise<void>
  chars(account: string): Promise<CharRow[]>
  addChar(account: string, profile: unknown): Promise<CharRow>
  save(id: string, profile: unknown): Promise<void>
  dropChar(id: string, account: string): Promise<void>
}

interface Book { accounts: AccountRow[]; sessions: { hash: string; account: string; until: number }[]; chars: CharRow[] }
export class LocalStore implements Store {
  private b: Book = { accounts: [], sessions: [], chars: [] }; private file: string | undefined
  constructor(file?: string) { this.file = file; if (file && existsSync(file)) this.b = JSON.parse(readFileSync(file, 'utf8')) as Book }
  private keep() { if (!this.file) return; mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file + '.new', JSON.stringify(this.b), { mode: 0o600 }); renameSync(this.file + '.new', this.file) }
  async byName(key: string) { return this.b.accounts.find(a => a.name_key === key) ?? null }
  async byId(id: string) { return this.b.accounts.find(a => a.id === id) ?? null }
  async add(a: Omit<AccountRow, 'id'>) { if (await this.byName(a.name_key)) return null; const row = { ...a, id: randomUUID() }; this.b.accounts.push(row); this.keep(); return row }
  async secrets(id: string, pass: string, recovery: string) { const a = await this.byId(id); if (a) Object.assign(a, { pass, recovery }); this.b.sessions = this.b.sessions.filter(s => s.account !== id); this.keep() }
  async erase(id: string) { this.b.accounts = this.b.accounts.filter(a => a.id !== id); this.b.sessions = this.b.sessions.filter(s => s.account !== id); this.b.chars = this.b.chars.filter(c => c.account !== id); this.keep() }
  async open(hash: string, account: string, until: Date) { this.b.sessions.push({ hash, account, until: +until }); this.keep() }
  async session(hash: string) { return this.b.sessions.find(s => s.hash === hash && s.until > Date.now())?.account ?? null }
  async shut(hash: string) { this.b.sessions = this.b.sessions.filter(s => s.hash !== hash); this.keep() }
  async chars(account: string) { return structuredClone(this.b.chars.filter(c => c.account === account)) }
  async addChar(account: string, profile: unknown) { const c = { id: randomUUID(), account, profile: structuredClone(profile) }; this.b.chars.push(c); this.keep(); return structuredClone(c) }
  async save(id: string, profile: unknown) { const c = this.b.chars.find(q => q.id === id); if (c) { c.profile = structuredClone(profile); this.keep() } }
  async dropChar(id: string, account: string) { this.b.chars = this.b.chars.filter(c => c.id !== id || c.account !== account); this.keep() }
}

/** Supabase over its web address. The key is a server secret and never leaves this process. */
export class SupabaseStore implements Store {
  private url: string; private head: Record<string, string>
  constructor(url: string, key: string) { this.url = url.replace(/\/$/, '') + '/rest/v1/'; this.head = { apikey: key, 'content-type': 'application/json', ...(key.startsWith('ey') ? { authorization: `Bearer ${key}` } : {}) } }
  private async ask<T>(method: string, path: string, body?: unknown, prefer = 'return=minimal'): Promise<T> {
    const r = await fetch(this.url + path, { method, headers: { ...this.head, prefer }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw Object.assign(new Error(`database said ${r.status} to ${method} ${path.split('?')[0]}`), { status: r.status })
    const t = await r.text(); return (t ? JSON.parse(t) : null) as T
  }
  private async one<T>(path: string) { return (await this.ask<T[]>('GET', path))[0] ?? null }
  byName(key: string) { return this.one<AccountRow>(`accounts?name_key=eq.${encodeURIComponent(key)}&limit=1`) }
  byId(id: string) { return this.one<AccountRow>(`accounts?id=eq.${id}&limit=1`) }
  async add(a: Omit<AccountRow, 'id'>) { try { return (await this.ask<AccountRow[]>('POST', 'accounts', a, 'return=representation'))[0]! } catch (e) { if ((e as { status?: number }).status === 409) return null; throw e } }
  async secrets(id: string, pass: string, recovery: string) { await this.ask('PATCH', `accounts?id=eq.${id}`, { pass, recovery }); await this.ask('DELETE', `sessions?account=eq.${id}`) }
  async erase(id: string) { await this.ask('DELETE', `accounts?id=eq.${id}`) }
  async open(hash: string, account: string, until: Date) { await this.ask('POST', 'sessions', { token_hash: hash, account, expires_at: until.toISOString() }) }
  async session(hash: string) { return (await this.one<{ account: string }>(`sessions?token_hash=eq.${hash}&expires_at=gt.${new Date().toISOString()}&select=account&limit=1`))?.account ?? null }
  async shut(hash: string) { await this.ask('DELETE', `sessions?token_hash=eq.${hash}`) }
  chars(account: string) { return this.ask<CharRow[]>('GET', `characters?account=eq.${account}&select=id,account,profile&order=updated_at.desc`) }
  async addChar(account: string, profile: unknown) { return (await this.ask<CharRow[]>('POST', 'characters', { account, profile }, 'return=representation'))[0]! }
  async save(id: string, profile: unknown) { await this.ask('PATCH', `characters?id=eq.${id}`, { profile, updated_at: new Date().toISOString() }) }
  async dropChar(id: string, account: string) { await this.ask('DELETE', `characters?id=eq.${id}&account=eq.${account}`) }
}
