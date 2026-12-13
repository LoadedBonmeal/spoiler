import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Market, Snapshot } from '../shared/game.ts'
import { shots, turned, type Has } from './round.ts'

const q = (id: string, n: number, status = 'open', p = [0.5, 0.3, 0.2]) => ({ id, status, history: Array.from({ length: n }, (_, i) => [i * 20_000, ...p]), outcomes: p.map((v, i) => ({ id: `${id}${i}`, p: v })) }) as unknown as Market
const room = (...markets: Market[]) => ({ round: 1, markets }) as unknown as Snapshot
const has: Has = { decide: true, board: 2, own: m => (m.id === 'b' ? 2 : 0), why: () => true, who: m => m.id === 'a', code: true }
const names = (s: Snapshot, h = has) => shots(s, h).map(x => (x.kind !== 'scene' ? x.kind : x.spot.at === 'q' ? `${x.spot.id}.${x.spot.view}` : x.spot.at))

test('a round: decide, each open question with what it has, the board in between, the code now and then, the night last', () => {
  assert.deepEqual(names(room(q('a', 3), q('b', 3), q('c', 3, 'resolved'), q('d', 0))), ['decide', 'a.result', 'a.why', 'a.who', 'b.result', 'b.why', 'code', 'b.own', 'board', 'night'])
})
test('a room without votes still has something to show, a closed room shows what it has', () => {
  assert.deepEqual(names(room(q('a', 0)), { ...has, decide: false, board: 0, why: () => false, who: () => false }), ['a.result', 'code'])
  assert.ok(names(room(q('a', 3, 'resolved'))).includes('a.result'))
})
test('it turns to a question when its leader changes or votes rush in', () => {
  const old = room(q('a', 3), q('b', 3)), now = room(q('a', 3), q('b', 4, 'open', [0.2, 0.6, 0.2]))
  assert.equal(turned(old, now)?.id, 'b')
  assert.equal(turned(old, room(q('a', 4), q('b', 3))), undefined)
  assert.equal(turned(old, old), undefined)
})
