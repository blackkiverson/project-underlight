// The waiting room: up to six people who stand about showing off their gear, then go somewhere together.
// It outlives the trip, so everyone lands back here afterwards. Knows nothing about sockets.
import { publicly } from '@underlight/shared'
import type { LobbyMember, LobbyNews, Profile } from '@underlight/shared'

export const PARTY = 6
export interface Member { id: string; char: string; session: string; p: Profile; ready: boolean; /** Off in a dungeon or the Reach. */ out: boolean; send: (m: LobbyNews) => void }
export class Lobby {
  code: string; members: Member[] = []; depth = 1; /** Being seated. */ going = false; where: 'town' | 'floor' | 'reach' = 'floor'; private next = 1
  constructor(code: string) { this.code = code }
  get lead(): Member | undefined { return this.members[0] }
  /** The deepest anyone here may open: what the leader has reached. */ get top() { return Math.max(1, this.lead?.p.deepest ?? 1) }
  add(c: { id: string; p: Profile }, session: string, send: Member['send']): Member | null {
    if (this.members.length >= PARTY || this.members.some(m => m.char === c.id)) return null
    const m: Member = { id: `m${this.next++}`, char: c.id, session, p: c.p, ready: false, out: false, send }; this.members.push(m); if (this.members.length === 1) this.depth = Math.min(this.top, c.p.floor || 1); this.tell({ drop: m.id }); return m
  }
  remove(m: Member) { this.members = this.members.filter(o => o !== m); this.depth = Math.min(this.depth, this.top); this.tell() }
  ready(m: Member, on: unknown) { m.ready = on === true; this.tell() }
  /** Only whoever opened it chooses where to go. Choosing somewhere else asks everyone again. */
  pick(m: Member, where: unknown, depth: unknown) {
    if (m !== this.lead || (where !== 'town' && where !== 'floor' && where !== 'reach')) return
    this.where = where; this.depth = Math.max(1, Math.min(this.top, Math.floor(Number(depth)) || 1)); for (const o of this.members) if (o !== m) o.ready = false; this.tell()
  }
  emote(m: Member, n: unknown) { const k = Math.floor(Number(n)); if (k >= 0 && k < 8) for (const o of this.members) o.send({ k: 'emote', id: m.id, n: k }) }
  /** Everyone but the leader has to be ready. The leader pressing go is their answer. */
  waiting(): Member[] { return this.members.filter(m => m !== this.lead && !m.ready && !m.out) }
  tell(more: { drop?: string } = {}) {
    const members: LobbyMember[] = this.members.map(m => ({ id: m.id, ready: m.ready, out: m.out, lead: m === this.lead, look: publicly(m.p), deepest: m.p.deepest }))
    for (const m of this.members) m.send({ k: 'lobby', code: this.code, you: m.id, where: this.where, depth: this.depth, top: this.top, members, ...more })
  }
}
