// Records every piece of the film in one language from a local copy of the app that knows only invented material (REAL_ROOMS = false in the copy).
// node tools/record.mjs ro|en [--dpr 1] [--only why,task] [--base http://localhost:5240]   ->  public/rec/<lang>/<clip>/0000.png… and meta.json
// A clip holds only what moves: the film lets it stand still for as long as a sentence needs (`still` in src/film.ts). The rooms are set back first, with their simulated fans.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? undefined : process.argv[i + 1] }, lang = process.argv[2]
if (lang !== 'ro' && lang !== 'en') throw new Error('which language? node tools/record.mjs ro|en')
if (arg('base')) process.env.BASE = arg('base')
const { open, BASE, PIN, inside } = await import('./cam.mjs')
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(BASE)) throw new Error('only a local copy is recorded, never the live site')
const { answer, snapshot } = await import('./answer.ts')
const { QUESTION, TYPE, typing } = await import('../src/film.ts')
const app = createRequire(new URL('../../package.json', import.meta.url)), dpr = +(arg('dpr') ?? 0), only = arg('only')?.split(','), wants = (...n) => !only || n.some(x => only.includes(x))
const OUT = new URL(`../public/rec/${lang}/`, import.meta.url).pathname, t0 = Date.now()

// ------------------------------------------------------------- helpers
/** Boxes of the named parts, in the recording's own pixels. 'a | b' is the first that exists, 'a + b' all together, '~a' only its text. */
const measure = (p, parts, clip) => p.evaluate(([parts, clip]) => {
  const one = q => {
    const text = q.startsWith('~'), el = [...document.querySelectorAll(q.slice(+text))].find(e => e.getClientRects().length); if (!el) return null
    if (!text) return el.getBoundingClientRect()
    const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect()
  }
  return Object.fromEntries(Object.entries(parts).map(([name, q]) => {
    const all = q.split(' + ').map(x => x.split(' | ').map(one).find(Boolean)); if (all.some(r => !r)) throw new Error(`part ${name}: nothing is ${q}`)
    // Whole pixels, inwards: half a pixel at an edge shows what lies behind.
    const x = Math.ceil(Math.min(...all.map(r => r.left))), y = Math.ceil(Math.min(...all.map(r => r.top)))
    return [name, { x: x - clip.x, y: y - clip.y, width: Math.floor(Math.max(...all.map(r => r.right))) - x, height: Math.floor(Math.max(...all.map(r => r.bottom))) - y }]
  }))
}, [parts, clip])
/** Films a clip and leaves the boxes of its parts in meta.json: the film's camera aims at names, not at numbers. first: measured before the clip runs, as it looks different at the end. */
async function clip(p, name, frames, { box, act, fps, parts = {}, first = {} }) {
  const b = typeof box === 'string' ? (await measure(p, { box }, { x: 0, y: 0 })).box : box, before = await measure(p, first, b)
  await p.film(`${lang}/${name}`, frames, { box: b, act, fps })
  const meta = JSON.parse(readFileSync(`${OUT}${name}/meta.json`)); writeFileSync(`${OUT}${name}/meta.json`, JSON.stringify({ ...meta, parts: { ...before, ...await measure(p, parts, b) } }))
}
const tick = (p, ms, step = 1000 / 60) => p.evaluate(async ([ms, step]) => { __freeze(); for (let i = 0; i < ms; i += step) await __tick(step) }, [ms, step])
/** Lets the stopped page run on until something is there. The answers of the room still take real time. */
const until = async (p, what, most = 60_000, arg, step = 1000 / 60) => { for (let t = 0; t < most; t += step) { if (await p.evaluate(what, arg)) return; await tick(p, step, step) } throw new Error('never: ' + what) }
const check = (what, is) => { if (!is) throw new Error(`the story needs: ${what}`); console.log('ok', what) }
// A page is cut to, not dissolved into: the film has its own ways in.
const CUT = '::view-transition-old(*){display:none!important}::view-transition-new(*),::view-transition-group(*){animation:none!important}'
const BARE = `.sky{visibility:hidden!important}textarea{caret-animation:manual!important}${CUT}`
/** The film says one thing about a scene, so the stage shows its question and its picture: no bar, no strip, no sentence, no company's logo. */
const ONE = '.st-top,.st-strip,.st-bar,.st-pick,.s-foot,.bs-says{visibility:hidden!important}'

// ------------------------------------------------------------- the company: the stage, as large as the film
const ALL = { x: 0, y: 0, width: 1920, height: 1080 }
const desk = async (path, { css = '', ...size } = {}) => {
  const x = await open({ dpr: dpr || 1.25, lang, css: BARE + ONE + css, ...size })
  await x.p.goto(`${BASE}${path}`); await x.p.waitForSelector('.st-title h1'); await x.p.wait(1500); await x.p.look(); await x.p.wait(1200)
  return x
}
const rooms = {}, snap = room => (rooms[room] ??= snapshot(room, BASE.replace('http', 'ws')))
const song = async () => { const s = await snap('stage'); return s.markets.find(m => m.kind === 'hook') }
const page = async (view = '') => `/stage/admin/t/${(await song()).id}${view && '/' + view}`
/** By place, never by word: the app's texts change. What the film hides can still be pressed this way. */
const press = (p, sel, i = 0) => p.evaluate(([sel, i]) => [...document.querySelectorAll(sel)].at(i).click(), [sel, i])
/** Turns to a scene with the clock stopped, so the film sees it come in. */
const turn = async (p, i, there) => { await p.evaluate(() => __freeze()); await press(p, '.st-tabs button', i); await until(p, there, 3000) }
/** The decision about the song: the first thing after the PIN. */
const decide = async p => { const m = await song(), name = m.outcomes[m.pulse.verdict.o].name[lang]; for (let i = 0; i < 6; i++) { if ((await p.locator('.s-about .s-name .display').first().innerText()).toLowerCase() === name.toLowerCase()) return; await p.keyboard.press('ArrowDown'); await p.wait(1500) } throw new Error(`no decision about ${name}`) }
/** The film is watched on phones too: what a column is about is set larger. */
const HEADS = '.s-head span{font-size:34px!important}'
const HOST = {
  /** The big screen with the code of the moment, as large as it goes. */
  async door() {
    const { b, p } = await open({ w: 1920, h: 1080, dpr: dpr || 1.25, lang, css: CUT, ground: true })
    // Whoever scans the code in the film must land somewhere: it leads to the product. Every code draws its own scene around it; the one with people holding phones is wanted (show.tsx, NAMES[seed % 5]).
    const { createElement } = app('react'), face = app('react-dom/server').renderToStaticMarkup(createElement(app('qrcode.react').QRCodeSVG, { value: 'https://dauspoiler.pages.dev', size: 352, marginSize: 3, bgColor: '#efede6', fgColor: '#0a0a0b' }))
    const code = Array.from({ length: 99 }, (_, i) => `FILM${i}`).find(c => [...c].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7) % 5 === 4)
    await p.route('**/api/stage/code', r => r.fulfill({ json: { code, left: 60_000 } }))
    await p.goto(`${BASE}/stage/admin/screen`); await p.wait(3500); await p.look(); await p.keyboard.press('q'); await p.waitForSelector('.codeshow .qr-face svg')
    await p.evaluate(face => { document.querySelector('.codeshow .qr-face svg').outerHTML = face; dispatchEvent(new Event('resize')) }, face); await p.wait(2500)
    check('people around the code', await p.evaluate(() => document.querySelector('.codeshow .field').dataset.show === 'crowd'))
    await clip(p, 'door', 242, { box: ALL, parts: { code: '.codeshow .qr-face' } })
    await b.close()
  },
  /** The seconds fans tapped, one row a song. The strongest is played. */
  async why() {
    const { b, p } = await desk(await page(), { dpr: dpr || 1.75 })
    await turn(p, 1, () => !!document.querySelector('.sc-why .s-heat')); const row = '.sc-why .s-row:nth-child(2)'
    await clip(p, 'why', 160, { box: ALL, parts: { peak: `${row} .s-heat i.on`, row }, act: { 70: () => press(p, `${row} .s-tap`) } })
    await b.close()
  },
  async who() {
    const { b, p } = await desk(await page(), { css: HEADS })
    await turn(p, 2, () => !!document.querySelector('.sc-who .s-val'))
    await clip(p, 'who', 60, { box: ALL, parts: { g1: '.s-head span:nth-child(1)', g2: '.s-head span:nth-child(2)' } })
    await b.close()
  },
  /** First all votes, then beside them those that count: the app's own table, its second half brought in row by row. */
  async counted() {
    const r = (await song()).pulse; check(`somebody is left out (${r.trusted} of ${r.n} count)`, r.trusted < r.n)
    const { b, p } = await desk(await page('who'), { css: HEADS }); await press(p, '.s-foot .pick button', -1); await p.wait(1500)
    await p.evaluate(() => {
      const of = k => [document.querySelector(`.s-head span:nth-child(${k})`), ...[...document.querySelectorAll('.s-rows .s-row')].map(x => [...x.querySelectorAll('.s-val')][k - 1])], [every, good] = [of(1), of(2)]
      every.slice(1).forEach(x => x.classList.remove('is-dim')); good.forEach(x => { x.style.clipPath = 'inset(0 100% 0 0)' })
      window.__dim = () => every.slice(1).forEach(x => x.classList.add('is-dim')); window.__good = f => good.forEach((x, i) => { x.style.clipPath = `inset(-10% ${100 - 5 * Math.round(20 * Math.min(1, Math.max(0, (f - i * 10) / 12)))}% -10% 0)` })
    })
    await clip(p, 'counted', 70, { box: ALL, parts: { every: '.s-head span:nth-child(1)', good: '.s-head span:nth-child(2)' }, act: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i, () => p.evaluate(i => { if (i === 4) __dim(); __good(i - 8) }, i)])) })
    await b.close()
  },
  /** Eight acts, as high as fans want them. The three that go best together light up one after the other. */
  async stairs() {
    const m = (await snap('stage')).markets.find(m => m.kind === 'lineup'), { b, p } = await desk(`/stage/admin/t/${m.id}/why`)
    check('three acts are lit', await p.evaluate(() => { const li = [...document.querySelectorAll('.s-acts li.in')]; window.__step = n => li.forEach((x, i) => x.classList.toggle('in', i < n)); __step(0); return li.length }) === 3); await p.wait(700)
    await clip(p, 'stairs', 90, { box: ALL, parts: { s1: '.s-acts li' }, act: { 0: () => p.evaluate(() => __step(1)), 30: () => p.evaluate(() => __step(2)), 60: () => p.evaluate(() => __step(3)) } })
    await b.close()
  },
  async verdict() {
    const m = await song(); check(`a verdict (${m.pulse.verdict.v})`, m.pulse.verdict.v === 'invest')
    const { b, p } = await desk('/stage/admin', { dpr: dpr || 1.5 }); await decide(p)
    await p.evaluate(() => { __freeze(); const s = document.querySelector('.s-todo'); s.removeAttribute('data-in'); s.style.visibility = 'hidden'; window.__say = () => { s.style.visibility = ''; s.setAttribute('data-in', '') } })
    await clip(p, 'verdict', 60, { box: ALL, parts: { todo: '.s-todo' }, act: { 1: () => p.evaluate(() => __say()) } })
    await b.close()
  },
  /** The orb opens, the question is typed and sent. */
  async ask() {
    const { b, p } = await helper(), q = QUESTION[lang], at = typing(q), act = Object.fromEntries([...q].map((c, i) => [ASK + at[i] + 1, () => p.keyboard.type(c)])); act[ASK + TYPE.send - TYPE.from] = () => p.keyboard.press('Enter')
    const orb = (await measure(p, { orb: '.ai-orb' }, ALL)).orb
    act[1] = () => press(p, '.ai-orb'); act[ASK - 4] = () => p.locator('.ai-line textarea').focus()
    const parts = {}; act[ASK - 1] = async () => Object.assign(parts, await measure(p, { box: '.ai-dock', bar: '.ai-line' }, ALL))
    await clip(p, 'ask', ASK + TYPE.send - TYPE.from + 16, { box: ALL, act }); const f = `${OUT}ask/meta.json`, meta = JSON.parse(readFileSync(f)); writeFileSync(f, JSON.stringify({ ...meta, parts: { orb, ...parts } }))
    await b.close()
  },
  async answer() {
    const { b, p } = await helper()
    await press(p, '.ai-orb'); await p.wait(900); await p.locator('.ai-line textarea').click(); await p.keyboard.type(QUESTION[lang]); await p.keyboard.press('Enter'); await p.wait(7000)
    await less(p, '.ask-foot,.ask-votes,.ask-more,.ask-next,.ask-side'); await p.wait(300)
    const { all } = await measure(p, { all: '.ask-q + .ask-lead + .ask-figs' }, { x: 0, y: 0 })
    await clip(p, 'answer', 2, { box: { x: all.x - 16, y: all.y - 8, width: all.width + 32, height: all.height + 28 }, parts: { chart: '.ask-figs' } })
    await b.close()
  },
  /** A finished draft of the next test, written by the app's rules. Confirmed, the room really gets the test. */
  async task() {
    const { b, p } = await helper(720)
    await press(p, '.ai-orb'); await p.wait(900); await press(p, '.ai-row', 2); await p.waitForSelector('.ai-work .ai-go'); await p.wait(1500)
    await p.locator('.ai-field.is-base select').selectOption((await song()).id); await p.wait(2500)
    const go = p.locator('.ai-foot .ai-go')
    await clip(p, 'task', 70, { box: '.ai-dock', first: { ok: '.ai-foot .ai-go' }, act: { 0: () => hold(p, go), 8: () => p.mouse.up() } })
    check('the card ends on "Done."', await p.locator('.ai-done').isVisible())
    await b.close()
  },
  // The companies' own scenes, with invented material and without their names.
  ...Object.fromEntries([['b-label', 'global', '.px-stamp'], ['b-fest', 'nibiru'], ['b-film', 'vidra'], ['b-agency', 'wbt']].map(([name, room, off]) => [name, async () => {
    const { b, p } = await desk(`/${room}/admin/board`)
    if (off) await less(p, off)
    await clip(p, name, 2, { box: ALL }); await b.close()
  }])),
}
/** The film says one thing about a panel, so what the panel says besides is left out. */
const less = (p, q) => p.addStyleTag({ content: `${q}{display:none!important}` })
/** The frame on which the first letter is typed; before it the orb opens. */
const ASK = 25
/** The stage with the assistant's orb. Its answer comes from the app's own rules, sent as the server would. */
async function helper(h = 1080) {
  const { b, p } = await desk('/stage/admin', { h, dpr: dpr || (h < 1080 ? 2.5 : 2), css: '.ai-orb{visibility:visible!important}' }), s = await snap('stage')
  await decide(p)
  await p.evaluate(body => { const real = fetch; window.fetch = (u, o) => String(u).includes('/admin/ask') ? new Promise(r => setTimeout(() => r(new Response(new ReadableStream({ start: c => { for (const part of [...body.split('\n\n').filter(x => x && !x.includes('"follow"')), 'data: {"follow":[],"from":"room"}']) c.enqueue(new TextEncoder().encode(part + '\n\n')); c.close() } }), { headers: { 'content-type': 'text/event-stream' } })), 420)) : real(u, o) }, answer(s, (await song()).id, lang, QUESTION[lang]))
  return { b, p }
}

// ------------------------------------------------------------- the fan: one visit, one test, from the question to the reward
const PHONE = { x: 0, y: 0, width: 390, height: 844 }
/** Presses and holds, so the app's own pressed state is seen. */
async function hold(p, l) { const r = await l.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down() }
async function fan() {
  const { b, p } = await open({ w: 390, h: 844, dpr: dpr || 2.5, lang, touch: true, ground: true, css: CUT })
  await p.goto(await inside('stage')); await p.waitForSelector('.test .slab-go'); await p.wait(2500); await p.look(); await p.wait(400)
  const go = p.locator('.test .slab-go').first(), born = { real: Date.now(), page: await p.evaluate(() => __now()) }
  // The button is only held here: the next clip begins behind it.
  await p.evaluate(() => { window.__no = e => { e.stopPropagation(); e.preventDefault() }; addEventListener('click', __no, true) })
  await clip(p, 'card', 182, { box: PHONE, parts: { card: '.test', go: '.test .slab-go' }, act: { 150: () => hold(p, go), 160: () => p.mouse.up() } })
  await p.evaluate(() => removeEventListener('click', __no, true)); await go.click()
  // All three are heard once. Then B is played again, for the film, from a few seconds before the tap.
  // In real time: the room keeps the clock itself, and only who really listened earns Pulse.
  await p.waitForSelector('.pl-rows'); for (let t = Date.now(), done = 0, all = false; !all || done < 2000; all = await p.evaluate(() => document.querySelector('.pl-rows')?.classList.contains('is-all'))) { if (done > 90_000) throw new Error('never: all three heard'); await p.wait(60); const late = Date.now() - t - done; await tick(p, late, 60); done += late }
  const on = x => document.querySelector('.player .win-title .block')?.textContent === x && !!document.querySelector('.run-play')
  for (const [i, x] of ['A', 'B'].entries()) { await press(p, '.pl-play', i); await until(p, on, 4000, x); await tick(p, 500, 50) }
  const pic = await p.locator('.pl-pic').boundingBox()
  await clip(p, 'play', 262, { box: PHONE, first: { pic: '.pl-pic', hint: '.pl-hint', rows: '.pl-side' }, act: { 200: () => p.touchscreen.tap(pic.x + pic.width * 0.6, pic.y + pic.height * 0.3), 240: async () => { const says = await p.locator('.pl-hint').innerText(); check(`the app marks the second (${says})`, /\d/.test(says)) } } })
  await tick(p, 3000, 50); const b2 = p.locator('.pl-row').nth(1).locator('.pl-pick')
  await clip(p, 'choose', 60, { box: PHONE, first: { rows: '.pl-hint + .pl-rows', rB: '.pl-row:nth-child(2) .pl-pick' }, act: { 0: () => hold(p, b2), 8: () => p.mouse.up() } })
  await until(p, () => !!document.querySelector('.f-crowd button')); await tick(p, 1200)
  // The stopped page can run ahead of the room's clock, and a fan who heard more than there was time for earns nothing.
  await p.wait(Math.max(0, await p.evaluate(() => __now()) - born.page - (Date.now() - born.real) + 1500))
  const most = p.locator('.f-crowd button').nth(2)
  await clip(p, 'guess', 40, { box: PHONE, first: { asks: '.f-tap', most: '.f-crowd button:nth-child(3)' }, act: { 0: () => hold(p, most), 10: () => p.mouse.up() } })
  // Why, what to change, would you act on it: three taps the film leaves out.
  for (let i = 0; i < 3; i++) { await until(p, i => document.querySelectorAll('.ask-at .is-on').length === i + 1 && !document.querySelector('.ask-all [aria-pressed=true]'), 8000, i).catch(() => {}); await tick(p, 300); await press(p, '.ask-why button, .ask-all button'); await tick(p, 100) }
  await until(p, () => !!document.querySelector('.f-sum'))
  await clip(p, 'slip', 260, { fps: 120, box: PHONE, parts: { lines: '.f-paid', pulse: '.f-sum', ticket: '.receipt-slip' } })
  await tick(p, 2500, 50); await press(p, '.f-wallet'); await until(p, () => !!document.querySelector('.mine .gifts')); await tick(p, 1500)
  await clip(p, 'mine', 45, { box: PHONE, first: { pulse: '.f-sumup', r1: '.mine .gifts li:has(.slab)', get: '.mine .gifts .slab' }, act: { 0: () => hold(p, p.locator('.mine .gifts .slab').first()), 8: async () => { const said = p.waitForResponse(r => r.request().method() === 'POST', { timeout: 5000 }); await p.mouse.up(); await said; await new Promise(r => setTimeout(r, 300)) } } })
  check('the reward is paid', (await p.locator('.mine .gifts .slab').count()) < 2)
  await b.close()
}

if (!arg('keep')) for (const room of ['stage', 'global', 'vidra', 'beachplease', 'nibiru', 'wbt']) {
  const reset = await fetch(`${BASE}/api/${room}/admin/reset`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-pin': PIN }, body: '{"liquidity":1200,"crowd":true}' }).then(r => r.json())
  if (reset.error) throw new Error(`reset ${room}: ${reset.error} (LIMIT: start the server again with a fresh --persist-to folder)`)
}
// What this room gives for Pulse: one thing of the company's own, and the two the app delivers itself.
await fetch(`${BASE}/api/stage/admin/rewards`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-pin': PIN }, body: JSON.stringify({ rewards: [
  { title: { en: 'Meet the band', ro: 'Cunoști trupa' }, cost: 60, level: 0, stock: 20, adult: false }, { id: 'lights', title: { en: 'Your name on the big screen', ro: 'Numele tău pe ecranul mare' }, cost: 100, level: 0, stock: 50 }] }) }).then(async r => { if (!r.ok) throw new Error(`rewards: ${await r.text()}`) })
const failed = [], run = ([name, f]) => f().catch(e => { failed.push(name); console.error(`${name}: ${e.message.split('\n')[0]}`) })
// A few at a time: other people work on this machine. The task puts a new test into the room, so it comes last.
const FILMS = [...Object.entries(HOST).filter(([n]) => n !== 'task' && wants(n)), ...(wants('card', 'play', 'choose', 'guess', 'slip', 'mine') ? [['fan', fan]] : [])]
while (FILMS.length) await Promise.all(FILMS.splice(0, 4).map(run))
if (wants('task')) await run(['task', HOST.task])
console.log(`${lang}: recorded in ${((Date.now() - t0) / 1000).toFixed(0)} s${failed.length ? `, FAILED: ${failed.join(', ')}` : ''}`)
process.exit(failed.length ? 1 : 0)
