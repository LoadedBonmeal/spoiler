// The parts every chart of the panel is made of. All of them are as wide as their box, so the box needs a width (a grid column of minmax(0, 1fr), never auto).
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { count, pct, type Letter, type Market } from '../../../shared/game.ts'
import { misled, pictureOf, type Verdict } from '../../../shared/pulse.ts'
import { useI18n, type I18n } from '../../i18n.ts'
import { beat, still } from '../../kit.tsx'
import { useIn } from '../../motion.ts'
import { draw, drawWord, faceOf, wordOf } from '../../parts.tsx'
import { COLOR } from '../../sky.tsx'
import { drawAct, drawPoster, drawStill, isPoster, onArt } from '../../stage.ts'
import { best, cut, de } from './sums.ts'
import './charts.css'

export { best, cut, de }

/** Whose colour. N: "neither" in a duel, grey. null: bone. */
export type L = Letter | 'N' | null
/** The third answer of a duel is nobody's: it is grey everywhere. */
export const toneOf = (m: Market, i: number): L => (m.kind === 'duel' && i === 2 ? 'N' : m.outcomes[i].letter)
/** The option the fans who count put first. Before anybody counts: the one with the most votes. */
export const top = (m: Market) => best(shares(m))
/** Each option's share of the fans who count; before anybody counts, of all who voted. */
export const shares = (m: Market): number[] => { const all = m.outcomes.reduce((a, o) => a + o.backers, 0) || 1; return m.pulse?.trusted ? m.pulse.headsT : m.outcomes.map(o => o.backers / all) }
const vars = (x: Record<string, string | number>) => x as CSSProperties

// ------------------------------------------------------------- words

/** The block with the letter that stands in front of every option. size 0: as large as the styles around it say. */
export const Let = ({ l, size = 24 }: { l: L; size?: number }) => <i className={size ? 'px-let' : 'px-let block'} data-l={l ?? undefined} style={size ? { width: size, height: size, fontSize: Math.round(size * 0.8) } : undefined} aria-hidden="true">{l === 'N' ? '–' : l}</i>
/** Letter and name, on one line or two. */
export const Name = ({ m, i, size }: { m: Market; i: number; size?: number }) => <span className="px-name" title={m.outcomes[i].name[useI18n().lang]}><Let l={toneOf(m, i)} size={size} /><b>{m.outcomes[i].name[useI18n().lang]}</b></span>
/** A step in tone with a title. aside: what stands at its right end, such as a switch. */
export const Blk = ({ title, aside, className = '', children }: { title?: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`px-blk ${className}`}>{(title || aside) && <header>{title && <h2>{title}</h2>}{aside}</header>}{children}</section>
)
/** The one sentence under a chart. b: its first clause, which says it all. */
export const Take = ({ b, children }: { b: ReactNode; children?: ReactNode }) => <p className="px-take"><b>{b}</b>{children && <> {children}</>}</p>
/** The chart as it will look, with nobody in it yet. need: how many fans are missing, if that is what it waits for. */
export const Empty = ({ need, says, children }: { need?: number; says?: string; children?: ReactNode }) => <div className="px-empty">{children && <div aria-hidden="true">{children}</div>}<p>{says ?? useI18n().t(need && need > 0 ? 'c_empty' : 'c_empty0', { n: need ?? 0 })}</p></div>
/** Who this rests on: the one place where a page says how many of its fans are simulated. room: all fans of the room instead, where a view is about them. */
export const VotesLine = ({ m, room }: { m: Market; room?: Room }) => <p className="px-votes">{votesOf(m, useI18n(), room)}</p>
type Room = { fans: number; sim: number }
export function votesOf(m: Market, { t, lang, num }: I18n, room?: Room): string {
  const n = room?.fans ?? m.pulse?.n ?? m.voted?.[0] ?? 0, sim = room?.sim ?? m.pulse?.sim ?? m.voted?.[1] ?? 0
  const of = room && count(lang, n, num(n), t('d_fan1'), t('d_fans'))
  return of ? (sim ? t('d_room', { n: of, s: num(sim) }) : of) : t(!n ? 'd_lineNone' : n === 1 ? (sim ? 'd_line1s' : 'd_line1') : sim ? 'd_line' : 'd_line0', { n: num(n), s: num(sim), de: de(n) })
}

// ------------------------------------------------------------- cells

interface Row { l?: L; n?: number; label?: string; pace?: number; max?: number }
/** A share of one as a row of square cells. tick: a second share, as a small mark over the bar. max: no cell is larger than this many pixels. live: a count of votes; when it goes up, the last cell lights up once. */
export function Cells({ value, l = null, n = 20, tick, label, pace = 1, max = 24, live, shape }: Row & { value: number; tick?: number; live?: number; shape?: 'ticket' }) {
  const on = value > 0 ? Math.min(n, Math.max(1, Math.round(value * n))) : 0, ref = useIn<HTMLElement>(pace ? 0 : null), was = useRef(live)
  const fresh = live !== undefined && was.current !== undefined && live > was.current
  useEffect(() => { if (!fresh) was.current = live })
  return (
    <span className={`px-cells ${shape === 'ticket' ? 'is-ticket' : ''}`} style={vars({ '--n': n, '--max': `${max}px` })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className="px-row">
        <i className="px-off" />
        {on > 0 && <i ref={ref} className="px-on m-cells" data-l={l ?? undefined} style={vars({ '--on': on, '--n': on })} />}
        {fresh && on > 0 && <i key={live} className="px-flash" style={vars({ '--on': on })} />}
        {tick !== undefined && <i className="px-tick" style={vars({ '--at': tick })} />}
      </span>
    </span>
  )
}
/** The same standing up: one column that fills from its foot. It is as high as `n` cells of `cell` px and as wide as its box. */
export function Column({ value, l = null, n = 10, cell = 14, label, pace = 1 }: Row & { value: number; cell?: number }) {
  const on = value > 0 ? Math.min(n, Math.max(1, Math.round(value * n))) : 0, ref = useIn<HTMLSpanElement>(pace ? 0 : null)
  return <span className="px-col" style={vars({ '--n': n, '--cell': `${cell}px` })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><i className="px-off" /><span ref={ref} className="m-cols"><i className="px-on" data-l={l ?? undefined} style={vars({ '--on': on, '--n': Math.max(1, on) })} /></span></span>
}
/** One number with four cells under it: for a table of many. lit: the strongest of its row or column. */
export const Quad = ({ value, l = null, lit, label }: { value: number; l?: L; lit?: boolean; label?: string }) => (
  <span className={`px-quad ${lit ? 'is-lit' : ''}`} aria-label={label} role={label ? 'img' : undefined}><b>{pct(value)}%</b><span className="px-four" data-l={l ?? undefined}>{[0, 1, 2, 3].map(i => <i key={i} className={i < Math.round(value * 4) || (!i && value > 0) ? 'on' : undefined} />)}</span></span>
)
/** Two against each other in one bar, and between them who wants neither. under: one line below each side. */
export function Split({ m, n = 24, pace = 1, under }: { m: Market; n?: number; pace?: number; under?: [ReactNode, ReactNode] }) {
  const { lang, t } = useI18n(), p = shares(m), c = cut([p[0], p[2], p[1]], n), any = Math.max(...p) > 0, lead = any ? best(p) : -1, ref = useIn<HTMLSpanElement>(pace ? 0 : null)
  const side = (i: 0 | 1) => <span className={`px-side ${i === lead ? 'is-top' : ''}`}><Name m={m} i={i} /><strong>{pct(p[i])}%</strong>{under && <small>{under[i]}</small>}</span>
  return (
    <div className="px-split">
      {side(0)}{side(1)}
      <span className="px-cells px-fill" style={vars({ '--n': n, '--max': '99px' })} role="img" aria-label={m.outcomes.map((o, i) => `${o.name[lang]} ${pct(p[i])}%`).join(', ')}>
        {!any ? <span className="px-row"><i className="px-off" /></span> : <span ref={ref} className="px-row px-three m-split">{(['A', 'N', 'B'] as const).flatMap((l, k) => Array.from({ length: c[k] }, (_, x) => <i key={`${l}${x}`} data-l={l} />))}</span>}
      </span>
      <p className="px-none"><Let l="N" size={18} />{t('c_neither', { p: pct(p[2]) })}</p>
    </div>
  )
}

/**
 * 32 moments of a piece, the stronger the more colour. peak, first: seconds. The peak gets a cap, `first` (the moment of the first tap) a small arrow below.
 * wave: how loud the piece is in each of them, 0 to 1: the cells then stand as high as the sound. ruler: the seconds below. on: the part that is playing, in seconds.
 * onPick: somebody touched a moment, in ms. ponytail: pointer only, so give the row a button of its own for the keyboard.
 */
export function HeatRow({ heat, l, dur, peak = null, first = null, wave, ruler, on, at, label, pace = 1, high = 28, onPick }: Row & { heat: number[]; dur: number; peak?: number | null; first?: number | null; wave?: number[]; ruler?: boolean; on?: [number, number] | null; at?: () => number; high?: number; onPick?: (ms: number) => void }) {
  const { num2 } = useI18n(), n = heat.length, hot = peak === null ? -1 : best(heat), ref = useIn<HTMLSpanElement>(pace ? 0 : null), light = useRef<HTMLElement>(null), place = (s: number) => Math.min(n - 1, Math.max(0, Math.floor((s * 1000 * n) / dur)))
  const time = useRef(at); time.current = at
  useEffect(() => { if (on && at) return beat(30, () => { if (light.current) light.current.style.transform = `translateX(${place(time.current!() / 1000) * 100}%)` }) }, [!!on && !!at])   // eslint-disable-line
  return (
    <span className={`px-cells px-fill px-heat ${onPick ? 'is-live' : ''} ${on ? 'is-on' : ''}`} style={vars({ '--n': n, '--max': '99px', '--high': `${high}px` })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className="px-row" onClick={onPick && (e => { const r = e.currentTarget.getBoundingClientRect(); onPick(((e.clientX - r.left) / r.width) * dur) })}>
        <span ref={ref} className="px-strip m-cells" data-l={l ?? undefined}>{heat.map((v, i) => <i key={i} className={i === hot ? 'is-hot' : undefined} style={vars({ '--o': 0.14 + 0.86 * v, ...(wave && { '--h': `${Math.max(12, Math.round((wave[i] ?? 0) * 8) * 12.5)}%` }) })} />)}</span>
        {on && <span className="px-light"><b ref={light} style={{ transform: `translateX(${place(at ? at() / 1000 : on[0]) * 100}%)` }} /></span>}
        {hot >= 0 && <i className="px-cap" style={vars({ '--i': hot })} />}
        {first !== null && <i className="px-first" style={vars({ '--i': place(first) })} />}
      </span>
      {ruler && <span className="px-ruler">{[0, dur / 2000, dur / 1000].map(s => <i key={s}>{num2(s, Number.isInteger(s) ? 0 : 1)} s</i>)}</span>}
    </span>
  )
}
/** The same moments as a skyline of 1 to 8 cells: how a set builds up. */
export function Skyline({ heat, l, peak = null, label, pace = 1, high = 96 }: Row & { heat: number[]; peak?: number | null; high?: number }) {
  const hot = peak === null ? -1 : best(heat), ref = useIn<HTMLSpanElement>(pace ? 0 : null)
  return (
    <span className="px-cells px-fill px-sky" style={vars({ '--n': heat.length, '--max': '99px', '--high': `${high}px` })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span ref={ref} className="px-row m-cols" data-l={l ?? undefined}>{heat.map((v, i) => <i key={i} className={i === hot ? 'is-hot' : v ? undefined : 'is-low'} style={vars({ '--h': Math.max(1, Math.round(v * 8)), '--i': i, '--n': 8 })} />)}</span>
    </span>
  )
}

// ------------------------------------------------------------- the verdict

/** The verdict as a stamp. Its pattern says it too, so colour is never the only sign. won: the question is closed. It lands again only when it changes. */
export function Stamp({ v, size = 44, pace = 1 }: { v: Verdict['v'] | 'won'; size?: number; pace?: number }) {
  const { t, lang } = useI18n(), ref = useIn<HTMLSpanElement>(pace ? v : null)
  return <span ref={ref} className={`px-stamp m-stamp is-${v}`} style={{ fontSize: t(`d_${v}`).length > 10 ? Math.round(size * 0.8) : size }} lang={lang}><span>{t(`d_${v}`)}</span></span>
}
/** What the admin is told to do with a question, as a word for <Stamp>. */
export const verdictOf = (m: Market): Verdict['v'] | 'won' => (m.status === 'resolved' ? 'won' : m.pulse?.n ? m.pulse.verdict.v : 'wait')
export { misled }

// ------------------------------------------------------------- pictures

/**
 * A picture in pixels that fills its frame, cut around its subject. Three ways to say which one:
 * m + i: an option of a question (its still, film, poster, cover or acts; without any, its letter). m + act: an act of a line-up (without a photo: its name). src: a picture's name as in pictureOf().
 * live: it breathes while it is on screen, for the one picture that matters on a page.
 */
export function Pic({ m, i, act, src, l = null, ratio = '16 / 9', live, letter, label }: { m?: Market; i?: number; act?: number; src?: string; l?: L; ratio?: string; live?: boolean; letter?: boolean; label?: string }) {
  const { lang } = useI18n(), ref = useRef<HTMLCanvasElement>(null), o = m && i !== undefined ? m.outcomes[i] : undefined, tone = o ? toneOf(m!, i!) : l
  const id = o?.media?.src === 'code' ? o.media.id : '', poster = isPoster(id), word = m && act !== undefined ? wordOf(m, act, lang) : undefined
  const file = o?.media?.src === 'file' && o.media.id ? `/api/${location.pathname.split('/')[1]}/media/${o.media.id}` : ''
  const has = src || act !== undefined || o && (o.acts || id || pictureOf(o) || (m!.pic && !o.media))
  useLayoutEffect(() => {
    const c = ref.current, g = c?.getContext('2d'), box = c?.parentElement
    if (!c || !g || !box) return
    const t0 = performance.now(), moves = !!live && !still(), color = tone && tone !== 'N' ? COLOR[tone] : '#f2efe8'
    let w = 0, h = 0, stop = () => {}
    const paint = () => {
      if (!w || !h) return
      const ms = moves ? performance.now() - t0 : 0
      g.setTransform(1, 0, 0, 1, 0, 0)
      if (poster) { g.setTransform(2, 0, 0, 2, 0, 0); drawPoster(g, id, color, lang) }
      else if (o) draw(g, m!, o, lang, { w, h, ms: ms || 2600, loud: 0.4, lit: 1, calm: true })
      else if (word) drawWord(g, word, w, h, 1)
      else if (act !== undefined) drawAct(g, faceOf(m!.acts?.[act]), w, h, 1)
      else if (src) drawStill(g, src, null, w, h, ms, 1, color)
    }
    const fit = new ResizeObserver(() => {
      const k = Math.min(3, devicePixelRatio || 1), cell = Math.max(1, Math.round((box.clientWidth > 260 ? 2 : 1.5) * k)) / k
      w = poster ? 120 : Math.ceil(box.clientWidth / cell); h = poster ? 180 : Math.ceil(box.clientHeight / cell)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      c.style.width = poster ? '100%' : `${w * cell}px`; c.style.height = poster ? '100%' : `${h * cell}px`
      paint()
    })
    const seen = new IntersectionObserver(([e]) => { stop(); stop = e.isIntersecting ? beat(12, paint) : () => {} }), off = onArt(paint)
    fit.observe(box)
    if (moves) seen.observe(c)
    if (poster || word || o?.acts) void document.fonts.load('20px "Jersey 25"', 'AĂȘ').then(paint)
    return () => { stop(); fit.disconnect(); seen.disconnect(); off() }
  }, [m?.id, i, act, src, id, tone, lang, live, o && pictureOf(o), o?.acts?.join(), word])   // eslint-disable-line
  return (
    <span className={`px-pic ${poster ? 'is-poster' : ''} ${o && !pictureOf(o) && (id ? !id.startsWith('real/') : m!.pic && !o.media) ? 'is-made' : ''}`} data-l={tone ?? undefined} style={{ aspectRatio: ratio }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {has ? <canvas ref={ref} /> : file && o!.media!.type?.startsWith('image') ? <img src={file} alt="" /> : file && o!.media!.type?.startsWith('video') ? <video src={`${file}#t=1`} muted playsInline preload="metadata" /> : <b className="px-big"><span>{tone === 'N' ? '–' : tone}</span></b>}
      {letter && tone && has && <Let l={tone} />}
    </span>
  )
}
