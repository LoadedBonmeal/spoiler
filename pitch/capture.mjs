// Takes every picture of the deck, in both languages, from a running copy of the app:
//   BASE=http://localhost:5241 PIN=... node pitch/capture.mjs && node pitch/print.mjs
// Add names or a language to take only those: node pitch/capture.mjs result en-play      (the phones are one walk: any of them takes them all)
// It refills the partner rooms with their opening crowd first, so never point it at a room with real fans.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'
import { chromium } from '../film/node_modules/playwright-core/index.mjs'

const BASE = process.env.BASE ?? 'http://localhost:5241', PIN = process.env.PIN, only = process.argv.slice(2)
if (!PIN) throw new Error('PIN is missing: the PIN of the copy')
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(BASE)) throw new Error('only a local copy: this empties the rooms')
const OUT = new URL('./shots/', import.meta.url).pathname, ROOMS = ['beachplease', 'global', 'nibiru', 'vidra', 'wbt']
mkdirSync(OUT, { recursive: true })
const wait = ms => new Promise(r => setTimeout(r, ms)), keep = f => { try { return JSON.parse(readFileSync(OUT + f, 'utf8')) } catch { return {} } }
const admin = async (room, path, body) => { const r = await fetch(`${BASE}/api/${room}/admin/${path}`, { method: 'POST', headers: { 'x-admin-pin': PIN, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`${room} ${path}: ${r.status} ${await r.text()}`) }
const look = r => new Promise((ok, no) => { const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/${r}/live?view=stage`); ws.onerror = no; ws.onmessage = e => { ok(JSON.parse(e.data)); ws.close() } })

const qr = path => renderToStaticMarkup(createElement(QRCodeSVG, { value: `https://dauspoiler.pages.dev${path}`, marginSize: 3, bgColor: '#efede6', fgColor: '#0a0a0b', style: { display: 'block', width: '100%', height: 'auto' } }))

const rooms = {}
const fresh = async (r, always) => {
  rooms[r] = await look(r)
  const k = rooms[r].kpi
  if (!always && k.sim > 0 && k.fans === k.sim) return                     // still the opening crowd: a room takes only some resets a day
  await admin(r, 'reset', { liquidity: 1200, crowd: true }); rooms[r] = await look(r)
}
for (const r of ROOMS) await fresh(r)
// What the rooms say, so that build.mjs can hold the text of the deck against it.
writeFileSync(`${OUT}rooms.json`, JSON.stringify(Object.fromEntries(ROOMS.map(r => [r, { kpi: rooms[r].kpi, markets: rooms[r].markets.map(m => ({ kind: m.kind, status: m.status, question: m.question, outcomes: m.outcomes.map(o => ({ name: o.name, votes: o.backers })), acts: m.acts?.map(a => a.name), pulse: m.pulse })) }])), null, 1))

/** The question a picture is about, by its English words. */
const Q = { songs: ['global', 'Erika Isac'], samples: ['global', 'two samples'], ad: ['wbt', 'to the end'] }
const market = key => { const [room, words] = Q[key], m = rooms[room].markets.find(m => m.question.en.includes(words)); if (!m) throw new Error(`no question with "${words}" in ${room}`); return m }
const ask = (key, view = '') => `/${Q[key][0]}/admin/t/${market(key).id}${view && `/${view}`}`

// name: [address, window, what to keep (null: all of it), width in pixels of the saved picture, { tap: what to press first, key, wait, marks }]
const PLAIN = '.st-logo, .f-logo { display: none !important } .st-main { scrollbar-width: none }'      // partner rooms appear without their logo
const LAP = [1280, 760], SMALL = [1040, 600], TALL = [800, 900], STAGE = '.st-title, .st-main', BIG = 1700, HALF = 1150
const board = room => Object.fromEntries([['', LAP, null, BIG], ['2', SMALL, STAGE, HALF], ['3', SMALL, STAGE, HALF]].map(([n, win, sel, px], i) => [room + n, [`/${room}/admin/board`, win, sel, px, { tap: `.st-pick button:nth-of-type(${i + 1})` }]]))
const SHOTS = {
  window: [ask('songs'), LAP, null, 1500], chose: [ask('songs'), TALL, null, 1000], verdict: [ask('songs', 'next'), TALL, null, 1000],
  strips: [ask('songs', 'why'), LAP, null, BIG], listened: [ask('songs', 'who'), SMALL, STAGE, HALF, { tap: '.pick button:nth-of-type(3)' }], steps: ['/beachplease/admin/board', SMALL, STAGE, HALF, { tap: '.st-pick button:nth-of-type(2)' }],
  decide: ['/global/admin', LAP, null, BIG], tests: ['/global/admin/tests', SMALL, STAGE, HALF], menu: ['/global/admin/menu', [860, 470], STAGE, HALF],
  result: [ask('songs'), LAP, null, BIG, { marks: { time: '.pick', stamp: '.ss-what', votes: '.ss-votes', line: '.st-strip .px-votes', go: '.st-strip .slab', tabs: '.st-tabs' } }],
  who: [ask('songs', 'who'), LAP, null, BIG], cut: [ask('songs', 'own'), SMALL, STAGE, HALF], next: [ask('songs', 'next'), SMALL, STAGE, HALF],
  screen: ['/global/admin/screen', LAP, null, BIG], night: ['/global/admin/screen', LAP, null, BIG, { key: 'n', wait: 7000 }],
  friends: ['/global/admin/fans/friends', SMALL, STAGE, HALF], daily: ['/global/admin/rewards/daily', SMALL, STAGE, HALF], quality: ['/global/admin/fans', [1040, 650], null, BIG], real: ['/global/admin/real', [620, 742], null, 1100],
  ...Object.assign({}, ...ROOMS.map(board)), wbt3: [ask('ad', 'own'), SMALL, STAGE, HALF],       // the agency's board has two charts: the third picture is its own view of one ad
}
const DOCK = ['tasks', 'draft'], PHONES = ['card', 'play', 'choose', 'others', 'reason', 'receipt', 'mine', 'mark', 'crowd', 'songs']

const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), marks = keep('marks.json')
const want = (lang, n) => !only.length || only.includes(lang) || only.includes(n) || only.includes(`${lang}-${n}`)
const open = async (lang, path, [width, height], px, o) => {
  const c = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: px, ...o })
  await c.addInitScript(([l, pin]) => { localStorage['app:lang'] = l; if (pin) sessionStorage['app:pin'] = pin }, [lang, o ? '' : PIN])
  const p = await c.newPage(); p.setDefaultTimeout(12000)
  await p.goto(BASE + path); await p.waitForSelector('main'); await wait(2500); await p.addStyleTag({ content: PLAIN }); await wait(700)
  return p
}
/** The copy shows its own address: the picture gets the public one, so that a phone held to it opens the room. */
const publish = p => p.evaluate(([code, host]) => {
  document.querySelectorAll('.qr-face svg').forEach(x => { x.outerHTML = code })
  for (const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); w.nextNode();) w.currentNode.data = w.currentNode.data.replace(location.host, host)
}, [qr('/global'), 'dauspoiler.pages.dev'])
const rect = (p, sel) => p.evaluate(s => {
  const a = [...document.querySelectorAll(s)].map(e => { if (!e.matches('p')) return e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }).filter(r => r.width); if (!a.length) return null
  const x = Math.min(...a.map(r => r.left)), y = Math.min(...a.map(r => r.top)); return { x, y, width: Math.max(...a.map(r => r.right)) - x, height: Math.max(...a.map(r => r.bottom)) - y }
}, sel)
const save = async (p, lang, name, clip) => {
  const file = `${OUT}${lang}-${name}`
  await p.screenshot({ path: `${file}.png`, ...(clip ? { clip } : {}) })
  execFileSync('cjpeg', ['-quality', '84', '-sample', '1x1', '-optimize', '-outfile', `${file}.jpg`, `${file}.png`]); rmSync(`${file}.png`)
  console.log(lang, name)
}

const part = (r, of) => r && [(r.x - of.x) / of.width, (r.y - of.y) / of.height, r.width / of.width, r.height / of.height].map(v => +v.toFixed(4))

for (const lang of ['en', 'ro']) {
  const take = async ([name, [path, size, sel, px, { tap, key, wait: ms = 900, marks: points = {} } = {}]]) => {
    const p = await open(lang, path, size, px / size[0])
    if (tap && await p.locator(tap).count()) await p.locator(tap).first().click(); else if (tap) { console.log(`   no ${name}: nothing to press at ${tap}`); await p.context().close(); return }
    if (key) await p.keyboard.press(key)
    if (tap || key) await wait(ms)
    if (path.endsWith('/screen')) await publish(p)
    await p.mouse.move(0, 0)
    if (sel) await p.addStyleTag({ content: '.st-top { visibility: hidden }' })
    const r = sel && await rect(p, sel), clip = r ? { ...r, y: r.y - 20, height: r.height + 20 } : { x: 0, y: 0, width: size[0], height: size[1] }     // a little air over the title
    marks[`${lang}-${name}`] = Object.fromEntries(await Promise.all(Object.entries(points).map(async ([k, s]) => { const r = await rect(p, s); if (!r) console.log(`   no ${k} (${s})`); return [k, part(r, clip)] })))
    await save(p, lang, name, clip); await p.context().close()
  }
  for (const all = Object.entries(SHOTS).filter(([n]) => want(lang, n)); all.length;) await Promise.all(all.splice(0, 4).map(take))     // four windows at a time
  if (DOCK.some(n => want(lang, n))) {
    const p = await open(lang, ask('songs'), LAP, 2.2)
    await p.click('.ai-orb'); await wait(900); await p.click('.ai-more'); await p.mouse.move(0, 0); await wait(1200); await save(p, lang, 'tasks', await rect(p, '.ai-dock'))
    await p.locator('.ai-dock .ai-row').filter({ hasText: lang === 'ro' ? /Revanșă/ : /Rematch/ }).first().click(); await p.waitForSelector('.ai-dock .ai-go'); await wait(1800)
    await save(p, lang, 'draft', await rect(p, '.ai-dock')); await p.context().close()
  }
}
writeFileSync(`${OUT}marks.json`, JSON.stringify(marks, null, 1))

// One real fan walks through one test, with sounds made by our code, so no player of somebody else is in the picture. The walls count this fan, so the phones come last.
for (const lang of ['en', 'ro']) {
  if (!PHONES.some(n => want(lang, n))) continue
  await fresh('global')
  const phone = { isMobile: true, hasTouch: true, permissions: [] }, one = s => p.locator(s).first(), shot = n => save(p, lang, n)
  const p = await open(lang, '/global', [390, 780], 2, phone)
  const songs = market('songs').question[lang], samples = market('samples').question[lang]
  const pick = async q => {
    const is = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-\s]/g, '\\W{1,3}'), 'i')                    // the app keeps words together with special blanks and hyphens
    if (!is.test(await one('.test h1, .test h2').innerText())) { await p.locator('.f-line').filter({ hasText: is }).first().click(); await wait(900) }
    await p.evaluate(() => scrollTo(0, 0)); await wait(600)
  }
  await pick(songs); await shot('songs'); await pick(samples); await shot('card')
  await one('.test .slab-go').click(); await wait(6300); await one('.pl-tap').click(); await wait(500); await shot('play')
  await wait(24000); await shot('choose')
  await one('.pl-pick').click(); await wait(1200); await shot('others')
  await one('.f-crowd button:nth-child(2)').click(); await wait(1500); await shot('reason')
  for (const n of [2, 2, 1]) { await one(`.ask-all button:nth-child(${n})`).click(); await wait(900) }
  await wait(2500); await shot('receipt')
  // The same receipt after the company has closed the test: the mark of honour.
  await admin('global', 'resolve', { market: market('samples').id, winner: market('samples').outcomes[0].id }); await wait(3000); await p.evaluate(() => scrollTo(0, 0)); await wait(500); await shot('mark')
  if (await p.locator('.receipt .slab-go').count()) { await one('.receipt .slab-go').click(); await wait(900); await p.keyboard.press('Escape'); await wait(700) }
  await one('.f-tabs button:nth-child(2)').click(); await wait(1800); await p.evaluate(() => scrollTo(0, 0)); await shot('mine')
  await one('.f-tabs button:nth-child(3)').click(); await wait(1800); await shot('crowd')
  await p.context().close(); await fresh('global', true)
}
await b.close()
for (const f of ['result', 'card']) for (const l of ['en', 'ro']) if (!existsSync(`${OUT}${l}-${f}.jpg`)) console.log(`still missing: ${l}-${f}`)
