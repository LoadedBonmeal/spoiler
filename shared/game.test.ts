import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cost, count, markOf, priceAfter, probs, sharesFor, type Market, type Me } from './game.ts'

const rnd = (n: number) => Math.random() * n

test('prices sum to 1 and stay inside (0, 1), even for huge q', () => {
  for (let i = 0; i < 500; i++) {
    const p = probs([rnd(10_000), rnd(10_000), rnd(10_000)], 1500)
    assert.ok(Math.abs(p.reduce((a, x) => a + x, 0) - 1) < 1e-9)
    assert.ok(p.every(x => x > 0 && x < 1))
  }
  assert.ok(probs([1e7, 0, 0], 500).every(Number.isFinite))
})

test('the closed form charges exactly what the cost function says, and matches bisection', () => {
  for (let i = 0; i < 500; i++) {
    const b = 500 + rnd(8500), spend = 10 + rnd(240)
    const q = [rnd(5000), rnd(5000), rnd(5000)]
    const before = probs(q, b)[1]
    if (before < 0.01) continue          // odds stop at 1%, tested below
    const dq = sharesFor(before, spend, b)
    const after = [q[0], q[1] + dq, q[2]]
    assert.ok(Math.abs(cost(after, b) - cost(q, b) - spend) < 1e-6)
    assert.ok(Math.abs(probs(after, b)[1] - priceAfter(before, spend, b)) < 1e-9)
    assert.ok(probs(after, b)[1] > before)
    let lo = 0, hi = 1e6
    for (let k = 0; k < 80; k++) {
      const mid = (lo + hi) / 2
      if (cost([q[0], q[1] + mid, q[2]], b) - cost(q, b) < spend) lo = mid; else hi = mid
    }
    assert.ok(Math.abs(lo - dq) < 1e-5)
  }
})

test('a dead-certain room cannot hand out endless points', () => {
  const p = probs([5e6, 0, 0], 1500)[1]
  assert.equal(p, 0)
  assert.ok(sharesFor(p, 50, 1500) > 50 && sharesFor(p, 50, 1500) < 3000)
})

test('a normal call moves the line by a readable amount', () => {
  const move = priceAfter(1 / 3, 100, 1500) - 1 / 3
  assert.ok(move > 0.03 && move < 0.12, String(move))
})

test('long shots are worth more than favourites', () => {
  assert.ok(sharesFor(0.18, 100, 1500) > sharesFor(0.6, 100, 1500))
})

test('Romanian counts take "de" from 20 up', () => {
  const f = (n: number) => count('ro', n, String(n), 'fan', 'fani')
  assert.deepEqual([0, 1, 8, 19, 20, 25, 100, 101, 119, 120].map(f),
    ['0 fani', '1 fan', '8 fani', '19 fani', '20 de fani', '25 de fani', '100 de fani', '101 fani', '119 fani', '120 de fani'])
})

test('a mark of honour goes to whoever called the winner, and to nobody who backed everything', () => {
  const m = (firsts: string[] = []) => ({ id: 'm', winner: 'b', outcomes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], firsts: firsts.map(handle => ({ handle, sim: false, p: 0.4 })) }) as unknown as Market
  const me = (...calls: [string, number][]) => ({ handle: 'ME', calls: calls.map(([outcome, p]) => ({ market: 'm', outcome, p })) }) as unknown as Me
  assert.equal(markOf(m(), me(['b', 1 / 3])), 'first')
  assert.equal(markOf(m(), me(['b', 0.5])), 'right')
  assert.equal(markOf(m(['ME']), me(['b', 0.5])), 'first', 'in the first three')
  assert.equal(markOf(m(), me(['a', 0.2])), null)
  assert.equal(markOf(m(), me(['a', 0.2], ['b', 0.2], ['c', 0.2])), null)
})
