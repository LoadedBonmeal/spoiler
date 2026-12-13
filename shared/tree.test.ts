import assert from 'node:assert/strict'
import { test } from 'node:test'
import { layout, rowsOf } from '../src/tree.ts'
import type { TreeFan } from './game.ts'

const fan = (c: string, p: string | null = null): TreeFan => ({ c, p, h: c, s: false, o: null })

test('every fan is drawn, folded, counted as hidden, or alone', () => {
  const fans = [fan('a'), fan('b', 'a'), fan('c', 'b'), fan('d', 'c'), fan('e', 'd'), fan('f', 'a'), fan('solo'), fan('lost', 'not-loaded')]
  const t = layout(fans)
  assert.equal(t.nodes.length + t.nodes.reduce((a, n) => a + n.folded, 0) + t.hidden + t.solos.length, fans.length)
  assert.equal(t.nodes.find(n => n.fan.c === 'c')!.folded, 2)
  assert.deepEqual(t.solos.map(f => f.c), ['solo', 'lost'])
})

test('on the wall every fan of a chain stands in a row or is counted as hidden', () => {
  const fans = [fan('r'), fan('s'), fan('t', 's'), fan('solo')]
  for (let i = 0; i < 200; i++) fans.push(fan(`n${i}`, i % 9 ? `n${Math.floor(i / 9)}` : 'r'))
  for (const room of [4, 20, 99]) {
    const t = rowsOf(fans, 8, room), drawn = t.chains.flatMap(c => [c.fan, ...c.twigs.flatMap(w => [w.fan, ...w.run])])
    assert.equal(drawn.length + t.hidden, fans.length - 1)
    assert.equal(new Set(drawn).size, drawn.length)
    assert.ok(t.rows < room + 48 / 8)
  }
})

test('no two fans share a spot', () => {
  const fans = [fan('r')]
  for (let i = 0; i < 80; i++) fans.push(fan(`n${i}`, i % 3 ? `n${Math.floor(i / 3)}` : 'r'))
  const spots = layout(fans, 200).nodes.map(n => `${n.depth}:${n.y}`)
  assert.equal(new Set(spots).size, spots.length)
})
