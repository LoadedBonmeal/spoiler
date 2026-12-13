import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cut, de, turn } from './sums.ts'

test('a share gets whole cells, and together they are always as many as the bar has', () => {
  assert.deepEqual(cut([0.72, 0.07, 0.21], 10), [7, 1, 2])
  for (const p of [[1, 1, 1], [0.5, 0.5, 0], [0.01, 0.98, 0.01], [0.333, 0.333, 0.334]]) for (const n of [10, 18, 24]) assert.equal(cut(p, n).reduce((a, x) => a + x), n)
  assert.deepEqual(cut([], 10), [])            // nobody has answered yet
  assert.deepEqual(cut([0, 0, 0], 10), [0, 0, 0])
})

test('the lead turns where the one in front now went ahead for good', () => {
  const h = (...p: number[][]) => p.map(x => [0, ...x]) as Parameters<typeof turn>[0]
  assert.equal(turn(h([0.5, 0.3, 0.2], [0.6, 0.2, 0.2])), 0)
  assert.equal(turn(h([0.5, 0.3, 0.2], [0.3, 0.5, 0.2], [0.5, 0.3, 0.2], [0.3, 0.5, 0.2], [0.2, 0.6, 0.2])), 3)
  assert.equal(turn([]), 0)
})

test('"de" goes by the last two digits', () => assert.deepEqual([1, 19, 20, 99, 100, 101, 105, 119, 120].map(n => !!de(n)), [false, false, true, true, true, false, false, false, true]))
