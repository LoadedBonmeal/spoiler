import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboutOf, aboutRoom, cut, explain, figures, fixed, backed, engine, follow, langOf, marketOf, noSims, numbers, ofSims, opening, orphan, ownNumbers, pointOf, sentences, sheet, sims, stale, tidy, titles, TOPICS, topicOf, trueLeader, howSure, whoIsReal } from './ask.ts'
import { drawable, FIGURES } from './figures.ts'
import { results, type Vote } from './pulse.ts'
import { template, verdicts, wouldDo } from './brief.ts'
import { kFactor, type Market, type Snapshot } from './game.ts'

const T = (en: string, ro = en) => ({ en, ro })
const market = (id: string, over: Partial<Market> = {}): Market => ({
  id, vertical: 'music', question: T('Which hook breaks out?', 'Ce refren explodează?'), context: T(''), criterion: T('chart'), kind: 'plain', b: 1200, status: 'open', winner: null, opened: 0, firsts: [],
  history: [[0, 0.4, 0.35, 0.25]],
  outcomes: [
    { id: `${id}a`, letter: 'A', name: T('Paper Thunder', 'Tunet de hârtie'), note: T('pop'), p: 0.44, backers: 10, guess: 0.5, guesses: 8 },
    { id: `${id}b`, letter: 'B', name: T('Night Bus'), note: T('trap'), p: 0.31, backers: 25, guess: 0.2, guesses: 9 },
    { id: `${id}c`, letter: 'C', name: T('Salt'), note: T('house'), p: 0.25, backers: 15, guess: null, guesses: 0 },
  ], ...over,
})
const snap = (markets = [market('m1'), market('m2', { vertical: 'film', outcomes: market('m2').outcomes.map((o, i) => ({ ...o, name: T(`Film ${'XYZ'[i]}`) })) })]): Snapshot => ({
  arena: 'x', round: 1, simAllowed: true, kpi: { fans: 62, sim: 60, calls: 50, points: 12400, invited: 20, callers: 40, wants: 9 }, markets, ears: [], ticker: [], tree: [], makers: [], daily: null,
  spreaders: [{ handle: 'VELVET FOX 07', code: 'a', sim: true, direct: 4, reach: 7, score: 9 }],
})

test('topic and language are read from the question', () => {
  for (const [q, topic, lang] of [
    ['Who is winning?', 'forecast', 'en'], ['Cine câștigă?', 'forecast', 'ro'], ['Where should the budget go?', 'money', 'en'], ['Unde bag bugetul?', 'money', 'ro'],
    ['Who brings the most friends?', 'spread', 'en'], ['Cine a stiut primul?', 'first', 'ro'], ['How many fans are real?', 'fans', 'en'], ['What is the sleeper?', 'gap', 'en'], ['Do more people back A or believe in A?', 'gap', 'en'], ['Who is Patient Zero?', 'spread', 'en'],
    ['Tell me a joke', 'other', 'en'], ['Salut, ce faci?', 'other', 'ro'],
  ] as const) { assert.equal(topicOf(q), topic, q); assert.equal(langOf(q, lang === 'ro' ? 'en' : 'ro'), lang, q) }
})

test('general advice and this room are told apart', () => {
  for (const q of ['Pe ce pun banii de promovare?', 'Where should the budget go?', 'Cine conduce?']) assert.ok(aboutRoom(q), q)
  for (const q of ['Cum promovezi un single cu buget mic?', 'How do festivals announce a line-up?', 'Salut!']) assert.ok(!aboutRoom(q), q)
})

test('the question it is about is found by name, number, type, then screen', () => {
  const s = snap()
  assert.equal(marketOf('why is film y ahead', s, null)!.id, 'm2')
  assert.equal(marketOf('tunet de hartie?', s, 'm2')!.id, 'm1')
  assert.equal(marketOf('intrebarea 2', s, null)!.id, 'm2')
  assert.equal(marketOf('best film?', s, null)!.id, 'm2')
  assert.equal(marketOf('who leads', s, 'm2')!.id, 'm2')
  assert.equal(marketOf('who leads', { ...s, markets: [] }, 'm2'), null)
  assert.equal(marketOf('Why?', s, 'm1', ['Who leads question 2?', 'And then?'])!.id, 'm2')
  assert.equal(marketOf('Who is winning right now?', s, 'm1', ['Who leads question 2?'])!.id, 'm1')
  // A name that is nothing but an accent must not stop the search for ever.
  assert.equal(marketOf('hello', snap([market('m1', { outcomes: market('m1').outcomes.map(o => ({ ...o, name: T('\u0301') })) })]), null)!.id, 'm1')
})

test('only numbers from the live data pass', () => {
  const known = new Set(numbers(sheet(snap(), 'en', 'Test')))
  assert.ok(backed('Paper Thunder leads with 44%, 13 points ahead.', known))
  assert.ok(backed('12,400 views.', new Set(['12400'])) && backed('12.400 de vizualizări.', new Set(['12400'])) && backed('All 3 options are open.', known))
  assert.ok(!backed('Paper Thunder leads with 71%.', known))
  assert.deepEqual(numbers('1,000 and 2,3 and 1.2 and 27 200'), ['1000', '2.3', '1.2', '27200'])
})

test('nobody is called the leader who is not', () => {
  const s = snap()
  assert.ok(trueLeader('Paper Thunder leads Night Bus by 13 points.', s) && trueLeader('Conduce Tunet de hârtie.', s) && trueLeader('Nobody leads yet.', s))
  assert.ok(trueLeader('Night Bus is ahead in heads.', s) && trueLeader('Night Bus was picked by 25 fans, but Paper Thunder leads.', s))
  assert.ok(!trueLeader('Paper Thunder has the highest heads share.', s) && trueLeader('Night Bus has the highest heads share.', s) && !trueLeader('Salt was picked by the most people.', s))
  assert.ok(!trueLeader('Night Bus is in first place.', s) && !trueLeader('Night Bus este pe locul întâi.', s) && trueLeader('Paper Thunder is in first place.', s))
  assert.ok(!trueLeader('Night Bus leads.', s) && !trueLeader('For Q1 Night Bus leads, and Film X leads.', s) && !trueLeader('Night Bus conduce acum.', s))
})

test('comparisons, denials and empty questions', () => {
  const s = snap(), none = { ...s, markets: [market('m1', { outcomes: market('m1').outcomes.map(o => ({ ...o, backers: 0 })) })] }
  assert.ok(!trueLeader('Night Bus leads Paper Thunder.', s) && trueLeader('Night Bus leads Salt.', s) && trueLeader('Night Bus is not leading.', s) && trueLeader('Night Bus is behind the leader Paper Thunder.', s))
  assert.ok(!trueLeader('Paper Thunder leads.', none) && /nobody leads/.test(engine(none, 'forecast', none.markets[0], 'en')) && /nobody, no answers yet/.test(sheet(none, 'en', 'x')))
  const data = sheet(s, 'en', 'x')
  assert.ok(ownNumbers('Paper Thunder stands at 44%.', s, data) && !ownNumbers('Paper Thunder stands at 31%.', s, data) && ownNumbers('Paper Thunder has 44%, Night Bus 31%.', s, data))
  assert.ok(!ownNumbers('Paper Thunder has 31% confidence and Night Bus has 44%.', s, data), 'two options cannot swap their shares')
})

test('names with a full stop or a single letter', () => {
  assert.deepEqual(sentences('4 A.M. Taxi leads. Next'), [['4 A.M. Taxi leads. '], 'Next'])
  const s = snap([market('m1', { outcomes: market('m1').outcomes.map((o, i) => (i ? o : { ...o, name: T('A') })) }), market('m2')])
  assert.equal(marketOf('Who leads question 2 right now?', s, null)!.id, 'm2')
  assert.equal(marketOf('who leads', s, 'm2')!.id, 'm2')
})

test('a name with a full stop is never cut: first, middle, last, half arrived, in lower case', () => {
  const names = ['4 a.m. Taxi', 'Who? Me!', 'Nr. 1 acasă', 'Plan B']
  const all = ['4 a.m. Taxi leads with 55%. ', 'Behind it, 4 A.M. TAXI took points from Plan B. ', 'Invest in 4 a.m. Taxi. ', '“Who? Me!” is third. ', 'Conduce Nr. 1 acasă. ', 'Ask again later.']
  assert.deepEqual(sentences(all.join(''), names), [all.slice(0, -1), 'Ask again later.'])
  // However the stream is chopped, the same sentences come out.
  for (const step of [1, 2, 5, 9]) {
    const out: string[] = []; let buffer = ''
    for (let i = 0; i < all.join('').length; i += step) { const [ready, rest] = sentences(buffer + all.join('').slice(i, i + step), names); out.push(...ready); buffer = rest }
    assert.equal([...out, buffer].join(''), all.join(''))
    for (const x of out) assert.ok(all.some(a => a.trim() === x.trim()), `step ${step}: ${x}`)
  }
  // In the room: our own sentences keep the name whole, and the checks of the server let them through.
  const taxi = (id: string) => market(id, { outcomes: market(id).outcomes.map((o, i) => (i ? o : { ...o, name: T('4 a.m. Taxi', 'Taxi la 4 a.m. fix') })) }), s = snap([taxi('m1')]), data = sheet(s, 'en', 'Test'), known = new Set(numbers(data))
  for (const lang of ['en', 'ro'] as const) for (const kind of ['line', 'heads', 'moments', 'trusted'] as const) for (const x of explain({ kind, market: 'm1' }, s, lang)) assert.ok(!/a\.m\.$/.test(x) && !/^(Taxi|fix)/.test(x), x)
  const say = ['4 a.m. Taxi leads with a 44% chance to win. ', 'Night Bus has 31%, behind 4 a.m. Taxi at 44%. ', 'Put it on 4 a.m. Taxi. ']
  assert.deepEqual(sentences(`${say.join('')}x`, titles(s))[0], say)
  for (const x of say) assert.ok(backed(x, known) && trueLeader(x, s) && ownNumbers(x, s, data), x)
})

test('friends each fan brings: one number, under one name, also for a host who says K-factor', () => {
  const s = snap(), none = { ...s.kpi, fans: 0, invited: 0 }
  assert.deepEqual([kFactor({ ...s.kpi, fans: 50, invited: 40 }), kFactor(none)], [0.8, 0])
  for (const q of ['What is our K-factor?', 'Ce înseamnă factorul K?', 'How many friends does each fan bring?', 'Câți prieteni aduce un fan?']) assert.equal(topicOf(q), 'spread', q)
  const at = { ...s, kpi: { ...s.kpi, fans: 50, invited: 40 } }
  assert.match(engine(at, 'spread', at.markets[0], 'en'), /40 fans of 50 came through a friend\. Friends each fan brings: 0\.8\./)
  assert.match(engine(at, 'spread', at.markets[0], 'ro'), /Prieteni aduși de un fan: 0,8\./)
  assert.match(sheet(at, 'en', 'Test'), /Friends each fan brings: 0\.8 /)
})

test('one name in two questions: a claim that is true for one of them stands', () => {
  const s = snap([market('m1'), market('m2', { history: [], outcomes: market('m2').outcomes.map(o => ({ ...o, p: 1 / 3, backers: 0 })) })])
  assert.ok(trueLeader('Paper Thunder leads with a 44% chance to win.', s))
  assert.ok(trueLeader('Conduce Tunet de hârtie.', s))
  assert.ok(!trueLeader('Salt leads.', s))
})

/** A poster test: The Face leads the forecast, The Door leads among the trusted fans by 3 points. */
const poster = () => {
  const s = snap(), m = s.markets[0], trusted = [...Array(15).fill(1), ...Array(14).fill(0), ...Array(12).fill(2)]
  Object.assign(m, { kind: 'poster', question: T('Which poster would you stop for?', 'La ce afiș te-ai opri?') })
  m.outcomes = ['The Face', 'The Door', 'The Chair'].map((n, i) => ({ ...m.outcomes[i], name: T(n), p: [0.69, 0.2, 0.11][i], backers: [30, 16, 14][i], guess: null }))
  m.pulse = results({ kind: 'poster', durs: [0, 0, 0] }, trusted.map((o, i) => ({ o, w: 1, seg: [i % 2, null], flags: [], out: false, take: { ms: 20_000, heard: [0, 0, 0], taps: [[o, 3]], why: [0], change: 1, want: true } })) as Vote[], 0)
  s.kpi = { ...s.kpi, fans: 60, sim: 60 }
  return s
}
/** The whole way of an answer: what the model writes, what leaves the server. No real model. */
const answered = async (written: string, body: object, s = poster()) => {
  const { ask } = await import(new URL('../worker/ask.ts', import.meta.url).href)
  const chunks = written.match(/[\s\S]{1,7}/g)!.map(response => `data: ${JSON.stringify({ response })}\n\n`)
  const log = console.log; console.log = () => {}
  try {
    const raw = await ask({ AI: { run: async () => new Blob(chunks).stream() } }, s, 'vidra', { market: 'm1', lang: 'en', ...body }).text() as string
    const all = raw.split('\n\n').filter(Boolean).map(x => JSON.parse(x.slice(6)))
    return { text: all.map(x => x.text ?? '').join('').trim(), from: all.at(-1).from as string }
  } finally { console.log = log }
}
const BOTH = 'The Face leads with a 69% chance to win, but among the 41 trusted fans The Door edges ahead 37% to 34%, so the fixed rules say REWORK The Door because a 3-point lead is too close to call.'

test('the leader of the forecast and the leader among trusted fans can stand in one sentence', () => {
  const s = poster(), known = new Set(numbers(sheet(s, 'en', 'Test', s.markets[0])))
  assert.deepEqual(s.markets[0].pulse!.headsT.map(x => Math.round(x * 100)), [34, 37, 29])
  assert.ok(backed(BOTH, known) && trueLeader(BOTH, s) && ownNumbers(BOTH, s, sheet(s, 'en', 'Test', s.markets[0])))
  for (const ok of ['Among the trusted fans, The Door leads 37% to 34%.', 'Trusted fans put The Door ahead.', 'Între fanii de încredere conduce The Door, iar la șansa de câștig conduce The Face.', 'The Face leads, while trusted fans prefer The Door.']) assert.ok(trueLeader(ok, s), ok)
  for (const no of [
    BOTH.replace('The Face', '#').replace('The Door', 'The Face').replace('#', 'The Door'),      // the two leaders swapped
    BOTH.replace('The Door edges', 'The Face edges'), 'Among the trusted fans, The Chair leads.', 'The Door leads with a 69% chance to win.', 'The Door has a 3-point lead.', 'Între fanii de încredere conduce The Face.',
  ]) assert.ok(!trueLeader(no, s), no)
  // A difference between two percentages of the data is a number of the data, if both stand beside it.
  const few = new Set(['69', '51'])
  assert.ok(backed('69% against 51%: an 18-point lead.', few) && backed('69% față de 51%, deci 18 puncte avans.', few) && backed('69% față de 51%, adică 18 de puncte.', few))
  assert.ok(!backed('69% against 51%: a 17-point lead.', few) && !backed('An 18-point lead.', few) && !backed('69% against 51%, by 18 fans.', few))
})

test('an answer never starts in the middle when its first sentence is left out', async () => {
  const q = { question: 'Explain the poster result to a producer in two sentences.', told: true }
  assert.ok((await answered(`[room] ${BOTH} Its fans ask for a calmer picture.\n>> `, q)).text.startsWith("The Face leads with 69% in the fans' guess, but"))
  const a = await answered('[room] The Chair leads with 88%. Its fans ask for a calmer picture. Test a calmer version of The Door next.\n>> ', q)
  assert.match(a.text, /^On "Which poster would you stop for\?" The Face leads with 69% in the fans' guess\. .*Test a calmer version of The Door next\.$/)
  assert.ok(!/88|Its fans|AI is not/.test(a.text) && a.from === 'room', a.text)
  const b = await answered('[room] The Chair leads with 88%. That is why you should wait.\n>> ', q)
  assert.ok(/^On "Which poster/.test(b.text) && b.from === 'engine' && !/That is why|AI is not/.test(b.text), b.text)
  // With our own first sentence on the screen already, the orphan goes too.
  const c = await answered('[room] The Chair leads with 88%. Fanii ei cer o imagine mai calmă. Testează o variantă mai calmă.\n>> ', { question: 'Cine conduce?', lang: 'ro', told: true })
  assert.ok(/^Conduce „The Face”/.test(c.text) && !/Fanii ei/.test(c.text) && /Testează o variantă mai calmă\.$/.test(c.text), c.text)
  for (const x of ['Its fans ask.', 'They want more.', 'That is why.', 'Fanii ei cer.', 'De aceea merită.', 'Publicul său crește.', 'Și fanii cer.']) assert.ok(orphan(x), x)
  for (const x of ['Fans ask for more.', 'The Door leads.', 'Fanii lui The Door cer.', 'Italy calls.', 'This room has 60 fans.', 'Itsy wins.', 'Area 5 wins.', 'Eliza conduce.']) assert.ok(!orphan(x), x)
})

test('simulated fans are named where somebody asks for them, never added elsewhere: the screen says it under every answer', async () => {
  const said = '[room] The Face leads by 49 points. The guess is what this crowd expects, and all 60 fans here are simulated. Show The Face first.\n>> '
  const times = (t: string) => t.match(/simula(ted|ți)/g)?.length ?? 0
  const plainly = (await answered(said, { question: 'Who leads?' })).text
  assert.ok(times(plainly) === 0 && /what this crowd expects\. Show/.test(plainly), plainly)
  for (const [question, lang] of [['Are these fans real?', 'en'], ['How many of these fans are real?', 'en'], ['Are the votes real or fake?', 'en'], ['Sunt reali fanii ăștia?', 'ro'], ['Câți dintre fani sunt reali?', 'ro']]) for (const x of [said, '[room] Show The Face first.\n>> ', '']) {
    const { text } = await answered(x || ' ', { question, lang })
    assert.ok(times(text) === 1 && /^(60 fans are in the room, all of them simulated\.|Sunt 60 de fani în cameră, toți simulați\.)/.test(text), text)
  }
  const s = snap(), who = (fans: number, sim: number, lang: 'en' | 'ro') => whoIsReal({ ...s, kpi: { ...s.kpi, fans, sim } }, lang)
  assert.deepEqual([who(64, 60, 'en'), who(61, 60, 'en'), who(64, 60, 'ro'), who(81, 60, 'ro'), who(61, 60, 'ro'), who(12, 0, 'ro'), who(1, 0, 'ro')], ['64 fans are in the room: 60 simulated, 4 real people.', '61 fans are in the room: 60 simulated, 1 real person.',
    'Sunt 64 de fani în cameră: 60 simulați, 4 oameni reali.', 'Sunt 81 de fani în cameră: 60 simulați, 21 de oameni reali.', 'Sunt 61 de fani în cameră: 60 simulați, 1 om real.', 'Sunt 12 fani în cameră, toți oameni reali.', 'E 1 fan în cameră: 0 simulați, 1 om real.'])
  assert.equal(times((await answered('[game] Points are free and buy nothing at all.\n>> ', { question: 'What is a hook?' })).text), 0)
  assert.equal(noSims('All 60 fans here are simulated.'), '')
  assert.ok(!ofSims('VELVET FOX 07 (a simulated fan) brought 4 fans.') && ofSims(sims(poster(), 'en')) && ofSims(sims(poster(), 'ro')) && ofSims(sims(snap(), 'ro')))
})

test('a stream is cut into whole sentences, and decimals stay whole', () => {
  assert.deepEqual(sentences('K is 1.2 now. Next on'), [['K is 1.2 now. '], 'Next on'])
  assert.deepEqual(sentences('- one\n- two\n- thr'), [['- one\n', '- two\n'], '- thr'])
  assert.deepEqual(sentences('Wait.'), [[], 'Wait.'])
  assert.equal(sentences('A! B? C').flat().join(''), 'A! B? C')
})

test('the engine can answer every topic on its own, in both languages, also in an empty room', () => {
  const empty = snap([]), full = snap()
  for (const lang of ['en', 'ro'] as const) for (const topic of ['forecast', 'gap', 'first', 'spread', 'fans', 'money', 'compare', 'other'] as const) {
    for (const s of [empty, full]) {
      const text = engine(s, topic, s.markets[0] ?? null, lang)
      assert.ok(text.length > 30 && !/undefined|NaN|null/.test(text), `${topic} ${lang}: ${text}`)
    }
    const known = new Set(numbers(sheet(full, lang, 'Test')))
    assert.ok(backed(engine(full, topic, full.markets[0], lang), known), `${topic} ${lang}`)
    const next = follow(full, topic, full.markets[0], lang, ['Who knew first?'])
    assert.ok(next.length === 3 && !next.includes('Who knew first?') && next.every(q => q.length < 80 && !/undefined|null/.test(q)))
  }
})

/** 30 fans who listened and 6 jokers on a hook test: A 18, B 8, C 4; the jokers all take C. */
const tested = () => {
  const s = snap(), m = s.markets[0], votes: Vote[] = [...Array(36)].map((_, i) => {
    const joker = i >= 30, o = joker ? 2 : i < 18 ? 0 : i < 26 ? 1 : 2
    return { o, w: joker ? 0 : 1, seg: [i % 2, null], flags: joker ? ['SPEED'] : [], out: false, take: { ms: joker ? 500 : 20_000, heard: joker ? [0, 0, 0] : [6000, 6000, 6000], taps: joker ? [] : [[o, 4000]], why: [0], change: 1, want: true } }
  })
  Object.assign(m, { kind: 'hook', history: [[1_765_533_600_000, 0.4, 0.3, 0.3], [1_765_533_610_000, 0.35, 0.4, 0.25]] })
  m.outcomes.forEach(o => { o.media = { src: 'file', id: 'x', dur: 6000 } })
  m.pulse = results({ kind: 'hook', durs: [6000, 6000, 6000] }, votes, 0)
  return s
}

/** The same room after the first question was closed: one fan had known. */
const closed = () => {
  const s = tested(), m = s.markets[0], at = { handle: 'MISTY OWL 12', sim: true }
  Object.assign(m, { status: 'resolved', winner: 'm1b', firsts: [{ ...at, p: 0.22 }] })
  s.ears = [{ ...at, code: 'e', n: 1, hits: 1, score: 19.5, brier: 0.4, best: { name: T('Night Bus'), letter: 'B', p: 0.22 } }]
  s.tree = [{ c: 'e', h: at.handle, s: true, o: 'B', p: null }]
  return s
}

test('an answer carries the chart that fits, and never one with nothing in it', () => {
  const s = tested(), [a, b] = s.markets, kinds = (q: string, m = a) => figures(s, topicOf(q), m, q).map(f => f.kind).join()
  for (const [q, want] of [['Who is winning?', 'line,trusted'], ['Should we invest or drop it?', 'heads,trusted'], ['How many jokers were left out?', 'trusted'], ['Which second grabs people?', 'moments'], ['Which age group likes it most?', 'groups'], ['Who brought the most friends?', 'tree'], ['Compare question 1 and question 2', 'pair']]) assert.equal(kinds(q), want, q)
  assert.equal(kinds('Which second grabs people?', b), 'heads')      // no test behind it
  assert.deepEqual(figures(snap([]), 'forecast', null, 'Who leads?'), [])
})

test('markers are cut out, checked and never shown', () => {
  const s = tested()
  assert.deepEqual(cut('[[moments q1]]\nIt grabs at 4.', s, 'm2'), { text: 'It grabs at 4.', figures: [{ kind: 'moments', market: 'm1' }] })
  assert.deepEqual(cut('[[reach q1]] [[nonsense]] [[line q9]] Text.', s, 'm1'), { text: 'Text.', figures: [] })
  assert.deepEqual(cut('[[pair q1 q2]]', s, 'm1').figures, [{ kind: 'pair', market: 'm1', other: 'm2' }])
})

test('a touched point and a whole chart are explained with numbers of the room', () => {
  const s = tested()
  for (const lang of ['en', 'ro'] as const) {
    for (const a of [{ kind: 'line', market: 'm1', i: 1 }, { kind: 'heads', market: 'm1', o: 1 }, { kind: 'trusted', market: 'm1', o: 2 }, { kind: 'moments', market: 'm1', o: 0, i: 21 }, { kind: 'groups', market: 'm1', arg: 'age', g: 1 }]) {
      const t = pointOf(aboutOf(a, s)!, s, lang)
      assert.ok(t && t.length > 40 && !/undefined|NaN|null/.test(t), `${a.kind}: ${t}`)
    }
    for (const kind of ['line', 'heads', 'trusted', 'moments', 'groups', 'tree', 'zero', 'pair'] as const) {
      const t = explain({ kind, market: ['tree', 'zero'].includes(kind) ? null : 'm1', ...(kind === 'pair' && { other: 'm2' }) }, s, lang)
      assert.ok(t.length === 3 && t.every(x => x.length > 15 && !/undefined|NaN|null/.test(x)), `${kind}: ${t}`)
    }
    for (const topic of ['verdict', 'quality', 'segment', 'moment'] as const) assert.ok(backed(engine(s, topic, s.markets[0], lang), new Set(numbers(sheet(s, lang, 'x')))), topic)
  }
  assert.match(pointOf({ kind: 'line', market: 'm1', i: 1 }, s, 'en')!, /Night Bus.*30% to 40%.*changed the leader/)
  assert.equal(aboutOf({ kind: 'reach', market: 'm1', i: 0 }, s), null)
  assert.equal(aboutOf({ kind: 'line', market: 'nope' }, s), null)
})

test('a model cannot give another verdict', () => {
  // "Drop" is also a part of a song: only with a name behind it is it a verdict.
  assert.deepEqual([verdicts('Cei mai mulți au cerut un drop mai mare.'), verdicts('Fans ask for a bigger drop now.'), verdicts('Drop Salt.'), verdicts('Better drop them.')], [[], [], ['drop'], ['drop']])
  assert.deepEqual([verdicts('Invest in Salt.'), verdicts('Refă piesa.'), verdicts('Renunță la ea.'), verdicts('The bass drops late.')], [['invest'], ['rework'], ['drop'], []])
})

test("the fans' guess has one name, whatever a model calls it", () => {
  for (const [was, now] of [
    ['Mara leads with 69% crowd confidence.', "Mara leads with 69% in the fans' guess."], ['Mara has a 69% chance to win.', "Mara has 69% in the fans' guess."], ['Mara has a 69% chance of winning, Ana 20%.', "Mara has 69% in the fans' guess, Ana 20%."],
    ['Its chance to win is 69%.', "The fans' guess is 69%."], ['Mara has the highest chance to win.', "Mara has the top place in the fans' guess."], ['Give Mara a chance, rain has a 30% chance of coming.', 'Give Mara a chance, rain has a 30% chance of coming.'],
  ]) assert.equal(tidy(was, 'en'), now)
  for (const [was, now] of [
    ['Conduce Mara, cu 69% din încrederea publicului. Fanii de încredere sunt 41.', 'Conduce Mara, cu 69% la „Ce cred fanii”. Fanii de încredere sunt 41.'], ['Conduce Mara, cu o șansă de 69% să câștige.', 'Conduce Mara, cu 69% la „Ce cred fanii”.'],
    ['Mara are 69% șanse de câștig.', 'Mara are 69% la „Ce cred fanii”.'], ['Mara are 69% șanse, Ana 20%.', 'Mara are 69% la „Ce cred fanii”, Ana 20%.'], ['Mara are o șansă de câștig de 69%.', 'Mara are 69% la „Ce cred fanii”.'],
    ['Șansa să câștige e de 69%.', '„Ce cred fanii” e de 69%.'], ['Mara are cea mai mare șansă să câștige.', 'Mara are primul loc la „Ce cred fanii”.'], ["Mara are 69% la fans' guess.", 'Mara are 69% la „Ce cred fanii”.'],
  ]) assert.equal(tidy(was, 'ro'), now)
})

test('the words of a bet and points put on an option are left out, a distance in points is not', async () => {
  for (const x of ['Keep placing points on The Face.', 'Ask fans to place more points.', 'One fan put 300 points on The Door.', 'Fans placed 12,400 points.', 'The points put on The Door moved it.', 'The odds are low.', 'It is not a bet.', 'Go all in on The Face.', 'A good chance to win.', 'Pune mai multe puncte pe The Face.', 'Un fan a pus 300 de puncte pe The Door.', 'Fanii au pus în joc mult.', 'Are șanse mari.', 'Șansa lui de a câștiga scade.', 'Nu e pariu, nu e miză.', 'It was expected by only 26% of fans.', 'O cotă bună.', '73% of fans chose Salt while only 54% expected it.', 'Only 32% of the crowd expected it.', '54% dintre fani se așteptau la asta.']) assert.ok(stale(x), x)
  for (const x of ['The Face is 18 points ahead.', 'That puts it 19 points above The Door.', 'It holds first place by 18 points.', 'Give it another chance.', 'They are all in the same age group.', 'The Face are 18 puncte avans.', 'Asta îl pune cu 19 puncte peste The Door.', 'Dă-i o șansă.', 'Fanii îi dau 69%.', 'Pune The Face pe primul loc.', '73% of fans chose it, more than the 26% expected by them.', 'Au ales așa 73% dintre fani, iar ei se așteptau doar la 26%.', 'Cotidian și mizerie.']) assert.ok(!stale(x), x)
  assert.ok(stale('Is it all in?') && !stale('Is it All In?', ['All In', 'A']))
  const { text } = await answered('[room] Fans chose The Face. Keep placing points on it. Show it to more fans.\n>> Who should place points on The Face?|', { question: 'Explain the poster result.' })
  assert.equal(text, 'Fans chose The Face. Show it to more fans.')
})

test("the leader of the fans' guess is checked under its new name too", () => {
  const s = poster()
  for (const x of ["The Face leads the fans' guess.", 'Conduce The Face, cu 69% la „Ce cred fanii”.', 'Fanii cred cel mai mult în The Face.', 'Fans expect The Face to win.', "Among trusted fans The Door leads, but the fans' guess has The Face in first place.", "The Face is at 50% of fans, The Door is ahead of its fans' guess.", 'Most fans chose The Face.', 'Most fans chose The Door, but The Face leads the fans\' guess.']) assert.ok(trueLeader(x, s), x)
  for (const x of ["The Door leads the fans' guess.", 'Conduce The Door, cu 20% la „Ce cred fanii”.', 'La „Ce cred fanii” conduce The Door.', 'Conduce The Door: fanii îi dau 20%.', 'Fanii cred cel mai mult în The Door.', 'Fans expect The Door to win.', 'Most fans chose The Chair.', 'Cei mai mulți fani au ales The Chair.']) assert.ok(!trueLeader(x, s), x)
})

test('no text of ours speaks of points, chances or bets any more', () => {
  for (const s of [snap(), poster(), tested(), closed()]) for (const lang of ['en', 'ro'] as const) {
    const m = s.markets[0], all = [sheet(s, lang, 'x', m), ...TOPICS.flatMap(t => [engine(s, t, m, lang), opening(s, t, m, lang), ...follow(s, t, m, lang, [])]), ...template(s, m.id, lang), template({ ...s, markets: [{ ...m, pulse: null }] }, m.id, lang).join(' ')]
    for (const kind of FIGURES) { const f = { kind, market: ['tree', 'zero', 'ears', 'makers', 'plan'].includes(kind) ? null : 'm1', ...(kind === 'pair' && { other: 'm2' }) }; if (drawable(f, s)) all.push(...explain(f, s, lang)) }
    for (const a of [{ kind: 'line', i: 0 }, { kind: 'line', i: 1 }, { kind: 'heads', o: 0 }, { kind: 'heads', o: 1 }, { kind: 'ears', fan: 'e' }] as const) all.push(pointOf({ market: 'm1', ...a }, s, lang) ?? '')
    for (const x of all) assert.ok(!stale(x) && !/(?<!Some |close to )\bcall(s|ed)?\b|undefined|NaN/.test(x), x)
  }
  for (const q of ['Is this gambling?', 'E un pariu?', 'What data do you collect?', 'Ce date strângeți?', "What does “fans' guess” mean?", 'What is the fans’ guess?', 'Ce înseamnă „Ce cred fanii”?', 'Ce e „Ce cred fanii”?']) for (const lang of ['en', 'ro'] as const) assert.ok(fixed(q, lang) && !stale(fixed(q, lang)!), q)
  for (const q of ["What is the fans' guess for The Face?", 'Ce cred fanii despre The Face?']) assert.equal(fixed(q, 'en'), null, q)
})

test('the Golden Ear and how sure we are: our own sentence opens the answer', async () => {
  const s = closed(), data = sheet(s, 'en', 'x', s.markets[0])
  assert.match(opening(s, 'first', s.markets[0], 'en', 'Who is the Golden Ear?'), /^The Golden Ear is MISTY OWL 12 \(a simulated fan\): they chose Night Bus, the real winner, while the fans' guess was only 22%\.$/)
  assert.match(opening(s, 'first', s.markets[0], 'ro', 'Cine e Urechea de aur?'), /^Urechea de aur e MISTY OWL 12 .*când fanii îi dădeau doar 22%\.$/)
  assert.ok(ownNumbers("They chose Night Bus while the fans' guess was only 22%.", s, data) && !ownNumbers("They chose Salt while the fans' guess was only 22%.", s, data))
  const p = poster(), sheetP = sheet(p, 'en', 'x', p.markets[0])
  assert.ok(ownNumbers("The Face was chosen by 50% of fans and has 69% in the fans' guess.", p, sheetP) && !ownNumbers("The Face has only 50% in the fans' guess.", p, sheetP) && !ownNumbers('The Face: fanii îi dau doar 50%.', p, sheetP) && !ownNumbers('„Câți au ales” (69%) și „Ce cred fanii” (50%) la The Face.', p, sheetP) && !ownNumbers('Vezi dacă trece de 70% la „Ce cred fanii”.', p, sheetP), 'the guess is never another number of the same option')
  const split = (q: string, lang: 'en' | 'ro') => opening(p, topicOf(q), marketOf(q, p, 'm1'), lang, q)
  assert.equal(split('Where do fans disagree?', 'en'), 'Fans are most divided on "Which hook breaks out?": 50% chose Film Y and 30% chose Film Z.')
  assert.match(split('Unde nu sunt fanii de acord?', 'ro'), /^Cel mai împărțiți sunt fanii la întrebarea .* 50% au ales „Film Y”, iar 30% au ales „Film Z”\.$/)
  assert.match(split('Where do fans disagree on question 1?', 'en'), /^On "/)
  for (const q of ['Who is winning, and how sure is the crowd?', 'Cine conduce și cât de sigur e publicul?']) assert.equal(topicOf(q), 'forecast', q)
  for (const q of ['How sure are we?', 'Cât de siguri suntem?']) assert.equal(topicOf(q), 'verdict', q)
  assert.ok(howSure('Cât de siguri suntem?') && !howSure('Ce facem?'))
  assert.equal(opening(poster(), 'verdict', poster().markets[0], 'en', 'How sure are we?'), 'The Door leads by 3 points. The margin is 16: too close to call.')
})

test('what a fan would do next fits what the fan was shown', () => {
  const would = (vertical: Market['vertical'], kind: Market['kind'], lang: 'en' | 'ro' = 'en') => wouldDo(market('m', { vertical, kind }), lang)
  assert.deepEqual([would('music', 'hook'), would('music', 'duel'), would('music', 'plain'), would('music', 'poster', 'ro'), would('festival', 'plain'), would('festival', 'teaser', 'ro')],
    ['would play it again', 'would play it again', 'would listen to the song', 'ar asculta piesa', 'would come for it', 'ar veni pentru asta'])
})

test('questions about gambling and data get our own words, others do not', () => {
  for (const q of ['Is this gambling?', 'E legal? Pare pariu', 'What personal data do you collect?', 'Ce date strângeți?']) assert.ok(fixed(q, 'en'), q)
  for (const q of ['Who is winning?', 'Is X better than Y?', 'Cine conduce?', 'Show me the better one']) assert.equal(fixed(q, 'en'), null, q)
})

test('all open questions can be summed up in one answer', () => {
  const s = snap()
  for (const q of ['Sum up all the questions.', 'Fă-mi un rezumat al tuturor întrebărilor.', 'Which question needs the most work?', 'Ce teste sunt gata?']) assert.equal(topicOf(q), 'plan', q)
  assert.deepEqual(figures(s, 'plan', s.markets[0], 'x'), [{ kind: 'plan', market: null }])
  for (const lang of ['en', 'ro'] as const) {
    assert.match(engine(s, 'plan', s.markets[0], lang), lang === 'ro' ? /^Încă nu e nimic.* „Tunet de hârtie” și „Film X”\.$/ : /^Nothing is ready.* Paper Thunder and Film X\.$/)
    assert.ok(explain({ kind: 'plan', market: null }, s, lang).every(x => x.length > 15 && !/undefined|null/.test(x)))
  }
})
