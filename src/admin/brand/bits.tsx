// What the five boards share: full-size scenes on the stage, one chart and one sentence each. Each company composes its own from these and from ../charts/pix.tsx; nothing here knows a company.
import { useEffect, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { inText, people, wouldDo } from '../../../shared/brief.ts'
import { pct, points, type Market, type Snapshot, type Text } from '../../../shared/game.ts'
import { AGES, TYPES, type Group } from '../../../shared/pulse.ts'
import { useI18n, type I18n, type Key } from '../../i18n.ts'
import { Slab } from '../../kit.tsx'
import { useIn } from '../../motion.ts'
import { best, Cells, HeatRow, Let, Name, Pic, Skyline, Split, toneOf, top, type L } from '../charts/pix.tsx'
import { Screen, usePlay, type Now } from '../charts/play.tsx'
import type { Ctx } from '../types.ts'
import './brand.css'

/** One screen under the company's word in the bar. m null: the whole room. title: the headline of the page. View draws the chart and its sentence. */
export interface BoardScene { id: string; label: Text; title: Text; View: (p: { ctx: Ctx; m: Market | null }) => ReactElement | null }
/** A scene that belongs to one question. */
export const of = (id: string, label: Text, title: Text, View: (p: { ctx: Ctx; m: Market }) => ReactElement | null): BoardScene => ({ id, label, title, View: View as BoardScene['View'] })

export const BINS = 32
export const css = (x: Record<string, string | number>) => x as CSSProperties

// ------------------------------------------------------------- what is there to show

/** Fans who count before a board says anything about a question: as many as a group of fans needs. With fewer the own view is not offered either. */
const ENOUGH = 10
export const enough = (m: Market) => !!m.pulse && m.pulse.trusted >= ENOUGH
/** The open questions with enough answers. When all are closed, the closed ones: a board is never empty without a reason. */
export const tests = (s: Snapshot) => { const all = s.markets.filter(enough), open = all.filter(m => m.status === 'open'); return open.length ? open : all }
/** Something plays, and enough fans marked a second of it. */
export const plays = (m: Market) => ['hook', 'teaser', 'duel'].includes(m.kind) && !!m.pulse?.peak.some(p => p !== null)
/** The options with something in them: not the "neither" of a duel. */
export const real = (m: Market) => m.outcomes.map((_, i) => i).filter(i => toneOf(m, i) !== 'N')
/** The option in front that can be shown: if most want neither, the better of the two. */
export const front = (m: Market) => { const i = top(m); return toneOf(m, i) === 'N' ? best(m.pulse!.headsT.slice(0, 2)) : i }
export const secondOf = (bin: number, dur: number) => ((bin + 0.5) * dur) / BINS / 1000
export const binOf = (s: number, dur: number) => Math.min(BINS - 1, Math.max(0, Math.floor((s * 1000 * BINS) / dur)))
/** The share of all marks of an option that lies between two seconds (heat is each second against the strongest, so shares of its sum are shares of the marks). */
export const inside = (heat: number[], dur: number, a: number, b: number) => { const all = heat.reduce((x, y) => x + y, 0); return all ? heat.reduce((x, v, i) => (secondOf(i, dur) >= a && secondOf(i, dur) <= b ? x + v : x), 0) / all : 0 }
/** Groups of fans with their names. The last one gathers those with under ten people: if only two kinds are missing from the list, they are who is in it. */
export function listed(m: Market, by: 'age' | 'type', { t, lang }: I18n): (Group & { name: string; by: 'age' | 'type' })[] {
  const all = m.pulse?.seg[by] ?? [], names = by === 'age' ? AGES : TYPES, rest = names.filter((_, i) => !all.some(g => g.g === i))
  return all.map(g => ({ ...g, by, name: g.g >= 0 ? names[g.g][lang] : rest.length < 3 ? rest.map(x => x[lang]).join(', ') : t('x_rest') }))
}
export const sec = ({ num2 }: I18n, s: number) => num2(s, Number.isInteger(Math.round(s * 10) / 10) ? 0 : 1)
export const low = (s: string) => s[0].toLowerCase() + s.slice(1)

// ------------------------------------------------------------- the screen

/** The chart takes all the height there is (.bs-in measures it), what chooses stands above it, the sentence below. */
export const Board = ({ kind = '', above, say, children }: { kind?: string; above?: ReactNode; say?: ReactNode; children: ReactNode }) => <div className={`bs ${kind}`}>{above}<div className="bs-in">{children}</div>{say}</div>
/** The sentence. The part before | is the one to remember. */
export function Say({ k, v, children }: { k: Key; v?: Record<string, string | number>; children?: ReactNode }) {
  const [b, rest] = useI18n().t(k, v).split('|')
  return <p className="bs-says" aria-live="polite"><b>{b}</b> {rest}{children}</p>
}
/** A few choices of which one is on. */
export function Switch<T extends string | number>({ label, of, on, set }: { label: string; of: [T, ReactNode][]; on: T; set: (v: T) => void }) {
  return <div className="bs-switch" role="group" aria-label={label}>{of.map(([v, x]) => <button key={v} type="button" aria-pressed={v === on} onClick={() => set(v)}>{x}</button>)}</div>
}
export const open = (ctx: Ctx, m: Market) => () => ctx.go({ market: m.id, view: 'own' })

/** The options, questions or groups of a scene under each other, as high as the screen lets them be. again: they come in anew when it changes. */
export function Rows({ n, kind = '', again = 0, children }: { n: number; kind?: string; again?: string | number; children: ReactNode }) {
  return <ol ref={useIn<HTMLOListElement>(again)} className={`bs-rows m-rise ${kind}`} style={css({ '--k': n })}>{children}</ol>
}
/** One of them: its picture, its name over a bar, its number. lead: the one the sentence is about. go: opens its question. */
export function Row({ m, i, no, name, sub, value, tick, l, bar, shape, n, note, end, lead, off, go }: {
  m?: Market; i?: number; no?: number; name?: ReactNode; sub?: ReactNode; value?: number; tick?: number; l?: L; bar?: ReactNode; shape?: 'ticket'; n: ReactNode; note?: ReactNode; end?: ReactNode; lead?: boolean; off?: boolean; go?: () => void
}) {
  const body = <>
    {no && <b className="bs-no display">{no}</b>}{m && <Pic m={m} i={i!} />}
    <span className="bs-mid">{name ?? <Name m={m!} i={i!} size={0} />}{sub && <small>{sub}</small>}{bar ?? <Cells value={value ?? 0} tick={tick} l={l === undefined && m ? toneOf(m, i!) : l ?? null} n={shape ? 10 : 20} max={99} shape={shape} />}</span>
    <span className="bs-n"><strong className="display">{n}</strong>{note && <small>{note}</small>}</span>{end && <span className="bs-end">{end}</span>}
  </>
  return <li className={`${lead ? 'is-lead' : ''} ${off ? 'is-none' : ''}`}>{go ? <button type="button" className="bs-row" onClick={go}>{body}</button> : <div className="bs-row">{body}</div>}</li>
}
/** A room nobody has answered in yet: the chart as it will look, and how many answers it waits for. */
export function Quiet({ ctx }: { ctx: Ctx }) {
  return (
    <Board kind="is-quiet" say={<Say k="c_empty" v={{ n: ENOUGH - Math.max(0, ...ctx.snap.markets.map(m => m.pulse?.trusted ?? 0)) }} />}>
      <Rows n={3}>{(['A', 'B', 'C'] as const).map(l => <li key={l}><div className="bs-row"><span className="px-pic b-free" /><span className="bs-mid"><Let l={l} size={0} /><Cells value={0} max={99} /></span><span className="bs-n"><strong className="display">?</strong></span></div></li>)}</Rows>
    </Board>
  )
}

// ------------------------------------------------------------- a row of seconds one can point at

interface StripProps { m: Market; i: number; at: number; onAt: (bin: number) => void; range?: [number, number]; leave?: boolean; shape?: 'wave' | 'flat' | 'sky'; on?: boolean; now?: Now | null }
/**
 * pulse.heat of one option. A native slider lies over it, so mouse, finger and arrow keys all point at the same second.
 * range: the seconds that are meant, in bins; the others step back. leave: hatched from where the average fan has stopped (pulse.heard). How high it is, brand.css says (--high).
 */
export function Strip({ m, i, at, onAt, range, leave, shape = 'flat', on = true, now }: StripProps) {
  const i18n = useI18n(), { t, lang } = i18n, r = m.pulse!, dur = m.outcomes[i].media!.dur, heat = r.heat[i], stay = r.heard[i], end = leave && stay !== null ? Math.round((stay / 100) * BINS) : BINS
  const p = { heat, l: toneOf(m, i), peak: r.peak[i] }
  return (
    <span className={`bs-strip is-${shape} ${on ? '' : 'is-off'}`} style={css({ '--n': BINS, '--max': '99px' })}>
      {shape === 'sky' ? <Skyline {...p} /> : <HeatRow {...p} dur={dur} first={leave ? r.first[i] : null} wave={shape === 'wave' ? loud(heat) : undefined} ruler on={now && [now.from / 1000, now.to / 1000]} at={now?.at} />}
      <span className="bs-over">
        {range && on && <><i className="bs-dim" style={css({ '--a': 0, '--b': range[0] })} /><i className="bs-dim" style={css({ '--a': range[1] + 1, '--b': BINS })} /><i className="bs-range" style={css({ '--a': range[0], '--b': range[1] + 1 })} /></>}
        {end < BINS && <i className="bs-left" style={css({ '--a': end, '--b': BINS })} />}
        {on && !range && <i className="bs-at" style={css({ '--a': at, '--b': at + 1 })} />}
        <input type="range" min={0} max={BINS - 1} value={at} aria-label={t('x_point', { x: m.outcomes[i].name[lang] })} aria-valuetext={t('x_rel', { s: sec(i18n, secondOf(at, dur)), p: pct(heat[at]) })} onChange={e => onAt(+e.target.value)} onPointerDown={e => onAt(+e.currentTarget.value)} />
      </span>
    </span>
  )
}
/** Cells as high as the reactions, and never gone. */
export const loud = (heat: number[]) => heat.map(v => Math.max(0.13, v))

/**
 * The piece itself, and beside it the seconds of every option. Pointing at a second moves what is meant, what plays and what the sentence says.
 * range: which seconds are meant by a point (second, length of the piece in seconds). start: where the point stands at first. above: what a company puts over the strip that is meant. tools: beside the play button.
 */
export function Seconds({ ctx, m, kind, shape, leave, range, start, above, say, play, tools }: {
  ctx: Ctx; m: Market; kind: string; shape?: StripProps['shape']; leave?: boolean; range?: (s: number, dur: number) => [number, number]
  start?: (i: number, dur: number) => number; above?: (i: number) => ReactNode; say: (i: number, s: number, span: [number, number]) => ReactNode; play: (span: [number, number]) => string; tools?: ReactNode
}) {
  const i18n = useI18n(), { t } = i18n, r = m.pulse!, opts = real(m).filter(i => m.outcomes[i].media), durOf = (i: number) => m.outcomes[i].media!.dur
  const first = (i: number) => binOf(start?.(i, durOf(i) / 1000) ?? r.peak[i] ?? 0, durOf(i)), [[o, at], set] = useState<[number, number]>(() => { const i = opts.includes(front(m)) ? front(m) : opts[0]; return [i, first(i)] })
  const dur = durOf(o) / 1000, s = secondOf(at, durOf(o)), span = range?.(s, dur) ?? [Math.max(0, s - 1.5), Math.min(dur, s + 3)], [a, b] = span, p = usePlay(m, ctx.arena), media = m.outcomes[o].media!
  // What sounds is always what is marked: another second or another option ends it.
  useEffect(() => p.stop, [o, a, b])   // eslint-disable-line
  return (
    <Board kind={`is-seconds ${kind} ${media.tall ? 'is-up' : ''}`} say={r.heat[o].some(v => v) ? say(o, s, span) : <Say k="x_fewSec" />}>
      <div className="bs-secs" style={css({ '--k': opts.length })}>
        <div className="bs-see"><Screen m={m} i={o} room={ctx.arena} play={p} />
          <div className="bs-tools">{p.label(o) !== null && <Slab kind="go" arrow={false} aria-pressed={!!p.now} onClick={() => (p.now || p.wait ? p.stop() : p.play(o, Math.round(a * 1000), Math.round(b * 1000)))}><span>{p.now || p.wait ? t('p_pause') : play(span)}</span></Slab>}{tools}</div>
        </div>
        <ul className="bs-heats">
          {opts.map(i => (
            <li key={i} className={i === o ? 'is-on' : ''}>
              <button type="button" aria-pressed={i === o} onClick={() => set([i, first(i)])}><Name m={m} i={i} size={0} /></button>
              <strong className="display">{r.peak[i] === null ? '–' : <>{sec(i18n, r.peak[i]!)}<small> s</small></>}</strong>
              <span className="bs-line">{i === o && above?.(i)}<Strip m={m} i={i} at={i === o ? at : first(i)} on={i === o} onAt={b => set([i, b])} shape={shape} leave={leave} now={i === o ? p.now : null} range={range && [binOf(span[0] + 0.001, durOf(o)), binOf(span[1] - 0.001, durOf(o))]} /></span>
            </li>
          ))}
        </ul>
      </div>
    </Board>
  )
}

// ------------------------------------------------------------- scenes more than one company has

/** Two ways against each other: headsT from the middle out. */
export function Versus({ m }: { m: Market }) {
  const { lang } = useI18n(), r = m.pulse!, o = top(m)
  return (
    <Board kind="is-versus" say={toneOf(m, o) === 'N' ? <Say k="x_neither" /> : <Say k={r.verdict.lead ? 'x_ahead' : 'x_level'} v={{ x: inText(m.outcomes[o], lang), n: points(lang, r.verdict.lead) }} />}>
      <div className="bs-versus"><Pic m={m} i={0} live={o === 0} /><Pic m={m} i={1} live={o === 1} /><Split m={m} /></div>
    </Board>
  )
}

/** pulse.want: of the fans who chose an option, how many would also act on it. Not always the option most fans chose, and then the sentence says so. */
function Act({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!, list = real(m), known = list.filter(i => r.want[i] !== null), lead = known.reduce((a, b) => (r.want[b]! > r.want[a]! ? b : a)), x = front(m)
  return (
    <Board say={<Say k={known.length < 2 ? 'x_actOne' : lead === x ? 'x_act' : 'x_actNot'} v={{ x: inText(m.outcomes[lead], lang), y: inText(m.outcomes[x], lang), p: r.want[lead]!, w: wouldDo(m, lang) }} />}>
      <Rows n={list.length}>{list.map(i => { const w = r.want[i]; return <Row key={i} m={m} i={i} lead={i === lead} sub={t('x_chose', { p: pct(r.headsT[i]) })} value={(w ?? 0) / 100} shape="ticket" n={w === null ? '–' : `${w}%`} note={w === null ? t('x_few') : i === lead && wouldDo(m, lang)} /> })}</Rows>
    </Board>
  )
}
const ACT: Record<Market['vertical'], Text> = { music: { en: 'Which one would they listen to?', ro: 'Pe care ar asculta-o?' }, film: { en: 'Which one would they watch?', ro: 'Pe care l-ar vedea?' }, festival: { en: 'What would they come for?', ro: 'Pentru ce ar veni?' }, brand: { en: 'Which one would they try?', ro: 'Pe care l-ar încerca?' } }
export const act = (m: Market, label: Text): BoardScene[] => (real(m).some(i => m.pulse!.want[i] !== null) ? [of('act', label, ACT[m.vertical], Act)] : [])

/** pulse.seg.want: how many of each group would act on it, whichever option they chose. The keenest first; the mixed rest is no audience one can aim at. */
const groupsOf = (m: Market, i18n: I18n) => (['age', 'type'] as const).flatMap(by => listed(m, by, i18n)).filter(g => g.g >= 0 && g.want !== null).sort((a, b) => b.want! - a.want!).slice(0, 5)
function Keen({ m }: { m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n, list = groupsOf(m, i18n), w = wouldDo(m, lang)
  return (
    <Board say={<Say k="x_keen" v={{ g: people(list[0].by, list[0].g, lang), p: list[0].want!, w }} />}>
      <Rows n={list.length} kind="is-plain">{list.map((g, i) => <Row key={g.by + g.g} lead={!i} name={<b className="display">{g.name}</b>} sub={t(g.by === 'age' ? 'p_segAge' : 'p_segType')} value={g.want! / 100} shape="ticket" n={`${g.want}%`} note={!i && w} />)}</Rows>
    </Board>
  )
}
export const keen = (m: Market, label: Text, title: Text): BoardScene[] => (['age', 'type'] as const).flatMap(by => m.pulse!.seg[by]).filter(g => g.g >= 0 && g.want !== null).length > 1 ? [of('keen', label, title, Keen)] : []

/** The planned nights of a line-up and the three names the fans would put together, each with the share of fans it brings (pulse.reach). */
export const nightsOf = (m: Market, lang: 'en' | 'ro', crowd: string) => [...m.outcomes.map((o, i) => ({ l: toneOf(m, i), name: o.name[lang], acts: o.acts!, reach: m.pulse!.reach!.sets[i].reach })), { l: null, name: crowd, acts: m.pulse!.reach!.best.acts, reach: m.pulse!.reach!.best.reach }]
export const Nights = ({ label, all, on, set }: { label: string; all: ReturnType<typeof nightsOf>; on: number; set: (k: number) => void }) => (
  <div className="bs-nights" role="group" aria-label={label}>{all.map((x, i) => <button key={i} type="button" aria-label={`${x.name}, ${pct(x.reach)}%`} aria-pressed={i === on} onClick={() => set(i)}>{x.l ? <Let l={x.l} size={0} /> : <i className="bs-star" aria-hidden="true" />}<span>{x.name}</span><b className="display">{pct(x.reach)}%</b></button>)}</div>
)
