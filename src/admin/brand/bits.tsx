// What the five boards share. Each company composes its own board from these and from ../charts/pix.tsx; nothing here knows a company.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { inText, people, wouldDo } from '../../../shared/brief.ts'
import { count, pct, points, type Market, type Snapshot } from '../../../shared/game.ts'
import { AGES, TYPES, type Group } from '../../../shared/pulse.ts'
import { CHANGE } from '../../../shared/tags.ts'
import { useI18n, type I18n, type Key } from '../../i18n.ts'
import { Slab } from '../../kit.tsx'
import { best, Blk, Cells, Empty, HeatRow, Let, Name, Pic, Quad, Skyline, Split, Take, toneOf, top } from '../charts/pix.tsx'
import { Screen, usePlay, type Now } from '../charts/play.tsx'
import type { Ctx } from '../types.ts'
import './brand.css'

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
export const fans = ({ lang, num }: I18n, n: number) => count(lang, n, num(n), 'fan', lang === 'ro' ? 'fani' : 'fans')
const low = (s: string) => s[0].toLowerCase() + s.slice(1)

// ------------------------------------------------------------- words

/** The sentence under a chart. The part before | is the one to remember. */
export function Say({ k, v, children }: { k: Key; v?: Record<string, string | number>; children?: ReactNode }) {
  const [b, rest] = useI18n().t(k, v).split('|')
  return <Take b={b}>{rest}{children}</Take>
}
/** At most `n` rows until somebody asks for all of them. */
export function useSome<T>(list: T[], n = 5): [T[], ReactNode] {
  const { t } = useI18n(), [all, set] = useState(false)
  return [all ? list : list.slice(0, n), list.length > n && !all && <button type="button" className="br-more" onClick={() => set(true)}>{t('x_all', { n: list.length })}</button>]
}
/** A few choices of which one is on. */
export function Switch<T extends string | number>({ label, of, on, set }: { label: string; of: [T, ReactNode][]; on: T; set: (v: T) => void }) {
  return <div className="br-switch" role="group" aria-label={label}>{of.map(([v, x]) => <button key={v} type="button" aria-pressed={v === on} onClick={() => set(v)}>{x}</button>)}</div>
}
export const open = (ctx: Ctx, m: Market) => () => ctx.go({ market: m.id, view: 'own' })

/** A room nobody has answered in yet: the company's chart as it will look, and how many answers it waits for. */
export function Quiet({ ctx, title, children }: { ctx: Ctx; title: string; children: ReactNode }) {
  return <div className="br is-quiet"><Blk title={title}><Empty need={ENOUGH - Math.max(0, ...ctx.snap.markets.map(m => m.pulse?.trusted ?? 0))}>{children}</Empty></Blk></div>
}

// ------------------------------------------------------------- a row of seconds one can point at

interface StripProps { m: Market; i: number; at: number; onAt: (bin: number) => void; range?: [number, number]; leave?: boolean; shape?: 'wave' | 'flat' | 'sky'; high?: number; ruler?: boolean; on?: boolean; now?: Now | null }
/**
 * pulse.heat of one option. A native slider lies over it, so mouse, finger and arrow keys all point at the same second.
 * range: the seconds that are meant, in bins; the others step back. leave: hatched from where the average fan has stopped (pulse.heard).
 */
export function Strip({ m, i, at, onAt, range, leave, shape = 'flat', high = 40, ruler, on = true, now }: StripProps) {
  const i18n = useI18n(), { t, lang } = i18n, r = m.pulse!, dur = m.outcomes[i].media!.dur, heat = r.heat[i], stay = r.heard[i], end = leave && stay !== null ? Math.round((stay / 100) * BINS) : BINS
  const p = { heat, l: toneOf(m, i), peak: r.peak[i] }
  return (
    <span className={`br-strip is-${shape} ${on ? '' : 'is-off'}`} style={css({ '--n': BINS, '--max': '99px', '--high': `${high}px` })}>
      {shape === 'sky' ? <Skyline {...p} high={high} /> : <HeatRow {...p} dur={dur} high={high} first={leave ? r.first[i] : null} wave={shape === 'wave' ? heat.map(v => Math.max(0.13, v)) : undefined} ruler={ruler} on={now && [now.from / 1000, now.to / 1000]} at={now?.at} />}
      <span className="br-over">
        {range && on && <><i className="br-dim" style={css({ '--a': 0, '--b': range[0] })} /><i className="br-dim" style={css({ '--a': range[1] + 1, '--b': BINS })} /><i className="br-range" style={css({ '--a': range[0], '--b': range[1] + 1 })} /></>}
        {end < BINS && <i className="br-left" style={css({ '--a': end, '--b': BINS })} />}
        {on && !range && <i className="br-at" style={css({ '--a': at, '--b': at + 1 })} />}
        <input type="range" min={0} max={BINS - 1} value={at} aria-label={t('x_point', { x: m.outcomes[i].name[lang] })} aria-valuetext={t('x_rel', { s: sec(i18n, secondOf(at, dur)), p: pct(heat[at]) })} onChange={e => onAt(+e.target.value)} onPointerDown={e => onAt(+e.currentTarget.value)} />
      </span>
    </span>
  )
}

/**
 * The seconds of every option under each other, the piece itself below, and beside it what this company reads out of the second that is pointed at.
 * range: which seconds are meant by a point (bin, length of the piece in seconds). start: where the point stands at first. above: what a company puts over a strip.
 */
export function Seconds({ ctx, m, title, shape, leave, high, range, start, above, read, play, children }: {
  ctx: Ctx; m: Market; title: string; shape?: StripProps['shape']; leave?: boolean; high?: number; range?: (s: number, dur: number) => [number, number]
  start?: (i: number, dur: number) => number; above?: (i: number) => ReactNode; read: (i: number, s: number, span: [number, number]) => ReactNode; play: (span: [number, number]) => string; children?: ReactNode
}) {
  const i18n = useI18n(), { t } = i18n, r = m.pulse!, opts = real(m).filter(i => m.outcomes[i].media), durOf = (i: number) => m.outcomes[i].media!.dur
  const first = (i: number) => binOf(start?.(i, durOf(i) / 1000) ?? r.peak[i] ?? 0, durOf(i)), [[o, at], set] = useState<[number, number]>(() => { const i = opts.includes(front(m)) ? front(m) : opts[0]; return [i, first(i)] })
  const dur = durOf(o) / 1000, s = secondOf(at, durOf(o)), span = range?.(s, dur) ?? [Math.max(0, s - 1.5), Math.min(dur, s + 3)], [a, b] = span, p = usePlay(m, ctx.arena), media = m.outcomes[o].media!
  // What sounds is always what is marked: another second or another option ends it.
  useEffect(() => p.stop, [o, a, b])   // eslint-disable-line
  return (
    <Blk title={title}>
      <ul className="br-secs">
        {opts.map(i => (
          <li key={i} className={i === o ? 'is-on' : ''}>
            <button type="button" aria-pressed={i === o} onClick={() => set([i, first(i)])}><Name m={m} i={i} /></button>
            <span className="br-peak">{r.peak[i] === null ? '–' : `${sec(i18n, r.peak[i]!)} s`}</span>
            <span className="br-mid">{above?.(i)}<Strip m={m} i={i} at={i === o ? at : first(i)} on={i === o} onAt={b => set([i, b])} shape={shape} high={high} leave={leave} ruler now={i === o ? p.now : null} range={range && [binOf(span[0] + 0.001, durOf(o)), binOf(span[1] - 0.001, durOf(o))]} /></span>
          </li>
        ))}
      </ul>
      {children}
      <div className={`br-play ${media.tall ? 'is-up' : ''}`}>
        <div className="br-see"><Screen m={m} i={o} room={ctx.arena} play={p} />{p.label(o) !== null && <Slab kind="go" arrow={false} aria-pressed={!!p.now} onClick={() => (p.now || p.wait ? p.stop() : p.play(o, Math.round(a * 1000), Math.round(b * 1000)))}><span>{p.now || p.wait ? t('p_pause') : play(span)}</span></Slab>}</div>
        <div className="br-read" aria-live="polite">{read(o, s, span)}</div>
      </div>
      {r.heat[o].every(v => !v) && <p className="br-small">{t('x_few')}</p>}
    </Blk>
  )
}
/** Two ways against each other: headsT from the middle out, want under each side. */
export function Versus({ ctx, m }: { ctx?: Ctx; m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!, o = top(m), under = (i: number) => (r.want[i] === null ? t('x_few') : `${r.want[i]}% ${wouldDo(m, lang)}`)
  return (
    <Blk title={m.question[lang]} aside={ctx && <button type="button" className="br-more" onClick={open(ctx, m)}>{t('x_open')}</button>}>
      <div className="br-two"><Pic m={m} i={0} /><Pic m={m} i={1} /></div>
      <Split m={m} under={[under(0), under(1)]} />
      {toneOf(m, o) === 'N' ? <Say k="x_neither" /> : <Say k={r.verdict.lead ? 'x_ahead' : 'x_level'} v={{ x: inText(m.outcomes[o], lang), n: points(lang, r.verdict.lead) }} />}
    </Blk>
  )
}

/** A large number with what it means under it. */
export const Fact = ({ n, children }: { n: ReactNode; children: ReactNode }) => <p className="br-fact"><strong>{n}</strong><span>{children}</span></p>

// ------------------------------------------------------------- who wants what

/** Every option against every group of fans: pulse.headsT for everybody, pulse.seg for the groups. The pictures stand over their columns. */
export function Wants({ m, title, ratio = '4 / 3' }: { m: Market; title: string; ratio?: string }) {
  const i18n = useI18n(), { t, lang } = i18n, r = m.pulse!, groups = [...listed(m, 'age', i18n), ...listed(m, 'type', i18n)], x = top(m), who = (g: Group & { by: 'age' | 'type' }) => people(g.by, g.g, lang)
  const named = groups.filter(g => g.g >= 0), strong = named.reduce<(typeof groups)[number] | null>((a, g) => (!a || g.heads[x] > a.heads[x] ? g : a), null), other = named.filter(g => best(g.heads) !== x).sort((a, b) => Math.max(...b.heads) - Math.max(...a.heads))[0]
  const row = (name: ReactNode, n: number, heads: number[], key: string) => (
    <tr key={key}><th scope="row">{name}<small>{fans(i18n, n)}</small></th>{heads.map((p, i) => <td key={i}><Quad value={p} l={toneOf(m, i)} lit={i === best(heads)} label={`${m.outcomes[i].name[lang]} ${pct(p)}%`} /></td>)}</tr>
  )
  return (
    <Blk title={title} className="br-wants">
      <table>
        <thead><tr><td />{m.outcomes.map((o, i) => <th key={o.id} scope="col"><Pic m={m} i={i} ratio={ratio} letter /><b className="display">{o.name[lang]}</b>{r.want[i] !== null && <small>{r.want[i]}% {wouldDo(m, lang)}</small>}</th>)}</tr></thead>
        <tbody>{row(t('x_every'), r.trusted, r.headsT, 'all')}</tbody>
        {(['age', 'type'] as const).map(by => groups.some(g => g.by === by) && <tbody key={by}><tr><th colSpan={4} scope="rowgroup" className="br-by">{t(by === 'age' ? 'p_segAge' : 'p_segType')}</th></tr>{groups.filter(g => g.by === by).map(g => row(g.name, g.fans, g.heads, `${by}${g.g}`))}</tbody>)}
      </table>
      {!groups.length ? <p className="br-small">{t('x_noGroups')}</p> : !strong ? null : toneOf(m, x) === 'N' ? <Say k="x_neither" />
        : <Say k="x_strong" v={{ x: inText(m.outcomes[x], lang), g: low(who(strong)), p: pct(strong.heads[x]) }}>{other && toneOf(m, best(other.heads)) !== 'N' && t('x_rather', { g: who(other), y: inText(m.outcomes[best(other.heads)], lang) })}</Say>}
    </Blk>
  )
}
/** What the fans of the option in front would change: pulse.change. */
export function Asks({ m }: { m: Market }) {
  const { t, lang } = useI18n(), { change } = m.pulse!
  return change.length === 0 ? null : (
    <Blk title={t('x_change', { x: inText(m.outcomes[best(m.pulse!.headsT)], lang) })}>
      <ul className="br-bars">{change.map(([tag, p]) => <li key={tag}><span>{CHANGE[m.kind][tag][lang]}</span><Cells value={p / 100} n={20} max={24} /><b>{p}%</b></li>)}</ul>
    </Blk>
  )
}
/** pulse.seg.want: how many of each group would act on it, whichever option they chose. The keenest first; the mixed rest is no audience one can aim at. */
export function Keen({ m, title, by, shape }: { m: Market; title: string; by: ('age' | 'type')[]; shape?: 'ticket' }) {
  const i18n = useI18n(), { lang } = i18n, list = by.flatMap(b => listed(m, b, i18n)).filter(g => g.g >= 0 && g.want !== null).sort((a, b) => b.want! - a.want!)
  return list.length < 2 ? null : (
    <Blk title={title}>
      <ul className="br-bars">{list.map(g => <li key={g.by + g.g}><span>{g.name}<small>{fans(i18n, g.fans)}</small></span><Cells value={g.want! / 100} n={shape ? 10 : 20} max={shape ? 40 : 24} shape={shape} /><b>{g.want}%</b></li>)}</ul>
      <Say k="x_keen" v={{ g: people(list[0].by, list[0].g, lang), p: list[0].want!, w: wouldDo(m, lang) }} />
    </Blk>
  )
}
/** A row of the board that opens its question: the picture of the leading option, its name, the question. */
export function Lead({ m, i, ratio, size, children }: { m: Market; i: number; ratio?: string; size?: number; children?: ReactNode }) {
  const { lang } = useI18n()
  return <><Pic m={m} i={i} ratio={ratio ?? '1 / 1'} /><span className="br-lead"><span className="px-name" style={{ fontSize: size ?? 24 }}><Let l={toneOf(m, i)} /><b>{m.outcomes[i].name[lang]}</b></span><small>{m.question[lang]}</small>{children}</span></>
}
