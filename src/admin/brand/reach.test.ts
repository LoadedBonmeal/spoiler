// node --test src/admin/brand/reach.test.ts
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { reachOf } from '../../../shared/pulse.ts'
import { spanOf } from './reach.ts'

test('the span of any bill holds its true reach, and a counted bill has none', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let round = 0; round < 25; round++) {
    const votes = Array.from({ length: 40 }, () => ({ w: random() < 0.3 ? 0.5 : 1, acts: [...new Set(Array.from({ length: 1 + Math.floor(random() * 3) }, () => Math.floor(random() ** 1.6 * 8)))] }))
    const sets = [[0, 1, 2], [3, 4, 5], [1, 5, 7]], r = reachOf(votes, 8, sets)!, all = votes.reduce((a, v) => a + v.w, 0)
    const truth = (bill: number[]) => votes.reduce((a, v) => a + (v.acts.some(x => bill.includes(x)) ? v.w : 0), 0) / all
    for (let a = 0; a < 8; a++) for (let b = a; b < 8; b++) for (let c = b; c < 8; c++) {
      const bill = [...new Set([a, b, c])], [lo, hi] = spanOf(r, sets, bill), x = truth(bill)
      assert.ok(lo <= x + 1e-9 && x <= hi + 1e-9, `${bill}: ${lo} ${x} ${hi}`)
    }
    for (const [i, s] of sets.entries()) assert.deepEqual(spanOf(r, sets, s), [r.sets[i].reach, r.sets[i].reach])
    assert.ok(Math.abs(spanOf(r, sets, r.best.acts)[1] - r.best.reach) < 1e-9)
  }
})
