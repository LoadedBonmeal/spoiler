import assert from 'node:assert/strict'
import { test } from 'node:test'
import { REAL } from '../worker/real.ts'
import { crop, FOCUS, focusOf, type Focus } from './focus.ts'
import { pictureOf } from './pulse.ts'

const ODD: Record<string, [number, number]> = { 'summer-one': [320, 240], 'slow-burn': [320, 240], 'yt:rNUCGa8UIgY:1': [370, 262], 'yt:mt4APRPMPPE:3': [416, 259], 'yt:qmpf3twWyjU:2': [360, 270], 'yt:4hp2P19UqRE:1': [480, 360], 'yt:WXw-qK_-X4U:3': [480, 336], 'yt:6eyXh3vUdJ4:1': [408, 270] }      // what is left once the bars are gone
const sizeOf = (name: string) => ODD[name] ?? (name.includes(':tall') ? [200, 360] : /teambuilding|dragoste|haita/.test(name) ? [480, 720] : name.startsWith('real/') ? [480, 480] : [480, 270])
const CARDS = { wide: [171, 96], card: [114, 86], square: [86, 86], upright: [86, 114], third: [78, 117],      // third: one of three beside each other on a phone
  column: [43, 86] }

test('every picture of every room has a subject, and no name leads to a name', () => {
  for (const m of Object.values(REAL).flat()) for (const x of [...m.outcomes, ...(m.acts ?? [])]) { const p = pictureOf(x); if (p) assert.ok(focusOf(p).focus, p) }
  for (const [name, f] of Object.entries(FOCUS)) if (typeof f === 'string') assert.equal(typeof FOCUS[f], 'object', name)
})

test('names from stored rooms are understood', () => {
  assert.equal(focusOf('yt:QqdDZ4LEMng::62').name, 'yt:QqdDZ4LEMng:3')
  assert.equal(focusOf('yt:ggvnEXTUdt0:1:40').name, 'yt:ggvnEXTUdt0:1')
  assert.deepEqual(focusOf('yt:unknown0000:2:40'), { name: 'yt:unknown0000:2:40', focus: undefined })
})

const held = (name: string, shape: keyof typeof CARDS, zoom: number, foot: number) => {
  const { focus: f } = focusOf(name), [pw, ph] = sizeOf(name), [w, h] = CARDS[shape], { x, y, fit } = crop(f!, pw, ph, w, h, foot, zoom)
  assert.ok(f!.box.some(([l, t, r, b]) => x <= (l * pw) / 100 + 0.5 && y <= (t * ph) / 100 + 0.5 && x + w * fit >= (r * pw) / 100 - 0.5 && y + (h - foot) * fit >= (b * ph) / 100 - 0.5), `${name} ${shape} zoom ${zoom} foot ${foot}`)
}
test('every picture fills every card, and most of its subject is in it at every moment of the camera', () => {
  for (const [name, f] of Object.entries(FOCUS)) if (typeof f !== 'string') for (const [w, h, least] of [[340, 100, 0.25], [189, 86, 0.45], [171, 96, 0.55], [114, 86, 0.75], [86, 86, 0.97], [86, 114, 0.97], [78, 117, 0.9], [43, 86, 0.65]]) for (const zoom of [1, 1.06, 1.18]) {
    const [pw, ph] = sizeOf(name), { x, y, fit } = crop(f, pw, ph, w, h, 0, zoom), right = x + w * fit, low = y + h * fit, note = `${name} in ${w} x ${h}, zoom ${zoom}`
    assert.ok(x >= -0.01 && y >= -0.01 && right <= pw + 0.01 && low <= ph + 0.01, note)
    const seen = Math.max(...f.box.map(b => { const [l, t, r, d] = b.map((v, i) => (v * (i % 2 ? ph : pw)) / 100); return (Math.max(0, Math.min(r, right) - Math.max(l, x)) * Math.max(0, Math.min(d, low) - Math.max(t, y))) / ((r - l) * (d - t)) }))
    assert.ok(seen >= least, `${note}: ${seen.toFixed(2)}`)
  }
})
test('an act stands above its name in the thin column of a line-up', () => {
  for (const a of Object.values(REAL).flat().flatMap(m => m.acts ?? [])) for (const zoom of [1, 1.08]) held(focusOf(pictureOf(a)!).name, 'column', zoom, 20)
})

test('a poster is whole in a card of its own shape', () => {
  for (const p of ['teambuilding-2', 'dragoste-la-tara', 'haita-de-actiune']) assert.deepEqual(crop(focusOf(`real/${p}`).focus!, 480, 720, 120, 180, 0, 1.12), { x: 0, y: 0, fit: 4 })
})

test('words stay out where the subject allows it, and the eyes are a third from the top', () => {
  const f: Focus = { box: [[40, 30, 60, 60]], clean: [[0, 0, 100, 80]] }, { x, y, fit } = crop(f, 480, 270, 160, 90)
  assert.ok(y + 90 * fit <= 216.01 && x >= 0 && x + 160 * fit <= 480)
  assert.ok(Math.abs((117.45 - y) / fit - 30) < 1)      // 45% down a head is where its eyes are
})
