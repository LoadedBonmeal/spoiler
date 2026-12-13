// Runs against a live server: BASE=http://localhost:5173 npm run test:live
// Uses its own throwaway arena, never hall or stage.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { sharesFor, type Me, type Snapshot } from '../shared/game.ts'

const BASE = process.env.BASE ?? 'http://localhost:5173'
const PIN = process.env.ADMIN_PIN ?? readFileSync('.dev.vars', 'utf8').match(/ADMIN_PIN=(\S+)/)![1]
const A = 'selftest'

async function post(path: string, body: object = {}, headers: Record<string, string> = {}) {
  const r = await fetch(`${BASE}/api/${A}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
  return { status: r.status, body: await r.json() as any }
}
const f36 = 'x'.repeat(36)
const admin = (path: string, body: object = {}) => post(`admin/${path}`, body, { 'x-admin-pin': PIN })
const as = (f: Me) => ({ authorization: `Bearer ${f.id}` })
const join = async (ref?: string, id = crypto.randomUUID()) => (await post('join', { ref, id }, { 'x-admin-pin': PIN })).body as Me
const call = (f: Me, outcome: string, points: number, request = crypto.randomUUID()) => post('call', { outcome, points, request }, as(f))
const me = async (f: Me) => (await fetch(`${BASE}/api/${A}/me`, { headers: as(f) })).json() as Promise<Me>

function live(view = 'stage') {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/${A}/live?view=${view}`)
  let last: Snapshot
  ws.onmessage = e => { last = JSON.parse(String(e.data)) }
  return {
    close: () => ws.close(),
    until: async (ok: (s: Snapshot) => boolean) => {
      for (let i = 0; i < 100; i++) {
        if (last && ok(last)) return last
        await new Promise(r => setTimeout(r, 100))
      }
      assert.fail('live view never reached the expected state: ' + JSON.stringify(last?.kpi))
    },
  }
}

test('full game', async t => {
  assert.equal((await admin('reset')).status, 200)
  const wall = live()
  const s0 = await wall.until(s => s.kpi.fans === 0 && s.markets.length === 4)
  const [m1, m2] = s0.markets

  await t.test('40 simultaneous calls lose nothing', async () => {
    const fans = await Promise.all(Array.from({ length: 10 }, () => join()))
    const res = await Promise.all(fans.flatMap(f => [0, 1, 2, 0].map(i => call(f, m1.outcomes[i].id, 50))))
    assert.ok(res.every(r => r.status === 200), JSON.stringify(res.find(r => r.status !== 200)))
    const s = await wall.until(x => x.kpi.calls === 40)
    const m = s.markets[0]
    assert.ok(Math.abs(m.outcomes.reduce((a, o) => a + o.p, 0) - 1) < 1e-9)
    assert.equal(m.history.length, 40)
    // Every point paid in is still in the price: last history row equals the current price.
    m.outcomes.forEach((o, i) => assert.ok(Math.abs(o.p - m.history[39][i + 1]) < 1e-3))
  })

  await t.test('one fan weighs at most 300 on a question, even by racing, and as much again on the next', async () => {
    const f = await join()
    const res = await Promise.all(Array.from({ length: 12 }, (_, i) => call(f, m2.outcomes[i % 3].id, 100)))
    assert.equal(res.filter(r => r.status === 200).length, 3)
    assert.ok(res.filter(r => r.status !== 200).every(r => r.status === 409 && r.body.error === 'SHORT'))
    assert.equal((await call(f, m1.outcomes[0].id, 300)).status, 200)
  })

  await t.test('a retried call counts once', async () => {
    const f = await join(), id = crypto.randomUUID()
    const res = await Promise.all([call(f, m2.outcomes[1].id, 100, id), call(f, m2.outcomes[1].id, 100, id), call(f, m2.outcomes[1].id, 100, id)])
    assert.ok(res.every(r => r.status === 200))
    assert.equal((await me(f)).calls[0].points, 100)
  })

  await t.test('database and browser agree on what a call is worth', async () => {
    const before = (await wall.until(() => true)).markets[2]
    const f = await join()
    const r = (await call(f, before.outcomes[2].id, 100)).body as Me
    assert.ok(Math.abs(r.calls[0].p - 1 / 3) < 1e-9)
    assert.equal(r.calls[0].worth, Math.floor(sharesFor(1 / 3, 100, before.b)))
  })

  await t.test('invite chain credits 50/30/20 and pays the direct inviter', async () => {
    const a = await join(), b = await join(a.code), c = await join(b.code), d = await join(c.code)
    assert.equal(b.host?.handle, a.handle)
    await call(d, m1.outcomes[0].id, 50)
    assert.equal((await me(c)).pulse.invite, 0)                  // bringing a friend pays only once the friend has listened
    await call(d, m1.outcomes[0].id, 50)                        // the same question counts once
    assert.equal((await me(b)).pulse.invite, 0)
    const s = await wall.until(x => x.spreaders.some(y => y.code === c.code))
    const score = (f: Me) => s.spreaders.find(x => x.code === f.code)!.score
    assert.deepEqual([score(c), score(b), score(a)], [0.5, 0.3, 0.2])
    assert.equal(s.spreaders.find(x => x.code === a.code)!.reach, 3)
    await post('intent', { market: m1.id, on: true }, as(d))     // worth two calls
    const t2 = await wall.until(x => x.kpi.wants === 1)
    assert.deepEqual([c, b, a].map(f => t2.spreaders.find(x => x.code === f.code)!.score), [1.5, 0.9, 0.6])
  })

  await t.test('resolving pays winners, scores the gap, and closes the market', async () => {
    const f = await join(), g = await join()
    const r = (await call(f, m2.outcomes[2].id, 100)).body as Me
    await call(g, m2.outcomes[0].id, 100)
    assert.equal((await admin('resolve', { market: m2.id, winner: m2.outcomes[2].id })).status, 200)
    const win = await me(f), miss = await me(g)
    assert.equal(win.pulse.left, 0)                              // being right is never paid
    assert.ok(Math.abs(win.ear!.score - 100 * (1 - r.calls[0].p) / 4) < 1e-6)
    assert.ok(miss.ear!.score < 0)
    assert.equal((await call(f, m2.outcomes[2].id, 50)).body.error, 'CLOSED')
    assert.equal((await admin('resolve', { market: m2.id, winner: m2.outcomes[0].id })).body.error, 'CLOSED')
    const s = await wall.until(x => x.ears.length > 0)
    assert.equal(s.ears[0].code, f.code)
  })

  await t.test('backing every option scores nothing', async () => {
    const f = await join()
    const g = await join(), [a, b, c] = s0.markets[2].outcomes
    // Someone else moves the price in between, which used to leave a small free score.
    await call(f, a.id, 50)
    await call(g, a.id, 250)
    for (const o of [b, c]) await call(f, o.id, 50)
    assert.equal((await me(f)).calls[0].gain, null)
    await admin('resolve', { market: s0.markets[2].id, winner: b.id })
    const all = await me(f)
    assert.equal(all.ear, null)
    assert.ok(all.calls.every(x => x.gain === 0))
    assert.ok((await me(g)).calls[0].gain! < 0)
    const s = await wall.until(x => x.markets[2].status === 'resolved')
    assert.ok(!s.markets[2].firsts.some(x => x.handle === f.handle))
    assert.equal((await post('guess', { outcome: a.id, pct: 10 }, as(g))).body.error, 'CLOSED')
  })

  await t.test('codes at the door: old ones are refused, invitations work once', async () => {
    const claim = (code: string, id?: string) => post('claim', { code, id })
    const get = async () => (await (await fetch(`${BASE}/api/${A}/code`)).json()) as { code: string; left: number }
    const shown = await get()
    assert.ok(shown.left > 0 && shown.left <= 15_000)
    const [one, two] = await Promise.all([claim(shown.code), claim(shown.code)])     // a full hall scans the same code
    assert.ok(one.status === 200 && two.status === 200 && one.body.ticket !== two.body.ticket)
    for (const bad of ['', 'ABCDEFGHJK', `${shown.code}X`, 'x.y.z', 5]) assert.equal((await claim(bad as string)).body.error, 'CODE_OLD', String(bad))

    const f = await join()
    const invite = (await post('invite', {}, as(f))).body.code, link = (await post('invite', { link: true }, as(f))).body.code
    for (const code of [invite, link]) {
      const phones = [1, 2, 3].map(() => crypto.randomUUID()), res = await Promise.all(phones.map(p => claim(code, p)))
      assert.deepEqual(res.map(r => r.body.error ?? 'in').sort(), ['CODE_USED', 'CODE_USED', 'in'])
      const won = res.findIndex(r => r.status === 200), ticket = res[won].body.ticket
      assert.equal((await claim(code, phones[won])).body.ticket, ticket)               // the answer got lost: the same ticket, not a second one
      assert.equal((await post('join', { id: crypto.randomUUID(), ticket: `${ticket}.x` })).body.host ?? null, null)
      const came = await post('join', { id: crypto.randomUUID(), ticket })
      if (came.body.error === 'BOT') continue                                        // online the bot check comes next
      assert.equal(came.body.host.handle, f.handle)
      assert.equal((await post('join', { id: crypto.randomUUID(), ticket })).body.error, 'CODE_USED')
    }
    assert.notEqual((await post('invite', { link: true }, as(f))).body.code, link)
    // The two live rooms let nobody in without a code and show theirs to the host only. This writes nothing there.
    for (const room of ['hall', 'stage']) {
      const r = await fetch(`${BASE}/api/${room}/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: crypto.randomUUID() }) })
      assert.equal((await r.json() as any).error, 'NEED_CODE')
      assert.equal((await fetch(`${BASE}/api/${room}/code`)).status, 401)
      assert.equal((await fetch(`${BASE}/api/${room}/code`, { headers: { 'x-admin-pin': PIN } })).status, 200)
    }
  })

  await t.test('a fan can change the name, not to somebody else\'s and not to an insult', async () => {
    const f = await join(), g = await join(), name = (n: unknown, who = f) => post('rename', { name: n }, as(who))
    const mine = `Țipar ${String(Date.now()).slice(-4)}`
    assert.equal((await name(mine)).body.handle, mine.toUpperCase())
    assert.equal((await name(mine.replace('Ț', 'T').replace(' ', ''), g)).body.error, 'NAME_TAKEN')
    assert.equal((await name('m u i e')).body.error, 'NAME_BAD')
    assert.ok((await wall.until(s => s.ticker.some(x => x.handle === mine.toUpperCase()))))
    const back = await admin('unname', { handle: mine })
    assert.equal((await me(f)).handle, back.body.handle)
    assert.notEqual(back.body.handle, mine.toUpperCase())
    const many = await Promise.all(Array.from({ length: 9 }, (_, i) => name(`Nume ${i}`)))
    assert.ok(many.some(r => r.body.error === 'NAME_WAIT'))
  })

  await t.test('a host can upload a file, and players get exactly the piece they ask for', async () => {
    const file = new Uint8Array(3_200_000).map((_, i) => (i * 7 + (i >> 9)) & 255)
    file.set([0x49, 0x44, 0x33])                                                       // an mp3 starts with ID3
    const send = async (bytes: Uint8Array, pin = PIN) => {
      const r = await fetch(`${BASE}/api/${A}/admin/media?rights=1`, { method: 'POST', headers: { 'x-admin-pin': pin }, body: bytes as unknown as BodyInit })
      return { status: r.status, body: await r.json() as any }
    }
    assert.equal((await send(file, 'wrong')).status, 401)
    assert.equal((await send(new TextEncoder().encode('<svg onload=alert(1)>'))).body.error, 'BAD_FILE')
    assert.equal((await send(new Uint8Array(6_100_000).fill(0).map((_, i) => [0x49, 0x44, 0x33][i] ?? 0))).body.error, 'BIG_FILE')
    const { id, type } = (await send(file)).body
    assert.equal(type, 'audio/mpeg')
    const get = (range?: string) => fetch(`${BASE}/api/${A}/media/${id}`, { headers: range ? { range } : {} })
    const same = async (r: Response, from: number, to: number) => assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(file.subarray(from, to + 1))), `${from}-${to}`)
    await same(await get(), 0, file.length - 1)
    for (const [ask, from, to] of [['bytes=0-1', 0, 1], ['bytes=1499990-1500020', 1499990, 1500020], ['bytes=3000000-', 3000000, 3199999], ['bytes=-5', 3199995, 3199999]] as const) {
      const r = await get(ask)
      assert.equal(r.status, 206)
      assert.equal(r.headers.get('content-range'), `bytes ${from}-${to}/${file.length}`)
      await same(r, from, to)
    }
    assert.equal((await get('bytes=9999999-')).status, 416)
    assert.equal((await fetch(`${BASE}/api/${A}/media/nothing`)).status, 404)
  })

  await t.test('a join retried after a lost answer finds the same fan', async () => {
    const id = crypto.randomUUID(), first = await join(undefined, id), again = await join(undefined, id)
    assert.equal(again.code, first.code)
    for (const bad of ['', 'x', 5, null, f36]) assert.equal((await post('join', { id: bad }, { 'x-admin-pin': PIN })).status, 400, String(bad))
  })

  await t.test('bad input is refused cleanly', async () => {
    const f = await join('no-such-code')
    assert.equal(f.host, null)
    const o = m1.outcomes[0].id
    for (const p of [0, -100, 49, 301, 1e9, 1.5, null, 'x']) assert.equal((await call(f, o, p as number)).status, 400, String(p))
    assert.equal((await call(f, 'nope', 50)).status, 404)
    assert.equal((await post('call', { outcome: o, points: 50, request: crypto.randomUUID() }, { authorization: `Bearer ${f.code}` })).status, 404)
    assert.equal((await post('call', { outcome: o, points: 50, request: crypto.randomUUID() }, { authorization: `Bearer ${crypto.randomUUID()}` })).status, 404)
    assert.equal((await post('admin/reset', {}, { 'x-admin-pin': '00000000' })).status, 401)
    assert.equal((await post('admin/reset')).status, 401)
    assert.equal((await me(f)).points, 1000)
  })

  await t.test('listening earns Pulse, rushing does not, and Pulse opens a reward at the desk', async () => {
    const [song, line] = s0.markets, wait = (ms: number) => new Promise(r => setTimeout(r, ms))
    const take = (f: Me, outcome: string, take: object) => post('call', { outcome, points: 50, request: crypto.randomUUID(), take }, as(f))
    assert.equal(song.kind, 'hook')
    await admin('reset')
    const fresh = await wall.until(s => s.kpi.fans === 0 && s.markets[1].id !== line.id), [hooks, acts] = fresh.markets
    assert.equal((await admin('daily', { on: true, market: acts.id })).status, 200)
    const rewards = [{ id: 'lights', title: { en: 'On screen' }, cost: 100, level: 0, stock: 1 }, { title: { en: 'Poster', ro: 'Afiș' }, cost: 10, level: 0, stock: 5, adult: true }]
    assert.equal((await admin('rewards', { rewards: [{ ...rewards[1], level: 3 }] })).status, 400)      // needs a forecast that came true: no reward may ask for that
    assert.equal((await admin('rewards', { rewards })).status, 200)
    const host = await join(), f = await join(host.code), joker = await join()

    // Claims to have heard everything one moment after joining: the server's clock says no.
    const rushed = (await take(joker, hooks.outcomes[0].id, { ms: 30_000, heard: [8000, 8000, 8000], taps: [[0, 2000]] })).body as Me
    assert.deepEqual([rushed.pulse.left, rushed.quality.flags.includes('SPEED'), rushed.takes[hooks.id].score < 40], [0, true, true])

    await wait(6300)
    const voted = (await take(f, acts.outcomes[0].id, { ms: 6100, heard: [0, 0, 0], taps: [], acts: [0, 4] })).body as Me
    assert.deepEqual([voted.pulse.lineup, voted.pulse.left, voted.takes[acts.id].acts], [20, 20, [0, 4]])
    assert.equal((await post('guess', { outcome: acts.outcomes[0].id, pct: 30 }, as(f))).status, 200)
    const tell = (body: object) => post('feedback', { market: acts.id, why: [1, 3], change: 1, want: true, ...body }, as(f))
    for (const bad of [{ why: [] }, { why: [1, 1] }, { why: [99] }, { change: -1 }, { want: 'yes' }]) assert.equal((await tell(bad)).body.error, 'BAD_REQUEST')
    const told = (await tell({})).body as Me
    assert.deepEqual([told.pulse.feedback, told.pulse.daily, told.pulse.left, told.daily.done], [50, 75, 145, true])
    assert.equal(((await tell({ why: [2] })).body as Me).pulse.left, 145)                       // once
    assert.deepEqual([(await me(host)).pulse.invite, (await me(host)).points], [200, 1000])

    assert.equal((await post('seg', { age: 1, type: 2 }, as(f))).body.seg.join(), '1,2')
    const poster = told.rewards.find(r => r.kind === 'host')!
    assert.equal((await post('redeem', { reward: 'lights' }, as(joker))).body.error, 'SHORT_PULSE')
    assert.equal((await post('redeem', { reward: poster.id }, as(f))).body.error, 'ADULT')
    const got = (await post('redeem', { reward: 'lights' }, as(f))).body as Me, code = got.rewards.find(r => r.id === 'lights')!.code!
    assert.equal(got.pulse.left, 45)
    assert.equal((await post('redeem', { reward: 'lights' }, as(f))).body.error, 'SHORT_PULSE')
    assert.equal((await post('redeem', { reward: poster.id, adult: true }, as(f))).body.pulse.left, 35)
    assert.equal((await post('redeem', { reward: 'lights' }, as(host))).body.error, 'LOW_QUALITY')   // 200 Pulse, but never took a test
    await take(host, acts.outcomes[1].id, { ms: 4000, heard: [0, 0, 0], taps: [] })
    assert.equal((await post('redeem', { reward: 'lights' }, as(host))).body.error, 'LOW_QUALITY')   // looked at it and said nothing
    const desk = (await admin('desk')).body
    assert.ok(desk.claims.some((c: any) => c.code === code && !c.done) && desk.daily.done === 1)
    const lit = wall.until(s => s.lights === f.handle)
    assert.equal((await admin('handover', { code: code.toLowerCase() })).status, 200)
    await lit
    assert.equal((await admin('handover', { code })).body.error, 'HAVE_IT')
    assert.equal((await admin('handover', { code: 'NOPE22' })).body.error, 'NO_CODE')

    const s = await wall.until(x => x.markets[1].pulse?.n === 2)
    assert.deepEqual([s.markets[0].pulse!.n, s.markets[0].pulse!.trusted, s.markets[1].pulse!.trusted], [1, 0, 1])
    assert.equal(s.makers[0].handle, f.handle)
    assert.equal((await admin('exclude', { handle: f.handle, out: true })).status, 200)
    assert.equal((await wall.until(x => x.markets[1].pulse?.trusted === 0)).markets[1].pulse!.left.OUT, 1)
    const phone = live('fan')
    assert.equal((await phone.until(() => true)).markets[1].pulse, null)                         // sealed for other fans until it closes
    phone.close()
  })

  await t.test('a host can put every kind of test live, and a locked one stays shut', async () => {
    const x = (en: string) => ({ en }), o = (n: string, more = {}) => ({ name: x(n), note: x('note'), ...more })
    const base = { vertical: 'brand', question: x('Which?'), context: x('c'), criterion: x('k') }, code = { src: 'code', id: 'ad-dare', dur: 6000 }
    const add = (more: object) => admin('market', { ...base, ...more })
    const acts = ['a', 'b', 'c', 'd', 'e'].map((n, look) => ({ name: x(n), tag: x('tag'), look }))
    assert.equal((await add({ kind: 'duel', outcomes: [o('x', { media: code }), o('y', { media: code })] })).status, 200)
    assert.equal((await add({ kind: 'hook', outcomes: [o('x', { media: code }), o('y', { media: code }), o('z')] })).body.error, 'BAD_REQUEST')
    assert.equal((await add({ kind: 'hook', outcomes: ['x', 'y', 'z'].map(n => o(n, { media: { src: 'file', id: 'gone', dur: 8000 } })) })).body.error, 'NO_FILE')
    assert.equal((await add({ kind: 'lineup', acts, outcomes: [o('x', { acts: [0, 1, 2] }), o('y', { acts: [2, 1, 0] }), o('z', { acts: [1, 2, 3] })] })).body.error, 'BAD_REQUEST')
    assert.equal((await add({ kind: 'lineup', acts, outcomes: [o('x', { acts: [0, 1, 2] }), o('y', { acts: [2, 3, 4] }), o('z', { acts: [1, 2, 3] })] })).status, 200)
    assert.equal((await add({ early: true, kind: 'hook', outcomes: ['x', 'y', 'z'].map(n => o(n, { media: code })) })).status, 200)
    const s = await wall.until(y => y.markets.length === 7), [duel, , shut] = s.markets.slice(4)
    assert.deepEqual([duel.outcomes.length, duel.outcomes[2].name.en, duel.outcomes[2].media], [3, 'Neither', undefined])
    const f = await join()
    assert.equal((await call(f, shut.outcomes[0].id, 50)).body.error, 'LOCKED')
    assert.deepEqual([shut.outcomes[0].media!.id, f.unlocked], ['', {}])                  // nor can anybody listen before the door opens
  })

  await t.test('the fan view carries no secrets and no bulk data', async () => {
    const f = await join()
    const phone = live('fan'), s = await phone.until(() => true)
    const big = JSON.stringify(await wall.until(x => x.tree.some(y => y.c === f.code)))
    assert.ok(!big.includes(f.id))
    assert.equal(s.tree.length + s.ticker.length, 0)
    phone.close()
  })

  await t.test('host can add a market; simulated fans stay flagged', async () => {
    await admin('reset')
    await wall.until(x => x.markets.length === 4)
    const o = (n: string) => ({ name: { en: n }, note: { en: 'note' } })
    const r = await admin('market', { vertical: 'music', question: { en: 'Test?' }, context: { en: 'c' }, criterion: { en: 'k' }, outcomes: [o('x'), o('y'), o('z')] })
    assert.equal(r.status, 200)
    for (let i = 0; i < 15; i++) assert.equal((await admin('sim')).status, 200)
    const s = await wall.until(x => x.markets.length === 5 && x.kpi.sim === 15)
    const sim = new Set(s.tree.filter(x => x.s).map(x => x.c))
    assert.ok(s.tree.every(x => !x.s || !x.p || sim.has(x.p)))
    assert.equal(s.kpi.fans, 15)
  })

  await t.test('the 30-second story: 101 brings 204, 204 brings 309, 101 tops both boards', async () => {
    await admin('reset', { liquidity: 1200 })
    const fresh = await wall.until(x => x.kpi.fans === 0), song = fresh.markets[0], hit = song.outcomes[1].id
    const s101 = await join()
    const r = (await call(s101, hit, 150)).body as Me
    assert.equal(Math.round(r.calls[0].p * 100), 33)
    const moved = await wall.until(x => x.kpi.calls === 1)
    assert.equal(Math.round(moved.markets[0].outcomes[1].p * 100), 41)

    const echo = (s: Snapshot, f: Me) => s.spreaders.find(x => x.code === f.code)?.score ?? 0
    const s204 = await join(s101.code)
    await call(s204, hit, 150)
    const one = await wall.until(x => x.kpi.calls === 2)
    assert.equal(echo(one, s101), 1)

    const s309 = await join(s204.code)
    await call(s309, hit, 50)
    const before = await wall.until(x => x.kpi.calls === 3)
    await post('intent', { market: song.id, on: true }, as(s309))
    const after = await wall.until(x => x.kpi.wants === 1)
    assert.ok(Math.abs(echo(after, s204) - echo(before, s204) - 1.25) < 0.011)
    assert.ok(Math.abs(echo(after, s101) - echo(before, s101) - 0.75) < 0.011)
    assert.deepEqual(after.tree.map(x => x.p), [null, s101.code, s204.code])

    await admin('resolve', { market: song.id, winner: hit })
    const end = await wall.until(x => x.ears.length > 0)
    assert.equal(end.ears[0].code, s101.code)
    assert.equal(end.ears[0].brier, 0)
    assert.equal(end.spreaders[0].code, s101.code)
  })

  await t.test('Brier follows how the points were split', async () => {
    await admin('reset', { liquidity: 1200 })
    const film = (await wall.until(x => x.kpi.fans === 0)).markets[1], f = await join()
    await call(f, film.outcomes[0].id, 150)
    await call(f, film.outcomes[1].id, 50)
    await admin('resolve', { market: film.id, winner: film.outcomes[0].id })
    assert.ok(Math.abs((await me(f)).ear!.brier - (0.25 ** 2 + 0.25 ** 2)) < 1e-9)
  })

  await t.test('reset starts a new round and old fans are told', async () => {
    const f = await join()
    const t0 = Date.now()
    assert.equal((await admin('reset')).status, 200)
    assert.ok(Date.now() - t0 < 2000)
    assert.equal((await fetch(`${BASE}/api/${A}/me`, { headers: as(f) })).status, 404)
    await wall.until(x => x.kpi.fans === 0 && x.round > s0.round)
  })
  wall.close()
})
