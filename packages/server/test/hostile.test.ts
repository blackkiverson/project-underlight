import test from 'node:test'
import assert from 'node:assert/strict'
import { canAllocate, newProfile } from '@underlight/shared'
import { Room } from '../src/room.ts'
test('a skill that is only a word JavaScript knows is refused, not fatal', () => {
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    const p = newProfile('bulwark', 'T'); p.points = 3; assert.equal(canAllocate(p, id), false)
    const r = new Room('TEST', 1, () => .5), s = r.join(p, 'token', () => {})!; r.act(s, { do: 'learn', id }); r.step()
  }
})
