import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gentle, level, misled, quality, reachOf, results, solid, takeScore, verdictOf, videoId, weight, type Frame, type Take, type Vote } from './pulse.ts'

const hook: Frame = { kind: 'hook', durs: [8000, 8000, 8000] }
const full: Take = { ms: 26_000, heard: [8000, 8000, 8000], taps: [[1, 2100]], why: [4], change: 0, want: true }

test('a take is worth what the fan put into it', () => {
  assert.equal(takeScore(hook, full, 1, false, false), 100)
  assert.equal(takeScore(hook, { ms: 26_000, heard: [8000, 8000, 8000], taps: [] }, 1, false, false), 70)
  assert.equal(takeScore(hook, { ms: 3000, heard: [0, 0, 0], taps: [], flags: ['SPEED'] }, 0, false, false), 0)
  // Nothing heard, or no act chosen: worth nothing, so it opens no reward.
  assert.equal(takeScore(hook, { ms: 3000, heard: [0, 0, 0], taps: [] }, 0, false, false), 0)
  assert.equal(takeScore({ kind: 'lineup', durs: [0, 0, 0] }, { ms: 3000, heard: [], taps: [] }, 0, false, false), 0)
  assert.equal(takeScore(hook, { ...full, flags: ['ODD'] }, 1, false, true), 40)
  assert.equal(takeScore(hook, full, 0, false, false), 90, 'a tap on another option is no moment for this one')
  // A duel: whoever says "neither" must still have marked one of the two.
  assert.equal(takeScore({ kind: 'duel', durs: [6000, 6000, 0] }, { ms: 13_000, heard: [6000, 6000, 0], taps: [[0, 3000]] }, 2, false, false), 80)
  assert.equal(takeScore({ kind: 'lineup', durs: [0, 0, 0] }, { ms: 6000, heard: [], taps: [], acts: [1] }, 0, false, false), 80)
  assert.equal(takeScore({ kind: 'plain', durs: [0, 0, 0] }, { ms: 4000, heard: [], taps: [] }, 0, true, false), 80)
})

test('quality falls for rushing and repeating, rises for steady listening, and decides the weight', () => {
  const one = (o: number, why: number[], share = 1, score = 90) => ({ score, share, o, hedged: false, take: { ...full, why } })
  assert.deepEqual(quality([]), { score: null, flags: [] })
  assert.deepEqual(quality([one(0, [1]), one(1, [2]), one(2, [1])]), { score: 100, flags: [] })
  assert.deepEqual(quality([one(0, [1]), one(0, [1]), one(0, [1])]), { score: 75, flags: ['SAME'] })
  assert.deepEqual(quality([one(0, [], 0.1, 30)]), { score: 30, flags: ['SKIP'] })
  assert.deepEqual([weight(null, false), weight(39, false), weight(40, false), weight(60, false), weight(100, true)], [0, 0, 0.5, 1, 0])
  const l = { good: 3, detailed: 2, quality: 90, daily: true, hit: true }
  assert.deepEqual([level(l), level({ ...l, hit: false }), level({ ...l, daily: false }), level({ ...l, good: 1 })], [3, 2, 1, 0])
})

test('the verdict follows fixed rules', () => {
  const r = (headsT: number[], want: (number | null)[], trusted = 50, wantAll: number | null = 60) => ({ headsT, want, trusted, wantAll })
  const v = (...a: Parameters<typeof verdictOf>) => { const x = verdictOf(...a); return `${x.v} ${x.why} ${x.o}` }
  assert.equal(v('hook', r([0.2, 0.5, 0.3], [50, 70, 40]), 40, 1), 'invest lead 1')
  assert.equal(v('hook', r([0.2, 0.5, 0.3], [50, 70, 40], 19), 40, 1), 'wait few null')
  assert.equal(v('hook', r([0.3, 0.4, 0.3], [50, 70, 40]), 40, 1), 'rework close 1')
  assert.equal(v('hook', r([0.2, 0.5, 0.3], [50, 70, 40]), 40, 0), 'rework split 1')
  assert.equal(v('hook', r([0.2, 0.5, 0.3], [50, 40, 40]), 40, 1), 'rework cold 1')
  assert.equal(v('hook', r([0.2, 0.5, 0.3], [50, 70, 40], 50, 20), 40, 1), 'drop cold null')
  assert.equal(v('duel', r([0.3, 0.28, 0.42], [30, 30, 10]), 40, 2), 'drop neither null')
  const no = verdictOf('duel', r([0.3, 0.28, 0.42], [30, 30, 10]), 40, 2)
  assert.deepEqual([gentle(no, true).v, gentle(no, true).why, gentle(no, false).v], ['wait', 'demo', 'drop'])
})

test('the best three acts are not the three most wanted', () => {
  // Acts 0 and 1 are loved by the same six people; 2 and 3 each bring others.
  const votes = [...Array(6).fill([0, 1]), ...Array(3).fill([2]), ...Array(2).fill([3])].map(acts => ({ acts, w: 1 }))
  const r = reachOf(votes, 4, [[0, 1, 2], [0, 2, 3], [1, 2, 3]])!
  assert.deepEqual(r.best.acts, [0, 2, 3])
  assert.equal(r.best.reach, 1)
  assert.deepEqual(r.best.steps.map(x => Math.round(x * 11)), [6, 9, 11])
  assert.equal(Math.round(r.sets[0].reach * 11), 9)
  const x = verdictOf('lineup', { headsT: [0.5, 0.3, 0.2], want: [null, null, null], wantAll: null, trusted: 30 }, 0, 0, { ...r, sets: [r.sets[0], r.sets[0], r.sets[0]] }, [[0, 1, 2], [0, 1, 2], [0, 1, 2]])
  assert.deepEqual([x.v, x.why, x.add, x.cut], ['rework', 'swap', 3, 1])
  assert.equal(reachOf(votes.slice(0, 9), 4, []), null)
})

test('jokers are counted but do not move the result; small groups stay hidden', () => {
  const vote = (o: number, w: number, age: number, at = 2000): Vote => ({ o, w, seg: [age, 0], flags: w ? [] : ['SPEED'], out: false, take: { ...full, taps: [[o, at]] } })
  const votes = [...Array.from({ length: 14 }, () => vote(1, 1, 1)), ...Array.from({ length: 11 }, () => vote(2, 1, 2, 5000)), ...Array.from({ length: 4 }, () => vote(1, 1, 3)), ...Array.from({ length: 15 }, () => vote(0, 0, 0))]
  const r = results(hook, votes, 1)
  assert.deepEqual([r.n, r.trusted, r.left.SPEED, r.sim], [44, 29, 15, 0])
  assert.equal(results(hook, votes.map((v, i) => ({ ...v, sim: i >= 4 })), 1).sim, 40, 'all who voted, also those who do not count')
  assert.ok(r.heads[0] > 0.3 && r.headsT[0] === 0)
  assert.deepEqual(r.seg.age.map(g => [g.g, g.fans]), [[1, 14], [2, 11]])
  assert.equal(r.seg.hidden, 4)
  assert.equal(r.peak[1], 2.1)
  assert.equal(r.first[2], 5)
  assert.deepEqual([r.heat[1][8], r.heat[1].length], [1, 32])
  assert.deepEqual(r.why[1], [[4, 100]])
})

test('a plain vote misleads only if another option leads it, in the whole per cents on screen', () => {
  const m = (heads: number[], headsT: number[], trusted = 40) => misled({ heads, headsT, trusted })
  assert.deepEqual(m([0.42, 0.38, 0.2], [0.2, 0.54, 0.26]), [0, 1])
  assert.deepEqual(m([0.38, 0.25, 0.37], [0.34, 0.26, 0.4]), [0, 2])
  assert.equal(m([0.2, 0.5, 0.3], [0.1, 0.6, 0.3]), null)
  assert.equal(m([0.352, 0.348, 0.3], [0.3, 0.4, 0.3]), null, '35 against 35')
  assert.equal(m([0.5, 0.3, 0.2], [0.396, 0.404, 0.2]), null, '40 against 40')
  assert.equal(m([1, 0, 0], [0, 0, 0]), null, 'nobody counts yet')
  assert.equal(m([0.42, 0.38, 0.2], [0.2, 0.54, 0.26], 19), null, 'too few to say who is right')
})

test('how many fans would overturn a verdict', () => {
  const v = { v: 'invest', o: 1, why: 'lead', lead: 30, need: 14 } as const
  // 50 fans, 25 against 10. Six more for the rival: 25 of 56 against 16 of 56 is 16 points, 13 needed. One by one until it breaks.
  const r = solid(v, [0.3, 0.5, 0.2], 50, 50)!
  const of = (n: number, k: number) => Math.round((100 * n) / (50 + k)), lead = (k: number) => of(25, k) - of(15 + k, k), need = (k: number) => Math.max(10, Math.round(100 / Math.sqrt(50 + k)))
  assert.equal(r.over, 0)
  assert.ok(lead(r.hold) < need(r.hold) && lead(r.hold - 1) >= need(r.hold - 1))
  assert.equal(solid({ ...v, v: 'rework' }, [0.3, 0.5, 0.2], 50, 50), null)
  assert.deepEqual(solid({ v: 'drop', o: null, why: 'neither', lead: 4, need: 14 }, [0.35, 0.2, 0.45], 40, 40), { hold: 6, over: 0 })
})

test('a video is found in every address YouTube hands out, and nowhere else', () => {
  const id = 'dQw4w9WgXcQ'
  for (const a of [id, `https://www.youtube.com/watch?v=${id}&t=30s`, `https://youtu.be/${id}?si=abc`, `youtube.com/shorts/${id}`, `https://m.youtube.com/live/${id}`, `https://www.youtube-nocookie.com/embed/${id}`, `https://music.youtube.com/watch?v=${id}`]) assert.equal(videoId(a), id, a)
  for (const a of ['', 'hello', `https://evil.example/watch?v=${id}`, 'https://www.youtube.com/@channel', `https://youtube.com.evil.example/embed/${id}`]) assert.equal(videoId(a), null, a)
})
