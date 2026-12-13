import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import type { Market, Snapshot } from './game.ts'
import { PARTNERS } from './game.ts'
import { stale } from './brief.ts'
import { callOf, cardsOf, copyOf, draftOf, MAX, moments, polish, tasksFor, type Draft } from './tasks.ts'

// The real Worker and the real room run here, on Node's SQLite, so a draft is accepted or refused by the endpoint itself and not by a copy of its rules.
registerHooks({ resolve: (name, ctx, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(c, e) { this.ctx = c; this.env = e } }', shortCircuit: true } : next(name, ctx)) })
Object.assign(globalThis, { WebSocketRequestResponsePair: class {}, scheduler: { wait: () => new Promise(() => {}) } })
Object.assign(crypto.subtle, { timingSafeEqual: (a: ArrayBuffer, b: ArrayBuffer) => Buffer.from(a).equals(Buffer.from(b)) })
const { default: worker, Room } = await import(new URL('../worker/index.ts', import.meta.url).href)
const storage = () => {
  const db = new DatabaseSync(':memory:'), kept = new Map<string, unknown>()
  return {
    sql: { exec: (q: string, ...a: never[]) => { const many = q.trim().split(';').length > 2; if (many) db.exec(q); const rows = many ? [] : db.prepare(q).all(...a); return { toArray: () => rows, rowsWritten: 0 } } },
    kv: { get: (k: string) => structuredClone(kept.get(k)), put: (k: string, v: unknown) => void kept.set(k, structuredClone(v)) }, transactionSync: (f: () => void) => f(),
  }
}
const rooms = new Map<string, unknown>(), model = { answer: '', calls: 0 }
const env: Record<string, unknown> = {
  ADMIN_PIN: '2468', AI: { run: async () => { model.calls++; if (!model.answer) throw new Error('no model'); return { response: model.answer } } },
  ROOM: { idFromName: (n: string) => n, get: (n: string) => { if (!rooms.has(n)) rooms.set(n, new Room({ storage: storage(), setWebSocketAutoResponse() {}, getWebSockets: () => [], waitUntil() {} }, env)); return rooms.get(n) } },
}
async function admin<T>(room: string, path: string, body: object, pin = '2468'): Promise<T & { error?: string }> {
  const log = console.log; console.log = () => {}                      // a model that cannot answer says so in the log
  try { return await (await worker.fetch(new Request(`http://x/api/${room}/admin/${path}`, { method: 'POST', headers: { 'x-admin-pin': pin }, body: JSON.stringify(body) }), env)).json() } finally { console.log = log }
}
const fresh = (room: string, crowd = true) => admin(room, 'reset', { liquidity: 1200, crowd })
const snap = async (room: string): Promise<Snapshot> => (await (rooms.get(room) as { run: (...a: unknown[]) => { ok: Snapshot } }).run(room, 'snapshot', '', {})).ok
const BANNED = /(?<!\p{L})(bets?|wager|odds|stakes?|all in|pariu|miză|miza|cotă|cota)(?!\p{L})/iu

test('every task of every room is a full draft in both languages, and the endpoint takes its call untouched', async () => {
  model.answer = ''
  for (const room of [...PARTNERS, 'stage']) {
    await fresh(room)
    const all = tasksFor(await snap(room)), ids = all.map(t => t.id)
    assert.equal(new Set(ids).size, ids.length)
    if (room !== 'stage') assert.deepEqual(cardsOf(room).filter(t => t.own && !ids.includes(t.id)), [], `${room} shows all its own cards`)
    for (const { id, kind } of all) for (const lang of ['en', 'ro'] as const) {
      await fresh(room)
      const s = await snap(room), d = await admin<Draft>(room, 'task', { task: id, lang, text: lang === 'ro' ? 'Vreți un bis acustic?' : 'Should the encore be acoustic?' }), at = `${room} ${id} ${lang}`
      assert.equal(d.error, undefined, at)
      assert.deepEqual([d.id, d.kind, d.ai], [id, kind, false], at)
      assert.ok(d.title && d.why, at)
      if (d.wait) { assert.ok(!d.call && room === 'stage', `${at}: ${d.wait}`); continue }
      const words = [d.title, d.why, copyOf(d), ...d.fields.map(f => `${f.label} ${f.value}`)].join('\n')
      assert.doesNotMatch(words, BANNED, at); assert.ok(!stale(words), at)
      assert.doesNotMatch(words, /undefined|null|NaN|\[object|  |\(\s|\s\)|\.\.|\s[.,]/, at)
      for (const f of d.fields) if (f.type === 'line') assert.ok(String(f.value).length <= f.max!, `${at} ${f.key}`)
      if (kind === 'text') { assert.ok(d.text!.body.length >= 3, at); assert.equal(copyOf(d).split(d.votes!).length, 2, at); assert.match(d.votes!, lang === 'ro' ? /au votat, \d+ simulați$/ : /voted, \d+ simulated$/, at) } else assert.ok(d.call, at)
      if (!d.call) continue
      const b = d.call.body as { outcomes: { name: object; note: object }[] }
      const typed = id === 'free' ? Object.fromEntries(d.fields.filter(f => f.need && !f.value).map((f, i) => [f.key, `Option ${i}`])) : {}
      if (id === 'free') assert.equal((await admin(room, d.call.path, d.call.body)).error, 'BAD_REQUEST', 'empty options are not sent')
      const call = callOf(d, typed)!, out = await admin(room, call.path, call.body), after = await snap(room)
      assert.equal(out.error, undefined, `${at}: ${JSON.stringify(call.body).slice(0, 400)}`)
      if (call.path === 'market') { assert.equal(after.markets.length, s.markets.length + 1, at); if (b.outcomes.length < 3) assert.equal(after.markets.at(-1)!.kind, 'duel') }
      if (call.path === 'resolve') assert.equal(after.markets.find(m => m.id === d.market)!.status, 'resolved', at)
      if (call.path === 'daily') assert.equal(after.daily, d.market, at)
    }
  }
})

test('a room without votes is asked to wait, a full room is told so, and a wrong PIN or task is refused', async () => {
  await fresh('global', false)
  const quiet = await admin<Draft>('global', 'task', { task: 'seconds', lang: 'en' })
  assert.match(quiet.wait!, /20 fans who listened are needed\. Now: 0\./)
  assert.ok(!quiet.call && quiet.text && quiet.votes === null)
  assert.equal((await admin('global', 'task', { task: 'seconds' }, '1')).error, 'BAD_PIN')
  for (const body of [{ task: 'nope' }, { task: 'night' }, { task: 'constructor' }, { task: 'free', text: ' ' }]) assert.equal((await admin('global', 'task', body)).error, 'BAD_REQUEST')
  await fresh('global')
  // The draft says the room is full exactly when the room itself refuses one more question.
  const body = (await admin<Draft>('global', 'task', { task: 'rematch' })).call!.body
  for (let last: Draft; ;) {
    last = await admin<Draft>('global', 'task', { task: 'rematch', lang: 'ro' })
    const { error } = await admin('global', 'market', body)
    assert.equal(!!last.wait, error === 'FULL', `${last.wait} ${error}`)
    if (error) { assert.match(last.wait!, /toate locurile sunt ocupate/); assert.equal(callOf(last), null); break }
  }
})

test('what is typed lands in the call, inside the limits', async () => {
  await fresh('beachplease')
  const s = await snap('beachplease'), cut = draftOf(s, 'seconds', 'en')!, from = cut.fields.find(f => f.times)!
  const sent = callOf(cut, { [from.key]: '12,5', 'question.en': '  My own question?  ', 'not.there': 'x' })!.body as unknown as Market
  assert.equal(sent.outcomes[0].media!.from, 12_500); assert.equal(sent.question.en, 'My own question?')
  assert.equal((cut.call!.body as unknown as Market).question.en, cut.fields[0].value, 'the draft itself stays')
  assert.equal((callOf(cut, { [from.key]: 'abc' })!.body as unknown as Market).outcomes[0].media!.from, (cut.call!.body as unknown as Market).outcomes[0].media!.from)
  const night = draftOf(s, 'night', 'ro')!, acts = (night.call!.body as unknown as Market).outcomes[2].acts!, other = s.markets.find(m => m.kind === 'lineup')!.acts!.findIndex((_, i) => !acts.includes(i))
  assert.equal((callOf(night, { 'outcomes.2.acts.0': String(other) })!.body as unknown as Market).outcomes[2].acts![0], other)
  assert.equal((callOf(night, { 'outcomes.2.acts.0': '99' })!.body as unknown as Market).outcomes[2].acts![0], acts[0])
})

test('three moments, apart from each other, whatever was tapped', () => {
  for (const heat of [[], [0, 0, 0, 1, 0, 0], [1, 1, 1, 1, 1, 1], [0.2, 0, 0, 1, 0, 0.5]]) for (const dur of [5000, 12_000, 15_000]) {
    const m = moments(heat, dur).map(x => x.at)
    assert.equal(m.length, 3); assert.ok(m[1] - m[0] >= 2500 && m[2] - m[1] >= 2500 && m[0] >= 0 && m[2] <= dur + 6000, `${heat} ${dur} ${m}`)
  }
})

test('a model may word a draft, never change its facts', async () => {
  await fresh('global')
  const s = await snap('global'), d = draftOf(s, 'post', 'en')!, was = d.text!.body, as = (body: string[]) => polish(d, JSON.stringify({ body }), s, 'en')?.text?.body
  const song = s.markets.find(m => m.id === d.market)!.outcomes, name = `“${song.map(o => o.name.en).find(n => was[0].includes(`“${n}”`))}”`
  assert.equal(as([was[0].replace('Which second got you?', 'Which second stayed with you?'), was[1], was[2]])?.[0], `You listened, you chose: ${name}. Which second stayed with you?`)
  for (const bad of [was[0].replace(name, 'This one'), `${was[0]} 91% of you did.`, `${was[0]} The video is confirmed.`, `${was[0]} Place your bet.`, `${was[0]} 😀`, 'Short']) assert.equal(as([bad, was[1], was[2]]), undefined, bad)
  assert.equal(as(was.slice(1)), undefined); assert.equal(polish(d, 'Sorry, no.', s, 'en'), null)
  assert.equal(polish(draftOf(s, 'rematch', 'en')!, JSON.stringify({ question: { en: 'Which one?', ro: 'Care?' } }), s, 'en'), null, 'a question with clips stays as it is')
})

test('a free request becomes a question only if all of it fits', async () => {
  await fresh('beachplease')
  const x = (en: string, ro: string) => ({ en, ro }), option = (n: string) => ({ name: x(`Option ${n}`, `Varianta ${n}`), note: x(`note ${n}`, `nota ${n}`) })
  const answer = { question: x('How should the encore sound?', 'Cum să sune bisul?'), context: x('The last song stays in your head.', 'Ultima piesă îți rămâne în cap.'), options: ['A', 'B', 'C'].map(option) }
  const ask = async (a: object) => { model.answer = JSON.stringify(a); model.calls = 0; return admin<Draft>('beachplease', 'task', { task: 'free', lang: 'ro', text: 'întreabă fanii dacă bisul să fie acustic' }) }
  const d = await ask(answer)
  assert.equal(d.ai, true); assert.equal(model.calls, 1); assert.ok(d.fields.every(f => f.value !== ''))
  assert.equal((await admin('beachplease', 'market', callOf(d)!.body)).error, undefined)
  for (const bad of [{ ...answer, options: answer.options.slice(1) }, { ...answer, options: [option('A'), option('A'), option('B')] }, { ...answer, question: x('What do 70% of fans want?', 'Ce vor 70% dintre fani?') }, { ...answer, context: x('x'.repeat(MAX.context + 1), 'y') }, {}]) {
    const no = await ask(bad)
    assert.equal(no.ai, false); assert.equal(no.fields[0].value, 'întreabă fanii dacă bisul să fie acustic')
  }
  model.answer = ''
})

test('thirty wrong PINs stop one address for ten minutes, in every room, and nobody else', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const from = async (ip: string, pin: string, room = 'global') => (await worker.fetch(new Request(`http://x/api/${room}/admin/check`, { method: 'POST', headers: { 'x-admin-pin': pin, 'cf-connecting-ip': ip }, body: '{}' }), env)).status
  for (let i = 0; i < 30; i++) assert.equal(await from('192.0.2.1', ''), 401)      // a fan's phone sends no PIN: that is not a try
  for (let i = 0; i < 29; i++) assert.equal(await from('192.0.2.1', `${i}`, PARTNERS[i % PARTNERS.length]), 401)
  assert.equal(await from('192.0.2.1', '2468'), 200)
  assert.equal(await from('192.0.2.1', '9'), 401)
  for (const room of PARTNERS) assert.equal(await from('192.0.2.1', '2468', room), 401, 'the right PIN is not told apart while the address waits')
  assert.equal(await from('192.0.2.2', '2468'), 200)
  for (let i = 0; i < 30; i++) await from(`2001:db8:1:2::${i}`, 'x')                 // one home has a whole block of addresses
  assert.equal(await from('2001:db8:1:2:a:b:c:d', '2468'), 401); assert.equal(await from('2001:db8:1:3::1', '2468'), 200)
  t.mock.timers.tick(10 * 60_000)
  assert.equal(await from('192.0.2.1', '2468'), 200)
})
