// The game server: rooms, connections and the clock. On its own it only answers this computer;
// HOST and ORIGINS open it to the public game.
import { randomBytes, randomInt } from 'node:crypto'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import type { IncomingMessage } from 'node:http'
import type { WebSocket } from 'ws'
import { NET_PORT, TICK } from '@underlight/shared'
import type { Down, Up } from '@underlight/shared'
import { Accounts, Refusal } from './accounts.ts'
import { LocalStore, SupabaseStore } from './store.ts'
import { Lobby } from './lobby.ts'
import type { Member } from './lobby.ts'
import { OPEN_SEATS, Room } from './room.ts'
import type { Seat } from './room.ts'

const PORT = Number(process.env.PORT) || NET_PORT, HOST = process.env.HOST || 'localhost', ROOMS = 50, PEOPLE = 120, /** From one address. Whole homes and mobile networks share one, so not too few. */ EACH = 16, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
/** Pages allowed to connect, besides ones on your own computer. Without this, any website could talk to the server. */
const ORIGINS = (process.env.ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean)
const allowed = (from: string | undefined) => { if (from && ORIGINS.includes(from)) return true; try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(from ?? '').hostname) } catch { return false } }
const rooms = new Map<string, Room>(), from = new Map<string, number>()
/** Fly says who is really calling; anywhere else that note could be forged, so it is ignored. */
const whose = (q: IncomingMessage) => (process.env.FLY_APP_NAME && typeof q.headers['fly-client-ip'] === 'string' ? q.headers['fly-client-ip'] : q.socket.remoteAddress) ?? '?'
const newCode = () => { for (;;) { const c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (!rooms.has(c) && !lobbies.has(c)) return c } }
const lobbies = new Map<string, Lobby>()
/** How hard the shared Reach is, in bands, so that people who meet are not hopelessly apart. */
const band = (deepest: number) => Math.min(48, Math.max(6, Math.ceil(deepest / 6) * 6))
/** A shared Reach of this band with room for a whole party, or a new one. */
const shared = (deep: number, people: number): Room | null => { const d = band(deep); for (const r of rooms.values()) if (r.open && r.world.depth === d && r.seats.size + people <= OPEN_SEATS) return r; if (rooms.size >= ROOMS) return null; const r = new Room(newCode(), d, Math.random, true, true, true); rooms.set(r.code, r); return r }

// Accounts need somewhere to live. The public server has them only once it is given a database; at home a file will do.
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env
const accounts = SUPABASE_URL && SUPABASE_SECRET_KEY ? new Accounts(new SupabaseStore(SUPABASE_URL, SUPABASE_SECRET_KEY)) : HOST === 'localhost' ? new Accounts(new LocalStore(process.env.ACCOUNTS_FILE ?? new URL('../.data/accounts.json', import.meta.url).pathname)) : null
const http = createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(`Underlight server: ${rooms.size} rooms\n`) })
const wss = new WebSocketServer({ server: http, maxPayload: 256 * 1024, perMessageDeflate: { threshold: 256, zlibDeflateOptions: { level: 1 } }, verifyClient: ({ origin }: { origin?: string }) => allowed(origin) })
/** How to put each member of a waiting room into a seat. */
const trips = new Map<Member, (r: Room, s: Seat) => void>()
/** People whose connection went while they were out on a trip, by the key to their seat. Their place in the waiting room is kept for as long
 * as the seat is, so the room is still there, with them in it, when they come back and the trip ends. */
const strays = new Map<string, { l: Lobby; m: Member; r: Room; s: Seat }>()
const forget = (l: Lobby, m: Member) => { l.remove(m); trips.delete(m); if (!l.members.length) lobbies.delete(l.code) }
/** Those who never came back have lost their seat by now, and with it their place. */
const sweep = () => { for (const [k, q] of strays) if (q.r.seats.get(q.s.id) !== q.s) { strays.delete(k); forget(q.l, q.m) } }
/** Back from a trip. What they won shows on them straight away. */
const home = (l: Lobby, m: Member) => { m.ready = m.out = false; void accounts?.settled().then(() => accounts.look(m.session, m.char)).then(c => { m.p = c.p }, () => {}).then(() => l.tell()) }
/** The leader says go: claim everyone's character, then seat them all in one place. */
async function go(l: Lobby, by: Member, send: (m: Down) => void) {
  if (by !== l.lead || !accounts || l.going) return; const late = l.waiting(); if (late.length) { send({ k: 'e', why: `Waiting for ${late.map(m => m.p.name).join(' and ')} to be ready.` }); return }
  l.going = true; const party = l.members.filter(m => !m.out), got: { m: Member; c: Awaited<ReturnType<Accounts['take']>> }[] = []
  try {
    // one person whose character cannot come holds everyone up, so say who
    for (const m of party) got.push({ m, c: await accounts.take(m.session, m.char).catch((e: unknown) => { throw e instanceof Refusal && !e.message.startsWith(m.p.name) ? new Refusal(`${m.p.name}: ${e.message}`) : e }) })
    const here = got.filter(g => { if (l.members.includes(g.m)) return true; accounts.release(g.c.id); return false }); got.splice(0, got.length, ...here); if (!here.length) return
    const deep = Math.max(1, l.lead!.p.deepest), r = l.where === 'reach' ? shared(deep, here.length) : rooms.size >= ROOMS ? null : new Room(newCode(), l.where === 'town' ? 0 : Math.min(l.depth, deep), Math.random, false, true)
    if (!r) throw new Refusal('The server is full.'); rooms.set(r.code, r); const a = accounts; r.keep = (s, done) => a.save(s.char!, s.pl.p, done)
    for (const { m, c } of here.splice(0)) { got.shift(); const s = r.join(c.p, randomBytes(16).toString('hex'), m.send as (d: Down) => void, c.id, c.bank, `party ${l.code}`); if (!s) { a.release(c.id); continue } m.out = true; m.ready = false; trips.get(m)?.(r, s) }
    l.tell()
  } catch (e) { for (const g of got) accounts.release(g.c.id); const why = e instanceof Refusal ? e.message : 'The account book could not be reached. Try again in a moment.'; if (!(e instanceof Refusal)) console.error((e as Error).message); for (const m of l.members) (m.send as (d: Down) => void)({ k: 'e', why }) } finally { l.going = false }
}
wss.on('connection', (ws: WebSocket, q: IncomingMessage) => {
  const ip = whose(q), n = from.get(ip) ?? 0; if (wss.clients.size > PEOPLE || n >= EACH) { ws.close(1013, 'full'); return }
  from.set(ip, n + 1); const idle = setTimeout(() => { if (!seat && !hall) ws.close(1008, 'never joined') }, 60_000)
  let room: Room | null = null, seat: Seat | null = null, hall: Lobby | null = null, me: Member | null = null, budget = 400, busy = false, gone = false
  const send = (m: Down) => { if (ws.readyState !== ws.OPEN) return; if (ws.bufferedAmount > 1_000_000) { ws.terminate(); return } ws.send(JSON.stringify(m)); if (m.k === 'out') setTimeout(() => ws.close(1000, 'away'), 1500) }
  const trouble = (e: unknown) => { if (e instanceof Refusal) send({ k: 'e', why: e.message }); else { console.error((e as Error).message); send({ k: 'e', why: 'The account book could not be reached. Try again in a moment.' }) } }
  /** Leave the waiting room. */
  const part = () => { if (!hall || !me) return; forget(hall, me); hall = null; me = null }
  const refill = setInterval(() => { budget = Math.min(400, budget + 120) }, 1000)
  ws.on('error', () => { /* close follows */ })
  // nothing a player sends may stop the server for everyone else
  ws.on('message', data => { try { heard(data) } catch (e) { console.error('a message could not be dealt with:', (e as Error).stack) } })
  const heard = (data: unknown) => {
    if (--budget < 0) { ws.close(1008, 'too many messages'); return }
    let m: Up; try { m = JSON.parse(String(data)) as Up } catch { return }
    if (!m || typeof m !== 'object') return
    if (m.k === 'ping') { send({ k: 'pong', c: Number(m.c) || 0 }); return }
    if (m.k === 'acct') {
      if (seat || busy) return; if (!accounts) { send({ k: 'e', why: 'Accounts are not open yet.' }); return }
      busy = true; const a = accounts
      const job = m.do === 'create' ? a.create(ip, m.name, m.pass) : m.do === 'enter' ? a.enter(ip, m.name, m.pass) : m.do === 'recover' ? a.recover(ip, m.name, m.recovery, m.pass) : m.do === 'born' ? a.born(m.session, m.cls, m.name) : m.do === 'forget' ? a.forget(m.session, m.char) : m.do === 'leave' ? a.leave(m.session).then(() => ({ name: '', chars: [] })) : m.do === 'erase' ? a.erase(ip, m.session, m.pass).then(() => ({ name: '', chars: [] })) : a.again(m.session)
      job.then(r => send({ k: 'acct', ...r }), trouble).finally(() => { busy = false }); return
    }
    if (m.k === 'lobby') {
      if (!accounts) { send({ k: 'e', why: 'Accounts are not open yet.' }); return } const a = accounts
      if (m.do === 'open') {
        if (hall || seat || busy) return; const code = typeof m.code === 'string' ? m.code.toUpperCase().slice(0, 8) : ''
        if (code && !lobbies.has(code)) { send({ k: 'e', why: rooms.has(code) ? 'That code is for a room already under way.' : 'There is no waiting room with that code.' }); return } if (!code && lobbies.size >= ROOMS) { send({ k: 'e', why: 'The server is full.' }); return }
        busy = true; a.look(m.session, m.char).then(c => {
          if (gone) return; const l = code ? lobbies.get(code) : new Lobby(newCode()); if (!l) { send({ k: 'e', why: 'There is no waiting room with that code.' }); return }
          for (const [k, o] of strays) if (o.l === l && o.m.char === c.id && o.m.session === String(m.session)) { strays.delete(k); l.remove(o.m); trips.delete(o.m) } // their own old place, from before the connection went
          const q = l.add(c, String(m.session), send); if (!q) { send({ k: 'e', why: l.members.length >= 6 ? 'That waiting room is full.' : 'That character is already in the waiting room.' }); return }
          hall = l; me = q; lobbies.set(l.code, l); trips.set(q, (r, s) => { room = r; seat = s })
        }, trouble).finally(() => { busy = false }); return
      }
      if (!hall || !me || seat) return
      if (m.do === 'ready') hall.ready(me, m.on); else if (m.do === 'pick') hall.pick(me, m.where, m.depth); else if (m.do === 'emote') hall.emote(me, m.n)
      else if (m.do === 'leave') { part() } else if (m.do === 'go') void go(hall, me, send)
      return
    }
    if (m.k === 'join') {
      // from a waiting room the only way out is together: a seat taken on the side would be forgotten when the party left, and its character held
      if (seat || busy || hall) return
      const code = typeof m.code === 'string' ? m.code.toUpperCase().slice(0, 8) : ''
      if (code && !rooms.has(code)) { send({ k: 'e', why: 'There is no room with that code.' }); return }
      if (!code && rooms.size >= ROOMS) { send({ k: 'e', why: 'The server is full.' }); return }
      if (typeof m.token === 'string') { room = rooms.get(code) ?? null; seat = room?.resume(m.token, send) ?? null; if (!seat) { send({ k: 'e', why: 'You were away too long.' }); return }
        const was = strays.get(m.token); if (was && was.s === seat) { strays.delete(m.token); hall = was.l; me = was.m; me.send = send; trips.set(me, (r, s) => { room = r; seat = s }) } return }
      if (m.open === true) {
        if (!accounts) { send({ k: 'e', why: 'Accounts are not open yet.' }); return } const a = accounts
        busy = true; a.take(m.session, m.char).then(c => {
          if (gone) { a.release(c.id); return } const r = shared(c.p.deepest, 1), s = r?.join(c.p, randomBytes(16).toString('hex'), send, c.id, c.bank)
          if (!r || !s) { a.release(c.id); send({ k: 'e', why: 'The Reach is full. Try again in a moment.' }); return } r.keep = (s, done) => a.save(s.char!, s.pl.p, done); room = r; seat = s
        }, trouble).finally(() => { busy = false }); return
      }
      if (m.session || m.char) {
        if (!accounts) { send({ k: 'e', why: 'Accounts are not open yet.' }); return }
        busy = true; const { depth, wild } = m
        accounts.take(m.session, m.char).then(c => {
          const old = rooms.get(code), back = (why: string) => { accounts.release(c.id); send({ k: 'e', why }) }
          if (gone) { accounts.release(c.id); return } if (code && !old) { back('There is no room with that code.'); return } if (old?.open) { back('Nobody can be followed into the shared Reach by code. Go together from a waiting room.'); return } if (old && !old.kept) { back('That room is for copies of characters. Yours would not keep what they win there.'); return }
          // you can open what you have reached; a friend can take you further
          const top = Math.max(1, c.p.deepest), want = Math.floor(Number(depth)) || 0, made = old ?? new Room(newCode(), wild === true ? Math.min(want, Math.max(4, top)) : Math.min(want, top), Math.random, wild === true, true)
          made.keep = (s, done) => accounts.save(s.char!, s.pl.p, done); seat = made.join(c.p, randomBytes(16).toString('hex'), send, c.id, c.bank); if (!seat) { back('That room is full.'); return }
          room = made; rooms.set(made.code, made)
        }, trouble).finally(() => { busy = false }); return
      }
      if (code && rooms.get(code)!.kept) { send({ k: 'e', why: 'That room is for online characters. Sign in to join it.' }); return }
      const made = code ? rooms.get(code)! : new Room(newCode(), Number(m.depth) || 1, Math.random, m.wild === true); seat = made.join(m.p, randomBytes(16).toString('hex'), send)
      if (!seat) { send({ k: 'e', why: code ? 'That room is full.' : 'That character could not be read.' }); return }
      room = made; rooms.set(made.code, made); return
    }
    if (!room || !seat) return
    if (m.k === 'i') room.input(seat, m.f, m.n, m.i, m.v); else if (m.k === 'act') room.act(seat, m.a); else if (m.k === 'here') room.here(seat); else if (m.k === 'rise') room.rise(seat); else if (m.k === 'bye') { room.quit(seat); seat = null; room = null; if (hall && me) home(hall, me) }
  }
  ws.on('close', () => { gone = true; clearInterval(refill); clearTimeout(idle); const left = (from.get(ip) ?? 1) - 1; if (left) from.set(ip, left); else from.delete(ip); if (room && seat && seat.send === send) { room.drop(seat); if (hall && me && room.seats.get(seat.id) === seat) { strays.set(seat.token, { l: hall, m: me, r: room, s: seat }); return } } part() })
})

// The clock. If the computer stalls, skip ahead rather than race to catch up.
let due = performance.now(), busy = 0, ticks = 0
const beat = () => {
  const now = performance.now(); if (now - due > 250) due = now
  while (due <= now) { due += TICK; const t = performance.now(); for (const [code, r] of rooms) { try { r.step() } catch (e) { /* one room going wrong must not take the others with it: its people are sent home with what they have */ console.error(`room ${code} failed:`, (e as Error).stack); try { r.empty() } catch { r.seats.clear() } } if (!r.seats.size) rooms.delete(code) } if (strays.size) sweep(); busy += performance.now() - t; ticks++ }
  setTimeout(beat, Math.max(1, due - performance.now()))
}
beat()
if (process.env.STATS) setInterval(() => { console.log(`${rooms.size} rooms, ${(busy / ticks).toFixed(3)} ms a tick`); busy = ticks = 0 }, 5000)
http.on('error', e => { console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The server may already be running.` : e); process.exit(1) })
http.listen(PORT, HOST, () => console.log(`Underlight server ready on ${HOST}:${PORT}`))
// Told to stop, for an update or because nobody is playing: say goodbye properly.
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { for (const r of rooms.values()) r.empty(); rooms.clear(); for (const c of wss.clients) c.close(1012, 'restarting'); http.close(); void Promise.race([accounts?.settled(), new Promise(r => setTimeout(r, 8000))]).then(() => setTimeout(() => process.exit(0), 300)) })
