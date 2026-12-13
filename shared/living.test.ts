import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COLS, CUT, FIELD, grid, GROUND, MARK, SHAPE, type Spec } from '../src/living.ts'

const call: Spec = { kind: 'hook', seed: 41, letter: 'A', values: Array.from({ length: 32 }, (_, i) => (i + 1) / 32), marks: [20], fill: 0.33, state: 'open' }
const count = (g: Uint8Array, c: number) => g.filter(x => x === c).length
const field = (s: Partial<Spec>, n = 0) => grid(FIELD, { ...call, ...s }, undefined, FIELD, n)

test('a slip is one call: the same call gives the same cells, another number others', () => {
  assert.deepEqual(field({}), field({}))
  assert.notDeepEqual(field({}), field({ seed: 42 }))
  assert.notDeepEqual(field({}), field({}, 1), 'the drift moves it')
})

test('a larger crowd leaves more light, in every pattern, and a lone call is the negative', () => {
  const kinds: Partial<Spec>[] = [{}, { kind: 'teaser', values: [0.6, 0.3, 0.1], marks: [1] }, { kind: 'poster', values: [], marks: [7] }, { kind: 'lineup', values: [1, 0, 0, 1, 0, 1, 0, 0], marks: [] }, { kind: 'plain', values: [], marks: [] }]
  for (const k of kinds) {
    const dark = [0.25, 0.4, 0.6].map(fill => FIELD * COLS - count(field({ ...k, fill }), GROUND))
    assert.ok(dark[0] >= dark[1] && dark[1] >= dark[2] && dark[2] > 0, `${k.kind ?? 'hook'}: ${dark}`)
    const lit = [0.03, 0.19].map(fill => FIELD * COLS - count(field({ ...k, fill }), GROUND))
    assert.ok(lit[0] > 0 && lit[0] <= lit[1] && lit[1] < FIELD * COLS / 2, `${k.kind ?? 'hook'}: ${lit}`)
  }
})

test('the marked moment is in it, and only there', () => {
  const at = [...field({})].flatMap((c, i) => (c === MARK ? [i % COLS] : []))
  assert.ok(at.length && at.every(x => Math.abs(x - (20.5 / 32) * COLS) <= 2))
  assert.equal(count(field({ marks: [] }), MARK), 0)
})

test('the type stands free, and the notches spell the number', () => {
  const clear = new Uint8Array(COLS * FIELD).fill(1, 0, COLS * 18), g = grid(44, call, clear)
  assert.ok(g.subarray(0, COLS * 18).every(c => c === GROUND) && g.subarray(COLS * FIELD, COLS * 41).every(c => c === SHAPE))
  const deep = [...g.subarray(COLS * 42, COLS * 43)].map((c, x) => (c === CUT ? x : -1)).filter(x => x >= 0)
  assert.equal(deep.length, 2 * 3, '41 is 101001: three deep notches, two cells each')
})
