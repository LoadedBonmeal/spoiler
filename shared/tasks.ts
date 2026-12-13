// What the admin can ask the AI to prepare. The AI prepares, a person confirms: nothing here changes a room.
//
// How the panel uses it
//   1. tasksFor(snap) gives the cards of this room, its own trade first. Only tasks the room can do are in it.
//   2. POST /api/<room>/admin/task { task, market?, text?, lang } answers with a Draft. The same drafts come from draftOf() here, without any model.
//   3. Show draft.why, the fields as inputs (key = name of the input), draft.text as a document, draft.votes once below. draft.wait says why there is nothing to confirm yet.
//   4. On "Confirm": const call = callOf(draft, values); admin(call.path, call.body). values holds what was typed, by field key; what is missing keeps the draft's value.
//   5. On "Copy": copyOf(draft, edited text). It ends with the votes line.
// A field's key is its path in call.body: "outcomes.0.name.ro". callOf puts the typed value back at that path, as the endpoint wants it.
import { backed, numbers, ofSims, ownNumbers, sentences, sheet, stale, tidy, titles, trueLeader } from './ask.ts'
import { fanGroup, hold, inText, lowFirst, people, plan, planOf, reason, took, VERDICT, verdicts, wouldDo } from './brief.ts'
import { zoneName } from './figures.ts'
import { count, pct, points, type Lang, type Letter, type Market, type Snapshot, type Text, type Vertical } from './game.ts'
import { REWARDS, type Media, type Reward } from './pulse.ts'
import { CHANGE, WHY } from './tags.ts'

export type TaskKind = 'test' | 'act' | 'text'
/** One card. market: the question it starts from, markets: all it could use, pick: why that one. needs: the admin has to write something first. own: belongs to this company's trade. */
export interface Task { id: string; icon: string; kind: TaskKind; title: Text; about: Text; own: boolean; market: string | null; markets: string[]; pick: Text | null; needs?: 'text' }
/** lang: this field holds one language of a text, its sister key holds the other. group: the option it belongs to. need: may not be empty. */
export interface Field {
  key: string; label: string; type: 'line' | 'number' | 'choice'; value: string | number
  lang?: Lang; group?: Letter; need?: true; max?: number; min?: number; step?: number
  times?: number                                            // shown in seconds, sent in milliseconds: 1000
  options?: { value: string | number; label: string }[]
}
export interface Call { path: 'market' | 'resolve' | 'daily' | 'rewards'; body: Record<string, unknown> }
export interface Doc { title: string; body: string[]; table?: { head: string[]; rows: string[][] } }
export interface Draft {
  id: string; kind: TaskKind; title: string; market: string | null; why: string
  wait?: string            // too few votes, or no room for another question: then there is no call
  fields: Field[]; call?: Call; text?: Doc
  ai: boolean              // a model wrote some of it
  votes: string | null     // "64 fans voted, 60 simulated": shown once, at the end
  keep?: number[]          // paragraphs a model may not touch
}
export type Values = Record<string, string | number>

/** What admin/market accepts, see worker/index.ts. */
export const MAX = { question: 80, context: 120, criterion: 60, name: 28, note: 60, act: 24 } as const
const MOST = 12, ENOUGH = 20, CUT = 8000

const T = (en: string, ro = en): Text => ({ en, ro })
const on = (f: (l: Lang) => string): Text => ({ en: f('en'), ro: f('ro') })
/** Cut at a word, so that a text always fits its field. */
export const fit = (t: string, max: number) => (t.length <= max ? t : t.slice(0, max + 1).replace(/\s+\S*$/, '').slice(0, max).replace(/[\s,;:·-]+$/, ''))
const num = (n: number, lang: Lang) => (lang === 'ro' ? String(n).replace('.', ',') : String(n))
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const and = (a: string[], lang: Lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${lang === 'ro' ? 'și' : 'and'} ${a.at(-1)}`)

/** "64 fans voted, 60 simulated": on this question, or in the whole room. */
export function votesLine(s: Snapshot, m: Market | null, lang: Lang): string | null {
  const n = m?.pulse?.n ?? s.kpi.callers, sim = m?.pulse?.sim ?? Math.min(s.kpi.sim, n)
  if (!n) return null
  const all = count(lang, n, String(n), 'fan', lang === 'ro' ? 'fani' : 'fans')
  return lang === 'ro' ? `${all} ${n === 1 ? 'a' : 'au'} votat${sim ? `, ${sim} ${sim === 1 ? 'simulat' : 'simulați'}` : ''}` : `${all} voted${sim ? `, ${sim} simulated` : ''}`
}

// ------------------------------------------------------------- what a question says

const score = (m: Market, i: number) => m.pulse?.reach?.sets[i]?.reach ?? (m.pulse?.n ? m.pulse.headsT[i] : m.outcomes[i].p)
/** Options from the strongest down. "Neither" of a duel is an answer, not an option. */
const ranked = (m: Market) => m.outcomes.map((_, i) => i).filter(i => m.kind !== 'duel' || i < 2).sort((a, b) => score(m, b) - score(m, a) || a - b)
const gap = (m: Market) => { const [a, b] = ranked(m); return pct(score(m, a)) - pct(score(m, b)) }
const enough = (m: Market) => (m.pulse?.trusted ?? 0) >= ENOUGH
/** The channel as a name: "THE MOTANS Official" is THE MOTANS. */
const by = (x?: Media | null) => x?.by?.replace(/\s+official$/i, '')
const clip = (m: Market, i: number) => { const x = m.outcomes[i].media; return x?.id ? x : null }      // a locked question hides its clips
/** Plays the same way: two ads or two trailers are films, two songs are hooks. */
const family = (m: Market) => (m.kind === 'duel' ? (m.vertical === 'music' ? 'hook' : 'teaser') : m.kind)
const plays = (m: Market) => ['hook', 'teaser'].includes(family(m)) && ranked(m).every(i => clip(m, i))
const cuttable = (m: Market) => plays(m) && clip(m, ranked(m)[0])!.src === 'yt'

/** Where fans tapped most, in ms of the clip, at least 2.5 seconds apart. Filled up to three with places nobody has tapped yet. */
export function moments(heat: number[], dur: number): { at: number; tapped: boolean }[] {
  const out: { at: number; tapped: boolean }[] = [], add = (at: number, tapped: boolean) => { if (out.length < 3 && out.every(y => Math.abs(at - y.at) >= 2500)) out.push({ at, tapped }) }
  for (const [b] of [...heat.entries()].filter(([, h]) => h > 0).sort((x, y) => y[1] - x[1] || x[0] - y[0])) add(((b + 0.5) * dur) / heat.length, true)
  for (const x of [1000, dur / 2, dur, dur * 0.75, dur * 0.25, dur + 3000, dur + 6000]) add(x, false)
  return out.sort((a, b) => a.at - b.at)
}

interface X { s: Snapshot; m: Market; lang: Lang; t: (en: string, ro: string) => string; rewards: Reward[]; words: string; slug: string }
interface Made { why: string; call?: Call; fields?: Field[]; text?: Doc; keep?: number[] }
/** The sentences every document is made of. */
const say = ({ m, lang, t }: X) => {
  const r = m.pulse!, top = ranked(m), did = took(m, lang), n = (i: number) => (lang === 'ro' ? inText(m.outcomes[i], 'ro') : `“${m.outcomes[i].name.en}”`), share = (i: number) => `${pct(score(m, i))}%`
  const tags = (i: number, k = 2) => r.why[i].slice(0, k).map(([x, p]) => `${lang === 'ro' ? '„' : '“'}${WHY[m.kind][x][lang]}” (${p}%)`)
  const change = r.change.find(([x]) => x > 0), g = fanGroup(m), at = (i: number) => (m.kind === 'poster' ? null : r.peak[i])
  return {
    r, top, n, share, did, at,
    of: t(`of the fans who ${did}`, `dintre fanii care ${did}`),
    /** "4.7", and where that is in the whole video. */
    sec: (i: number) => (at(i) === null ? null : num(at(i)!, lang)),
    place: (i: number) => { const x = clip(m, i); return at(i) === null || x?.src !== 'yt' ? null : clock((x.from ?? 0) + at(i)! * 1000) },
    tags, want: (i: number) => (r.want[i] === null ? '' : t(`${r.want[i]}% of its fans ${wouldDo(m, 'en')}`, `${r.want[i]}% dintre cei care au ales așa ${wouldDo(m, 'ro')}`)),
    reasons: (i: number) => (r.why[i].length ? t(`The reasons its fans give most: ${tags(i).join(', ')}.`, `Motivele spuse cel mai des: ${tags(i).join(', ')}.`) : ''),
    change: change ? t(`The change fans ask for most: “${CHANGE[m.kind][change[0]].en}” (${change[1]}%).`, `Schimbarea cerută cel mai des: „${CHANGE[m.kind][change[0]].ro}” (${change[1]}%).`) : '',
    group: g && g.o === top[0] ? t(`${people(g.by, g.g, 'en')} like it most: ${pct(g.share)}% of them choose it.`, `${people(g.by, g.g, 'ro')} o preferă cel mai mult: ${pct(g.share)}% dintre ei aleg așa.`) : '',
  }
}
const few = ({ t }: X) => t('too few answers', 'prea puține răspunsuri')
const full = (a: (string | false | null | undefined)[]) => a.filter((x): x is string => !!x)
const doc = (title: string, body: (string | false | null | undefined)[], table?: Doc['table']): Doc => ({ title, body: full(body), ...(table && { table }) })

// ------------------------------------------------------------- new questions

const LABEL = { question: T('Question', 'Întrebare'), context: T('One line about it', 'Un rând despre ea'), criterion: T('What decides', 'Ce decide'), name: T('Name', 'Nume'), note: T('Short note', 'Notă scurtă') }
const pair = (key: string, v: Text, max: number, label: Text, lang: Lang, group?: Letter): Field[] =>
  (lang === 'ro' ? ['ro', 'en'] as const : ['en', 'ro'] as const).map(l => ({ key: `${key}.${l}`, label: label[lang], type: 'line', value: v[l], lang: l, max, ...(l === lang && { need: true as const }), ...(group && { group }) }))
interface Test { vertical: Vertical; kind: Market['kind']; question: Text; context: Text; criterion: Text; acts?: Market['acts']; outcomes: { name: Text; note: Text; media?: Media; acts?: number[] }[] }
/** A question ready for admin/market, with every text as a field. */
const test = (b: Test, lang: Lang, more: Field[] = []): Pick<Made, 'call' | 'fields'> => {
  const cut = (x: Text, max: number) => on(l => fit(x[l], max))
  const body = { ...b, question: cut(b.question, MAX.question), context: cut(b.context, MAX.context), criterion: cut(b.criterion, MAX.criterion), outcomes: b.outcomes.map(o => ({ ...o, name: cut(o.name, MAX.name), note: cut(o.note, MAX.note) })) }
  return {
    call: { path: 'market', body },
    fields: [...(['question', 'context', 'criterion'] as const).flatMap(k => pair(k, body[k], MAX[k], LABEL[k], lang)),
      ...body.outcomes.flatMap((o, i) => (['name', 'note'] as const).flatMap(k => pair(`outcomes.${i}.${k}`, o[k], MAX[k], LABEL[k], lang, 'ABC'[i] as Letter))), ...more],
  }
}
const would = (v: Vertical) => on(l => `${l === 'ro' ? 'câți fani' : 'share of fans who'} ${wouldDo({ vertical: v } as Market, l)}`)
const MOST_PICKS = T('most picks in this room', 'numărul de alegeri din camera asta')
/** Only what plays already goes into a new question. */
const media = (m: Market, i: number): Media => { const { src, id, dur, from, by, tall } = clip(m, i)!; return { src, id, dur, ...(from !== undefined && { from }), ...(by && { by }), ...(tall && { tall }) } }

/** The strongest option of each question of one family, best first, each video once. A sample the app made itself does not compete with real ones. */
function winners(s: Snapshot) {
  const by = new Map<string, Market[]>()
  for (const m of s.markets) if (plays(m) && enough(m) && clip(m, ranked(m)[0])!.src !== 'code') { const k = `${m.vertical} ${family(m)}`; by.set(k, [...(by.get(k) ?? []), m]) }
  return [...by.values()].map(ms => {
    const seen = new Set<string>()
    return ms.map(m => ({ m, i: m.winner ? m.outcomes.findIndex(o => o.id === m.winner) : ranked(m)[0] })).filter(({ m, i }) => clip(m, i))
      .sort((a, b) => score(b.m, b.i) - score(a.m, a.i)).filter(({ m, i }) => { const id = clip(m, i)!.id, is = seen.has(id) || seen.has(m.outcomes[i].name.en); seen.add(id); seen.add(m.outcomes[i].name.en); return !is })
  }).sort((a, b) => b.length - a.length)[0] ?? []
}

/** Three acts that reach the most fans and do not stand together yet. */
function trio(m: Market): number[] {
  const r = m.pulse!.reach!, has = (a: number[]) => m.outcomes.some(o => a.every(i => o.acts!.includes(i))), by = m.acts!.map((_, i) => i).sort((a, b) => r.acts[b] - r.acts[a] || a - b)
  if (!has(r.best.acts)) return r.best.acts
  for (const c of by.slice(2)) if (!has([by[0], by[1], c])) return [by[0], by[1], c]
  return [by[0], by[2], by[3]]
}

// ------------------------------------------------------------- the tasks

interface Base {
  icon: string; kind: TaskKind; title: Text; about: Text; needs?: 'text'
  /** Which questions it can use, which of them first, and why that one. Without fits it is about the whole room. */
  fits?: (m: Market) => boolean; rank?: (m: Market) => number; pick?: Text
  can?: (s: Snapshot) => boolean
  votes?: false                                             // stands without any votes
  make: (x: X) => Made
}
const open = (m: Market) => (m.status === 'open' ? 1000 : 0), sure = (m: Market) => open(m) + (enough(m) ? 500 : 0) + (m.pulse?.verdict.v === 'invest' ? 100 : 0) + gap(m)
const CLEAR = T('The clearest result among the open questions', 'Rezultatul cel mai clar dintre întrebările deschise'), LINEUP = T('The question about the line-up', 'Întrebarea despre line-up')
/** Some documents speak about one question of the company and no other, also after the admin has added more of the same kind. */
const asks = (m: Market, q: RegExp) => m.kind === 'plain' && q.test(m.question.en)
const film = (m: Market) => plays(m) && family(m) === 'teaser', ad = (m: Market) => film(m) && m.vertical === 'brand'

const BASE: Record<string, Base> = {
  rematch: {
    icon: 'versus', kind: 'test', title: T('Rematch of the top two', 'Revanșă între primele două'), about: T('The two strongest options of a question, head to head.', 'Cele mai bune două variante ale unei întrebări, față în față.'),
    fits: m => plays(m) && m.kind !== 'duel', rank: m => open(m) - gap(m), pick: T('The closest result among the open questions', 'Rezultatul cel mai strâns dintre întrebările deschise'),
    make: x => {
      const { m, t, lang } = x, [a, b] = ranked(m), d = gap(m), close = d < (m.pulse?.verdict.need ?? 10), w = say(x)
      return {
        why: close ? t(`${w.n(a)} and ${w.n(b)} are ${d ? `only ${points('en', d)} apart` : 'level'}. With just these two, fans have to choose.`, `Între ${w.n(a)} și ${w.n(b)} ${d ? `sunt doar ${points('ro', d)}` : 'e egalitate'}. Când rămân doar ele, fanii trebuie să aleagă.`)
          : t(`${w.n(a)} is already ${points('en', d)} ahead of ${w.n(b)}. A rematch shows whether that holds without the third option.`, `${w.n(a)} are deja un avans de ${points('ro', d)} față de ${w.n(b)}. Revanșa arată dacă rămâne așa fără a treia variantă.`),
        ...test({
          vertical: m.vertical, kind: 'duel', criterion: would(m.vertical),
          question: on(l => `${l === 'ro' ? 'Revanșă' : 'Rematch'}: ${m.outcomes[a].name[l]} ${l === 'ro' ? 'sau' : 'or'} ${m.outcomes[b].name[l]}?`),
          context: T('Same clips, only these two. Which one stays with you?', 'Aceleași clipuri, doar ele două. Care îți rămâne în cap?'),
          outcomes: [a, b].map(i => ({ name: m.outcomes[i].name, note: neutral(m, i), media: media(m, i) })),
        }, lang),
      }
    },
  },
  best: {
    icon: 'trophy', kind: 'test', title: T('Best of the winners', 'Cea mai bună dintre câștigătoare'), about: T('The favourites of three questions against each other.', 'Favoritele din trei întrebări, una împotriva alteia.'), can: s => winners(s).length >= 3,
    make: ({ s, t, lang, slug }) => {
      const w = winners(s).slice(0, 3), v = w[0].m.vertical
      return {
        why: t(`${and(w.map(({ m, i }) => `${m.outcomes[i].name.en} (${pct(score(m, i))}%)`), 'en')} came first in their own questions, but never met.`, `${and(w.map(({ m, i }) => `${inText(m.outcomes[i], 'ro')} (${pct(score(m, i))}%)`), 'ro')} sunt pe primul loc la întrebările lor, dar nu s-au întâlnit niciodată.`),
        ...test({
          vertical: v, kind: family(w[0].m) as 'hook' | 'teaser', criterion: would(v),
          question: slug === 'global' ? T('Which song deserves the next video?', 'Ce piesă merită următorul videoclip?') : T('Which of the favourites grabs you most?', 'Care dintre favorite te prinde cel mai tare?'),
          context: T('The favourites of three questions in this room, side by side.', 'Favoritele din trei întrebări din camera asta, una lângă alta.'),
          outcomes: w.map(({ m, i }) => ({ name: m.outcomes[i].name, note: neutral(m, i, v === 'music'), media: media(m, i) })),
        }, lang),
      }
    },
  },
  seconds: {
    icon: 'scissors', kind: 'test', title: T('Which seconds to cut', 'Ce secunde tăiem'), about: T('The three best moments of the favourite as short cuts for Reels, TikTok and Shorts.', 'Cele mai bune trei momente ale favoritei, ca fragmente scurte pentru Reels, TikTok și Shorts.'),
    fits: cuttable, rank: sure, pick: CLEAR,
    make: x => {
      const { m, t, lang } = x, w = say(x), i = w.top[0], v = media(m, i), found = moments(w.r.heat[i], v.dur), from = found.map(({ at }) => (v.from ?? 0) + Math.round(Math.max(0, at - 1000) / 100) * 100)
      const part = [T('the early cut', 'varianta de la început'), T('the middle cut', 'varianta din mijloc'), T('the late cut', 'varianta de la final')], long = CUT / 1000, cold = found.filter(y => !y.tapped).length
      return {
        // People tap a moment after it has grabbed them, so every cut starts a second earlier.
        why: t(`${w.n(i)} is the favourite${w.sec(i) ? `, and fans tap most at second ${w.sec(i)} (${w.place(i)} in the video)` : ''}. ${cold ? `${cold > 1 ? 'Two cuts show' : 'One cut shows'} seconds nobody has tapped yet, to compare.` : 'Each cut starts one second before a moment fans tapped.'}`, `${w.n(i)} conduce${w.sec(i) ? `, iar cei mai mulți fani ating ecranul la secunda ${w.sec(i)} (${w.place(i)} în clip)` : ''}. ${cold ? `${cold > 1 ? 'Două fragmente arată' : 'Un fragment arată'} secunde pe care nu le-a marcat încă nimeni, ca termen de comparație.` : 'Fiecare fragment începe cu o secundă înaintea unui moment marcat de fani.'}`),
        ...test({
          vertical: m.vertical, kind: m.vertical === 'music' ? 'hook' : 'teaser', criterion: T('share of fans who would send it on', 'câți fani l-ar da mai departe'),
          question: on(l => (l === 'ro' ? `Ce fragment din ${inText(m.outcomes[i], 'ro')} ai da mai departe?` : `Which cut of “${m.outcomes[i].name.en}” would you share?`)),
          context: T('Three short cuts of the same video. Which one grabs you fastest?', 'Trei fragmente scurte din același clip. Care te prinde cel mai repede?'),
          outcomes: from.map((f, k) => ({ name: T(`From ${clock(f)}`, `De la ${clock(f)}`), note: T(`${long} seconds, ${part[k].en}`, `${long} secunde, ${part[k].ro}`), media: { ...v, from: f, dur: CUT } })),
        }, lang, from.map((f, k) => ({ key: `outcomes.${k}.media.from`, label: t('Starts at second (of the video)', 'Începe la secunda (din clip)'), type: 'number', value: f / 1000, min: 0, max: 36_000, step: 0.1, times: 1000, group: 'ABC'[k] as Letter }))),
      }
    },
  },
  night: {
    icon: 'stage', kind: 'test', title: T('A night with more reach', 'O seară pentru mai mulți fani'), about: T('The acts that reach the most fans as a new night, against the two best ones you have.', 'Artiștii care ajung la cei mai mulți fani, ca seară nouă, lângă cele mai bune două de acum.'),
    fits: m => m.kind === 'lineup', rank: sure, pick: LINEUP,
    make: x => {
      const { m, t, lang, slug } = x, late = slug === 'nibiru', bill = late ? 'Cea mai bună noapte de acum' : 'Cea mai bună seară de acum', r = m.pulse!.reach!, add = trio(m), [a, b] = ranked(m), best = add === r.best.acts, name = (i: number) => m.acts![i].name[lang], now = pct(r.sets[a].reach)
      const act = m.acts!.map(({ name, tag, look, clip, home }) => ({ name: on(l => fit(name[l], MAX.act)), tag: on(l => short(tag[l])), look, ...(clip?.id && { clip }), ...(home && { home }) }))
      return {
        why: best ? t(`${and(add.map(name), 'en')} together reach ${pct(r.best.reach)}% of fans. Your best night, ${inText(m.outcomes[a], 'en')}, reaches ${now}%.`, `${and(add.map(name), 'ro')} ajung împreună la ${pct(r.best.reach)}% dintre fani. ${bill}, ${inText(m.outcomes[a], 'ro')}, ajunge la ${now}%.`)
          : t(`Your best night, ${inText(m.outcomes[a], 'en')}, already has the strongest three (${now}%). This one tries the next best: ${and(add.map(i => `${name(i)} ${pct(r.acts[i])}%`), 'en')}.`, `${bill}, ${inText(m.outcomes[a], 'ro')}, îi are deja pe cei mai puternici trei (${now}%). Asta îi încearcă pe următorii: ${and(add.map(i => `${name(i)} ${pct(r.acts[i])}%`), 'ro')}.`),
        ...test({
          vertical: 'festival', kind: 'lineup', acts: act, criterion: m.criterion,
          question: T('Which of these nights would you choose?', `Pe care dintre ${late ? 'nopțile' : 'serile'} astea ai alege-o?`),
          context: T('Not an announcement: two nights you know and one new trio of the same acts.', `Nu e un anunț: două ${late ? 'nopți' : 'seri'} pe care le știi și un trio nou, cu aceiași artiști.`),
          outcomes: [...[a, b].map(i => ({ name: m.outcomes[i].name, note: m.outcomes[i].note, acts: m.outcomes[i].acts! })), { name: T('A new trio', 'Un trio nou'), note: T('three acts that were not together', 'trei artiști care nu erau împreună'), acts: add }],
        }, lang, add.map((v, k) => ({ key: `outcomes.2.acts.${k}`, label: t(`Act ${k + 1}`, `Artistul ${k + 1}`), type: 'choice', value: v, group: 'C', options: m.acts!.map((y, i) => ({ value: i, label: `${y.name[lang]}, ${pct(r.acts[i])}%` })) }))),
      }
    },
  },
  hour: {
    icon: 'clock', kind: 'test', title: T('Ask about the hour', 'Întreabă despre oră'), about: T('When should the night really begin? A plain question, no clips.', 'Când să înceapă cu adevărat seara? O întrebare simplă, fără clipuri.'),
    fits: m => asks(m, /biggest show/), rank: sure, pick: T('The question about the hour', 'Întrebarea despre oră'),
    make: x => {
      const { t, lang } = x, w = say(x), a = w.top[0]
      return {
        why: `${t(`For the biggest show ${w.n(a)} leads with ${w.share(a)}.`, `Pentru cel mai mare concert conduce ${w.n(a)}, cu ${w.share(a)}.`)} ${t('How the night should begin has not been asked yet.', 'Despre începutul serii n-am întrebat încă.')}`,
        ...test({
          vertical: 'festival', kind: 'plain', criterion: MOST_PICKS, question: T('When should the first big act start?', 'Când să înceapă primul concert mare?'),
          context: T('You told us about the biggest show. Now the start: when are you really in front of the stage?', 'Ne-ai spus de cel mai mare concert. Acum, începutul: când ești, de fapt, în fața scenei?'),
          outcomes: [{ name: T('While the sun is up', 'Cât e încă soare'), note: T('straight from the beach', 'direct de pe plajă') }, { name: T('At sunset', 'La apus'), note: T('the best light of the day', 'cea mai frumoasă lumină a zilei') }, { name: T('Once it is dark', 'După ce se întunecă'), note: T('when the lights work', 'când se văd luminile') }],
        }, lang),
      }
    },
  },
  free: {
    icon: 'pen', kind: 'test', title: T('Ask fans anything', 'Întreabă-i pe fani orice'), about: T('Write what you want to know. You get a question with three options.', 'Scrie ce vrei să afli. Primești o întrebare cu trei variante.'), needs: 'text', votes: false,
    make: ({ s, t, lang, words }) => {
      const n = new Map<Vertical, number>(), none = T(''), q = fit(words, MAX.question)
      for (const m of s.markets) n.set(m.vertical, (n.get(m.vertical) ?? 0) + 1)
      return {
        why: t('Your own words as a question. Write the three options, then confirm.', 'Cuvintele tale, ca întrebare. Scrie cele trei variante, apoi confirmă.'),
        ...test({ vertical: [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'music', kind: 'plain', question: { ...none, [lang]: q }, context: T('We want to hear it from you before we decide.', 'Vrem să aflăm de la tine, înainte să decidem.'), criterion: MOST_PICKS, outcomes: [0, 1, 2].map(() => ({ name: none, note: none })) }, lang),
      }
    },
  },

  // ----------------------------------------------------------- actions that exist already
  close: {
    icon: 'flag', kind: 'act', title: T('Close and announce the winner', 'Închide și anunță câștigătoarea'), about: T('Closes a question and writes the announcement.', 'Închizi o întrebare și ai anunțul gata scris.'),
    fits: m => m.status === 'open' && m.history.length > 0, rank: m => ({ invest: 300, drop: 200, rework: 100, wait: 0 })[m.pulse?.verdict.v ?? 'wait'] + (m.pulse?.verdict.hold ?? 0) + gap(m) / 100, pick: T('The most solid result', 'Rezultatul cel mai sigur'),
    make: x => {
      const { m, t, lang } = x, w = say(x), i = m.kind === 'lineup' ? w.top[0] : w.r.headsT.indexOf(Math.max(...w.r.headsT)), name = w.n(i)
      return {
        why: [reason(m, lang), hold(m, lang), t(`It is settled by: ${m.criterion.en}. Closing cannot be undone.`, `Se decide după: ${m.criterion.ro}. Închiderea nu se poate anula.`)].filter(Boolean).join(' '),
        call: { path: 'resolve', body: { market: m.id, winner: m.outcomes[i].id } },
        fields: [{ key: 'winner', label: t('Winner', 'Câștigătoarea'), type: 'choice', value: m.outcomes[i].id, options: m.outcomes.map(o => ({ value: o.id, label: `${o.letter}. ${o.name[lang]}` })) }],
        text: doc(m.question[lang], [
          m.kind === 'lineup' ? t(`The answer is ${name}: ${w.share(i)} of fans find at least one act they want in it.`, `A câștigat ${name}: ${w.share(i)} dintre fani găsesc acolo cel puțin un artist dorit.`) : t(`The answer is ${name}: ${w.share(i)} ${w.of} chose it.`, `A câștigat ${name}: ${w.share(i)} ${w.of} au ales așa.`),
          w.reasons(i), t('Thank you for every answer. You will see here what we do with it.', 'Mulțumim pentru fiecare răspuns. Tot aici vezi ce facem cu el.')]),
      }
    },
  },
  daily: {
    icon: 'sun', kind: 'act', title: T('Make it today’s challenge', 'Fă din ea provocarea zilei'), about: T('Sends fans to the question that needs answers most.', 'Trimiți fanii la întrebarea care are cea mai mare nevoie de răspunsuri.'), votes: false,
    fits: m => m.status === 'open' && !m.early, rank: m => -(m.pulse?.trusted ?? 0), pick: T('The open question with the fewest answers that count', 'Întrebarea deschisă cu cele mai puține răspunsuri care contează'),
    make: ({ s, m, t, lang }) => {
      const n = m.pulse?.trusted ?? 0, can = s.markets.filter(x => BASE.daily.fits!(x))
      return {
        why: `${s.daily === m.id ? t('It is today’s challenge already. Confirm to keep it there.', 'E deja provocarea zilei. Confirmă ca să rămână.') : t('Fans who finish today’s challenge earn extra Pulse, so this question gets answers.', 'Cine termină provocarea zilei câștigă Puls în plus, așa că întrebarea asta strânge răspunsuri.')} ${t(`Answers that count so far: ${n}.`, `Răspunsuri care contează până acum: ${n}.`)}`,
        call: { path: 'daily', body: { on: true, market: m.id } },
        fields: [{ key: 'market', label: t('Question', 'Întrebare'), type: 'choice', value: m.id, options: can.map(x => ({ value: x.id, label: x.question[lang] })) }],
      }
    },
  },
  reward: {
    icon: 'gift', kind: 'act', title: T('Set up a reward', 'Pregătește o recompensă'), about: T('Something you can hand over at no cost. Fans open it with Pulse.', 'Ceva ce poți oferi fără niciun cost. Fanii o deschid cu Puls.'), votes: false,
    make: ({ t, rewards, lang }) => {
      // First what the app hands over by itself, then what a host can do with a word.
      const has = (r: Reward) => rewards.some(y => y.id === r.id || y.title.en === r.title.en)
      const ideas: Reward[] = [...REWARDS, { id: '', kind: 'host', title: T('You pick our next question', 'Alegi următoarea întrebare'), cost: 200, level: 1, stock: 5, adult: false }, { id: '', kind: 'host', title: T('We greet you by name', 'Te salutăm pe nume'), cost: 150, level: 0, stock: 20, adult: false }]
      const { id, ...r } = ideas.find(y => !has(y)) ?? ideas[2], i = rewards.length, at = `rewards.${i}`
      return {
        why: id ? t('It costs nothing: the app hands it over by itself.', 'Nu costă nimic: aplicația o predă singură.') : t('It costs nothing: you hand it over yourself when a fan shows the code.', 'Nu costă nimic: o predai chiar tu, când un fan îți arată codul.'),
        call: { path: 'rewards', body: { rewards: [...rewards, { ...(id && { id }), ...r }] } },
        fields: [...pair(`${at}.title`, r.title, 40, T('Reward', 'Recompensă'), lang),
          { key: `${at}.cost`, label: t('Price in Pulse', 'Preț în Puls'), type: 'number', value: r.cost, min: 0, max: 5000, step: 10 }, { key: `${at}.stock`, label: t('How many', 'Câte'), type: 'number', value: r.stock, min: 1, max: 999, step: 1 }],
      }
    },
  },

  // ----------------------------------------------------------- documents
  report: {
    icon: 'report', kind: 'text', title: T('Report for the team', 'Raport pentru echipă'), about: T('Every question with its decision, its numbers and what comes next.', 'Fiecare întrebare, cu decizia, cifrele și ce urmează.'),
    make: ({ s, t, lang }) => {
      const next = planOf(s).find(x => x.v === 'rework'), k = s.kpi
      return {
        why: t('Everything the room knows now, on one page.', 'Tot ce știe camera acum, pe o singură pagină.'),
        text: doc(t('What fans told us', 'Ce ne-au spus fanii'), [
          plan(s, lang), next && t(`Start with “${next.m.question.en}” ${reason(next.m, 'en')}`, `Începe cu „${next.m.question.ro}” ${reason(next.m, 'ro')}`),
          k.invited > 0 && t(`${k.invited} of ${k.fans} fans came through a friend.`, `Aduși de un prieten: ${k.invited} din ${count('ro', k.fans, String(k.fans), 'fan', 'fani')}.`),
        ], {
          head: [t('Question', 'Întrebare'), t('Decision', 'Decizie'), t('In front', 'În față'), t('Share', 'Procent'), t('Answers that count', 'Răspunsuri care contează')],
          rows: s.markets.map(m => {
            const i = m.winner ? m.outcomes.findIndex(o => o.id === m.winner) : ranked(m)[0], v = m.pulse?.verdict
            return [m.question[lang], m.winner ? t('CLOSED', 'ÎNCHISĂ') : VERDICT[v?.v ?? 'wait'][lang], m.history.length ? m.outcomes[i].name[lang] : t('nobody yet', 'nimeni încă'), m.history.length ? `${pct(score(m, i))}%` : '0%', String(m.pulse?.trusted ?? 0)]
          }),
        }),
      }
    },
  },
  order: {
    icon: 'list', kind: 'text', title: T('Release order', 'Ordinea lansărilor'), about: T('Which song gets the push first, second and third. No dates.', 'Ce piesă promovezi întâi, a doua și a treia. Fără zile fixe.'),
    fits: m => m.kind === 'hook' && plays(m), rank: sure, pick: CLEAR,
    make: x => {
      const { m, t, lang } = x, w = say(x), [a, b, c] = w.top
      return {
        why: t(`Built from “${m.question.en}” ${reason(m, 'en')}`, `Pornește de la „${m.question.ro}” ${reason(m, 'ro')}`),
        text: doc(t(`Release order: ${w.top.map(w.n).join(', ')}`, `Ordinea lansărilor: ${w.top.map(w.n).join(', ')}`), [
          t(`First ${w.n(a)}: ${w.share(a)} ${w.of} choose it${w.want(a) && `, and ${w.want(a)}`}.`, `Întâi ${w.n(a)}: ${w.share(a)} ${w.of} aleg piesa asta${w.want(a) && `, iar ${w.want(a)}`}.`),
          w.sec(a) && t(`Cut the short clip around second ${w.sec(a)} (${w.place(a) ?? ''} in the video) and send the same moment to playlists and radio.`, `Taie clipul scurt în jurul secundei ${w.sec(a)} (${w.place(a) ?? ''} în clip) și trimite același moment la playlisturi și la radio.`),
          t(`Then ${w.n(b)}, once ${w.n(a)} stops growing. ${w.reasons(b)}`, `Apoi ${w.n(b)}, când ${w.n(a)} nu mai crește. ${w.reasons(b)}`).trim(),
          t(`Last ${w.n(c)}, for the fans who already follow the artist. Test a new cut of it before you put money behind it.`, `La final ${w.n(c)}, pentru fanii care urmăresc deja artistul. Testează un fragment nou înainte să pui buget pe ea.`),
        ], { head: [t('Place', 'Loc'), t('Song', 'Piesă'), t('Chosen by', 'Aleasă de'), t('Would play it again', 'Ar mai asculta-o'), t('Strongest second', 'Secunda care prinde')], rows: w.top.map((i, k) => [String(k + 1), m.outcomes[i].name[lang], w.share(i), w.r.want[i] === null ? few(x) : `${w.r.want[i]}%`, w.sec(i) ?? few(x)]) }),
      }
    },
  },
  pitch: {
    icon: 'mail', kind: 'text', title: T('Pitch for playlists and radio', 'Prezentare pentru playlisturi și radio'), about: T('A short text about the strongest song, with the moment to play.', 'Un text scurt despre cea mai bună piesă, cu momentul de pus pe post.'),
    fits: m => family(m) === 'hook' && plays(m), rank: sure, pick: CLEAR,
    make: x => {
      const { m, t, lang } = x, w = say(x), a = w.top[0], who = by(clip(m, a))
      return {
        why: t(`${w.n(a)} has the clearest result. ${reason(m, 'en')}`, `${w.n(a)} are rezultatul cel mai clar. ${reason(m, 'ro')}`),
        text: doc(`${m.outcomes[a].name[lang]}${who ? `, ${who}` : ''}`, [
          t(`Hello, we would like you to hear ${w.n(a)}. We let fans listen before we wrote to you: ${w.share(a)} of those who listened chose it over the other ${m.kind === 'duel' ? 'version' : 'two songs'}.`, `Bună ziua, v-am ruga să ascultați ${w.n(a)}. Înainte să vă scriem, i-am lăsat pe fani să asculte: ${w.share(a)} dintre cei care au ascultat au ales-o în locul ${m.kind === 'duel' ? 'celeilalte variante' : 'celorlalte două piese'}.`),
          w.reasons(a), w.place(a) && t(`If you have ten seconds, start at ${w.place(a)}: that is where fans react most.`, `Dacă aveți zece secunde, porniți de la ${w.place(a)}: acolo reacționează cei mai mulți fani.`), w.group,
          t('We can send the files and any version you need. Thank you for listening.', 'Vă putem trimite fișierele și orice variantă de care aveți nevoie. Mulțumim că ascultați.')]),
      }
    },
  },
  post: {
    icon: 'chat', kind: 'text', title: T('Social post', 'Postare pentru social media'), about: T('Three short posts about the song fans chose.', 'Trei postări scurte despre piesa aleasă de fani.'),
    fits: m => family(m) === 'hook' && plays(m), rank: sure, pick: CLEAR,
    make: x => {
      const { m, t } = x, w = say(x), [a, b] = w.top, p = w.place(a)
      return {
        why: t(`${w.n(a)} leads “${m.question.en}” with ${w.share(a)}.`, `${w.n(a)} conduce la „${m.question.ro}”, cu ${w.share(a)}.`),
        text: doc(t('Three posts, pick one', 'Trei postări, alege una'), [
          t(`You listened, you chose: ${w.n(a)}. Which second got you?`, `Ați ascultat și ați ales: ${w.n(a)}. Ce secundă v-a prins?`),
          p ? t(`Press play at ${p}. If it stays in your head, you know who to send it to.`, `Dați play de la ${p}. Dacă vă rămâne în cap, știți deja cui o trimiteți.`) : t(`Press play on ${w.n(a)}. If it stays in your head, you know who to send it to.`, `Dați play la ${w.n(a)}. Dacă vă rămâne în cap, știți deja cui o trimiteți.`),
          t(`Team ${w.n(a)} or team ${w.n(b)}? Tell us in the comments.`, `Echipa ${w.n(a)} sau echipa ${w.n(b)}? Scrieți-ne în comentarii.`)]),
      }
    },
  },
  hours: {
    icon: 'moon', kind: 'text', title: T('Who opens, who closes', 'Cine deschide, cine închide'), about: T('The order of the night from how many fans each act reaches.', 'Ordinea serii, după câți fani aduce fiecare artist.'),
    fits: m => m.kind === 'lineup', rank: sure, pick: LINEUP,
    make: x => {
      const { m, t, lang, slug } = x, w = say(x), r = w.r.reach!, name = (i: number) => m.acts![i].name[lang], alone = (i: number) => `${pct(r.acts[i])}%`, up = [...r.best.acts].sort((a, b) => r.acts[a] - r.acts[b]), g = fanGroup(m)
      const late = slug === 'nibiru', [a, b, c] = late ? [up[0], up[2], up[1]] : up                    // an electronic night peaks before it closes
      const slot = late ? [t('Warm-up', 'Încălzire'), t('Peak', 'Vârful nopții'), t('Closing', 'Închidere')] : [t('Opens', 'La început'), t('In the middle', 'La mijloc'), t('Closes', 'La final')]
      return {
        why: t(`These three reach the most fans together: ${pct(r.best.reach)}% find at least one act they want.`, `Cei trei ajung împreună la cei mai mulți fani: ${pct(r.best.reach)}% găsesc cel puțin un artist dorit.`), keep: [0],
        text: doc(late ? t('The night by the hour', 'Noaptea, pe ore') : t('Plan of the night', 'Planul serii'), [
          t('A proposal from a test with fans. Nobody here is booked.', 'O propunere dintr-un test cu fanii. Nimeni de aici nu e contractat.'),
          t(`${name(a)} starts: ${alone(a)} of fans chose this name, so the night can still grow.`, `${name(a)} începe: ${alone(a)} dintre fani au ales numele ăsta, deci ${late ? 'noaptea' : 'seara'} mai are unde să crească.`),
          late ? t(`${name(b)} gets the peak: ${alone(b)}, the most of the three.`, `${name(b)} intră la vârful nopții: ${alone(b)}, cel mai mult dintre cei trei.`) : t(`${name(b)} keeps the middle: ${alone(b)}.`, `${name(b)} ține mijlocul serii: ${alone(b)}.`),
          late ? t(`${name(c)} closes: ${alone(c)} chose this name, a reason to stay until the end.`, `${name(c)} închide: ${alone(c)}, adică un motiv să rămâi până la final.`) : t(`${name(c)} closes: ${alone(c)}, the most of the three.`, `${name(c)} închide: ${alone(c)}, cel mai mult dintre cei trei.`),
          g && t(`${people(g.by, g.g, 'en')} choose ${inText(m.outcomes[g.o], 'en')} more than the others do (${pct(g.share)}%). Tell them first.`, `${people(g.by, g.g, 'ro')} aleg ${inText(m.outcomes[g.o], 'ro')} mai des decât ceilalți (${pct(g.share)}%). Anunță-i pe ei întâi.`),
        ], { head: [t('When', 'Când'), t('Act', 'Artist'), t('Last time', 'Data trecută'), t('Fans who chose it', 'Fani care au ales numele')], rows: [a, b, c].map((i, k) => [slot[k], name(i), m.acts![i].tag[lang], alone(i)]) }),
      }
    },
  },
  cutsheet: {
    icon: 'film', kind: 'text', title: T('Trailer cut sheet', 'Fișă de montaj pentru trailer'), about: T('Which clip opens, at which second, and what to change.', 'Ce clip deschide, la ce secundă, și ce se schimbă.'),
    fits: film, rank: m => sure(m) + (m.kind === 'teaser' ? 200 : 0), pick: CLEAR,
    make: x => {
      const { m, t, lang } = x, w = say(x), [a, ...rest] = w.top, cue = (i: number) => (w.sec(i) ? t(`${w.n(i)} at second ${w.sec(i)}`, `${w.n(i)}, la secunda ${w.sec(i)}`) : w.n(i))
      const laugh = w.top.map(i => ({ i, p: w.r.why[i].find(([k]) => k === 4)?.[1] ?? 0 })).sort((p, q) => q.p - p.p)[0]         // the tag "Made me laugh"
      return {
        why: t(`Built from “${m.question.en}” ${reason(m, 'en')}`, `Pornește de la „${m.question.ro}” ${reason(m, 'ro')}`),
        text: doc(t('Cut sheet', 'Fișă de montaj'), [
          t(`Open with ${cue(a)}${w.place(a) ? ` (${w.place(a)} in the video)` : ''}. ${w.share(a)} ${w.of} chose this one.`, `Deschide cu ${cue(a)}${w.place(a) ? ` (${w.place(a)} în clip)` : ''}. ${w.share(a)} ${w.of} au ales clipul ăsta.`),
          t(`Go on with ${and(rest.map(cue), 'en')}.`, `Continuă cu ${and(rest.map(cue), 'ro')}.`),
          m.vertical === 'film' && laugh.p > 0 && w.sec(laugh.i) && t(`The laugh sits in ${w.n(laugh.i)}: ${laugh.p}% of its fans say “Made me laugh”. Leave second ${w.sec(laugh.i)} uncut.`, `Râsul e în ${w.n(laugh.i)}: ${laugh.p}% dintre cei care au ales așa spun „M-a făcut să râd”. Nu tăia secunda ${w.sec(laugh.i)}.`),
          w.reasons(a), w.change,
        ], { head: [t('Order', 'Ordine'), t('Clip', 'Clip'), t('Strongest second', 'Secunda care prinde'), t('In the video', 'În clip'), t('Chosen by', 'Ales de')], rows: w.top.map((i, k) => [String(k + 1), m.outcomes[i].name[lang], w.sec(i) ?? few(x), w.place(i) ?? few(x), w.share(i)]) }),
      }
    },
  },
  announce: {
    icon: 'megaphone', kind: 'text', title: T('Announcement text, as a proposal', 'Text de anunț, ca propunere'), about: T('A draft for the night fans want. It says that nothing is booked.', 'O ciornă pentru seara pe care o vor fanii. Se vede clar că nimic nu e contractat.'),
    fits: m => m.kind === 'lineup', rank: sure, pick: LINEUP,
    make: x => {
      const { m, t, lang } = x, r = m.pulse!.reach!, names = r.best.acts.map(i => m.acts![i].name[lang])
      return {
        why: t(`${and(names, 'en')} reach ${pct(r.best.reach)}% of fans together.`, `${and(names, 'ro')} ajung împreună la ${pct(r.best.reach)}% dintre fani.`), keep: [0],
        text: doc(t('PROPOSAL: announcement text', 'PROPUNERE: text de anunț'), [
          t('Proposal for the team. No act is booked and nothing here is confirmed.', 'Propunere pentru echipă. Niciun artist nu e contractat și nimic de aici nu e confirmat.'),
          t(`One night, three names you want to see again: ${and(names, 'en')}.`, `O singură seară, trei nume pe care vreți să le revedeți: ${and(names, 'ro')}.`),
          t(`We asked, and ${pct(r.best.reach)}% of you found at least one favourite among them.`, `V-am întrebat, iar ${pct(r.best.reach)}% dintre voi au găsit cel puțin un preferat printre ei.`),
          t('Who is missing? Tell us before we decide.', 'Cine lipsește? Spuneți-ne înainte să decidem.')]),
      }
    },
  },
  reveal: {
    icon: 'megaphone', kind: 'text', title: T('One name or the whole list', 'Un singur nume sau toată lista'), about: T('How to announce the line-up, step by step, without dates.', 'Cum anunți line-up-ul, pas cu pas, fără zile fixe.'),
    fits: m => film(m) && /^One name/.test(m.question.en), rank: sure, pick: T('The question that compares the two announcements', 'Întrebarea care compară cele două anunțuri'),
    make: x => {
      const { t } = x, w = say(x), [a, b] = w.top
      return {
        why: t(`${w.n(a)} has ${w.share(a)}, ${w.n(b)} ${w.share(b)}. ${w.want(a) && `${w.want(a)}.`}`, `${w.n(a)} are ${w.share(a)}, ${w.n(b)} ${w.share(b)}. ${w.want(a) && `${w.want(a)}.`}`).trim(),
        text: doc(t('Announcement plan', 'Planul de anunț'), [
          t(`Start with ${w.n(a)}: ${w.share(a)} ${w.of} chose it, against ${w.share(b)} for ${w.n(b)}.`, `Începe cu ${w.n(a)}: ${w.share(a)} ${w.of} au ales așa, față de ${w.share(b)} pentru ${w.n(b)}.`),
          w.sec(a) && t(`Put its strongest moment, second ${w.sec(a)}, at the very start of the film.`, `Pune cel mai puternic moment, secunda ${w.sec(a)}, chiar la începutul clipului.`),
          t(`Keep ${w.n(b)} for the second wave, when the first film stops travelling.`, `Păstrează ${w.n(b)} pentru al doilea val, când primul clip nu mai circulă.`), w.reasons(a), w.change]),
      }
    },
  },
  weekend: {
    icon: 'chat', kind: 'text', title: T('Weekend message', 'Mesaj pentru weekend'), about: T('A short message about the weekend fans would choose.', 'Un mesaj scurt despre weekendul pe care l-ar alege fanii.'),
    fits: m => asks(m, /^One weekend/), rank: sure, pick: T('The question about the weekend', 'Întrebarea despre weekend'),
    make: x => {
      const { m, t, lang } = x, w = say(x), [a, b] = w.top, note = (i: number) => m.outcomes[i].note[lang]
      return {
        why: reason(m, lang),
        text: doc(t('Weekend message', 'Mesaj pentru weekend'), [
          t(`One weekend, one arena. If you could only come once, which one is it?`, 'Un singur weekend, o singură arenă. Dacă ați putea veni o singură dată, care ar fi?'),
          gap(m) < (m.pulse?.verdict.need ?? 10) ? t(`Fans are split: ${w.n(a)} ${w.share(a)}, ${w.n(b)} ${w.share(b)}. Your answer counts.`, `Fanii sunt împărțiți: ${w.n(a)} ${w.share(a)}, ${w.n(b)} ${w.share(b)}. Răspunsul vostru contează.`) : t(`Most fans say ${w.n(a)}: ${w.share(a)}.`, `Cei mai mulți fani spun ${w.n(a)}: ${w.share(a)}.`),
          `${w.top.map(i => `${m.outcomes[i].name[lang]}: ${note(i)}`).join('. ')}.`, t('Bring the friend you would choose it with.', 'Aduceți-l și pe prietenul cu care ați merge.')]),
      }
    },
  },
  poster: {
    icon: 'poster', kind: 'text', title: T('Poster brief', 'Brief pentru afiș'), about: T('What stands where on the next poster, from where fans look first.', 'Ce pui și unde pe următorul afiș, după locul în care se uită întâi fanii.'),
    fits: m => m.kind === 'poster', rank: sure, pick: T('The question about the posters', 'Întrebarea despre afișe'),
    make: x => {
      const { m, t, lang } = x, w = say(x), a = w.top[0], heat = w.r.heat[a], order = heat.map((_, i) => i).sort((p, q) => heat[q] - heat[p] || p - q), z = (i: number) => zoneName(i, lang), cold = heat.flatMap((h, i) => (h === 0 ? [i] : []))
      return {
        why: reason(m, lang),
        text: doc(t('Brief for the next poster', 'Brief pentru următorul afiș'), [
          t(`Start from ${w.n(a)} (${m.outcomes[a].note.en}): ${w.share(a)} ${w.of} chose it.`, `Pornește de la ${w.n(a)} (${m.outcomes[a].note.ro}): ${w.share(a)} ${w.of} au ales așa.`),
          w.r.peak[a] !== null && t(`Most fans look first here: ${z(order[0])}. The face or the title belongs there. Next comes: ${z(order[1])}.`, `Cei mai mulți fani se uită întâi aici: ${z(order[0])}. Acolo merge chipul sau titlul. Urmează: ${z(order[1])}.`),
          cold.length > 0 && t(`Nobody looked first here: ${cold.slice(0, 3).map(z).join('; ')}. Keep the small print there.`, `Nimeni nu s-a uitat întâi aici: ${cold.slice(0, 3).map(z).join('; ')}. Acolo pui textul mic.`), w.reasons(a), w.change]),
      }
    },
  },
  window: {
    icon: 'calendar', kind: 'text', title: T('Release-window note', 'Notă despre perioada lansării'), about: T('When fans say they would go to the cinema. Not a release date.', 'Când spun fanii că ar merge la cinema. Nu e o dată de lansare.'),
    fits: m => asks(m, /^When would/), rank: sure, pick: T('The question about when fans go', 'Întrebarea despre când merg fanii la film'),
    make: x => {
      const { m, t } = x, w = say(x), [a, b, c] = w.top, close = gap(m) < (m.pulse?.verdict.need ?? 10)
      return {
        why: reason(m, x.lang), keep: [0],
        text: doc(t('When fans would go', 'Când ar merge fanii'), [
          t('This is what fans say, not a release date.', 'Asta spun fanii, nu e o dată de lansare.'),
          close ? t(`${w.n(a)} (${w.share(a)}) and ${w.n(b)} (${w.share(b)}) are too close to decide.`, `${w.n(a)} (${w.share(a)}) și ${w.n(b)} (${w.share(b)}) sunt prea aproape ca să decizi.`) : t(`${w.n(a)} is clearly ahead with ${w.share(a)}. ${w.n(b)} has ${w.share(b)}.`, `${w.n(a)} e clar în față, cu ${w.share(a)}. ${w.n(b)} are ${w.share(b)}.`),
          t(`${w.n(c)} comes last with ${w.share(c)}.`, `${w.n(c)} e pe ultimul loc, cu ${w.share(c)}.`), w.reasons(a),
          close ? t('Before you choose, look at which films open next to yours, then ask the same question again with more fans.', 'Înainte să alegi, uită-te ce filme se lansează în aceeași perioadă, apoi pune din nou întrebarea, cu mai mulți fani.') : t('Before you choose, look at which films open next to yours.', 'Înainte să alegi, uită-te ce filme se lansează în aceeași perioadă.')]),
      }
    },
  },
  captions: {
    icon: 'chat', kind: 'text', title: T('Captions without spoilers', 'Texte fără spoilere'), about: T('Three captions for the scene fans chose. They give nothing away.', 'Trei texte pentru scena aleasă de fani. Nu dau nimic de gol.'),
    fits: film, rank: m => sure(m) + (m.kind === 'teaser' ? 200 : 0), pick: CLEAR,
    make: x => {
      const { t } = x, w = say(x), a = w.top[0]
      return {
        why: t(`${w.n(a)} is the scene most fans chose: ${w.share(a)}.`, `${w.n(a)} e scena aleasă de cei mai mulți fani: ${w.share(a)}.`),
        text: doc(t('Three captions, pick one', 'Trei texte, alege unul'), [
          t(`${w.n(a)}. That is all we are saying.`, `${w.n(a)}. Atât spunem.`),
          t('This is the scene fans chose first. We will not tell you why.', 'Scena asta a ieșit prima la fani. Nu vă zicem de ce.'),
          t('Watch it with somebody who laughs louder than you.', 'Uitați-vă cu cineva care râde mai tare ca voi.')]),
      }
    },
  },
  media: {
    icon: 'target', kind: 'text', title: T('Media brief', 'Brief de media'), about: T('Which ad runs, who sees it first, and which second stays in every cut.', 'Ce reclamă rulează, cine o vede întâi și ce secundă rămâne în orice variantă.'),
    fits: ad, rank: sure, pick: CLEAR,
    make: x => {
      const { m, t } = x, w = say(x), [a, b] = w.top, g = fanGroup(m)
      return {
        why: reason(m, x.lang),
        text: doc(t('Media brief', 'Brief de media'), [
          t(`The ad: ${w.n(a)}. ${w.share(a)} ${w.of} chose it, ${w.n(b)} has ${w.share(b)}.`, `Reclama: ${w.n(a)}. ${w.share(a)} ${w.of} au ales-o, ${w.n(b)} are ${w.share(b)}.`),
          g && g.o === a ? t(`The audience: ${lowFirst(people(g.by, g.g, 'en'))} first. ${pct(g.share)}% of them choose it.`, `Publicul: întâi ${lowFirst(people(g.by, g.g, 'ro'))}. ${pct(g.share)}% dintre ei aleg reclama asta.`) : t('The audience: no group stands out yet, so start wide and compare after the first week.', 'Publicul: niciun grup nu iese clar în față, așa că începe cu toți și compară după prima săptămână.'),
          w.sec(a) && t(`The second that stays in every cut: ${w.sec(a)}${w.place(a) ? ` (${w.place(a)} in the video)` : ''}. Fans react there most.`, `Secunda care rămâne în orice variantă: ${w.sec(a)}${w.place(a) ? ` (${w.place(a)} în clip)` : ''}. Acolo reacționează cei mai mulți fani.`),
          w.want(a) && t(`After watching, ${w.want(a)}.`, `După ce au văzut-o, ${w.want(a)}.`), w.change]),
      }
    },
  },
  six: {
    icon: 'scissors', kind: 'text', title: T('Cut list for 6 seconds', 'Listă de montaj pentru 6 secunde'), about: T('The six seconds to keep from each ad, around its strongest moment.', 'Cele șase secunde de păstrat din fiecare reclamă, în jurul celui mai puternic moment.'),
    fits: ad, rank: sure, pick: CLEAR,
    make: x => {
      const { m, t, lang } = x, w = say(x), a = w.top[0]
      const part = (i: number) => { const v = clip(m, i)!, p = w.at(i); if (p === null) return null; const from = Math.min(Math.max(0, p * 1000 - 2000), Math.max(0, v.dur - 6000)); return [from, from + 6000].map(y => (v.from ?? 0) + y) }
      const line = (i: number) => part(i)?.map(clock).join(t(' to ', ' - ')) ?? few(x)
      return {
        why: t(`Two seconds before the strongest moment, four after it. ${w.n(a)} leads with ${w.share(a)}.`, `Două secunde înainte de cel mai puternic moment, patru după. ${w.n(a)} conduce cu ${w.share(a)}.`),
        text: doc(t('Version of 6 seconds', 'Varianta de 6 secunde'), [
          t(`Cut ${w.n(a)} first: keep ${line(a)}.`, `Montează întâi ${w.n(a)}: păstrează intervalul ${line(a)}.`), w.reasons(a),
          t('Show the brand in the first second, and leave the moment itself without text over it.', 'Arată brandul din prima secundă și nu pune text peste momentul acela.'), w.change,
        ], { head: [t('Ad', 'Reclamă'), t('Keep', 'Păstrează'), t('Strongest second', 'Secunda care prinde'), t('Chosen by', 'Aleasă de')], rows: w.top.map(i => [m.outcomes[i].name[lang], line(i), w.sec(i) ?? few(x), w.share(i)]) }),
      }
    },
  },
  match: {
    icon: 'check', kind: 'text', title: T('Does the ad fit the brand', 'Se potrivește reclama cu brandul'), about: T('What fans say about the ad itself. Never about the person in it.', 'Ce spun fanii despre reclamă. Niciodată despre persoana din ea.'),
    fits: ad, rank: sure, pick: CLEAR,
    make: x => {
      const { m, t } = x, w = say(x), a = w.top[0], yes = w.r.want[a]
      return {
        why: t(`${w.n(a)} leads “${m.question.en}” with ${w.share(a)}.`, `${w.n(a)} conduce la „${m.question.ro}”, cu ${w.share(a)}.`), keep: [0],
        text: doc(t(`Fit note: ${w.n(a)}`, `Notă de potrivire: ${w.n(a)}`), [
          t('This note is about the ad, not about the person in it.', 'Nota asta e despre reclamă, nu despre persoana care apare în ea.'),
          t(`${w.share(a)} ${w.of} chose this ad.`, `${w.share(a)} ${w.of} au ales reclama asta.`), w.reasons(a),
          yes === null ? t('Too few fans have told us whether they want to know more, so the fit is still open.', 'Prea puțini fani ne-au spus dacă vor să afle mai mult, deci încă nu știm cât de bine se potrivește.') : yes >= 50 ? t(`The ad makes people curious: ${yes}% of its fans want to know more.`, `Reclama stârnește interesul: ${yes}% dintre cei care au ales-o vor să afle mai mult.`) : t(`Fans like the ad more than the brand: only ${yes}% of them want to know more. Show the brand earlier.`, `Fanilor le place reclama mai mult decât brandul: doar ${yes}% vor să afle mai mult. Arată brandul mai devreme.`), w.group, w.change]),
      }
    },
  },
  client: {
    icon: 'mail', kind: 'text', title: T('Pitch for the next client', 'Prezentare pentru următorul client'), about: T('What a test with fans shows, with the numbers of your last one.', 'Ce arată un test cu fani, cu cifrele de la ultimul tău test.'),
    fits: ad, rank: sure, pick: CLEAR,
    make: x => {
      const { m, t } = x, w = say(x), a = w.top[0]
      return {
        why: t(`Uses “${m.question.en}” as the example. ${reason(m, 'en')}`, `Folosește „${m.question.ro}” ca exemplu. ${reason(m, 'ro')}`),
        text: doc(t('Know which ad works before you pay for media', 'Află ce reclamă merge, înainte să plătești promovarea'), [
          t('Before the media money is spent, we let fans watch the ads, mark the second that grabs them, choose one and say why.', 'Înainte să cheltuiești bugetul de promovare, îi lăsăm pe fani să vadă reclamele, să marcheze secunda care îi prinde, să aleagă una și să spună de ce.'),
          t(`An example: in our last test ${w.n(a)} was chosen by ${w.share(a)} ${w.of}.`, `Un exemplu: în ultimul nostru test, ${w.share(a)} ${w.of} au ales ${w.n(a)}.`),
          w.sec(a) && t(`We could also show the second that has to stay in: ${w.sec(a)}.`, `Am putut arăta și secunda care trebuie să rămână: ${w.sec(a)}.`), w.reasons(a),
          t(`Only answers from fans who really watched count: ${w.r.trusted} of ${w.r.n} in this test.`, `Contează doar răspunsurile fanilor care chiar s-au uitat: ${w.r.trusted} din ${w.r.n} la testul ăsta.`),
          t('You get three things: which ad, which second, which audience. It is what fans say, not a promise of sales.', 'Primești trei lucruri: ce reclamă, ce secundă, ce public. E ce spun fanii, nu o promisiune de vânzări.')]),
      }
    },
  },
}

/** The note of an option without what would give the answer away: a closed question shows its view counts. */
function neutral(m: Market, i: number, artist = false): Text {
  const { note } = m.outcomes[i], who = by(clip(m, i))
  return m.winner || !note.en ? T(who ?? 'from this room', who ?? 'din camera asta') : artist && who && !note.en.includes(who) ? on(l => (who.length + note[l].length + 2 > MAX.note ? who : `${who}, ${note[l]}`)) : note
}
/** "Astral Night · afro house" is too long for an act's tag: the style alone says enough. */
const short = (tag: string) => fit(tag.length > MAX.act ? tag.split(' · ').at(-1)! : tag, MAX.act)

/** Cards in the words of each trade. The rest of the general tasks follow in GENERAL's order. */
const TRADE: Record<string, (string | [id: string, title: Text, about: Text])[]> = {
  global: [
    ['seconds', T('The seconds for the short video', 'Secundele pentru clipul scurt'), T('Three cuts of your strongest song for Reels, TikTok and Shorts.', 'Trei fragmente din cea mai bună piesă, pentru Reels, TikTok și Shorts.')],
    'order', 'pitch', ['rematch', T('Rematch of two hooks', 'Revanșă între două hook-uri'), T('The two closest songs, head to head.', 'Cele mai apropiate două piese, față în față.')],
    ['best', T('Who gets the next video budget', 'Cine primește următorul buget de videoclip'), T('The favourite songs of three questions against each other.', 'Piesele favorite din trei întrebări, una împotriva alteia.')], 'post',
  ],
  beachplease: ['night', 'hours', 'cutsheet', 'announce', 'hour'],
  nibiru: [
    ['hours', T('The night by the hour', 'Noaptea, pe ore'), T('Warm-up, peak and closing, from how many fans each act reaches.', 'Încălzire, vârf și închidere, după câți fani aduce fiecare artist.')], 'reveal',
    ['night', T('A new night to test', 'O noapte nouă de testat'), T('The acts that reach the most fans, against your two best nights.', 'Artiștii care ajung la cei mai mulți fani, lângă cele mai bune două nopți de acum.')], 'weekend',
  ],
  vidra: ['cutsheet', 'poster', 'window', ['rematch', T('Rematch of two scenes', 'Revanșă între două scene'), T('The two strongest scenes, head to head.', 'Cele mai bune două scene, față în față.')], 'captions'],
  wbt: ['media', 'six', 'match', ['rematch', T('Rematch of two ads', 'Revanșă între două reclame'), T('The two strongest ads, head to head.', 'Cele mai bune două reclame, față în față.')], 'client'],
}
const GENERAL = ['free', 'close', 'rematch', 'best', 'seconds', 'night', 'daily', 'reward', 'report']
/** Every card a room can ever show, whatever it has been asked so far. */
export function cardsOf(slug: string): { id: string; own: boolean; kind: TaskKind; title: Text; about: Text }[] {
  const own = Object.hasOwn(TRADE, slug) ? TRADE[slug] : [], ids = own.map(x => (typeof x === 'string' ? x : x[0]))
  const card = (x: (typeof own)[number], mine: boolean) => { const [id, title, about] = typeof x === 'string' ? [x, BASE[x].title, BASE[x].about] : x; return { id, own: mine, kind: BASE[id].kind, title, about } }
  return [...own.map(x => card(x, true)), ...GENERAL.filter(x => !ids.includes(x)).map(x => card(x, false))]
}

/** Questions a task can use, the default first. A company's ads come before its other questions. */
const usable = (b: Base, s: Snapshot) => {
  const first = s.arena === 'wbt' && b.kind !== 'act' ? ad : () => false
  return s.markets.filter(b.fits!).sort((x, y) => +first(y) - +first(x) || b.rank!(y) - b.rank!(x))
}

/** The cards of a room, its own trade first. A task this room has no question for is not in it. */
export const tasksFor = (s: Snapshot): Task[] => cardsOf(s.arena).flatMap(({ id, ...c }) => {
  const b = BASE[id], ms = b.fits ? usable(b, s).map(m => m.id) : []
  return b.fits && !ms.length || b.can && !b.can(s) ? [] : [{ id, ...c, icon: b.icon, market: ms[0] ?? null, markets: ms, pick: b.pick ?? null, ...(b.needs && { needs: b.needs }) }]
})

/** The finished draft, written by our own rules from the room's numbers. Null for a task this room does not have. */
export function draftOf(s: Snapshot, id: string, lang: Lang, { market = null, text = '', rewards = [] }: { market?: string | null; text?: string; rewards?: Reward[] } = {}): Draft | null {
  const card = tasksFor(s).find(t => t.id === id)
  if (!card) return null
  const b = BASE[id], m = b.fits ? s.markets.find(x => x.id === market && card.markets.includes(x.id)) ?? s.markets.find(x => x.id === card.market)! : null as never      // a task about the whole room gets no question
  const t = (en: string, ro: string) => (lang === 'ro' ? ro : en), base = { id, kind: card.kind, title: card.title[lang], market: b.fits ? m.id : null, ai: false, votes: b.votes === false ? null : votesLine(s, b.fits ? m : null, lang) }
  const stop = (wait: string): Draft => ({ ...base, why: b.fits ? m.question[lang] : card.about[lang], wait, fields: [], text: doc(t('Invite more fans', 'Invită mai mulți fani'), [t('Three options, one minute, your say: scan the code, play them and pick yours.', 'Trei variante, un minut, părerea ta: scanează codul, ascultă sau uită-te și alege.'), t('We decide after you have answered. Bring a friend who would choose differently.', 'Noi decidem după ce răspunzi tu. Adu un prieten care ar alege altfel.')]) })
  if (b.votes !== false) {
    const left = t('Wait, or invite more fans.', 'Mai așteaptă sau invită mai mulți fani.')
    if (b.fits && !enough(m)) return stop(`${t(`${ENOUGH} fans who ${took(m, 'en')} are needed. Now: ${m.pulse?.trusted ?? 0}.`, `E nevoie de ${ENOUGH} de fani care ${took(m, 'ro')}. Până acum: ${m.pulse?.trusted ?? 0}.`)} ${left}`)
    if (b.fits && m.kind === 'lineup' && !m.pulse!.reach) return stop(`${t('Too few fans have chosen their acts.', 'Prea puțini fani și-au ales artiștii.')} ${left}`)
    if (!s.kpi.calls) return stop(`${t('Nobody has answered yet.', 'Încă n-a răspuns nimeni.')} ${left}`)
  }
  const d: Draft = { ...base, fields: [], ...b.make({ s, m, lang, t, rewards, words: text.trim(), slug: s.arena }) }
  const no = d.call?.path === 'market' && s.markets.length >= MOST ? t(`The room holds ${MOST} questions and all places are taken. Reset the room to add one.`, `În cameră încap ${MOST} întrebări și toate locurile sunt ocupate. Resetează camera ca să adaugi una.`)
    : d.call?.path === 'rewards' && rewards.length >= 6 ? t('There are 6 rewards already, the most a room can have. Remove one first.', 'Ai deja 6 recompense, maximul unei camere. Scoate întâi una.') : ''
  if (!no) return d
  const { call: _, ...rest } = d
  return { ...rest, wait: no }
}

// ------------------------------------------------------------- what a model may change

const BAD = /(?<!\p{L})(?:bet(?:s|ting)?|wager\p{L}*|odds|stakes?|all[- ]in|gambl\p{L}*|jackpot|pari(?:u|uri|ul|ază|ezi)|miz(?:a|ă|e|ei|ează|ezi)|cot(?:a|ă|e|ele|elor)|pun(?:e|eți)? tot)(?!\p{L})|https?:|www\.|[<>{}]|\p{Extended_Pictographic}/iu
/** Words that promise something. A model may keep one that stands there already, never bring one in. */
const PROMISE = /(?<!\p{L})(?:booked|confirmed|signed|official(?:ly)?|sold[- ]out|guarante\p{L}*|partner(?:s|ship)?|sales|contractat\p{L}*|confirmat\p{L}*|semnat\p{L}*|oficial\p{L}*|garant\p{L}*|partener\p{L}*|vânzări\p{L}*)(?!\p{L})/giu
const wording = (x: unknown, lang: Lang) => (typeof x === 'string' ? tidy(x, lang).replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim() : '')
const same = (a: string[], b: string[]) => { const x = new Set(a), y = new Set(b); return x.size === y.size && [...x].every(n => y.has(n)) }
const inRow = (a: string, was: string) => (a.match(PROMISE) ?? []).every(w => was.toLowerCase().includes(w.toLowerCase()))

/**
 * The draft with what a model wrote, or null if nothing of it can be used. In a document it words the paragraphs: numbers and names stay what our rules wrote,
 * checked sentence by sentence with the guards of the chat. In a free request it brings the idea, and then all of it has to fit.
 */
export function polish(d: Draft, answer: string, s: Snapshot, lang: Lang, words = ''): Draft | null {
  let a: Record<string, unknown>
  try { a = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as Record<string, unknown> } catch { return null }
  if (d.text) {
    const names = [...titles(s), ...s.markets.flatMap(m => m.acts?.flatMap(x => [x.name.en, x.name.ro]) ?? [])], was = d.text.body, now = Array.isArray(a.body) && a.body.length === was.length ? a.body as unknown[] : null, all = was.join(' '), data = sheet(s, lang, s.arena)
    if (!now) return null
    const body = was.map((old, i) => {
      const x = wording(now[i], lang)
      const good = !d.keep?.includes(i) && x.length >= 10 && x.length <= Math.max(160, old.length * 1.5) && !BAD.test(x) && !stale(x, names) && inRow(x, old) && !ofSims(x) && same(numbers(x), numbers(old))
        && names.every(n => !old.includes(n) || x.includes(n)) && verdicts(x).every(v => verdicts(all).includes(v)) && sentences(`${x}\n`, names)[0].every(y => trueLeader(y, s) && ownNumbers(y, s, data))
      return good ? x : old
    })
    return body.some((x, i) => x !== was[i]) ? { ...d, ai: true, text: { ...d.text, body } } : null
  }
  if (d.id !== 'free') return null
  const known = new Set(numbers(words)), got: Values = {}
  /** Both languages or none, so that all fans read the same. */
  const take = (key: string, v: unknown, max: number, min: number) => (['en', 'ro'] as const).every(l => {
    const x = wording((v as Partial<Text> | null)?.[l], l)
    got[`${key}.${l}`] = x
    return x.length >= min && x.length <= max && !BAD.test(x) && !stale(x) && inRow(x, words) && backed(x, known)
  })
  const list = Array.isArray(a.options) ? a.options as { name?: unknown; note?: unknown }[] : []
  if (list.length !== 3 || !take('question', a.question, MAX.question, 8) || !take('context', a.context, MAX.context, 8) || !list.every((o, i) => take(`outcomes.${i}.name`, o?.name, MAX.name, 1) && take(`outcomes.${i}.note`, o?.note, MAX.note, 1))) return null
  if ((['en', 'ro'] as const).some(l => new Set([0, 1, 2].map(i => String(got[`outcomes.${i}.name.${l}`]).toLowerCase())).size < 3)) return null
  return { ...d, ai: true, call: callOf(d, got)!, fields: d.fields.map(f => ({ ...f, value: got[f.key] ?? f.value })), why: lang === 'ro' ? 'Cererea ta, ca întrebare cu trei variante. Verifică-le, apoi confirmă.' : 'Your request as a question with three options. Check them, then confirm.' }
}

// ------------------------------------------------------------- what the panel does with a draft

/** The call to send after "Confirm", with what the admin typed. Null where there is nothing to send. */
export function callOf(d: Draft, values: Values = {}): Call | null {
  if (!d.call) return null
  const call = structuredClone(d.call)
  for (const f of d.fields) {
    const v = values[f.key]
    if (v === undefined) continue
    const n = Number(String(v).trim().replace(',', '.') || NaN)
    const to = f.type === 'choice' ? f.options!.find(o => String(o.value) === String(v))?.value : f.type === 'line' ? String(v).trim().slice(0, f.max) : Number.isFinite(n) ? Math.round(Math.min(f.max ?? n, Math.max(f.min ?? n, n)) * (f.times ?? 1)) : undefined
    if (to === undefined) continue
    const path = f.key.split('.'), last = path.pop()!
    ;(path.reduce((o, k) => o[k] as Record<string, unknown>, call.body))[last] = to
  }
  return call
}
/** The document as plain text for the clipboard, with the votes line once at the end. */
export const copyOf = (d: Draft, text = d.text): string =>
  full([text?.title, ...(text?.body ?? []), text?.table && [text.table.head, ...text.table.rows].map(r => r.join('\t')).join('\n'), d.votes && `${d.votes}.`]).join('\n\n')
