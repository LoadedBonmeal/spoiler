// What the host's assistant knows, how its sentences are checked, and what it says when no model answers.
import { fanGroup, group, hold, inText, people, plain, plan, planOf, reason, stale, template, took, VERDICT, wouldDo } from './brief.ts'
import { atSecond, boardLine, cut, drawable, FIGURES, howTo, pointOf, zoneName, type About, type Figure, type FigureKind } from './figures.ts'
import { backing, count, kFactor, leader, pct, sleeper, topSleeper, type Lang, type Market, type Outcome, type Snapshot } from './game.ts'
import type { Flag, Results } from './pulse.ts'
import { CHANGE, WHY } from './tags.ts'

/** Decides which live chart stands next to the answer. */
export const TOPICS = ['plan', 'verdict', 'quality', 'segment', 'moment', 'reach', 'forecast', 'gap', 'first', 'spread', 'fans', 'money', 'compare', 'other'] as const
export type Topic = (typeof TOPICS)[number]

/** room: live numbers. game: how SPOILER works. general: what the model knows. engine: written by our code, no model. */
export type Source = 'room' | 'game' | 'general' | 'engine'

/** One line of the answer stream. */
export type AskEvent =
  | { topic: Topic; market: string | null; lang: Lang }
  | { text: string }
  | { chart: Figure }          // sent where the figure belongs; the browser draws it from its own live numbers
  | { follow: string[]; from: Source; by?: 'claude' }

export { plain, stale }

const WORDS: [Topic, RegExp][] = [
  ['plan', /\boverview|summar|\bsum (it |this )?up|\brecap|whole room|\b(all|every|each)( of)?( the| our)? (question|test)s?\b|\bwhich (question|test)s?\b|rezum|\btoate (intrebarile|testele)|\b(ce|care|fiecare) (intrebare|test|intrebari|teste)\b|de ansamblu|pe ansamblu/],
  ['quality', /\bjoker|quality|serious|\btrust|\bfake|\bspam|\bbots?\b|left out|really (listen|watch)|answers count|raspunsuri conteaza|calitat|serios|\bglum|\bde incredere|\bscosi?\b|chiar (au ascultat|s-au uitat)/],
  ['segment', /segment|most convinced|\bages?\b|\byoung|\bolder\b|who likes|which (fans|group|people)|differ by|\bgrup|\bvarst|\btiner|\bcui (ii|i)\b|cine prefera|\bce fel de fani/],
  ['moment', /(?<!at the |this |acest |in )\bmoment(ul)?s?\b|\bseconds?\b(?! place| question| to )|\bgrabs?\b|\bpeak|catch(y|iest)|chorus|\brefren|\bsecund[ae]|\bprinde\b|look(s|ing)? (at )?first|uita intai/],
  ['reach', /combinat|combo|\breach(es)?\b|\bswap|\bacts?\b|acoper|\bschimb(am|i)? .*(artist|act)|best three|cei mai buni trei/],
  ['verdict', /\binvest(?!ig)|\brework|\bdrop (it|this|them|one)|verdict|\brecommend|\bwhat should we do|what do we do|should we (do|go|make|book|release|run|use|pick|choose)|\brecomand|\brenunt|\brefac|\bce (facem|sa facem|decidem)|\bdecizi|\bdecision|\bdecid|\bhow (sure|certain)\b(?! (is|are) the (crowd|fans))|\bcat de sigur(?!\w* (e publicul|sunt fanii))/],
  ['money', /budget|\blaunch|\blans[ae]|spend|money|invest|promot|advert|campaign|marketing plan|\bbuget|\bbani\b|cheltui|promov|reclam|campani/],
  ['spread', /spread|patient zero|pacientul zero|invit|friend|viral|k-?\s?factor|factor(ul)? (nostru )?k\b|word of mouth|share[sd]?\b(?! of fans)|referr|prieten|raspand|\badus\b|\baduc\b|din gura in gura|recomandat altora/],
  ['first', /\bfirst\b|earl(y|iest)|golden|\bears?\b|scout|who knew|best fan|top fan|\bprim(ul|a|ii|ele)\b|urechi|ureche|devreme|a stiut|au stiut|cel mai bun fan/],
  ['gap', /headcount|share of fans|\bguess differ|\bunde difera|\bdisagree|\bde acord\b|partea de fani|belief|believe in|\bheads\b|capete|increderea publicului|a ales varianta|sleeper|underrat|overrat|undervalu|overhyp|expected|\bgap\b|surpris|hidden|dark horse|subestim|supraestim|surpriz|asteptau|asteptat|ascuns|increderea fata/],
  ['compare', /compar|versus|\bvs\b|differen|better than|between|diferent|fata de|mai bun|mai bine decat|dintre/],
  ['forecast', /\bwin|\bwon\b|lead|ahead|favou?rit|\bodds\b|chance|percent|forecast|predict|confiden|close race|behind|castig|conduce|favorit|\bsans|procent|prognoz|prezic|incredere|hit\b|\bguess|ce cred fanii/],
  ['reach', /line-?up|\bartisti/],
  ['fans', /how many|how much|\bfans?\b|people|\bcalls?\b|\bpoints?\b|simulat|crowd|turnout|\bvot(es?|uri(le)?)\b|\bcati\b|\bcate\b|\bcat\b|\bfani|oameni|alegeri|puncte|public/],
]
/** Asks whether the fans, or their votes, are real. */
export const asksReal = (q: string) => /\b(?:simula\w+|fake|bots?|boti|reali)\b|\b(?:fans?|fani\w*|people|oameni\w*|crowd|public\w*|votes?|voturi\w*|numbers|cifre\w*|data|date\w*)\b.*\b(?:real[ei]?|adevarat[ei])\b|\b(?:real[ei]?|adevarat[ei]) (?:fans?|fani|people|oameni|votes?|voturi|numbers|cifre|data|date)\b/.test(plain(q))
export const topicOf = (q: string): Topic => { const t = WORDS.find(([, r]) => r.test(plain(q)))?.[0] ?? 'other'; return t !== 'quality' && asksReal(q) ? 'fans' : t }

/** "How do you promote a single?" asks for general advice. "Where should the budget go?" means this room. */
export const aboutRoom = (q: string) => topicOf(q) !== 'other' && !/^\W*(how (do|does|can|could|to)|what (is|are) (a|an)\b|cum (promov|fac|faci|pot|poti|se|ar|sa))/.test(plain(q))

/** Romanian or English, from the question itself; the screen's language if it does not tell. */
export function langOf(q: string, screen: Lang): Lang {
  if (/[ăâîșțşţ]/i.test(q)) return 'ro'
  const n = (r: RegExp) => (plain(q).match(r) ?? []).length
  const ro = n(/\b(ce|care|cine|cum|cat|cati|cate|cand|unde|este|sunt|avem|pentru|din|lui|si|sa|nu|mai|fani|salut|buna|spune|arata|imi)\b/g)
  const en = n(/\b(what|which|who|how|when|where|why|is|are|the|for|should|do|does|and|our|we|hello|hi|tell|show|me)\b/g)
  return ro === en ? screen : ro > en ? 'ro' : 'en'
}

/** Where a text names an option, in either language, as whole words; -1 if it does not. */
const where = (p: string, o: Outcome) => {
  for (const n of [o.name.en, o.name.ro]) {
    const name = plain(n)
    if (name) for (let i = p.indexOf(name); i >= 0; i = p.indexOf(name, i + 1)) if (!/\w/.test(p[i - 1] ?? ' ') && !/\w/.test(p[i + name.length] ?? ' ')) return i
  }
  return -1
}
const calls = (m: Market) => m.outcomes.reduce((a, o) => a + o.backers, 0)

const TYPE: Record<Market['vertical'], RegExp> = { music: /song|music|track|hook|piesa|muzic|melodi/, film: /film|movie|trailer|scene|poster/, festival: /festival|stage|ticket|merch|line-?up|scena|bilet|artist/, brand: /\bads?\b|advert|brand|commercial|reclam/ }
const KIND: Partial<Record<Market['kind'], RegExp>> = { hook: /\bhook|\brefren|chorus/, teaser: /teaser|trailer/, poster: /poster|\bafis/, duel: /\bads?\b|advert|reclam/, lineup: /line-?up|combinat|\bartisti/ }
/** The question a sentence names outright: by number or by one of its options. */
function exact(q: string, s: Snapshot): Market | undefined {
  const p = plain(q), nth = p.match(/\b(?:question|intrebarea)\s*(?:no\.?|nr\.?)?\s*(\d)\b/)
  return (nth && s.markets[Number(nth[1]) - 1]) || s.markets.find(m => m.outcomes.some(o => where(p, o) >= 0))
}
/** The same, or by type. */
function named(q: string, s: Snapshot): Market | undefined {
  const p = plain(q)
  const typed = s.markets.filter(m => TYPE[m.vertical].test(p))
  const kinds = s.markets.filter(m => KIND[m.kind]?.test(p))
  return exact(q, s) ?? kinds.find(m => m.status === 'open') ?? kinds[0] ?? typed.find(m => m.status === 'open') ?? typed[0]
}
/** The question it is about: the one it names, the one just talked about, or the one on the screen. */
/** "Where do fans disagree?" means the votes. The distance between votes and the fans' guess is another question. */
export const disagree = (q: string) => /\bdisagree|\bde acord\b/.test(plain(q)) && !/guess|ce cred/.test(plain(q))
const byVotes = (m: Market) => [...m.outcomes].sort((a, b) => b.backers - a.backers)
/** The open question whose two most chosen options are closest. */
const divided = (s: Snapshot) => s.markets.filter(m => m.status === 'open' && calls(m)).map(m => ({ m, gap: backing(m, byVotes(m)[0]) - backing(m, byVotes(m)[1]) })).sort((a, b) => a.gap - b.gap)[0]?.m
export function marketOf(q: string, s: Snapshot, onScreen: string | null, before: string[] = []): Market | null {
  const now = /\b(right now|on screen|acum|pe ecran)\b/.test(plain(q))
  const here = named(q, s) ?? (now ? undefined : before.slice(-3).reverse().map(b => named(b, s)).find(Boolean)) ?? s.markets.find(m => m.id === onScreen) ?? s.markets[0] ?? null
  if (disagree(q) && !named(q, s)) return divided(s) ?? here
  // "Which second grabs people?" while a line-up is on the screen: the question that can answer it is meant.
  const kind = ({ moment: 'moments', reach: 'reach', segment: 'groups' } as Partial<Record<Topic, FigureKind>>)[topicOf(q)]
  return kind && here && !exact(q, s) && !drawable({ kind, market: here.id }, s) ? s.markets.find(m => drawable({ kind, market: m.id }, s)) ?? here : here
}

const LEFT: Record<Flag | 'OUT', [string, string]> = { SPEED: ['answered too fast', 'au răspuns prea repede'], SKIP: ['skipped most of it', 'au sărit peste cea mai mare parte'], ODD: ['sent impossible data', 'au trimis date imposibile'], HEDGE: ['chose every option', 'au ales toate variantele'], SAME: ['always gave the same answer', 'au dat mereu același răspuns'], OUT: ['were taken out by the host', 'au fost scoși de organizator'] }
/** " 12 were left out because they answered too fast." Empty if nobody was. */
const gone = (r: Results, lang: Lang) => {
  const out = r.n - r.trusted, why = Object.entries(r.left).sort((a, b) => b[1] - a[1]).map(([k, n]) => [n, LEFT[k as Flag][lang === 'ro' ? 1 : 0]] as const)
  if (!out || !why.length) return ''
  const one = (n: number, t: string) => (n > 1 ? t : t.replace(/^au /, 'a ').replace('scoși', 'scos').replace(/^were /, 'was '))
  const list = why.map(([n, t]) => `${n} ${one(n, t)}`).join(', ')
  return lang === 'ro' ? ` ${out > 1 ? 'Au fost scoși' : 'A fost scos'} ${out}${why.length > 1 ? `: ${list}` : `, pentru că ${one(out, why[0][1])}`}.` : ` ${out} ${out > 1 ? 'were' : 'was'} left out${why.length > 1 ? `: ${list}` : ` because they ${why[0][1]}`}.`
}
const byTrust = (r: Results) => [0, 1, 2].sort((a, b) => r.headsT[b] - r.headsT[a] || a - b)
const sec = (n: number, lang: Lang) => (lang === 'ro' ? String(n).replace('.', ',') : String(n))
/** What the test behind a question found, every difference worked out. */
function testLines(m: Market, lang: Lang, full: boolean): string[] {
  const r = m.pulse, out: string[] = []
  if (!r || !r.n) return out
  const name = (i: number) => m.outcomes[i].name[lang], v = r.verdict
  out.push(`  TEST VERDICT, decided by fixed rules: ${VERDICT[v.v][lang]}${v.o === null ? '' : ` (${name(v.o)})`}. Reason: ${reason(m, lang)}${hold(m, lang) ? ` ${hold(m, lang)}` : ''}`)
  if (!full) return out       // the other questions only with their result: every line costs a piece of the daily AI allowance
  out.push(`  TEST FANS: ${r.n} took part, ${r.trusted} are trusted (they really listened or looked).${gone(r, lang)}`)
  out.push(`  TEST SHARE among all fans and among trusted fans: ${byTrust(r).map(i => { const a = pct(r.heads[i]), b = pct(r.headsT[i]); return `${name(i)} ${a}% of all, ${b}% of trusted${a === b ? '' : ` (${Math.abs(b - a)} points ${b > a ? 'more' : 'less'} without the jokers)`}` }).join('; ')}. Among trusted fans ${name(byTrust(r)[0])} is ${pct(r.headsT[byTrust(r)[0]]) - pct(r.headsT[byTrust(r)[1]])} points ahead of ${name(byTrust(r)[1])}.`)
  m.outcomes.forEach((o, i) => {
    const bits: string[] = [], at = r.peak[i]
    if (at !== null) bits.push(m.kind === 'poster' ? `most fans look first at ${zoneName(at, lang)}` : `strongest moment at second ${at}${atSecond(m, i, at, lang) ? ` (${atSecond(m, i, at, lang)})` : ''}`)
    if (r.why[i]?.length) bits.push(`reasons its fans give: ${r.why[i].map(([t, n]) => `"${WHY[m.kind][t][lang]}" ${n}%`).join(', ')}`)
    if (r.want[i] !== null) bits.push(`${r.want[i]}% of its fans ${wouldDo(m, 'en')}`)
    if (bits.length) out.push(`  TEST ${o.name[lang]}: ${bits.join('; ')}.`)
  })
  if (r.change.length) out.push(`  TEST CHANGES fans ask for on ${name(byTrust(r)[0])}: ${r.change.map(([t, n]) => `"${CHANGE[m.kind][t][lang]}" ${n}%`).join(', ')}.`)
  for (const by of ['age', 'type'] as const) if (r.seg[by].length) out.push(`  TEST GROUPS ${by === 'age' ? 'by age' : 'by how they follow music and film'}: ${r.seg[by].map(g => { const i = g.heads.indexOf(Math.max(...g.heads)); return `${group(by, g.g, lang)} (${g.fans} fans) pick ${name(i)} most, ${pct(g.heads[i])}%` }).join('; ')}.`)
  const first = fanGroup(m)
  if (first) out.push(`  TEST SHOW FIRST TO: ${people(first.by, first.g, lang)}, because ${pct(first.share)}% of them pick ${name(first.o)}.`)
  if (r.reach) out.push(`  TEST REACH (share of trusted fans who find at least one act they want): ${r.reach.sets.map((x, i) => `${name(i)} ${pct(x.reach)}%`).join('; ')}. The best three of all acts TOGETHER: ${r.reach.best.acts.map(i => m.acts![i].name[lang]).join(', ')} reach ${pct(r.reach.best.reach)}% as a line-up, not each. Alone: ${m.acts!.map((a, i) => `${a.name[lang]} ${pct(r.reach!.acts[i])}%`).join(', ')}.`)
  return out
}
/** Words that mark a percentage of the test: a fan group, a reason, a reach. Those are checked against the whole sheet, not against the option's own line. */
const TESTED = /trusted|listen|act on|would|reason|because|ask(s|ed)? for|reach|aged|under 18|playlist|radio|live shows|short videos|\b\d\d to \d\d|who (like|follow)|looked|de incredere|asculta|\bar (mai|vrea|incerca|veni|asculta)|vor mai mult|motiv|pentru ca|cer\b|ajung|acoper|\bani\b|\bsub 18|\d\d-\d\d|concerte|clipuri|grup|group/

/** Everything in the room as plain lines, with every difference already worked out: a model is never asked to calculate. */
export function sheet(s: Snapshot, lang: Lang, roomName: string, onScreen: Market | null = null): string {
  const k = s.kpi, lines: string[] = []
  const add = (x: string) => lines.push(x)
  if (s.markets.some(m => m.real)) add('REAL NAMES: the names, songs, films and ads here are real and come from public pages of their owners. The votes are not a fact about them: they are only what this room chose.')
  add(`ROOM: ${roomName}. Round ${s.round}. ${k.fans} fans are in the room: ${k.sim} of them simulated, ${k.fans - k.sim} real people.`)
  add(`${k.callers} fans answered at least one question. ${k.calls} answers in total. ${k.wants} times a fan said they would act (play it again, see it, or come for it).`)
  add(`${k.invited} fans came through a friend, ${k.fans - k.invited} came alone. Friends each fan brings${lang === 'ro' ? ' ("prieteni aduși de un fan")' : ''}: ${kFactor(k).toFixed(1)} = fans who came through a friend, divided by all fans. Some call it K-factor.`)
  if (k.calls) add(`WHO LEADS NOW (by the fans' guess): ${s.markets.map((m, i) => `question ${i + 1}: ${calls(m) ? `${leader(m).name[lang]} ${pct(leader(m).p)}%${m.status === 'resolved' ? ' (closed, won)' : ''}` : 'nobody, no answers yet'}`).join('; ')}.`)
  if (planOf(s).length > 1) add(`ALL OPEN QUESTIONS IN SHORT: ${plan(s, lang)}`)
  add('NOT IN THE DATA: ticket sales, streams, views, revenue, gender, city, names. Age band and how fans follow music are told by the fans themselves and shown only for groups of 10 or more. The nearest signal to a sale is how many times a fan said they would act: an intention, not a sale.')
  s.markets.forEach((m, i) => {
    const all = m.outcomes.reduce((a, o) => a + o.backers, 0), sorted = [...m.outcomes].sort((a, b) => b.p - a.p), hot = sleeper(m)
    add(`QUESTION ${i + 1} (${m.vertical}, ${m.status === 'resolved' ? 'CLOSED, result known' : 'OPEN, no result yet'}${m === onScreen ? ', ON SCREEN' : ''}): "${m.question[lang]}" Settled by: ${m.criterion[lang]}. ${all} fans chose.`)
    sorted.forEach((o, r) => {
      const heads = pct(backing(m, o)), p = pct(o.p), ago = m.history.length > 10 ? pct(m.history[m.history.length - 11][1 + m.outcomes.indexOf(o)]) : null
      add(`- ${o.name[lang]} (option ${o.letter}; ${o.note[lang]}): ${m.status === 'resolved' ? (o.id === m.winner ? 'WON. ' : 'lost. ') : `place ${r + 1}. `}fans' guess ${p}% (started at 33%${ago === null ? '' : `, ten answers ago ${ago}%`}); ${o.backers} fans chose it = ${heads}% of fans; ${p === heads ? "share of fans and fans' guess are equal" : p > heads ? `the fans' guess is ${p - heads} points ABOVE the share of fans: fewer fans chose it, but they were surer than the rest that the others would too` : `the share of fans is ${heads - p} points ABOVE the fans' guess: many fans chose it, but they were less sure that the others would too`}${o === hot ? `; SLEEPER: the fans who chose it expected only ${pct(o.guess!)}% of fans to do the same, and it was ${heads - pct(o.guess!)} points more` : ''}.`)
    })
    for (const l of testLines(m, lang, !onScreen || m === onScreen)) add(l)
    add(`  Lead of first over second: ${pct(sorted[0].p) - pct(sorted[1].p)} points in the fans' guess.`)
    if (m.firsts.length) add(`  Knew the winner first, with the fans' guess at that moment: ${m.firsts.slice(0, 5).map(f => `${f.handle}${f.sim ? ' (simulated)' : ''} at ${pct(f.p)}%`).join(', ')}.`)
  })
  const top = topSleeper(s.markets)
  add(top ? `STRONGEST SLEEPER in the whole room: ${top.name[lang]}.` : 'No sleeper yet: at least 5 guesses per option are needed.')
  add(s.ears.length
    ? `GOLDEN EARS (fans who chose the real winner while only few expected it; only closed questions count): ${s.ears.slice(0, 5).map((e, i) => `${i + 1}. ${e.handle}${e.sim ? ' (simulated)' : ''}, ranking score ${Math.round(e.score)}, right on ${e.hits} of ${e.n}, at best chose ${e.best.name[lang]} while the fans' guess was at ${pct(e.best.p)}%`).join('; ')}.`
    : 'GOLDEN EARS: empty, because no question has closed yet.')
  add(s.spreaders.length
    ? `TOP SPREADERS: ${s.spreaders.slice(0, 5).map((x, i) => `${i + 1}. ${x.handle}${x.sim ? ' (simulated)' : ''}, brought ${x.direct} friends directly, ${x.reach} people in the whole chain`).join('; ')}.`
    : 'TOP SPREADERS: nobody has brought a friend yet.')
  return lines.join('\n')
}

/** The two numbers of a chart have one name each, whatever a model calls them. A percentage first, then the first place, then the bare words. */
const guessEn = (t: string) => t
  .replace(/\b(?:an? |the |its |their )?(\d+%) (?:of )?(?:crowd )?(?:confidence|(?:win(?:ning)? )?(?:chances?|odds)(?: (?:to win|of winning))?)\b(?! (?:of|to|that)\b)/gi, "$1 in the fans' guess")
  .replace(/\b(?:an? |the |its |their )?chances? (?:to win|of winning) of (\d+%)/gi, "$1 in the fans' guess")
  .replace(/\b(?:the|its) (?:highest|best|biggest|greatest) (?:chances?(?: (?:to win|of winning))?|crowd confidence)\b/gi, "the top place in the fans' guess")
  .replace(/\b(?:(?:the|its|their|a) )?(?:chances? (?:to win|of winning)|winning chances?|crowd confidence)\b/gi, x => (/^[A-Z]/.test(x) ? "The fans' guess" : "the fans' guess"))
const ENDS = '(?: (?:să câștige|de (?:a câștiga|câștig|reușită)))?(?!\\p{L})', RO = (r: string) => new RegExp(r, 'giu')
const guessRo = (t: string) => t
  .replace(RO(`(\\d+%) (?:din )?(?:încrederea publicului|încredere|șans[ăe]${ENDS}|crowd confidence|chance to win|[„"“]?fans['’] guess[”"]?)(?!\\p{L})`), '$1 la „Ce cred fanii”')
  .replace(RO(`(?<!\\p{L})(?:o )?șansă(?: (?:să câștige|de (?:a câștiga|câștig)))? de (\\d+%)${ENDS}`), '$1 la „Ce cred fanii”')
  .replace(RO(`(?<!\\p{L})(?:cea mai mare șansă|cele mai mari șanse)${ENDS}`), 'primul loc la „Ce cred fanii”')
  .replace(/(?<!\p{L})șans(?:a|ele) (?:să câștige|de (?:a câștiga|câștig))(?!\p{L})|încrederea publicului|\b(?:crowd confidence|chance to win)\b|[„"“]?\bfans['’] guess\b[”"]?/giu, '„Ce cred fanii”')
/** Romanian letters with a comma, not a cedilla, and the game's Romanian words where a model keeps the English ones. */
export const tidy = (t: string, lang: Lang) => {
  const s = t.replace(/\*\*|__|^#+\s*/g, '').replace(/‑/g, '-').replace(/[  ]/g, ' ').replace(/(\d) %/g, '$1%')
  return lang === 'en' ? guessEn(s) : guessRo(s.replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț')
    .replace(/ ?\((?:heads|crowd confidence|chance to win|fans['’] guess|share of fans|sleeper|încredere[a-z]*)\)/gi, '').replace(/\bdin(?:tre)? heads\b/gi, 'dintre fani').replace(/\bheads\b/gi, 'fani'))
    .replace(/\bun [„"]?sleeper\b[”"]?/gi, 'o surpriză').replace(/\bsleeper(?:i|ii|ele|s)\b/gi, 'surprize').replace(/\bsleeper(-ul|ul)?\b/gi, 'surpriza').replace(/\bK-factor(-ul|ul)?\b/gi, 'factorul K').replace(/\bGolden Ears\b/g, 'Urechea de aur').replace(/\bau (?:votat|pariat)\b/g, 'au ales').replace(/\ba votat\b/g, 'a ales')
    .replace(/\bun (?:apel|call)\b/gi, 'o alegere').replace(/\bcall(?:-ul|-uri|s)?\b/gi, 'alegerea').replace(/(\p{L}+) \(\1\)/giu, '$1')
}

/** "1,000", "1.000" and "1000" are one number; so are "2.3" and "2,3". */
export const numbers = (t: string) => (t.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:[.,]\d+)*/g) ?? []).map(n => (/^\d{1,3}([.,]\d{3})+$/.test(n) ? n.replace(/[.,]/g, '') : n.replace(',', '.')))
/**
 * Counting words like "the 3 options" are free; every other number must come from the sheet.
 * So may the points between two percentages of the sheet that stand in the same sentence: "69% against 51%, an 18-point lead".
 */
export const backed = (sentence: string, known: Set<string>) => {
  const text = sentence.replace(/^\s*\d[.)]\s/, ''), of = (text.match(/\d+(?=\s?%)/g) ?? []).filter(n => known.has(n)).map(Number)
  const gaps = new Set((text.match(/\d+(?=[- ]points?\b|(?: de)? puncte\b)/g) ?? []).filter(n => of.some(a => of.some(b => a - b === Number(n)))))
  return numbers(text).every(n => known.has(n) || gaps.has(n) || ['0', '1', '2', '3'].includes(n))
}

/** "Its fans ask for…": says nothing, or something wrong, when the sentence before it was left out. */
export const orphan = (t: string) => /^\s*(?:(?:its?|they|their|them|these|those|both|but|and|so|also|still|however|yet|instead|therefore|hence|(?:this|that)(?! (?:room|question|test|crowd|week))|even so|as a result|for (?:this|that) reason|ea|el|ei|ele|asta|acesta|aceasta|aceștia|acestea|de aceea|de asta|așa|astfel|dar|însă|iar|și|totuși|în schimb|în plus|de asemenea|prin urmare|are|au|a fost|este?|rămâne)(?![\p{L}\p{N}])|\p{L}+ (?:ei|lui(?! \p{Lu})|său|săi|sale|acesteia|acestuia)(?![\p{L}\p{N}]))/iu.test(t)

/** Does a text say that the fans are simulated? "DUSTY FERRET 14 (a simulated fan)" speaks of one of them and does not count. */
export const ofSims = (t: string) => /\bfans\b[^.;]*\bsimulated\b|\bsimulated (?:fans|crowd|people)\b|\bsimulati\b/.test(plain(t))
export const sims = ({ kpi: k }: Snapshot, lang: Lang) => lang === 'ro'
  ? (k.sim === k.fans ? `Toți fanii de aici sunt simulați: ${k.fans}.` : `Simulați: ${k.sim} din ${count('ro', k.fans, String(k.fans), 'fan', 'fani')}.`)
  : (k.sim === k.fans ? `All ${k.fans} fans here are simulated.` : `${k.sim} of the ${k.fans} fans here are simulated.`)
/** How many fans are in the room and how many of them are real, said plainly. */
export function whoIsReal({ kpi: k }: Snapshot, lang: Lang): string {
  const ro = lang === 'ro', real = k.fans - k.sim, all = k.fans > 1 && (!real || !k.sim), fans = count(lang, k.fans, String(k.fans), 'fan', ro ? 'fani' : 'fans')
  return ro ? `${k.fans === 1 ? 'E' : 'Sunt'} ${fans} în cameră${all ? (real ? ', toți oameni reali' : ', toți simulați') : `: ${k.sim} ${k.sim === 1 ? 'simulat' : 'simulați'}, ${count('ro', real, String(real), 'om real', 'oameni reali')}`}.`
    : `${fans} ${k.fans === 1 ? 'is' : 'are'} in the room${all ? (real ? ', all of them real people' : ', all of them simulated') : `: ${k.sim} simulated, ${real} real ${real === 1 ? 'person' : 'people'}`}.`
}
/** The text without "…, and all 60 fans here are simulated" at its end. Empty if it says nothing else. */
export const noSims = (t: string) => { const x = t.replace(/\s*[,;:(–—][^,;:(–—.!?]*\bsimula(?:ted|ți)\b[^,;:.!?]*(?=[.!?])/iu, ''); return ofSims(x) ? '' : x }
/** Somebody leans on the numbers: asks how sure they are, or wants to spend money on them. */
export const leans = (q: string, topic: Topic) => topic === 'quality' || topic === 'money' || /\binvest|\bsure\b|certain|reliab|accura|\brisk|\breal\b|simulat|\bsigur|\brisc|\breal[ai]\b|\bprecis/.test(plain(q))

/** "The most heads": a claim about who was picked by the most people. */
const MOST = /\b(?:highest|largest|biggest|greatest|top)\b[^.]*?\b(?:heads?|share of fans)\b|\bmost (?:heads|picks|picked|popular|chosen|votes)\b|(?:picked|chosen) by the most|\bmost fans (?:chose|choose|pick(?:ed)?)\b|\bcele mai multe (?:alegeri|voturi)|cel mai (?:mult )?ales\b|alesi? de cei mai multi|\bcei mai multi(?: fani)? (?:au ales|aleg)\b/
const LEADS = /\blead(s|ing|er)?\b|\bwinning\b|\bwins\b|\bahead\b|on top|(?:first|top) place|number one|(?:highest|best|biggest|strongest) (?:crowd confidence|confidence|chance|fans' guess|guess)|most expected|\bexpect\w* [^.]{1,60}\bto win\b|front-?runner|\bconduce|castiga|in frunte|primul loc|prima pozitie|locul (?:intai|unu|1\b)|cea mai mare (?:incredere|sansa)|cred cel mai mult|favorit/, HEADS = /\bheads?\b|headcount|picked|\bchose|share of fans|% of (?:the |all )?fans|most people|most fans|trusted|listen|\breach|aged|au ales|alegeri|oameni|fani|ascult|de incredere|ajung/
const NOT = /\bnot\b|n't\b|\bnu\b|\bbehind\b|\btrail|\bin urma\b|\burmeaza\b/
/** "A 3-point lead is too close to call" speaks of the lead, not of the one named before it. */
const THE_LEAD = /\b(?:an?|the|this|such a) (?:[\w-]+ ){0,2}lead (?=(?:of \d+ points? )?(?:is|was|remains|stays|could|can|may|might|would|will|must|needs)\b)/g
const TRUST = /\btrusted\b|de incredere/, CHANCE = /chance|forecast|\bsans|prognoz|\bguess|\bfans expect|ce (?:cred|credeau) fanii|fanii (?:cred|ii dau)/, GROUP = /aged|playlist|radio|concert|clips|clipuri|videos|group|grup|reach|ajung|act on|reason|motiv|\d\d-\d\d|\d\d to \d\d (?:year|fans)/
/** The fans' guess has "fans" in its name and is not a count of them. */
const ITS_NAME = /\bfans' guess|\bfans expect|ce (?:cred|credeau) fanii|fanii (?:cred|ii dau)/g
/**
 * False if a clause calls somebody the leader who is not, or puts an option above one that stands higher.
 * There are two leaders: of the forecast, and among the trusted fans. A clause that names its measure is held to it.
 */
export const trueLeader = (sentence: string, s: Snapshot) => {
  let trusted = false                                             // "Among the trusted fans, The Door leads": the clause before gives the measure
  return plain(sentence).replace(THE_LEAD, 'gap ').replace(/\bahead of (?=(?:(?:its|the|their|what) )?(?:own )?(?:fans\b|guess))/g, 'above ').split(/[;,:]|\band\b|\bsi\b|\biar\b|\bbut\b|\bdar\b|\bwhile\b|\bwhereas\b|\bin timp ce\b/).every(part => {
    const chance = CHANCE.test(part), only = TRUST.test(part) && !chance
    if (only || chance) trusted = only
    const most = part.search(MOST), at = most >= 0 ? most : part.search(LEADS)
    if (at < 0 || most < 0 && HEADS.test(part.replace(ITS_NAME, '')) && (!only || GROUP.test(part)) || NOT.test(part)) return true
    const named = s.markets.flatMap(m => m.outcomes.map(o => ({ m, o, i: where(part, o) })).filter(x => x.i >= 0)).sort((a, b) => a.i - b.i)
    const said = named.filter(x => x.i < at).at(-1) ?? named[0]   // "X leads Y" or "Conduce X"
    // The same name can stand in two questions: it is enough that one of them makes the claim true.
    return !said || named.filter(x => x.i === said.i).some(who => {
      const r = who.m.pulse?.n ? who.m.pulse.headsT : null, share = (o: Outcome) => r![who.m.outcomes.indexOf(o)]
      if (most >= 0) return /trusted|listen|incredere|ascult/.test(part) && r ? share(who.o) === Math.max(...r) : who.o.backers === Math.max(...who.m.outcomes.map(o => o.backers)) || !!r && /most fans|cei mai multi/.test(part) && share(who.o) === Math.max(...r)      // our own reason counts the fans who listened
      const rival = named.find(x => x.m === who.m && x.o !== who.o && x.i > at)
      const among = !!r && (share(who.o) === Math.max(...r) || !!rival && share(who.o) > share(rival.o))
      return only && r ? among : trusted && among || calls(who.m) > 0 && (who.o === leader(who.m) || !!rival && who.m.status === 'open' && who.o.p > rival.o.p)
    })
  })
}

/** A percentage that a sentence calls the fans' guess. Read on plain(). */
const AS_GUESS = /(\d+)% (?:in|la) (?:the )?\W?(?:fans' guess|ce cred fanii)|(?:fans' guess|ce cred fanii)[”"» (]*(?:(?:for it|is|was|of|at|e|era|la) )*(?:only |just |doar )?(\d+)%|fanii ii (?:dau|dadeau) (?:doar )?(\d+)%/g
/** False if a percentage next to an option's name is not one of that option's own, or is called the fans' guess and is another number. */
export const ownNumbers = (sentence: string, s: Snapshot, data: string) => {
  const p = plain(sentence), said = (sentence.match(/\d+(?=\s?%)/g) ?? [])
  const named = s.markets.flatMap(m => m.outcomes).filter(o => where(p, o) >= 0)
  if (!said.length) return true
  const rows = (list: Outcome[]) => data.split('\n').filter(l => list.some(o => [o.name.en, o.name.ro].some(n => l.startsWith(`- ${n} (`) || l.startsWith('GOLDEN EARS') && l.includes(`chose ${n} while`))))
  const guesses = [...rows(named.length ? named : s.markets.flatMap(m => m.outcomes)), ...data.split('\n').filter(l => l.startsWith('  Knew the winner'))].join('\n')
  if ([...p.matchAll(AS_GUESS)].some(x => !new RegExp(`(?:guess|ago|at) ${x[1] ?? x[2] ?? x[3]}%`).test(guesses))) return false
  if (!named.length || TESTED.test(p)) return true
  const of = (list: Outcome[]) => new Set(rows(list).flatMap(numbers))
  const own = of(named)
  // Two options in one sentence must not swap their shares: a part that names one option may only use that one's.
  return said.every(n => own.has(n)) && p.split(/[;,:](?!\d)|\b(?:and|si|iar|but|dar|while|whereas)\b/).every(part => {
    const one = named.filter(o => where(part, o) >= 0), mine = one.length === 1 && of(one)
    return !mine || (part.match(/\d+(?=\s?%)/g) ?? []).every(n => mine.has(n))
  })
}

/** Every name that may hold a mark of its own: options and questions, in both languages. */
export const titles = (s: Snapshot) => s.markets.flatMap(m => [m.question, ...m.outcomes.map(o => o.name)]).flatMap(x => [x.en, x.ro]).filter(Boolean)

/**
 * Complete sentences of a growing text, and what is left over. The only place where text is cut into sentences.
 * names: their own marks are no ends ("4 A.M. Taxi"), also while only half of a name has arrived.
 */
export function sentences(text: string, names: string[] = []): [string[], string] {
  let copy = text                                    // as long as the text, with the names filled in, so a place in one is the same place in the other
  const fill = (x: string) => x.replace(/[^\p{L}\p{N}]/gu, '_')
  for (const n of names) {
    copy = copy.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi'), fill)
    const low = n.toLowerCase(), end = copy.slice(-n.length).toLowerCase()
    for (let k = Math.min(n.length - 1, end.length); k > 0; k--) if (end.endsWith(low.slice(0, k))) { copy = copy.slice(0, copy.length - k) + fill(copy.slice(copy.length - k)); break }
  }
  const out: string[] = [], one = /[\s\S]*?(?:(?<!\b(?:[A-Z]|vs|nr|No))[.!?…]["”»)]?(?=\s)|\n)\s*/y
  for (let at = 0; ; at = one.lastIndex) {
    one.lastIndex = at
    const m = one.exec(copy)
    if (!m || one.lastIndex === copy.length && !m[0].endsWith('\n')) return [out, text.slice(at)]
    out.push(text.slice(at, one.lastIndex))
  }
}
/** A finished text as a list of sentences. */
const split = (text: string, s: Snapshot) => sentences(`${text}\n`, titles(s))[0].map(x => x.trim())

/** The same facts in plain words, for when no model answers. Every number is computed here. */
export function engine(s: Snapshot, topic: Topic, m: Market | null, lang: Lang): string {
  const ro = lang === 'ro', k = s.kpi, n = (x: number) => x.toLocaleString(ro ? 'ro-RO' : 'en-GB')
  const fans = (x: number) => count(lang, x, n(x), 'fan', ro ? 'fani' : 'fans')
  if (topic === 'plan' && planOf(s).length) return plan(s, lang)
  if (!m || !k.calls) return ro ? 'Camera e goală încă: n-a ales nimeni, deci nu știm nici ce cred fanii. Pornește fanii simulați sau arată-i publicului codul QR.' : "The room is still empty: nobody has chosen, so there is no fans' guess either. Start the simulated fans or show the QR code to the audience."
  if (!calls(m) && ['forecast', 'gap', 'money', 'compare', 'other'].includes(topic)) return ro ? `La „${m.question.ro}” n-a ales încă nimeni, deci nu conduce nimeni.` : `Nobody has answered "${m.question.en}" yet, so nobody leads.`
  const by = [...m.outcomes].sort((a, b) => b.p - a.p), top = leader(m), second = by.find(o => o !== top)!, name = (o: Outcome) => inText(o, lang)
  const heads = [...m.outcomes].sort((a, b) => b.backers - a.backers)[0], hot = sleeper(m)
  const state = m.status === 'resolved'
    ? (ro ? `„${m.question.ro}” s-a închis: a câștigat ${name(top)}. La final avea ${pct(top.p)}% la „Ce cred fanii”.` : `"${m.question.en}" is closed: ${name(top)} won. The fans' guess for it was ${pct(top.p)}% by the end.`)
    : (ro ? `La întrebarea „${m.question.ro}” conduce ${name(top)}, cu ${pct(top.p)}% la „Ce cred fanii”. Urmează ${name(second)}, cu ${pct(second.p)}%.` : `On "${m.question.en}" ${name(top)} leads with ${pct(top.p)}% in the fans' guess. ${name(second)} follows with ${pct(second.p)}%.`)
  const gap = ro
    ? `Cei mai mulți fani au ales ${name(heads)}: ${pct(backing(m, heads))}%${heads === top ? '' : `, față de ${pct(heads.p)}% la „Ce cred fanii”`}.${hot ? ` Surpriza e ${name(hot)}: au ales așa mai mulți fani decât se așteptau chiar ei (${pct(backing(m, hot))}% față de ${pct(hot.guess!)}%).` : ''}`
    : `${name(heads)} was chosen by the most fans: ${pct(backing(m, heads))}%${heads === top ? '' : `, against ${pct(heads.p)}% in the fans' guess`}.${hot ? ` The sleeper is ${name(hot)}: more fans chose it than they expected themselves (${pct(backing(m, hot))}% against ${pct(hot.guess!)}%).` : ''}`
  const e = s.ears[0], x = s.spreaders[0]
  const r = m.pulse, tested = r && r.n > 0
  if (topic === 'reach' && !r?.reach) return ro ? `Aici nu se testează o combinație de artiști. ${state}` : `This question does not test a line-up. ${state}`
  if (topic === 'moment' && !r?.peak.some(x => x !== null)) return ro ? `Aici nu e nimic de ascultat sau de privit, deci nu există un moment anume. ${state}` : `There is nothing to hear or see here, so there is no single moment. ${state}`
  if (tested) switch (topic) {
    case 'verdict': return m.status === 'resolved' ? `${state} ${ro ? `Verdictul testului fusese ${VERDICT[r.verdict.v].ro}.` : `The verdict of the test had been ${VERDICT[r.verdict.v].en}.`} ${reason(m, lang)}` : ro ? `Verdict pentru „${m.question.ro}”: ${VERDICT[r.verdict.v].ro}. ${[reason(m, 'ro'), hold(m, 'ro')].filter(Boolean).join(' ')}` : `Verdict for "${m.question.en}": ${VERDICT[r.verdict.v].en}. ${[reason(m, 'en'), hold(m, 'en')].filter(Boolean).join(' ')}`
    case 'quality': {
      const i = byTrust(r)[0], a = pct(r.heads[i]), b = pct(r.headsT[i])
      return ro ? `${r.trusted} din ${fans(r.n)} sunt de încredere: chiar au ascultat sau s-au uitat înainte să aleagă.${gone(r, 'ro')} Între ei, ${m.outcomes[i].name.ro} are ${b}%${a === b ? ', la fel ca între toți.' : `; între toți are ${a}%.`}`
        : `${r.trusted} of ${r.n} fans are trusted: they really listened or looked before they chose.${gone(r, 'en')} Among them ${m.outcomes[i].name.en} has ${b}%${a === b ? ', the same as among everybody.' : `; among everybody it has ${a}%.`}`
    }
    case 'segment': {
      const by = r.seg.age.length ? 'age' as const : 'type' as const, list = r.seg[by], g = fanGroup(m)
      if (!list.length) return ro ? 'Încă nu există două grupuri de cel puțin 10 fani. Grupurile mai mici rămân ascunse.' : 'There are no two groups of at least 10 fans yet. Smaller groups stay hidden.'
      return `${list.filter(x => x.g >= 0).map(x => { const i = x.heads.indexOf(Math.max(...x.heads)); return `${group(by, x.g, lang)}: ${inText(m.outcomes[i], lang)}, ${pct(x.heads[i])}%` }).join('. ')}. ${g ? (ro ? `${people(g.by, g.g, 'ro')} sunt cei mai convinși: ${pct(g.share)}% aleg ${inText(m.outcomes[g.o], 'ro')}.` : `${people(g.by, g.g, 'en')} are the most convinced: ${pct(g.share)}% pick ${m.outcomes[g.o].name.en}.`) : (ro ? 'Niciun grup nu iese clar în față.' : 'No group clearly stands out.')}`
    }
    case 'moment': {
      const i = byTrust(r).find(x => r.peak[x] !== null)
      if (i === undefined) break
      const at = r.peak[i]!, what = m.kind === 'poster' ? null : atSecond(m, i, at, lang)
      if (m.kind === 'poster') return ro ? `La ${inText(m.outcomes[i], 'ro')}, cei mai mulți fani se uită întâi ${zoneName(at, 'ro')}. Acolo trebuie pus ce e mai important.` : `On ${m.outcomes[i].name.en} most fans look first at the ${zoneName(at, 'en').replace('just ', 'spot just ')}. The most important thing should stand there.`
      return ro ? `${inText(m.outcomes[i], 'ro')} prinde cel mai tare la secunda ${sec(at, 'ro')}${what ? `: ${what}` : ''}. Pune momentul ăsta în varianta scurtă.` : `${m.outcomes[i].name.en} grabs people most at second ${at}${what ? `: ${what}` : ''}. Put that moment into the short version.`
    }
    case 'reach': if (r.reach) {
      const b = r.reach.best
      return `${r.reach.sets.map((x, i) => `${m.outcomes[i].name[lang]}: ${pct(x.reach)}%`).join(', ')}. ${ro ? `Atâția fani găsesc cel puțin un artist dorit. Cei trei care ajung la cei mai mulți sunt ${b.acts.map(i => m.acts![i].name.ro).join(', ')}, cu ${pct(b.reach)}%.` : `That many fans find at least one act they want. The three that reach the most are ${b.acts.map(i => m.acts![i].name.en).join(', ')}, with ${pct(b.reach)}%.`}`
    }
  }
  switch (topic) {
    case 'gap': case 'compare': return `${state} ${gap}`
    case 'first': return e
      ? (ro ? `Urechea de aur e ${e.handle}${e.sim ? ' (fan simulat)' : ''}: a ales ${inText(e.best, 'ro')}, câștigătorul adevărat, când fanii îi dădeau doar ${pct(e.best.p)}%. Contează doar întrebările închise.` : `The Golden Ear is ${e.handle}${e.sim ? ' (a simulated fan)' : ''}: they chose ${e.best.name.en}, the real winner, while the fans' guess was only ${pct(e.best.p)}%. Only closed questions count.`)
      : (ro ? 'Clasamentul se umple după ce închizi prima întrebare. Abia atunci se știe cine a ales câștigătorul când puțini se așteptau la el.' : 'The ranking fills when you close the first question. Only then does anyone know who chose the real winner while only few expected it.')
    case 'spread': return x
      ? (ro ? `${fans(k.invited)} din ${n(k.fans)} au venit printr-un prieten. Prieteni aduși de un fan: ${kFactor(k).toFixed(1).replace('.', ',')}. Cel mai mult a adus ${x.handle}${x.sim ? ' (fan simulat)' : ''}: ${x.direct} direct, ${x.reach} cu tot cu prietenii lor.` : `${fans(k.invited)} of ${n(k.fans)} came through a friend. Friends each fan brings: ${kFactor(k).toFixed(1)}. ${x.handle}${x.sim ? ' (a simulated fan)' : ''} brought the most: ${x.direct} directly, ${x.reach} along the whole chain.`)
      : (ro ? 'Nimeni nu a adus încă un prieten. Invitațiile apar după ce un fan trimite linkul lui.' : 'Nobody has brought a friend yet. Invites show up once a fan shares their link.')
    case 'fans': return ro
      ? `${whoIsReal(s, 'ro')} Au dat ${count('ro', k.calls, n(k.calls), 'răspuns', 'răspunsuri')}. De câte ori au spus că vor mai mult (să asculte din nou, să vadă filmul sau să vină): ${n(k.wants)}. E o intenție, nu o vânzare.`
      : `${whoIsReal(s, 'en')} They gave ${count('en', k.calls, n(k.calls), 'answer', 'answers')}. ${n(k.wants)} times a fan said they would act: play it again, see it or come for it. It is an intention, not a sale.`
    case 'money': return template(s, m.id, lang).join('\n')
    case 'other': return ro
      ? `AI-ul nu răspunde acum, așa că spun doar ce știe camera. SPOILER e un joc gratuit: fanii aleg ce le place și spun dacă vor alege așa și ceilalți. ${state}`
      : `The AI is not answering right now, so here is what the room itself knows. SPOILER is a free game: fans choose a favourite and say whether the others will choose it too. ${state}`
    default: return `${state} ${gap}`
  }
}

/** Which chart belongs to a topic when the model names none, and what our code adds. Two at most. */
export function figures(s: Snapshot, topic: Topic, m: Market | null, question: string): Figure[] {
  const at = m?.id ?? null, p = plain(question)
  const type = /playlist|radio|\btv\b|short video|live show|follow|concert|clipuri|urmares/.test(p)
  const KIND: Record<Topic, FigureKind> = { forecast: 'line', gap: 'heads', compare: 'heads', quality: 'trusted', moment: 'moments', segment: 'groups', reach: 'reach', spread: 'tree', first: 'ears', verdict: 'heads', money: 'heads', fans: 'line', other: 'line', plan: 'plan' }
  const nth = [...p.matchAll(/\b(?:questions?|intrebar(?:ea|ile|i)|q)\s*(\d)(?:\s*(?:and|si|vs|or|sau|with|cu)\s*(?:question|intrebarea|q)?\s*(\d))?/g)].flatMap(x => [x[1], x[2]]).map(x => s.markets[Number(x) - 1]?.id).filter(Boolean)
  const two = [...new Set(nth)]
  if (two.length > 1 && drawable({ kind: 'pair', market: two[0], other: two[1] }, s)) return [{ kind: 'pair', market: two[0], other: two[1] }]
  const r = m?.pulse, own: Figure = { kind: m?.kind === 'lineup' && (topic === 'verdict' || topic === 'money') ? 'reach' : KIND[topic], market: topic === 'plan' ? null : at }
  if (own.kind === 'groups') own.arg = type && r?.seg.type.length || !r?.seg.age.length ? 'type' : 'age'
  // The topic's own chart, or the nearest one that has something to show.
  const main = [own, { kind: 'heads', market: at } as Figure].find(f => drawable(f, s))
  if (!main) return []
  // Jokers changed the picture: the host should see that without asking.
  const moved = r && ['forecast', 'verdict', 'money'].includes(topic) && r.heads.some((h, i) => Math.abs(pct(h) - pct(r.headsT[i])) >= 5)
  return moved && main.kind !== 'reach' ? [main, { kind: 'trusted', market: at }] : [main]
}

/** What the host touched, if the request says so and it is really there. */
export function aboutOf(x: unknown, s: Snapshot): About | null {
  if (!x || typeof x !== 'object') return null
  const a = x as Record<string, unknown>, whole = (v: unknown) => (Number.isInteger(v) && (v as number) >= -1 && (v as number) < 1000 ? v as number : undefined)
  if (!FIGURES.includes(a.kind as FigureKind)) return null
  const market = typeof a.market === 'string' ? a.market : null
  const f: About = { kind: a.kind as FigureKind, market, ...((a.arg === 'age' || a.arg === 'type') && { arg: a.arg }), ...(typeof a.other === 'string' && { other: a.other }) }
  if (!drawable(f, s)) return null
  for (const k of ['i', 'o', 'g'] as const) { const v = whole(a[k]); if (v !== undefined) f[k] = v }
  if (typeof a.fan === 'string') f.fan = a.fan.slice(0, 40)
  return f
}
export const topicFor: Record<FigureKind, Topic> = { line: 'forecast', heads: 'gap', trusted: 'quality', moments: 'moment', groups: 'segment', reach: 'reach', tree: 'spread', zero: 'spread', ears: 'first', makers: 'fans', pair: 'forecast', plan: 'plan' }
/** Is it one point of a chart, or the chart as a whole? */
export const isPoint = (a: About) => a.i !== undefined || a.o !== undefined || a.g !== undefined || a.fan !== undefined
export { cut, pointOf, type About, type Figure, type FigureKind }

/** A chart explained in three sentences: how to read it, what stands out now, what to do with it. */
export function explain(f: Figure, s: Snapshot, lang: Lang): [string, string, string] {
  const ro = lang === 'ro', t = (en: string, rom: string) => (ro ? rom : en), m = s.markets.find(x => x.id === f.market) ?? null, r = m?.pulse
  if (f.kind === 'plan') { const [a, ...b] = split(plan(s, lang), s), next = planOf(s).find(x => x.v === 'rework'); return [howTo(f, s, lang), [a, ...b].join(' '), next ? t(`Start with question ${next.n}: ${reason(next.m, 'en')}`, `Începe cu întrebarea ${next.n}: ${reason(next.m, 'ro')}`) : t('Show the ready ones to your team first.', 'Arată-i echipei întâi ce e gata.')] }
  if (!m) {
    const who = f.kind === 'ears' ? s.ears[0]?.handle : f.kind === 'makers' ? s.makers[0]?.handle : s.spreaders[0]?.handle
    return [howTo(f, s, lang), boardLine(f, s, lang), f.kind === 'ears' || f.kind === 'makers' ? t(`Let ${who} hear the next test first.`, `Dă-i lui ${who} următorul test înaintea tuturor.`) : t(`Give the next release first to ${who}.`, `Dă următoarea lansare întâi lui ${who}.`)]
  }
  const top = r && r.n ? m.outcomes[byTrust(r)[0]] : leader(m), v = r?.verdict
  const act = m.status === 'resolved' ? t('Ask the fans who knew it first before your next release.', 'Întreabă-i pe cei care au știut primii înainte de următoarea lansare.') : !v || !r?.n ? t(`Invite more fans: the next answers show whether ${top.name.en} stays in front.`, `Mai cheamă fani: următoarele răspunsuri arată dacă ${top.name.ro} rămâne în față.`)
    : v.v === 'invest' ? t(`Invest in ${m.outcomes[v.o!].name.en}.`, `Investește în ${inText(m.outcomes[v.o!], 'ro')}.`)
      : v.v === 'rework' ? t(`Rework ${m.outcomes[v.o ?? byTrust(r)[0]].name.en} before you decide.`, `Refă ${inText(m.outcomes[v.o ?? byTrust(r)[0]], 'ro')} înainte să decizi.`)
        : v.v === 'drop' ? t('Drop these options and test a new one.', 'Renunță la variantele astea și testează una nouă.') : t('Wait for at least 20 fans who count.', 'Așteaptă cel puțin 20 de fani care contează.')
  const out = (b: string, c = act): [string, string, string] => [howTo(f, s, lang), b, c]
  switch (f.kind) {
    case 'heads': { const o = [...m.outcomes].sort((a, b) => Math.abs(pct(backing(m, b)) - pct(b.p)) - Math.abs(pct(backing(m, a)) - pct(a.p)))[0]; return out(pointOf({ ...f, o: m.outcomes.indexOf(o) }, s, lang)!) }
    case 'trusted': return r ? out(split(engine(s, 'quality', m, lang), s).filter((_, i, a) => i === 0 || i === a.length - 1).join(' '), r.headsT.indexOf(Math.max(...r.headsT)) === r.heads.indexOf(Math.max(...r.heads)) ? act : t('Go by the lower row: it changes who is first.', 'Uită-te la rândul de jos: acolo se schimbă primul loc.')) : out(split(engine(s, 'gap', m, lang), s)[0])
    case 'moments': { const [a, ...rest] = split(engine(s, 'moment', m, lang), s); return out([a, ...rest.slice(0, -1)].join(' '), rest.at(-1) ?? act) }
    case 'groups': { const g = fanGroup(m); return g ? out(t(`${people(g.by, g.g, 'en')} stand out: ${pct(g.share)}% of them pick ${m.outcomes[g.o].name.en}, against ${pct(r!.headsT[g.o])}% of all trusted fans.`, `${people(g.by, g.g, 'ro')} ies în evidență: ${pct(g.share)}% aleg ${inText(m.outcomes[g.o], 'ro')}, față de ${pct(r!.headsT[g.o])}% dintre toți fanii de încredere.`), t(`Show ${m.outcomes[g.o].name.en} to them first.`, `Arată-le lor întâi ${inText(m.outcomes[g.o], 'ro')}.`)) : out(t('The groups choose alike: none is clearly more convinced.', 'Grupurile aleg la fel: niciunul nu e clar mai convins.')) }
    case 'reach': return out(engine(s, 'reach', m, lang), reason(m, lang))
    case 'pair': { const b = s.markets.find(x => x.id === f.other)!, l = (x: Market) => `${leader(x).name[lang]} ${pct(leader(x).p)}%`; return out(t(`In front: ${l(m)} and ${l(b)}.`, `În față: ${l(m)} și ${l(b)}.`)) }
    default: return out(engine(s, 'forecast', m, lang).match(/^[\s\S]*?%[^%]*%\./)?.[0] ?? engine(s, 'forecast', m, lang))
  }
}

/** Questions where a wrong word does harm get our own answer, the same every time, and no model. */
const FIXED: [RegExp, [string, string]][] = [
  [/gambl|\bbet(s|ting)?\b|\bwager|casino|lotter|\blegal|illegal|\blaw\b|\bpariu|\bpariez|noroc|cazino|loterie|\bilegal|\blege[a]?\b/, [
    'There is nothing to put in and nothing to lose. A fan chooses a favourite and taps how many others will choose it too. Being right earns a mark of honour, nothing else. Pulse is separate: it comes from listening, feedback and friends, never from being right. It opens small rewards and has no cash value. Fans under 18 cannot open a reward marked 18+. Whether a law applies to your event is a question for your lawyer.',
    'Aici nu pui nimic și n-ai ce pierde. Un fan alege ce îi place și spune câți dintre ceilalți vor alege la fel. Dacă nimerește, primește o insignă și atât. Pulsul e separat: vine din ascultat, feedback și prieteni, niciodată din faptul că ai avut dreptate. Deschide recompense mici și nu se schimbă în bani. Fanii sub 18 ani nu pot deschide o recompensă marcată 18+. Dacă evenimentului tău i se aplică vreo lege, asta e o întrebare pentru avocat.']],
  [/privacy|gdpr|personal data|what data (do|is)|which data|collect|confidentialit|date(le)? personale|\bce date\b|colect/, [
    'Nobody gives a name, an e-mail or a phone number. A fan is a nickname and a random key kept in their own browser. The room stores what a fan chose, how many others they expected to choose it, their Pulse, who invited whom, which seconds of a test were played and the tags a fan chose. Age band and how they follow music are stored only if the fan says so, and a group shows only from 10 fans. Resetting the room deletes everything.',
    'Nimeni nu dă nume, e-mail sau telefon. Un fan e o poreclă și o cheie aleatoare ținută în browserul lui. Camera păstrează ce a ales fiecare fan, câți credea că vor alege la fel, Pulsul, cine pe cine a invitat, ce secunde dintr-un test au fost redate și etichetele alese. Grupa de vârstă și felul în care urmărește muzica se păstrează doar dacă fanul le spune, iar un grup apare doar de la 10 fani. Resetarea camerei șterge tot.']],
]
/** The second number of every chart has to mean the same each time somebody asks. */
const GUESS: [RegExp, [string, string]] = [/\b(?:mean|explain|inseamna|explica)\b.*(?:fans'? guess|ce cred fanii)|(?:fans'? guess|ce cred fanii).*\b(?:mean|inseamna)\b|\b(?:what is|what's|ce e|ce este|ce arata) (?:the |a )?\W*(?:fans'? guess|ce cred fanii)\W*$/, [
  'After choosing, every fan answers one more question: will the other fans choose it too? A few, about half, or almost everyone. The fans\' guess puts these answers together and shows how much fans expect the others to choose each option. All options start at 33%. The other number, “Fans chose it”, is the share of fans who really chose it. The guess is what this crowd expects, not a promise and not sales.',
  'După ce alege, fiecare fan mai răspunde la o întrebare: o vor alege și ceilalți? Câțiva, cam jumătate sau aproape toți. „Ce cred fanii” adună răspunsurile astea și arată cât de mult se așteaptă fanii ca ceilalți să aleagă fiecare variantă. Toate pornesc de la 33%. Celălalt număr, „Câți au ales”, arată câți fani au ales-o de fapt. E ce crede publicul din cameră, nu o promisiune și nu vânzări.']]
export const fixed = (q: string, lang: Lang) => [...FIXED, GUESS].find(([r]) => r.test(plain(q)))?.[1][lang === 'ro' ? 1 : 0] ?? null

/** The fan or the act a question names: then the answer is about that one, not about the whole board. */
export function nameIn(q: string, s: Snapshot, m: Market | null): About | null {
  const p = ` ${plain(q).replace(/[^\p{L}\p{N}]+/gu, ' ')} `, has = (n: string) => p.includes(` ${plain(n).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `)
  const fan = [...s.spreaders, ...s.ears, ...s.makers].find(f => has(f.handle))
  if (fan) return { kind: 'zero', market: null, fan: fan.code }
  for (const x of m?.pulse?.reach ? [m] : s.markets.filter(x => x.pulse?.reach)) {
    const i = x.acts!.findIndex(a => has(a.name.en) || has(a.name.ro) || has(a.name.en.replace(/^The /, '')))
    if (i >= 0) return { kind: 'reach', market: x.id, i }
  }
  return null
}

/** Asks how solid the result is, not what to do. */
export const howSure = (q: string) => /\bsure\b|certain|sigur/.test(plain(q))
/** The first sentence of an answer, written here: it stands on the screen at once and is always right. The model goes on from it. Empty where a question can mean too many things. */
export function opening(s: Snapshot, topic: Topic, m: Market | null, lang: Lang, question = ''): string {
  if (topic === 'plan') return planOf(s).length ? plan(s, lang) : ''
  if (['fans', 'quality'].includes(topic) && s.kpi.fans && asksReal(question)) return whoIsReal(s, lang)
  if (!m || !calls(m)) return ''
  const by = [...m.outcomes].sort((a, b) => b.p - a.p), ro = lang === 'ro', n = (o: Outcome) => inText(o, lang)
  if (topic === 'first' && s.ears.length && /\b(?:who|cine)\b/.test(plain(question))) return split(engine(s, topic, m, lang), s)[0]
  if (topic === 'gap' && disagree(question)) {
    const [a, b] = byVotes(m), most = m === divided(s)
    return ro ? `${most ? 'Cel mai împărțiți sunt fanii la întrebarea' : 'La întrebarea'} „${m.question.ro}”: ${pct(backing(m, a))}% au ales ${n(a)}, iar ${pct(backing(m, b))}% au ales ${n(b)}.`
      : `${most ? 'Fans are most divided on' : 'On'} "${m.question.en}": ${pct(backing(m, a))}% chose ${n(a)} and ${pct(backing(m, b))}% chose ${n(b)}.`
  }
  if (topic === 'verdict' && m.status === 'open' && m.pulse?.n && howSure(question)) return [reason(m, lang), hold(m, lang)].filter(Boolean).join(' ')
  if (m.status === 'resolved' || ['verdict', 'money'].includes(topic) && m.pulse?.n) return ['verdict', 'money', 'forecast'].includes(topic) ? template(s, m.id, lang)[0] : ''
  if (topic === 'forecast') return ro ? `Conduce ${n(by[0])}, cu ${pct(by[0].p)}% la „Ce cred fanii”. Urmează ${n(by[1])}, cu ${pct(by[1].p)}%.` : `${n(by[0])} leads with ${pct(by[0].p)}% in the fans' guess. ${n(by[1])} follows with ${pct(by[1].p)}%.`
  if (topic === 'reach' && m.pulse?.reach) { const r = m.pulse.reach.sets; return pointOf({ kind: 'reach', market: m.id, o: r.indexOf(r.reduce((a, b) => (b.reach > a.reach ? b : a))) }, s, lang)! }
  if (topic === 'segment') {
    const asked = m.outcomes.findIndex(o => where(plain(question), o) >= 0)
    if (asked >= 0) {
      const all = (['age', 'type'] as const).flatMap(by => (m.pulse?.seg[by] ?? []).filter(g => g.g >= 0).map(g => ({ by, g }))).sort((a, b) => b.g.heads[asked] - a.g.heads[asked])[0]
      return !all ? '' : ro ? `${people(all.by, all.g.g, 'ro')} aleg cel mai des ${n(m.outcomes[asked])}: ${pct(all.g.heads[asked])}% dintre ei, față de ${pct(m.pulse!.headsT[asked])}% dintre toți fanii de încredere.` : `${people(all.by, all.g.g, 'en')} pick ${n(m.outcomes[asked])} the most: ${pct(all.g.heads[asked])}% of them, against ${pct(m.pulse!.headsT[asked])}% of all trusted fans.`
    }
    const g = fanGroup(m)
    return g ? (ro ? `${people(g.by, g.g, 'ro')} sunt cei mai convinși: ${pct(g.share)}% aleg ${n(m.outcomes[g.o])}.` : `${people(g.by, g.g, 'en')} are the most convinced: ${pct(g.share)}% pick ${n(m.outcomes[g.o])}.`) : ''
  }
  return ['quality', 'moment'].includes(topic) ? split(engine(s, topic, m, lang), s)[0] ?? '' : ''
}

/** Three next questions one step deeper than the answer. The room can answer all of them; none was just asked. */
export function follow(s: Snapshot, topic: Topic, m: Market | null, lang: Lang, asked: string[]): string[] {
  const t = (en: string, ro: string) => (lang === 'ro' ? ro : en)
  const by = m ? [...m.outcomes].sort((a, b) => b.p - a.p) : [], top = m ? leader(m).name[lang] : '', rival = by.find(o => o.name[lang] !== top)?.name[lang] ?? ''
  const hot = m && sleeper(m)?.name[lang], open = s.markets.find(x => x !== m && x.status === 'open'), ear = s.ears[0]?.handle, x = s.spreaders[0]?.handle
  const why = m && t(`Why is ${top} ahead of ${rival}?`, `De ce e ${top} peste ${rival}?`)
  const heads = hot ? t(`Why is ${hot} a sleeper?`, `De ce e ${hot} o surpriză?`) : t("Where do votes and the fans' guess differ?", 'Voturi și „Ce cred fanii”: unde diferă?')
  const money = t(`Is ${hot || top} worth the budget?`, `Merită ${hot || top} bugetul?`), risk = t('What is the risk in this forecast?', 'Care e riscul în prognoza asta?')
  const next = open && t(`Who leads question ${s.markets.indexOf(open) + 1}?`, `Cine conduce la întrebarea ${s.markets.indexOf(open) + 1}?`)
  const solid = t('How many of these fans are real?', 'Câți dintre fani sunt reali?'), knew = t('Who knew the last winner first?', 'La ultima întrebare, cine a știut primul?')
  const friends = x ? t(`How many people did ${x} bring?`, `Câți oameni a adus ${x}?`) : t('How do invites work?', 'Cum funcționează invitațiile?')
  const score = ear ? t(`How did ${ear} get to first place?`, `Cum a ajuns ${ear} pe primul loc?`) : t('How does Golden Ears work?', 'Cum funcționează Urechea de aur?')
  const act = t('How many fans would act on it?', 'Câți fani vor mai mult?'), k = t('How many friends does each fan bring?', 'Câți prieteni aduce un fan?')
  const r = m?.pulse?.n ? m.pulse : null, lineup = m?.kind === 'lineup', best = r?.reach && m!.acts![r.reach.best.acts.at(-1)!].name[lang]
  const verdict = r && t('Should we invest, rework or drop it?', 'Investim, refacem sau renunțăm?'), fans20 = r && (m!.kind === 'lineup' || m!.kind === 'poster' ? t('How many answers count?', 'Câte răspunsuri contează?') : t(`How many fans really ${took(m!, 'en')}?`, `Câți fani chiar ${took(m!, 'ro')}?`))
  const who = r && r.seg.age.length ? t(`Which age group likes ${top} most?`, `Ce grupă de vârstă preferă ${top}?`) : null
  const what = r && (lineup ? t('Which acts make the best line-up?', 'Ce artiști fac cea mai bună combinație?') : r.peak.some(x => x !== null) ? (m!.kind === 'poster' ? t('Where do fans look first?', 'Unde se uită întâi fanii?') : t('Which second grabs people most?', 'La ce secundă prinde cel mai tare?')) : null)
  const redo = planOf(s).find(x => x.v === 'rework'), x2 = redo && redo.m.outcomes[redo.o].name[lang], all = planOf(s).length > 1 ? t('Sum up all the questions.', 'Rezumă-mi toate întrebările.') : null
  const sec2 = what, adds = best ? t(`What does ${best} add to the line-up?`, `Ce aduce ${best} în combinație?`) : null
  const chain: Record<Topic, (string | null | undefined)[]> = {
    plan: [x2 && t(`Why should we rework ${x2}?`, `De ce să refacem ${x2}?`), money, fans20, next],
    forecast: [verdict ?? why, what ?? heads, next, why, money], gap: [money, why, risk, next], compare: [heads, money, knew, risk], first: [score, friends, next, solid],
    verdict: [what, fans20, all, who], quality: [verdict, who, what, heads], segment: [verdict, sec2, money, friends], moment: [what, verdict, who, why], reach: [adds, verdict, who, money],
    spread: [k, friends, solid, knew], fans: [act, friends, why, knew], money: [risk, act, all, heads], other: [why, money, friends, solid],
  }
  const old = asked.map(plain), done = new Set<Topic>(asked.map(topicOf).filter(t => ['plan', 'verdict', 'quality', 'segment', 'moment', 'reach'].includes(t)))
  return [...new Set([...chain[topic], verdict, what, who, fans20, why, next, knew, solid])].filter((q): q is string => !!q && !old.includes(plain(q)) && !done.has(topicOf(q))).slice(0, 3)
}
