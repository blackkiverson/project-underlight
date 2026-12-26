// The real server, on a port of its own, spoken to the way a browser would: the waiting room, and whatever a hostile page might send.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { newProfile } from '@underlight/shared'
import type { Down, LobbyNews } from '@underlight/shared'

const PORT = 5340 + Math.floor(Math.random() * 10), dir = new URL(`../.data/test-${process.pid}`, import.meta.url).pathname; let server: ChildProcess, log = ''
before(async () => {
  mkdirSync(dir, { recursive: true })
  server = spawn(process.execPath, [new URL('../src/index.ts', import.meta.url).pathname], { env: { ...process.env, PORT: String(PORT), HOST: '', ORIGINS: '', ACCOUNTS_FILE: join(dir, 'accounts.json'), SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] })
  await new Promise<void>((ok, no) => { server.stdout!.on('data', d => { log += d; if (log.includes('ready')) ok() }); server.stderr!.on('data', d => { log += d }); server.on('exit', () => no(new Error('the server stopped: ' + log))) })
})
after(async () => { server.removeAllListeners('exit'); const gone = new Promise(ok => server.once('exit', ok)); server.kill(); await gone; rmSync(dir, { recursive: true, force: true }) })

interface Line { got: Down[]; raw: string[]; send: (m: unknown) => void; wait: <T extends Down = Down>(is: ((m: Down) => m is T) | ((m: Down) => boolean), ms?: number) => Promise<T>; none: (is: (m: Down) => boolean, ms?: number) => Promise<void>; close: () => void }
const line = () => new Promise<Line>((ok, no) => {
  const ws = new WebSocket(`ws://localhost:${PORT}`, { origin: 'http://localhost:5199' }), got: Down[] = [], raw: string[] = [], hear: ((m: Down) => void)[] = []; let read = 0
  ws.on('message', d => { raw.push(String(d)); const m = JSON.parse(String(d)) as Down; got.push(m); for (const h of [...hear]) h(m) }); ws.on('error', no)
  ws.on('open', () => ok({ got, raw, send: m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), close: () => ws.close(),
    // each message is handed out once, in order, so a later wait never sees an earlier answer
    wait: (is, ms = 4000) => new Promise((yes, late) => { const look = () => { for (; read < got.length; read++) { const m = got[read]!; if (is(m)) { read++; hear.splice(hear.indexOf(look), 1); clearTimeout(t); yes(m as never); return } } }, t = setTimeout(() => { hear.splice(hear.indexOf(look), 1); late(new Error('never came: ' + is + '\n' + raw.slice(-4).join('\n').slice(0, 600))) }, ms); hear.push(look); look() }),
    none: (is, ms = 250) => new Promise((yes, bad) => { const from = got.length; setTimeout(() => got.slice(from).some(is) ? bad(new Error('came, and should not have: ' + is)) : yes(), ms) }) }))
})
const acct = (m: Down): m is Extract<Down, { k: 'acct' }> => m.k === 'acct', lobby = (m: Down): m is Extract<LobbyNews, { k: 'lobby' }> => m.k === 'lobby', oops = (m: Down): m is Extract<Down, { k: 'e' }> => m.k === 'e', seated = (m: Down): m is Extract<Down, { k: 'w' }> => m.k === 'w', floor = (m: Down): m is Extract<Down, { k: 'f' }> => m.k === 'f'
/** Sign somebody up with one character. */
const person = async (name: string) => { const l = await line(); l.send({ k: 'acct', do: 'create', name, pass: 'correct horse' }); const { session } = await l.wait(acct); l.send({ k: 'acct', do: 'born', session, cls: 'bulwark', name }); const { chars } = await l.wait(acct); return { l, session: session!, char: chars[0]!.id } }
const alive = async () => { const l = await line(); l.send({ k: 'ping', c: 7 }); const m = await l.wait((m): m is Extract<Down, { k: 'pong' }> => m.k === 'pong'); l.close(); return m.c === 7 }

test('a flood of nonsense leaves the server standing', async () => {
  const l = await line(), junk = ['constructor', '__proto__', null, 0, -1, 1e308, [], {}, true, 'x'.repeat(300), [[]], { k: 'i' }]
  for (const s of ['', '{', 'null', '5', '[]', '"x"', '{"k":null}', '{"k":"lobby"}', '{"k":"lobby","do":"go"}', '{"k":"acct"}', '{"k":"acct","do":"born"}', '{"k":"join"}', '{"k":"i"}', '{"k":"act"}', '{"k":"bye"}', '{"k":"rise"}']) l.send(s)
  await l.wait(oops); l.send({ k: 'join', code: '', depth: 1, p: newProfile('bulwark', 'Ash') }); await l.wait(floor)
  for (const d of ['learn', 'calling', 'craft', 'equip', 'buy', 'brew', 'guild', 'settle']) for (const id of junk) l.send({ k: 'act', a: { do: d, id, stone: id } })
  for (const k of ['i', 'act', 'here', 'rise', 'lobby', 'acct', 'join', 'ping', 'constructor']) for (const a of junk) for (const b of junk.slice(0, 5)) l.send({ k, f: a, n: b, i: a, v: b, a: { do: 'learn', id: a, slot: b }, do: a, code: a, session: a, char: b, token: b, p: a, name: a, pass: b, c: a, depth: a, where: a, on: a })
  l.close(); assert.ok(await alive(), log)
})
test('the waiting room: go once, land together, come back, go again', async () => {
  const [a, b] = await Promise.all([person('Ash Vale'), person('Bee Marsh')]) as [Awaited<ReturnType<typeof person>>, Awaited<ReturnType<typeof person>>]
  a.l.send({ k: 'lobby', do: 'open', code: '', session: a.session, char: a.char }); const { code } = await a.l.wait(lobby)
  b.l.send({ k: 'lobby', do: 'open', code, session: b.session, char: b.char }); const both = await b.l.wait(lobby); assert.equal(both.members.length, 2); await a.l.wait(m => lobby(m) && m.members.length === 2)
  // in a waiting room you are going with them, not off somewhere else as well
  b.l.send({ k: 'join', code: '', depth: 1, p: newProfile('bulwark', 'Copy') }); b.l.send({ k: 'join', code: '', depth: 1, open: true, session: b.session, char: b.char }); await b.l.none(m => seated(m) || floor(m))
  b.l.send({ k: 'lobby', do: 'go' }); await b.l.none(seated); a.l.send({ k: 'lobby', do: 'go' }); assert.match((await a.l.wait(oops)).why, /Waiting for Bee Marsh/)
  b.l.send({ k: 'lobby', do: 'ready', on: true }); await a.l.wait(m => lobby(m) && m.members[1]!.ready); a.l.send({ k: 'lobby', do: 'go' }); a.l.send({ k: 'lobby', do: 'go' })
  const [wa, wb] = await Promise.all([a.l.wait(seated), b.l.wait(seated)]); await Promise.all([a.l.wait(floor), b.l.wait(floor)]); assert.equal(wa.code, wb.code); assert.notEqual(wa.token, wb.token); await a.l.none(seated)
  // nothing of one player's that could be used against them reaches the other
  const heard = b.l.raw.join(''); for (const secret of [a.session, wa.token]) assert.ok(!heard.includes(secret)); assert.ok(!heard.includes('"stash"') || !b.l.got.some(m => m.k === 'p' && !m.mine && 'stash' in m.p))
  for (const m of b.l.got) if (lobby(m)) assert.deepEqual(Object.keys(m.members[0]!).sort(), ['deepest', 'id', 'lead', 'look', 'out', 'ready'])
  // a third person cannot take either character meanwhile, and both come home to the same room
  const c = await line(); c.send({ k: 'join', code: '', depth: 1, open: true, session: a.session, char: a.char }); assert.match((await c.wait(oops)).why, /still in a room/); c.close()
  a.l.send({ k: 'bye' }); b.l.send({ k: 'bye' }); await a.l.wait(m => lobby(m) && m.members.every(q => !q.out)); b.l.send({ k: 'lobby', do: 'ready', on: true }); await a.l.wait(m => lobby(m) && m.members[1]!.ready)
  a.l.send({ k: 'lobby', do: 'pick', where: 'reach', depth: 1 }); assert.ok(!(await b.l.wait(m => lobby(m) && m.where === 'reach') as Extract<LobbyNews, { k: 'lobby' }>).members[1]!.ready, 'somewhere new asks everyone again'); b.l.send({ k: 'lobby', do: 'ready', on: true }); await a.l.wait(m => lobby(m) && m.where === 'reach' && m.members[1]!.ready); a.l.send({ k: 'lobby', do: 'go' })
  const again = await b.l.wait(floor); assert.ok(again.open && again.wild, 'characters were let go of, and taken up again')
  a.l.send({ k: 'bye' }); b.l.send({ k: 'bye' }); await a.l.wait(m => lobby(m) && m.members.every(q => !q.out))
  // somebody whose character cannot come holds everyone up, and everyone is told who
  b.l.send({ k: 'acct', do: 'forget', session: b.session, char: b.char }); await b.l.wait(acct); b.l.send({ k: 'lobby', do: 'ready', on: true }); await a.l.wait(m => lobby(m) && m.members[1]!.ready); a.l.send({ k: 'lobby', do: 'go' })
  assert.match((await a.l.wait(oops)).why, /Bee Marsh/); await a.l.none(seated)
  // and once they have gone, the leader's own character was not left claimed by the failed try
  b.l.close(); await a.l.wait(m => lobby(m) && m.members.length === 1); a.l.send({ k: 'lobby', do: 'go' }); await a.l.wait(floor); a.l.close(); assert.ok(await alive(), log)
})
test('a connection that drops mid trip still ends in the waiting room, and one that never returns does not haunt it', async () => {
  // alone, on a phone, switching to another app for a moment: the waiting room must still be there when the trip is over
  const a = await person('Cai Fenn'); a.l.send({ k: 'lobby', do: 'open', code: '', session: a.session, char: a.char }); const { code } = await a.l.wait(lobby); a.l.send({ k: 'lobby', do: 'go' }); const w = await a.l.wait(seated); await a.l.wait(floor); a.l.close()
  const back = await line(); back.send({ k: 'join', code: w.code, depth: 1, p: null, token: w.token }); assert.equal((await back.wait(seated)).you, w.you); back.send({ k: 'bye' })
  const home = await back.wait(lobby); assert.equal(home.code, code); assert.deepEqual(home.members.map(m => [m.lead, m.out]), [[true, false]])
  // what the game's own page does next, having noticed it strayed, must not upset anything
  back.send({ k: 'lobby', do: 'open', code, session: a.session, char: a.char }); await back.none(oops, 400)
  // with company: the one who never returns is taken out of the waiting room when their seat is given up, and can then come in afresh
  const b = await person('Dee Holt'); b.l.send({ k: 'lobby', do: 'open', code, session: b.session, char: b.char }); await back.wait(m => lobby(m) && m.members.length === 2); b.l.send({ k: 'lobby', do: 'ready', on: true }); await back.wait(m => lobby(m) && m.members[1]!.ready)
  back.send({ k: 'lobby', do: 'go' }); await Promise.all([back.wait(floor), b.l.wait(floor)]); b.l.close(); await back.none(m => lobby(m) && m.members.length === 1, 1500)
  await back.wait(m => lobby(m) && m.members.length === 1, 24000)
  const b2 = await line(); b2.send({ k: 'lobby', do: 'open', code, session: b.session, char: b.char }); assert.equal((await b2.wait(lobby)).members.length, 2); b2.close(); back.close(); assert.ok(await alive(), log)
})
