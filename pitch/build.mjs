// Writes index.html: the presentation in both languages, one file with the fonts and pictures inside. node pitch/build.mjs
// The pictures and the numbers come from shots/ (capture.mjs), the tasks, levels, light and turning name from the app's own
// code, so the deck cannot say something else than the app does. print.mjs makes the two PDFs and looks for mistakes.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'
import { count, pct } from '../shared/game.ts'
import { LEVELS, PAY } from '../shared/pulse.ts'
import { cardsOf } from '../shared/tasks.ts'

const here = p => new URL(p, import.meta.url), read = p => readFileSync(here(p), 'utf8')
const data = (p, type) => `data:${type};base64,${readFileSync(here(p)).toString('base64')}`
const cut = (s, r) => { const m = s.match(r); assert.ok(m, `not found in the app any more: ${r}`); return m[1] }
const SITE = 'https://dauspoiler.pages.dev', CODE = 'https://github.com/LoadedBonmeal/spoiler', FILM = `${CODE}/releases/latest`

// ------------------------------------------------------------- numbers
const R = JSON.parse(read('./shots/rooms.json')), MARKS = JSON.parse(read('./shots/marks.json'))
const ask = (room, words) => { const m = R[room].markets.find(m => m.question.en.includes(words)); assert.ok(m, `${room} has no question with "${words}"`); return m }
const songs = ask('global', 'Erika Isac'), night = ask('beachplease', 'main stage'), S = songs.pulse, top = S.headsT.indexOf(Math.max(...S.headsT)), song = songs.outcomes[top].name
const REACH = pct(night.pulse.reach.best.reach), SIM = R.global.kpi.sim
// What the sentences claim. If the demo crowd ever changes, the build stops here and the text has to be read again.
for (const [name, r] of Object.entries(R)) { assert.equal(r.kpi.fans, r.kpi.sim, name); assert.equal(r.kpi.sim, SIM, name); assert.ok(r.markets.length >= 8, name) }
assert.equal(S.verdict.v, 'invest'); assert.ok(S.trusted < S.n); assert.ok(night.pulse.reach.best.reach > Math.max(...night.pulse.reach.sets.map(s => s.reach)))

// ------------------------------------------------------------- pieces
const BOX = { w: 1120, h: 700 }, SIDE = { w: 608, h: 291 }
/** Width and height of a JPEG: the first frame header says it. */
const size = b => { for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; throw new Error('no size') }
const ICONS = Object.fromEntries([...cut(read('../src/admin/ai.tsx'), /const ICONS: Record<string, string> = \{([\s\S]*?)\n\}/).matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]))
Object.assign(ICONS, {
  phone: '..########../..#......#../..#.####.#../..#.####.#../..#.####.#../..#.####.#../..#.####.#../..#.####.#../..#......#../..#..##..#../..#......#../..########..',
  window: '############/#.#.#......#/############/#..........#/#.####.###.#/#.####.###.#/#.####.###.#/#..........#/#.########.#/#.########.#/#..........#/############',
  door: '..########../..#......#../..#......#../..#......#../..#......#../..#....#.#../..#....#.#../..#......#../..#......#../..#......#../..#......#../############',
})
const icon = (name, color = 'currentColor') => { const rows = ICONS[name].split('/'); return `<svg class="ico" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="${color}" d="${rows.flatMap((r, y) => [...r.matchAll(/#+/g)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('')}"/></svg>` }
const qr = renderToStaticMarkup(createElement(QRCodeSVG, { value: SITE, size: 400, marginSize: 3, bgColor: '#efede6', fgColor: '#0a0a0b', title: 'dauspoiler.pages.dev' }))
const link = (path = '', cls = '') => `<a class="${cls}" href="${SITE}${path}">${path || 'dauspoiler.pages.dev'}</a>`
const code = `<a href="${CODE}">${CODE.slice(8)}</a>`
const SECTIONS = { pitch: 0, fan: 1, company: 2, panel: 3, hood: 4 }
const missing = new Set(), long = []

const deck = l => {
  const t = (en, ro) => (l === 'en' ? en : ro), n = x => (l === 'ro' ? String(x).replace('.', ',') : String(x))
  /** A picture as large as its box allows, never larger than it was taken for. Without the picture: a stand-in with its name. */
  const pic = (name, alt, w = BOX.w, h = BOX.h, cls = '') => {
    const f = `./shots/${l}-${name}.jpg`
    if (!existsSync(here(f))) { missing.add(`${l}-${name}`); return `<div class="shot none ${cls}" style="width:${w}px;height:${h}px">${name}</div>` }
    const [x, y] = size(readFileSync(here(f))), k = Math.min(w / x, h / y)
    return `<img class="shot ${cls}" style="width:${Math.round(x * k)}px;height:${Math.round(y * k)}px" src="${data(f, 'image/jpeg')}" alt="${alt}" data-marks='${JSON.stringify(MARKS[`${l}-${name}`] ?? {})}' draggable="false">`
  }
  /** One feature: its name and what it does. With a number: the same number stands on the picture. */
  const f = (name, text, no) => `<li>${no ? `<i class="no">${no}</i>` : ''}<b>${name}</b><p>${text}</p></li>`
  /** Numbers on a picture, at the places capture.mjs has measured. Each [place, side]: t over its left end, l left of it, r right of it. */
  const pins = (name, picture, places) => `<div class="pins">${picture}${places.map(([to, side], i) => { const m = MARKS[`${l}-${name}`]?.[to]; if (!m) { missing.add(`mark ${l}-${name} ${to}`); return '' } return `<i class="no is-${side}" style="left:${100 * (m[0] + (side === 'r' ? m[2] : 0))}%;top:${100 * (m[1] + (side === 't' ? 0 : m[3] / 2))}%">${i + 1}</i>` }).join('')}</div>`
  const NOTE = t('Demo room, simulated crowd.', 'Cameră demo, public simulat.')
  const pages = [], page = (kind, title, body, { sum, note = NOTE, cls = '', sky = '', light = 0.17, most = kind === 'pitch' ? 40 : 70 } = {}) => {
    const i = pages.length + 1, says = `${body.replace(/ alt="[^"]*"/g, '')} ${sum ?? ''}`.replace(/<!--off-->[\s\S]*?<!--on-->|<i class="no[^>]*>\d<\/i>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length
    if (says > most) long.push(`${l} page ${i}: ${says} words, at most ${most}`)
    pages.push(`<section class="page ${kind} ${cls}" data-sky="${sky}" data-light="${light}" data-words="${says}" aria-label="${i}">
${title}
<div class="body">${body}</div>
${sum ? `<p class="sum"><span>${sum}</span></p>` : ''}
<footer><p>${note}</p><i class="at">${Object.values(SECTIONS).map(s => `<i${s === SECTIONS[kind] ? ' class="on"' : ''}></i>`).join('')}</i><b>${i}</b></footer>
</section>`)
  }
  const h = (text, last = '') => `<h2>${text}${last ? ` <em>${last}</em>` : ''}</h2>`
  const duo = (picture, list) => `<div class="duo">${picture}<ul class="list">${list.join('')}</ul></div>`
  const fig = (picture, text) => `<figure>${picture}<figcaption>${text}</figcaption></figure>`
  /** One large screen and two small ones. Each: [picture, its name, what it does]. */
  const three = ([a, b, c]) => { const x = ([name, title, text], box) => fig(pic(name, title, box.w, box.h), `<b>${title}.</b> ${text}`); return `<div class="one-two">${x(a, BOX)}<div>${x(b, SIDE)}${x(c, SIDE)}</div></div>` }

  // ------------------------------------------------------------- the pitch
  page('pitch', `<h1 class="sr">SPOILER</h1><canvas class="spin" aria-hidden="true"></canvas>`, `
<p class="lead">${t('Fans test what is not out yet.<br>The company knows before it spends.', 'Fanii testează ce nu a ieșit încă.<br>Compania află înainte să cheltuiască.')}</p>
<p class="for">${t('For labels, festivals, film studios and talent agencies. In the browser, no account.', 'Pentru case de discuri, festivaluri, studiouri de film și agenții de talente. În browser, fără cont.')}</p>
<div class="show">${pic('window', t('The result of one test, in the panel of the company', 'Rezultatul unui test, în panoul companiei'), 910, 540)}${pic('songs', t('The same test on a fan’s phone', 'Același test, pe telefonul unui fan'), 300, 540)}
<div class="scan">${qr}${link('', 'big')}<a href="${FILM}">${t('Watch the film, 93 s', 'Vezi filmul, 93 s')}</a></div></div>`, { cls: 'cover', light: 0.3 })

  page('pitch', h(t('You find out too late', 'Afli prea târziu')), `<div class="late"><b>88%</b><span>${Array.from({ length: 100 }, (_, i) => `<i${i < 88 ? '' : ' class="lit"'}></i>`).join('')}</span></div>
<p class="lead">${t('of tracks on streaming got 1,000 plays or fewer in 2025.<br>Every day, 106,000 new ones arrive.', 'dintre piesele de pe streaming au strâns cel mult 1.000 de ascultări în 2025.<br>Zilnic apar alte 106.000.')}</p>`, {
    sum: t('You learn it after the money is gone. Ask the fans before: the phone is in their pocket.', 'Afli după ce s-au dus banii. Întreabă fanii înainte: au telefonul în buzunar.'), cls: 'late-page', light: 0.3,
    note: `<a href="https://www.hypebot.com/luminate-reports-music-streaming-saturation-2025-2026/">${t('Source: Luminate 2025, via Hypebot', 'Sursa: Luminate 2025, citat de Hypebot')}</a>` })

  page('pitch', h(t('Ask the fans before', 'Întreabă fanii înainte')), `<div class="three">
${fig(pic('songs', t('The test on a fan’s phone', 'Testul, pe telefonul unui fan'), 400, 630), `<i>1</i>${t('A fan scans, listens, taps the second that grabs them, chooses. No account.', 'Fanul scanează, ascultă, atinge secunda care îl prinde, alege. Fără cont.')}`)}
<!--off-->${arrow()}<!--on-->
${fig(pic('chose', t('The result of the test', 'Rezultatul testului'), 560, 630), `<i>2</i>${t('The company sees the result live, from the first answer.', 'Compania vede rezultatul pe loc, de la primul răspuns.')}`)}
<!--off-->${arrow()}<!--on-->
${fig(pic('verdict', t('The verdict: invest', 'Verdictul: investește'), 560, 630), `<i>3</i>${t('A fixed rule says what to do: invest, rework or drop.', 'O regulă fixă spune ce faci: investești, refaci sau renunți.')}`)}</div>`)

  const bite = n(S.peak[top])
  page('pitch', h(t('More than a poll', 'Mai mult decât un sondaj')), three([
    ['strips', t('The second that grabs', 'Secunda care prinde'), t(`${song.en}: second ${bite}. Cut there.`, `${song.ro}: secunda ${bite}. De acolo tai.`)],
    ['listened', t('Who counts', 'Cine contează'), t(`${S.trusted} of ${S.n} fans really listened.`, `${S.trusted} din ${S.n} au ascultat cu adevărat.`)],
    ['steps', t('Whom to book', 'Pe cine aduci'), t(`Three acts reach ${REACH}% of fans.`, `Trei artiști ajung la ${REACH}% dintre fani.`)],
  ]), { sum: t('A poll counts every click. It gives none of these.', 'Un sondaj numără orice clic. Nu-ți dă nimic din astea.') })

  page('pitch', h(t('It works today. Try it in one minute.', 'Merge azi. Încearcă într-un minut.')), `<div class="duo try"><div>${qr}<ol>
<li>${t(`Open ${link()} on your phone.`, `Deschide ${link()} pe telefon.`)}</li>
<li>${t(`Pick a room, for example ${link('/global')}, and play one test.`, `Alege o cameră, de exemplu ${link('/global')}, și fă un test.`)}</li>
<li>${t(`Watch its big screen, no PIN:<br>${link('/global/admin/screen')}`, `Vezi ecranul ei mare, fără PIN:<br>${link('/global/admin/screen')}`)}</li></ol></div>${pic('screen', t('The big screen of a room', 'Ecranul mare al unei camere'), 1120, 700)}</div>`, {
    sum: t('Then give us something unreleased: we test it with your fans.', 'Apoi dă-ne ceva nelansat: îl testăm cu fanii tăi.') })

  // ------------------------------------------------------------- the fan
  const step = (i, name, title, text) => fig(pic(name, title, 270, 540), `<b><i>${i}</i>${title}</b>${text}`)
  page('fan', h(t('The fan: one test, six steps', 'Fanul: un test, șase pași')), `<div class="six">
${step(1, 'card', t('Open', 'Intri'), t('The code on the big screen. No account, no app.', 'Codul de pe ecranul mare. Fără cont, fără aplicație.'))}
${step(2, 'play', t('Play', 'Asculți'), t('Listen or watch. Tap the second that grabs you.', 'Sau te uiți. Atingi secunda care te prinde.'))}
${step(3, 'choose', t('Choose', 'Alegi'), t('Your favourite, with one tap.', 'Varianta ta, dintr-o atingere.'))}
${step(4, 'others', t('Guess', 'Ghicești'), t('Will the other fans choose it too? Nothing to lose.', 'Vor alege la fel și ceilalți? N-ai nimic de pierdut.'))}
${step(5, 'reason', t('Say why', 'Spui de ce'), t('Three quick taps.', 'Trei atingeri rapide.'))}
${step(6, 'receipt', t('Ticket', 'Biletul'), t('What you chose and the Pulse you earned.', 'Ce ai ales și cât Puls ai câștigat.'))}</div>`, {
    sum: t('A game of one minute. Every tap tells the company something.', 'Un joc de un minut. Fiecare atingere îi spune ceva companiei.'), cls: 'paper' })

  page('fan', h(t('Points for attention, not for luck', 'Puncte din atenție, nu din ghicit')), `<div class="duo"><div class="trio">${pic('mark', t('A ticket with a mark of honour', 'Un bilet cu o insignă'), 350, 700)}${pic('mine', t('The page of one fan', 'Pagina unui fan'), 350, 700)}${pic('crowd', t('What the other fans chose', 'Ce au ales ceilalți fani'), 350, 700)}</div><div><ul class="pay">
${[[PAY.vote, t('a test, played to the end', 'un test dus până la capăt')], [PAY.feedback, t('you say why', 'spui de ce')], [PAY.daily, t('today’s challenge', 'provocarea zilei')], [PAY.invite, t('a friend you bring plays', 'joacă un prieten adus de tine')]].map(([v, what]) => `<li><b>${v}</b><span>${what}</span></li>`).join('')}</ul><ul class="list">
${f(t('Being right', 'Dacă ai dreptate'), t('Earns a badge, “You knew first”. Never points.', 'Primești o insignă, „Ai știut primul”. Niciodată puncte.'))}
${f(t('Four levels', 'Patru niveluri'), `${LEVELS.map(x => x[l]).join(', ')}.`)}
${f(t('Rewards', 'Recompense'), t('Set by the company, taken with Pulse. No cash value.', 'Le pune compania, le iei cu Puls. Nu se schimbă în bani.'))}</ul></div></div>`, {
    sum: t('The points are called Pulse. Nothing to buy, nothing to lose.', 'Punctele se numesc Puls. Nu cumperi nimic, nu pierzi nimic.'), cls: 'paper' })

  // ------------------------------------------------------------- the company
  page('company', h(t('Sign in and see what to decide', 'Intri și vezi ce ai de decis')), three([
    ['decide', t('Decide', 'Decizii'), t('The surest test first: what to do, in one sentence, with its votes. Announce it or open the proof.', 'Întâi testul cel mai sigur: ce faci, într-o propoziție, cu voturile lui. Îl anunți sau vezi dovada.')],
    ['tests', t('Tests', 'Teste'), t('Songs, clips, posters, line-ups, questions. Make one from a link or a file.', 'Piese, clipuri, afișe, line-up-uri, întrebări. Dintr-un link sau un fișier.')],
    ['menu', t('Menu', 'Meniul'), t('Fans, rewards, room code, big screen, report, and clearing the simulated fans.', 'Fani, recompense, codul camerei, ecranul mare, raport, ștergerea fanilor simulați.')],
  ]), { sum: t('The panel opens on the decision, not on a dashboard.', 'Panoul se deschide direct pe decizie.') })

  page('company', h(t('One question, one screen, one decision', 'O întrebare, un ecran, o decizie')), `<div class="duo roomy">${pins('result', pic('result', t('The result of one question', 'Rezultatul unei întrebări')), [['time', 't'], ['stamp', 't'], ['votes', 't'], ['line', 't'], ['go', 'l'], ['tabs', 'r']])}<ul class="list">
${f(t('Now or over time', 'Acum sau în timp'), t('And what fans guess the others chose.', 'Și ce cred fanii că aleg ceilalți.'), 1)}
${f(t('Verdict', 'Verdictul'), t('Invest, rework, drop or too early.', 'Investește, refă, renunță, prea devreme.'), 2)}
${f(t('Votes', 'Voturile'), t('How many chose each option.', 'Câți au ales fiecare variantă.'), 3)}
${f(t('Who voted', 'Cine a votat'), t('Simulated fans are counted apart.', 'Fanii simulați se numără separat.'), 4)}
${f(t('Close and announce', 'Închide și anunță'), t('Every phone shows who won.', 'Toate telefoanele află cine a câștigat.'), 5)}
${f(t('Four more views', 'Încă patru vederi'), t('Why, who, your trade, what next.', 'De ce, cine, meseria ta, ce urmează.'), 6)}</ul></div>`, {
    sum: t('An answer you can defend in any meeting.', 'Un răspuns pe care îl poți apăra în orice ședință.') })

  page('company', h(t('Who likes it, what to cut, what next', 'Cui îi place, ce tai, ce urmează')), three([
    ['who', t('Who', 'Cine'), t('Each age and each kind of fan, side by side, and only the votes that count.', 'Fiecare vârstă și fiecare fel de fan, alături, și doar voturile care contează.')],
    ['cut', t('The cut', 'Fragmentul'), t('Five, seven or ten seconds around the moment that grabs, ready to play.', 'Cinci, șapte sau zece secunde în jurul momentului care prinde.')],
    ['next', t('Next', 'Ce urmează'), t('What fans would change and whom to show it to first. Then your own video.', 'Ce ar schimba fanii și cui îi arăți întâi. Apoi testezi clipul tău.')],
  ]), { sum: t('Then print the report: every verdict with its proof.', 'Apoi scoți raportul: fiecare verdict, cu dovada lui.') })

  page('company', h(t('The big screen, the fans, the rewards', 'Ecranul mare, fanii, recompensele')), three([
    ['night', t('Big screen', 'Ecranul mare'), t('Join code, live votes, the winner, the whole night in 20 seconds. It can run by itself.', 'Codul, voturile live, câștigătorul, toată seara în 20 de secunde. Poate merge și singur.')],
    ['friends', t('Fans', 'Fanii'), t('Who listens best, who knew first, who brought whom, whose answers count.', 'Cine ascultă cel mai bine, cine a știut primul, cine pe cine a adus.')],
    ['daily', t('Rewards', 'Recompensele'), t('Price in Pulse, stock, codes to hand over, today’s challenge.', 'Preț în Puls, stoc, coduri de predat, provocarea zilei.')],
  ]), { sum: t('From the first scan in the hall to the report on Monday.', 'De la prima scanare din sală la raportul de luni.') })

  // ------------------------------------------------------------- one page for each company: its own three charts
  const OPEN = t('Demo room on public material, simulated crowd. Nobody approved or booked anything.', 'Cameră demo cu material public, public simulat. Nimeni n-a aprobat și n-a semnat nimic.')
  const panel = (room, title, last, charts, sum) => page('panel', h(title, last), three(charts.map(([name, text], i) => [room + (i ? i + 1 : ''), name, text])), { sum, note: OPEN, sky: ACCENT[room] })

  panel('global', t('For a label: the', 'Pentru o casă de discuri:'), t('release', 'lansarea'), [
    [t('Order', 'Ordine'), t('Songs by how many would play them again, each with its hook and verdict.', 'Piesele, după câți le-ar mai asculta, fiecare cu hook și verdict.')],
    [t('Channels', 'Canale'), t('Which song suits playlists and which one suits live shows.', 'Ce piesă merge la playlisturi și ce piesă merge la concerte.')],
    [t('Around it', 'Pe lângă'), t('The guest, the cover and the place to hear it first.', 'Invitatul, coperta și locul unde se aude întâi.')],
  ], t('Which song gets the budget, which seconds get cut.', 'Ce piesă primește bugetul și ce secunde intră în clipul scurt.'))

  panel('beachplease', t('For a festival: the', 'Pentru un festival:'), t('line-up', 'line-up-ul'), [
    [t('The night', 'Seara'), t('Tap three names and see how many fans find someone they want.', 'Atingi trei nume și vezi câți fani găsesc pe cineva dorit.')],
    [t('Each name', 'Fiecare nume'), t('How many new fans each act brings on top of the others.', 'Câți fani noi aduce fiecare artist, peste ceilalți.')],
    [t('The ticket', 'Biletul'), t('The surprise, the trailer, the pass or the hour: what makes them come.', 'Surpriza, trailerul, biletul de gașcă sau ora: ce îi face să vină.')],
  ], t('Who brings new people, before anyone signs.', 'Cine aduce oameni noi, înainte să semneze cineva.'))

  panel('nibiru', t('For a summer festival: the', 'Pentru un festival de vară:'), t('evening', 'seara'), [
    [t('The evening', 'Seara'), t('Who opens, who builds up, who closes. Your three plans next to the fans’ own.', 'Cine deschide, cine crește seara, cine încheie. Cele trei planuri ale tale, lângă al fanilor.')],
    [t('One or all', 'Unul sau toți'), t('Announce one big name or the whole list.', 'Anunți un nume mare sau toată lista.')],
    [t('Ages', 'Vârste'), t('What each age wants, next to what everyone wants.', 'Ce vrea fiecare vârstă, lângă ce vor toți.')],
  ], t('The food, the stage, the hour: asked before they are built.', 'Mâncarea, scena, ora: întrebate înainte să le construiești.'))

  panel('vidra', t('For a film studio: the', 'Pentru un studio de film:'), t('film', 'filmul'), [
    [t('Scenes', 'Scene'), t('Each scene as a film strip, with the second the room reacts.', 'Fiecare scenă ca o peliculă, cu secunda la care reacționează sala.')],
    [t('Posters', 'Afișe'), t('Which one stops them and where they look first.', 'Care îi oprește și unde se uită întâi.')],
    [t('Tickets', 'Bilete'), t('Who would watch the film, by age and by how they follow.', 'Cine s-ar uita la film, pe vârste și pe feluri de fani.')],
  ], t('A test screening in every fan’s pocket.', 'O vizionare de test în buzunarul fiecărui fan.'))

  panel('wbt', t('For a talent agency: the', 'Pentru o agenție de talente:'), t('campaign', 'campania'), [
    [t('Media plan', 'Plan media'), t('Ads by how many want to know more: for everyone, one age or one kind of fan.', 'Reclamele, după câți vor să afle mai mult: toți, o vârstă sau un fel de fan.')],
    [t('Ad against ad', 'Față în față'), t('First reaction, how much they watched, who would act on it.', 'Prima reacție, cât s-au uitat, câți ar face pasul următor.')],
    [t('Six seconds', 'Șase secunde'), t('What stays of an ad when you cut it short.', 'Ce rămâne din reclamă când o scurtezi.')],
  ], t('Which ad earns the media budget, and whom to show it to first.', 'Ce reclamă merită bugetul de media și cui i-o arăți întâi.'))

  // ------------------------------------------------------------- under the hood
  const cards = cardsOf(''), jobs = ['free', 'rematch', 'best', 'seconds', 'night', 'close', 'daily', 'reward', 'report'], IC = { free: 'pen', rematch: 'versus', best: 'trophy', seconds: 'scissors', night: 'stage', close: 'flag', daily: 'sun', reward: 'gift', report: 'report' }
  page('hood', h(t('The assistant prepares. You confirm.', 'Asistentul pregătește. Tu confirmi.')), `<div class="duo dock"><div class="trio">${pic('tasks', t('The tasks of the assistant', 'Sarcinile asistentului'), 350, 742)}${arrow()}${pic('draft', t('A draft, ready to edit', 'O ciornă, gata de modificat'), 350, 742)}</div><div><ul class="jobs">
${jobs.map(id => { const c = cards.find(c => c.id === id); assert.ok(c, `no task ${id}`); return `<li>${icon(IC[id])}<b>${c.title[l]}</b></li>` }).join('')}</ul>
<p>${t(`Nine in every room, ${TASKS} in all, from release order to media brief.`, `Nouă peste tot, ${TASKS} în total, de la ordinea lansărilor la brieful de media.`)}</p>
<p>${t('Or ask in your own words. Sentences with wrong numbers are left out.', 'Sau întrebi orice, cum vrei. Propozițiile cu cifre greșite rămân afară.')}</p></div></div>`, {
    sum: t('Nothing changes until you press Confirm.', 'Nimic nu se schimbă până nu apeși Confirmă.') })

  page('hood', h(t('Honest votes, no personal data', 'Voturi cinstite, fără date personale')), `<div class="duo">${pic('quality', t('Which answers count: fans with their quality score', 'Ce răspunsuri contează: fanii, cu scorul lor'))}<ul class="list">
${f(t('Quality score, 0 to 100', 'Scor de calitate'), t('Falls if you rush, skip or repeat yourself.', 'Din 100. Scade dacă te grăbești sau sari.'))}
${f(t('Who counts', 'Cine contează'), t('From 60 in full, from 40 half, below not at all.', 'De la 60 întreg, de la 40 jumătate, sub 40 deloc.'))}
${f(t('Fixed rule', 'Regulă fixă'), t('No verdict before 20 fans who count.', 'Niciun verdict sub 20 de fani care contează.'))}
${f(t('The door', 'Intrarea'), t('A bot check. In a hall, a new code every 15 seconds.', 'Verificare anti-bot. În sală, un cod nou la 15 secunde.'))}
${f(t('Privacy', 'Datele tale'), t('No name, e-mail or phone. Groups under ten stay hidden.', 'Fără nume, e-mail sau telefon. Grupele sub zece nu se arată.'))}</ul></div>`, {
    sum: t('Simulated fans are always named. Clear them when you like.', 'Fanii simulați apar mereu ca simulați. Îi ștergi când vrei.') })

  const node = (name, color, title, text, cls = '') => `<div class="node ${cls}"><span>${icon(name, color)}</span><b>${title}</b><p>${text}</p></div>`
  page('hood', h(t('How it is built', 'Cum e construit')), `<div class="plan">
${node('phone', '#2cf5a5', t('Fans and company', 'Fani și companie'), t('A web page. No install.', 'O pagină web, nimic de instalat.'), 'n1')}${arrow('a1')}
${node('window', '#ffe23d', t('The app', 'Aplicația'), 'Cloudflare Pages', 'n2')}${arrow('a2')}
${node('door', '#ff5a1f', t('The door', 'Intrarea'), t('Worker: bot check, PIN.', 'Worker: anti-bot și PIN.'), 'n3')}${arrow('a3')}
<div class="node n4"><span class="rooms">${[...Object.values(ACCENT), '#efede6', '#4fb3ff'].map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${t('Seven rooms', 'Șapte camere')}</b><p>${t('Durable Objects: each with its own database, votes live.', 'Durable Objects: fiecare cu baza ei de date, voturi pe loc.')}</p></div>
${arrow('a4')}${node('star', '#2cf5a5', t('The assistant', 'Asistentul'), t('Claude, open models in reserve. It explains, never counts.', 'Claude, cu modele deschise în rezervă. Explică, nu numără.'), 'n5')}
<div class="n6"><b>${t('Made during the event', 'Făcut în timpul evenimentului')}</b><p>${t('The fan game, the panel, five company boards, the assistant, the film and this deck.', 'Jocul fanului, panoul, cinci panouri de companie, asistentul, filmul și prezentarea.')}</p></div>
<div class="n7"><b>${t('Tested', 'Testat')}</b><p>${t('40 choices in the same instant, none lost.', '40 de alegeri în aceeași clipă, niciuna pierdută.')}</p></div></div>`, {
    cls: 'paper', sum: t(`Code: ${code}`, `Codul: ${code}`), note: t('Fonts Jersey 25, Archivo. Film: Remotion. Full list: README.<br>Built with Claude and GPT under the team’s direction.', 'Fonturi Jersey 25, Archivo. Film: Remotion. Lista întreagă: README.<br>Construit cu Claude și GPT, sub coordonarea echipei.') })

  const bloc = (title, text) => `<section><b>${title}</b><p>${text}</p></section>`
  page('hood', h(t('Proposal, next steps, limits', 'Propunerea, pașii următori, limitele')), `<div class="duo offer">${pic('real', t('The simulated fans leave and real people come in', 'Fanii simulați pleacă, intră oameni reali'), 620, 742)}<div>
${bloc(t('A proposal', 'O propunere'), t('The company pays per test, or per room and season, and brings the rewards. The fan never pays.', 'Compania plătește pe test sau pe o cameră pentru un sezon și aduce recompensele. Fanul nu plătește niciodată.'))}
${bloc(t('Next', 'Urmează'), t('A pilot with one unreleased song, trailer or line-up, held against the real numbers. Then team accounts and a legal check.', 'Un pilot cu ceva nelansat, comparat cu cifrele reale. Apoi conturi de echipă și o verificare juridică.'))}
${bloc(t('Limits', 'Limitele'), t(`We do not predict sales. Your fans are not the whole market. Here the crowd is simulated, ${SIM} fans a room.`, `Nu prezicem vânzări. Fanii tăi nu sunt toată piața. Aici publicul e simulat, câte ${SIM} de fani pe cameră.`))}
<div class="end">${qr}<p>${t('Give us something unreleased.', 'Dă-ne ceva nelansat.')}<br>${link('', 'big')}</p></div></div></div>`, { note: `${code} · <a href="${FILM}">${t('the film', 'filmul')}</a>` })
  return pages
}
const ACCENT = Object.fromEntries(['global', 'beachplease', 'nibiru', 'vidra', 'wbt'].map(r => [r, cut(read(`../src/admin/brand/${r}.tsx`), /accent: '(#\w{6})'/)]))
/** Three pixel arrow heads in the colour of "do this". */
function arrow(cls = '') { return `<svg class="arrow ${cls}" viewBox="0 0 9 7" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 3h6v1H0zM5 1h1v5H5zM6 2h1v3H6zM7 3h1v1H7zM4 0h1v7H4z"/></svg>` }

const TASKS = new Set(['', ...Object.keys(R)].flatMap(r => cardsOf(r).map(c => c.id))).size
const decks = { en: deck('en'), ro: deck('ro') }
assert.equal(decks.en.length, 20); assert.equal(decks.ro.length, 20); assert.deepEqual(long, [])

// ------------------------------------------------------------- what may never stand in it
const said = [...decks.en, ...decks.ro].join('\n').replace(/data:[^"]+/g, '').replace(/ data-marks='[^']*'/g, '')
const word = w => new RegExp(`(?<![\\p{L}\\d])(?:${w})(?![\\p{L}\\d])`, 'iu')
for (const bad of ['bets?|betting|wager\\w*|odds|stakes?|all[ -]in|jackpot|chances? to win', 'pari(?:u|ul|uri|ați|ază|az)|miz[ăae]\\p{L}*|cot[ăa]|cote(?:le|lor)?|noroc\\p{L}*|șans\\p{L}*', '[—–]|[şţŞŢ]', '[\\w.]+@[\\w.]+', '2468', 'Global Records|Beach,? Please!?|Nibiru|Vidra|WBT']) {
  const m = said.replace(/ alt="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').match(bad.includes('—') || bad.includes('@') ? new RegExp(bad, 'u') : word(bad)); assert.ok(!m, `"${m?.[0]}" may not stand in the deck`)
}

// ------------------------------------------------------------- the app's own light and turning name
const sky = read('../src/sky.tsx'), kit = read('../src/kit.tsx')
const FRAG = cut(sky, /const FRAG = `([\s\S]*?)`/), VERT = cut(sky, /const VERT = '(.*?)'/), DEEP = cut(kit, /const DEEP = (\d+)/)
const MASK = stripTypeScriptTypes(cut(kit, /const mask = \(\) => name \?\?= (\(async \(\) => \{[\s\S]*?\n\}\)\(\))/).replace(/\)!/g, ')'))
const SPIN = stripTypeScriptTypes(read('../src/spin.ts').replace('export ', ''))
const FONTS = [['Jersey 25', '400', '@fontsource/jersey-25/files/jersey-25-latin-ext-400-normal', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0'], ['Jersey 25', '400', '@fontsource/jersey-25/files/jersey-25-latin-400-normal', 'U+0000-00FF,U+2000-206F,U+20AC,U+2122'], ['Archivo', '100 900', '@fontsource-variable/archivo/files/archivo-latin-ext-wght-normal', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0'], ['Archivo', '100 900', '@fontsource-variable/archivo/files/archivo-latin-wght-normal', 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212']]

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SPOILER</title>
<link rel="icon" href="${data('../public/icon.svg', 'image/svg+xml')}">
<style>
${FONTS.map(([f, w, p, u]) => `@font-face { font-family: '${f}'; font-weight: ${w}; src: url(${data(`../node_modules/${p}.woff2`, 'font/woff2')}) format('woff2'); unicode-range: ${u}; }`).join('\n')}
${read('./deck.css')}
</style>
</head>
<body>
${Object.entries(decks).map(([l, pages]) => `<main lang="${l}">\n${pages.join('\n')}\n</main>`).join('\n')}
<div id="lang"><button type="button" data-l="en">EN</button><button type="button" data-l="ro">RO</button></div>
<script>
const FRAG = ${JSON.stringify(FRAG)}, VERT = ${JSON.stringify(VERT)}, DEEP = ${DEEP}
const mask = () => ${MASK}
${SPIN}
${read('./deck.js')}
</script>
</body>
</html>
`
writeFileSync(here('./index.html'), html)
console.log(`index.html: ${decks.en.length} pages, ${(html.length / 1e6).toFixed(1)} MB. Words: ${Object.entries(decks).map(([l, d]) => `${l} ${d.map(p => p.match(/data-words="(\d+)"/)[1]).join(' ')}`).join(' | ')}`)
if (missing.size) console.log(`stand-ins for: ${[...missing].join(', ')}`)
