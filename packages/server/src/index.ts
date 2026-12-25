// The game server: rooms, connections and the clock. On its own it only answers this computer;
// HOST and ORIGINS open it to the public game.
import { randomBytes, randomInt } from 'node:crypto'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import type { IncomingMessage } from 'node:http'
import type { WebSocket } from 'ws'
import { NET_PORT, TICK } from '@underlight/shared'
import type { Down, Up } from '@underlight/shared'
import { Room } from './room.ts'
import type { Seat } from './room.ts'

const PORT = Number(process.env.PORT) || NET_PORT, HOST = process.env.HOST || 'localhost', ROOMS = 50, PEOPLE = 120, /** From one address. Whole homes and mobile networks share one, so not too few. */ EACH = 16, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
/** Pages allowed to connect, besides ones on your own computer. Without this, any website could talk to the server. */
const ORIGINS = (process.env.ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean)
const allowed = (from: string | undefined) => { if (from && ORIGINS.includes(from)) return true; try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(from ?? '').hostname) } catch { return false } }
const rooms = new Map<string, Room>(), from = new Map<string, number>()
/** Fly says who is really calling; anywhere else that note could be forged, so it is ignored. */
const whose = (q: IncomingMessage) => (process.env.FLY_APP_NAME && typeof q.headers['fly-client-ip'] === 'string' ? q.headers['fly-client-ip'] : q.socket.remoteAddress) ?? '?'
const newCode = () => { for (;;) { const c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (!rooms.has(c)) return c } }

const http = createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(`Underlight server: ${rooms.size} rooms\n`) })
const wss = new WebSocketServer({ server: http, maxPayload: 256 * 1024, perMessageDeflate: { threshold: 256, zlibDeflateOptions: { level: 1 } }, verifyClient: ({ origin }: { origin?: string }) => allowed(origin) })
wss.on('connection', (ws: WebSocket, q: IncomingMessage) => {
  const ip = whose(q), n = from.get(ip) ?? 0; if (wss.clients.size > PEOPLE || n >= EACH) { ws.close(1013, 'full'); return }
  from.set(ip, n + 1); const idle = setTimeout(() => { if (!seat) ws.close(1008, 'never joined') }, 30_000)
  let room: Room | null = null, seat: Seat | null = null, budget = 400
  const send = (m: Down) => { if (ws.readyState !== ws.OPEN) return; if (ws.bufferedAmount > 1_000_000) { ws.terminate(); return } ws.send(JSON.stringify(m)) }
  const refill = setInterval(() => { budget = Math.min(400, budget + 120) }, 1000)
  ws.on('error', () => { /* close follows */ })
  ws.on('message', data => {
    if (--budget < 0) { ws.close(1008, 'too many messages'); return }
    let m: Up; try { m = JSON.parse(String(data)) as Up } catch { return }
    if (!m || typeof m !== 'object') return
    if (m.k === 'ping') { send({ k: 'pong', c: Number(m.c) || 0 }); return }
    if (m.k === 'join') {
      if (seat) return
      const code = typeof m.code === 'string' ? m.code.toUpperCase().slice(0, 8) : ''
      if (code && !rooms.has(code)) { send({ k: 'e', why: 'There is no room with that code.' }); return }
      if (!code && rooms.size >= ROOMS) { send({ k: 'e', why: 'The server is full.' }); return }
      if (typeof m.token === 'string') { room = rooms.get(code) ?? null; seat = room?.resume(m.token, send) ?? null; if (!seat) send({ k: 'e', why: 'You were away too long.' }); return }
      const made = code ? rooms.get(code)! : new Room(newCode(), Number(m.depth) || 1, Math.random, m.wild === true); seat = made.join(m.p, randomBytes(16).toString('hex'), send)
      if (!seat) { send({ k: 'e', why: code ? 'That room is full.' : 'That character could not be read.' }); return }
      room = made; rooms.set(made.code, made); return
    }
    if (!room || !seat) return
    if (m.k === 'i') room.input(seat, m.f, m.n, m.i, m.v); else if (m.k === 'act') room.act(seat, m.a); else if (m.k === 'rise') room.rise(seat); else if (m.k === 'bye') { room.leave(seat); seat = null }
  })
  ws.on('close', () => { clearInterval(refill); clearTimeout(idle); const left = (from.get(ip) ?? 1) - 1; if (left) from.set(ip, left); else from.delete(ip); if (room && seat && seat.send === send) room.drop(seat) })
})

// The clock. If the computer stalls, skip ahead rather than race to catch up.
let due = performance.now(), busy = 0, ticks = 0
const beat = () => {
  const now = performance.now(); if (now - due > 250) due = now
  while (due <= now) { due += TICK; const t = performance.now(); for (const [code, r] of rooms) { r.step(); if (!r.seats.size) rooms.delete(code) } busy += performance.now() - t; ticks++ }
  setTimeout(beat, Math.max(1, due - performance.now()))
}
beat()
if (process.env.STATS) setInterval(() => { console.log(`${rooms.size} rooms, ${(busy / ticks).toFixed(3)} ms a tick`); busy = ticks = 0 }, 5000)
http.on('error', e => { console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The server may already be running.` : e); process.exit(1) })
http.listen(PORT, HOST, () => console.log(`Underlight server ready on ${HOST}:${PORT}`))
// Told to stop, for an update or because nobody is playing: say goodbye properly.
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { for (const c of wss.clients) c.close(1012, 'restarting'); http.close(); setTimeout(() => process.exit(0), 400) })
