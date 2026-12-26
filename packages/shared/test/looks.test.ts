import test from 'node:test'
import assert from 'node:assert/strict'
import { BASES, LEGENDS, newProfile, shapeOf } from '@underlight/shared'
import type { Item } from '@underlight/shared'
import { lookOf } from '../../client/src/figures.ts'

test('whatever is worn is seen, legends included', () => {
  const worn = (name: string, base: string, legend?: string) => {
    const b = BASES.find(q => q.name === base)!, p = newProfile('bulwark', 'x')
    p.gear = { [b.slot]: { id: 'i', name, slot: b.slot, rarity: 4, ilvl: 1, power: 1, mods: {}, forged: 0, ...(legend ? { legend } : {}) } as Item }
    assert.equal(lookOf(p).gear[b.slot]?.base, shapeOf(base), name)
  }
  for (const l of LEGENDS) worn(l.name, l.base, l.id)
  for (const b of BASES) worn(`Old ${b.name}`, b.name)
})
