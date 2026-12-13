// The answer of S14 without a model: the sentences and charts the app's own rules send before any AI goes on
// (worker/ask.ts, "What is certain goes on the screen at once"). Nothing leaves the machine.
import { figures, follow, marketOf, opening, sims, topicOf } from '../../shared/ask.ts'
import type { Lang, Snapshot } from '../../shared/game.ts'
export const answer = (s: Snapshot, onScreen: string, lang: Lang, q: string) => {
  const topic = topicOf(q), m = marketOf(q, s, onScreen)
  return [{ topic, market: m!.id, lang }, ...figures(s, topic, m, q).map(chart => ({ chart })), { text: `${opening(s, topic, m, lang, q)} ` }, { text: sims(s, lang) }, { follow: follow(s, topic, m, lang, [q]), from: 'engine' }]
    .map(e => `data: ${JSON.stringify(e)}\n\n`).join('')
}
export const snapshot = (room: string, base = 'ws://localhost:5201') => new Promise<Snapshot>(r => { const w = new WebSocket(`${base}/api/${room}/live?view=stage`); w.onmessage = e => { const s = JSON.parse(e.data as string); if (s.markets) { w.close(); r(s) } } })
