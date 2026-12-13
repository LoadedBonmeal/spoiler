import { QRCodeSVG } from 'qrcode.react'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { pct, type Lang, type Letter, type Market, type MyTake, type Outcome } from '../shared/game.ts'
import { FILMS, SONGS, type Film } from '../shared/material.ts'
import { useI18n } from './i18n.ts'
import { beat, Count, Decrypt, still } from './kit.tsx'
import { COLS, DRIFT, FIELD, lone, paint, RIPPLE, RISE, specOf, typeMask, type Spec } from './living.ts'
import type { Shown } from './net.ts'
import { loudness } from './player.tsx'
import { COLOR } from './sky.tsx'
import { pictureOf, type Act } from '../shared/pulse.ts'
import { dot, drawAct, drawStill, drawCover, drawFilm, drawPoster, isPoster, onArt, type Extra } from './stage.ts'
import './views.css'

export const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n))
export const slipNo = (n: number) => String(n).padStart(4, '0')
/** The seeded question of an earlier round says so itself. */
export const lastRound = (m: Market) => m.status === 'resolved' && m.context.en.startsWith('Last round')

/** The colour and letter of an option. Without a size it fills the height of its row. */
export const Block = ({ l, size, flash }: { l: Letter | null; size?: number; flash?: boolean }) => (
  <span className={`block ${l ? `c-${l}` : 'c-none'} ${flash ? 'flash' : ''}`}
    style={size ? { width: size, height: size, fontSize: size * 0.8 } : undefined}>{l ?? ''}</span>
)

/** Where only the other language shows, the focus goes to the button that takes the place of the pressed one, as soon as the new language is there. */
export function LangToggle() {
  const { lang, setLang } = useI18n(), box = useRef<HTMLSpanElement>(null), tapped = useRef(false)
  useEffect(() => {
    if (!tapped.current) return
    tapped.current = false
    const at = (on: boolean) => box.current!.querySelector<HTMLElement>(`[aria-pressed=${on}]`)
    if (!at(true)?.offsetParent) at(false)?.focus()
  }, [lang])
  return (
    <span ref={box} className="lang" role="group" aria-label="Language / Limbă">
      {(['en', 'ro'] as const).map(l => (
        <button key={l} type="button" lang={l} aria-label={lang === l ? (l === 'en' ? 'English' : 'Română') : l === 'en' ? 'Switch to English' : 'Schimbă în română'} aria-pressed={lang === l}
          onClick={() => { tapped.current = l !== lang; setLang(l) }}>{l.toUpperCase()}</button>
      ))}
    </span>
  )
}

/** What an act is drawn from: the real picture, or one of our invented people. */
export const faceOf = (a?: Act): number | string => (a && pictureOf(a)) ?? a?.look ?? 0
/** "Artist · Song" as its two parts, the one that tells the options apart first: three songs of one artist differ in the song. Without a song, what it is stands second. */
export function partsOf(m: Market, o: Outcome, lang: Lang): [string, string] {
  const cut = (x: Outcome) => x.name[lang].split(' · '), [who, ...rest] = cut(o), song = rest.join(' · ')
  return !song ? [who, o.note[lang]] : m.outcomes.filter(x => cut(x)[1]).every(x => cut(x)[0] === who) ? [song, who] : [who, song]
}
/** A question about acts that really exist. */
export const isReal = (m: Market) => !!m.real || !!m.acts?.some(a => a.home || pictureOf(a))
/** Such an act without a picture is shown as its name: a figure in its place would read as a likeness. */
export const wordOf = (m: Market, a: number, lang: Lang) => (isReal(m) && m.acts?.[a] && !pictureOf(m.acts[a]) ? m.acts[a].name[lang] : undefined)
export function drawWord(g: CanvasRenderingContext2D, name: string, w: number, h: number, lit: number) {
  const words = name.toUpperCase().split(' '), lines = words.length > 3 ? [...words.slice(0, 2), words.slice(2).join(' ')] : words
  g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, w, h); g.fillStyle = '#232327'
  for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) g.fillRect(x, y, 1, 1)
  g.save(); g.font = '20px "Jersey 25"'
  const size = Math.floor(Math.min((18 * w) / Math.max(...lines.map(l => g.measureText(l).width)), (h * 0.66) / lines.length))
  g.font = `${size}px "Jersey 25"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = `rgb(242 239 232 / ${0.3 + 0.7 * Math.min(1, lit)})`
  lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.42 + (i - (lines.length - 1) / 2) * size * 0.8))
  g.restore()
}

/** One picture of an option on a canvas of w x h cells: its film, its cover, or its three acts, beside or above each other. A poster has its own shape: drawPoster. */
export function draw(g: CanvasRenderingContext2D, m: Market, o: Outcome, lang: Lang, { ms = 0, loud = 0.4, lit = 1, calm = false, ...x }: Extra & { w: number; h: number; ms?: number; loud?: number; lit?: number; calm?: boolean }) {
  const id = o.media?.id ?? '', color = COLOR[o.letter], { w, h } = x, wide = w > h
  o.acts?.forEach((a, i, all) => {
    const cut = (k: number, long: number) => Math.round((long * k) / all.length), u = wide ? cut(i, w) : 0, v = wide ? 0 : cut(i, h)
    const cols = wide ? cut(i + 1, w) - u : w, rows = wide ? h : cut(i + 1, h) - v, word = wordOf(m, a, lang)
    g.setTransform(1, 0, 0, 1, u, v)
    if (word) drawWord(g, word, cols, rows, lit); else drawAct(g, faceOf(m.acts?.[a]), cols, rows, lit, wide || !i ? { veil: x.veil } : {})
  })
  g.setTransform(1, 0, 0, 1, 0, 0)      // the canvas may have held three acts before, and the last one moved its origin
  const real = o.acts ? null : pictureOf(o)
  if (real) drawStill(g, real, null, w, h, ms, lit, color, x.grow)
  else if (m.pic && !id && !o.acts) drawStill(g, m.pic, 'ABC'.indexOf(o.letter), w, h, ms, lit, color, x.grow)
  if (SONGS[id]) drawCover(g, id, ms, 1e5, loud, color, x)
  else if (FILMS[id]) drawFilm(g, id, ms, color, lang, calm, x)
}

/** The moment that shows best what a film is about: early in its longest shot. */
export const best = ({ shots, dur }: Film) => { const long = (i: number) => (shots[i + 1]?.[0] ?? dur / 1000) - shots[i][0], i = shots.reduce((a, _, i) => (long(i) > long(a) ? i : a), 0); return (shots[i][0] + long(i) * 0.3) * 1000 }
const TURN = 2400      // how long one picture moves before the next one does
/**
 * An option as a picture in pixels, as large as the box around it. Without `of` it is painted once. With it, the
 * pictures of a row move one after the other: `at` is this one's place among `of`. Inside [data-row] the one under
 * the finger or the mouse takes the turn. A new option grows out of the old one in the same canvas. What has no picture shows its letter.
 */
export function Piece({ m, o, room, at = 0, of = 0 }: { m: Market; o: Outcome; room: string; at?: number; of?: number }) {
  const { lang } = useI18n(), ref = useRef<HTMLCanvasElement>(null), { media, letter } = o
  const id = media?.src === 'code' ? media.id : '', poster = isPoster(id), film = FILMS[id], acts = o.acts?.join(), real = poster ? null : pictureOf(o)
  const url = media?.src === 'file' ? `/api/${room}/media/${media.id}` : ''
  useLayoutEffect(() => {
    const c = ref.current, g = c?.getContext('2d'), box = c?.parentElement
    if (!c || !g || !box) return
    const t0 = performance.now(), live = of > 0 && !still(), came = document.documentElement.dataset.dir === 'pic', row = box.closest<HTMLElement>('[data-row]'), key = box.closest('button')
    let w = 0, h = 0, stop = () => {}, who = -1, from = t0, spent = 0      // came: travel() brings the picture here as it was, so it does not grow again. who: whose turn it is, since when, and how long this one has moved before
    const turn = (now: number) => {
      const next = row?.dataset.hot ? +row.dataset.hot : Math.floor((now - t0) / TURN) % (of || 1)
      if (next === who) return false
      if (who === at) spent += now - from
      who = next; from = now
      return true
    }
    const size = () => {
      const cell = dot(box.clientWidth, box.clientHeight)
      w = poster ? 120 : Math.ceil(box.clientWidth / cell); h = poster ? 180 : Math.ceil(box.clientHeight / cell)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      c.style.width = poster ? '' : `${w * cell}px`; c.style.height = poster ? '' : `${h * cell}px`      // the canvas may have held a film before
    }
    const paint = (now = performance.now()) => {
      if (!w || !h) return
      const mine = live && who === at, part = Math.min(1, (now - from) / TURN), grow = live && !came ? (now - t0) / 260 : 1, ms = live ? spent + (mine ? now - from : 0) : 0
      if (poster) { g.setTransform(2, 0, 0, 2, 0, 0); drawPoster(g, id, COLOR[letter], lang, { grow, kick: mine ? Math.max(0, 0.5 - part) : 0 }) }
      else draw(g, m, o, lang, { w, h, grow, ms: film ? (best(film) + ms) % film.dur : ms, loud: mine ? 0.7 : 0.4, lit: of < 2 || !live ? 1 : mine ? Math.min(1, 0.45 + part * 2) : 0.45, calm: !live })
    }
    const fit = new ResizeObserver(() => { size(); paint() }), off = onArt(() => paint())
    const seen = new IntersectionObserver(([e]) => {
      stop()
      stop = e.isIntersecting ? beat(12, now => { if (turn(now) || now - t0 < 400 || who === at) paint(now) }) : () => {}
    })
    const hot = () => { row!.dataset.hot = String(at) }, cold = () => { delete row!.dataset.hot }, feel = live && of > 1 && !!row && !!key
    if (feel) { key.addEventListener('pointerenter', hot); key.addEventListener('pointerleave', cold) }
    fit.observe(box)
    if (live) seen.observe(c)
    if (poster || film || acts) void document.fonts.load('20px "Jersey 25"', 'AĂȘ').then(() => paint())
    return () => { stop(); fit.disconnect(); seen.disconnect(); off(); if (feel) { key.removeEventListener('pointerenter', hot); key.removeEventListener('pointerleave', cold); cold() } }
  }, [m.id, acts, id, real, letter, lang, at, of])   // eslint-disable-line
  return (
    <span className={`piece ${poster ? 'is-poster' : ''} ${real || id.startsWith('real/') || (o.acts && isReal(m)) ? 'is-real' : ''}`} aria-hidden="true">
      {acts || id || real || (m.pic && !media) ? <canvas ref={ref} /> : url && media!.type?.startsWith('image') ? <img src={url} alt="" /> : url && media!.type?.startsWith('video') ? <video src={`${url}#t=1`} muted playsInline preload="metadata" /> : <Block l={letter} />}
    </span>
  )
}

interface Photo { file: string; who: string; by: string; licence: string; url: string }
let photos: Promise<Photo[]> | null = null
/** Who took the photographs these questions show, as their free licences ask for. Nothing where none is used. */
export function Photos({ markets }: { markets: Market[] }) {
  const { t } = useI18n(), [all, set] = useState<Photo[]>([])
  const used = new Set(markets.flatMap(m => [...m.outcomes, ...(m.acts ?? [])].map(pictureOf).filter(x => x?.startsWith('real/')))), any = used.size > 0
  useEffect(() => {
    if (any) void (photos ??= fetch('/art/real/credits.json').then(r => r.json()).then(x => (Array.isArray(x) ? x : []), () => [])).then(set)
  }, [any])
  const list = all.filter(p => used.has(`real/${p.file.split('/').at(-1)!.replace(/\.\w+$/, '')}`))
  return list.length === 0 ? null : (
    <details className="photos">
      <summary>{t('y_photos')}</summary>
      <ul>{list.map(p => <li key={p.file}>{p.who}: {/^https:/.test(p.url) ? <a href={p.url} target="_blank" rel="noopener">{p.by}</a> : p.by}, {p.licence}</li>)}</ul>
    </details>
  )
}

/** The call a slip is painted from. take: what the fan marked and picked, if this screen knows it. */
export interface Pic { m: Market; o: Outcome; no: number; take?: Pick<MyTake, 'taps' | 'acts'> }
/** Nothing until a song has been measured; that takes no time if the fan has just heard it. */
export function useSpec(pic: Pic | undefined, chance: number): Spec | undefined {
  const id = pic?.o.media?.id ?? '', song = pic?.m.kind !== 'plain' && SONGS[id] ? id : ''
  const [known, set] = useState<[song: string, columns: number[]]>()
  useEffect(() => {
    if (!song) return
    let on = true
    const done = (v: number[]) => { if (on) set([song, v]) }
    loudness(song).then(done, () => done([]))
    return () => { on = false }
  }, [song])
  return pic && (!song || known?.[0] === song) ? specOf(pic.m, pic.o, pic.no, chance, pic.take, known?.[1]) : undefined
}

/**
 * The slip's own picture behind its text. big: the whole slip with its card; it drifts slowly, and every new call
 * on the option sends a column of light through it. It rests while it is off screen. Small ones are painted once, unless live.
 * bar: only the pattern, along the lower edge of a line of text. label: five rows below the number stay free for a word.
 */
export function Picture({ spec, big, live: moves = big, bar, label, o }: { spec: Spec; big?: boolean; live?: boolean; bar?: boolean; label?: boolean; o?: Outcome }) {
  const ref = useRef<HTMLCanvasElement>(null), waves = useRef<number[]>([]), p = o?.p ?? 0, fans = o?.backers ?? 0, seen = useRef([p, fans]), key = JSON.stringify(spec)
  useEffect(() => {
    const more = Math.max(+(p > seen.current[0]), Math.min(4, fans - seen.current[1]))      // a fan's second call moves only the share
    for (let i = 0; i < more; i++) waves.current.push(performance.now() + i * 160)
    seen.current = [p, fans]
  }, [p, fans])
  useLayoutEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, s: Spec = JSON.parse(key), t0 = performance.now(), live = moves && !still()
    let rows = 0, clear: Uint8Array | undefined, step = -1, stop = () => {}, on = false
    const draw = (now: number) => {
      if (!c.clientWidth) return      // on a page that is not in front
      const t = live ? Math.max(1, now - t0) : 0, high = Math.max(bar ? 4 : FIELD, Math.round((c.clientHeight * COLS) / c.clientWidth)), field = big ? FIELD : high
      waves.current = waves.current.filter(w => now < w + RIPPLE * 1.2)
      if (high === rows && step === Math.floor(t / DRIFT) && t > RISE + 100 && !waves.current.length) return
      if (high !== rows) { rows = high; clear = bar ? new Uint8Array(COLS * high).fill(1, 0, COLS * (high - 4)) : typeMask(s, field); if (label) clear.fill(1, COLS * 20, COLS * 25); if (c.height !== rows) c.height = rows }
      step = Math.floor(t / DRIFT)
      paint(g, rows, s, { clear, field, t, calls: waves.current.map(w => w - t0) })
    }
    const size = new ResizeObserver(() => draw(performance.now()))
    const look = new IntersectionObserver(([e]) => { stop(); stop = e.isIntersecting ? beat(12, draw) : () => {} })
    void document.fonts.load('20px "Jersey 25"', '0%').then(() => { if (on) { size.observe(c); if (live) look.observe(c) } })
    on = true
    return () => { on = false; stop(); size.disconnect(); look.disconnect() }
  }, [key, big, moves, bar, label])
  return <canvas ref={ref} className="slip-pic" width={COLS} aria-hidden="true" />
}

/** One call on the fan's own pattern. Ticket, list row and reveal. Without `pic` the field is plain colour. chance: the number the pattern was made for. now: the one to show, if it moves. label: what the number says. */
export function Slip(p: { name: string; letter: Letter; chance: number; now?: number; label?: string; foot: ReactNode; note?: ReactNode; paper?: boolean; big?: boolean; live?: boolean; delay?: number; pic?: Pic; children?: ReactNode }) {
  const spec = useSpec(p.pic, p.chance), art = spec && <Picture spec={spec} big={p.big} live={p.live} label={!!p.label} o={p.pic!.o} />
  return (
    <span className={`slip s-${p.letter} ${p.big ? 'slip-big' : ''} ${spec?.state === 'right' ? 'is-right' : spec?.state === 'open' && lone(spec) ? 'is-lone' : ''}`} data-scene={p.paper ? 'spoiled' : 'sealed'} style={{ animationDelay: `${p.delay ?? 0}ms` }}>
      {p.big && art}
      <span className="slip-pct display">{!p.big && art}<b>{p.now === undefined ? `${pct(p.chance)}%` : <Pct p={p.now} />}</b>{p.label && <small>{p.label}</small>}<i>{p.letter}</i></span>
      <span className="slip-text">
        <strong className="display">{p.big ? <Decrypt text={p.name} delay={300} /> : p.name}</strong>
        {p.note && <span className="slip-note">{p.note}</span>}
        {p.children}
        <span className="dust">{p.foot}</span>
      </span>
    </span>
  )
}

/**
 * Where a piece catches people: 32 columns of cells for a song or a film, or the 12 zones of a poster.
 * taps: the fan's own marks (ms, or a zone), in bone.
 */
export function Heat({ heat, letter, dur, taps = [], label }: { heat: number[]; letter: Letter; dur: number; taps?: number[]; label: string }) {
  const zones = heat.length === 12, cell = (x: number, y: number, s = 8) => `M${x} ${y}h${s}v${s}h-${s}z`
  let on = '', off = '', mine = ''
  if (zones) {
    heat.forEach((v, i) => {                       // a zone is 4 by 4 cells; the more people look there, the more of them are lit
      const lit = Math.round(v * 16)
      for (let k = 0; k < 16; k++) { const c = cell((i % 3) * 44 + (k % 4) * 10 + 1, Math.floor(i / 3) * 44 + (3 - (k >> 2)) * 10 + 1); if (k < lit) on += c; else off += c }
      if (taps.includes(i)) mine += cell((i % 3) * 44 + 11, Math.floor(i / 3) * 44 + 11, 18)
    })
  } else {
    heat.forEach((v, x) => { const lit = Math.ceil(v * 8); for (let y = 0; y < 8; y++) { const c = cell(x * 10 + 1, 81 - y * 10); if (y < lit) on += c; else off += c } })
    for (const x of new Set(taps.map(ms => Math.min(31, Math.floor((ms * 32) / dur))))) mine += cell(x * 10 + 1, 1)
  }
  return (
    <svg className={`heat ${zones ? 'is-zones' : ''}`} viewBox={zones ? '0 0 128 172' : '0 0 320 90'} role="img" aria-label={label}>
      <path d={off} fill="var(--tile)" /><path d={on} className={`n-${letter}`} /><path d={mine} fill="var(--bone)" />
    </svg>
  )
}

/**
 * The code of the moment. The next one steps in block by block over the old one, and fifteen cells
 * go out one a second. Without a live code the bars cover it: a dead code must never be scanned.
 */
export function LiveQr({ now, url, title }: { now: Shown; url: string; title: string }) {
  const live = now && now !== 'locked' ? now : null, value = live ? `${url}?k=${live.code}` : ''
  const top = useRef<HTMLSpanElement>(null), was = useRef('')
  const left = useMemo(() => (live ? live.until - Date.now() : 0), [live])      // all cells are out without a code
  useLayoutEffect(() => {
    const el = top.current, first = !was.current
    was.current = value
    if (!el || first || still()) return
    const t0 = performance.now()
    const stop = beat(20, t => {
      const front = Math.floor(((t - t0) / 300) * 16)
      if (front >= 16) { el.style.clipPath = ''; return false }
      const x = (r: number) => Math.max(0, Math.min(8, front - r)) * 12.5
      el.style.clipPath = `polygon(0 0,${Array.from({ length: 8 }, (_, r) => `${x(r)}% ${r * 12.5}%,${x(r)}% ${(r + 1) * 12.5}%`).join()},0 100%)`
    })
    return () => { stop(); el.style.clipPath = '' }
  }, [value])
  const code = (v: string) => <QRCodeSVG value={v} size={352} marginSize={3} bgColor="#efede6" fgColor="#0a0a0b" title={title} />
  return (
    <span className="qr-live">
      <span className="qr-face">
        {live ? <>{was.current && was.current !== value && <span aria-hidden="true">{code(was.current)}</span>}<span ref={top}>{code(value)}</span></>
          : <span className="qr-cover" role="img" aria-label={title}>{[0, 1, 2, 3, 4, 5].map(i => <i key={i} />)}</span>}
      </span>
      <span key={live?.until} className="qr-time" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ '--out': `${left - i * 1000}ms` } as CSSProperties} />)}</span>
    </span>
  )
}

/** On for the printed page: everything is in its final state at once. */
export const Calm = createContext(false)

/** Number that counts up, or plain text on the printed page. */
export function Num({ n, f = String, width }: { n: number; f?: (n: number) => string; width?: number }) {
  return useContext(Calm) ? <>{f(Math.round(n))}</> : <Count value={n} format={f} width={width} />
}
export const Pct = ({ p }: { p: number }) => <Num n={pct(p)} f={n => `${n}%`} />

/** True from the moment a part of the element is on screen, so nobody misses an entrance. */
export function useShown<T extends Element>(): [RefObject<T | null>, boolean] {
  const calm = useContext(Calm), ref = useRef<T>(null)
  const [on, set] = useState(false)
  useEffect(() => {
    if (on || calm || !ref.current) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); io.disconnect() } }, { threshold: 0.2 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on, calm])
  return [ref, on || calm]
}

/** Eases to a new value over 400 ms, so a landing call is seen, not just read. */
export function useRoll(value: number): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const a = from.current
    if (a === value) return
    // Hidden tabs get no animation frames; jump straight to the truth.
    if (still() || document.hidden) { from.current = value; setShown(value); return }
    const t0 = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - t0) / 400)
      const v = a + (value - a) * (1 - (1 - k) ** 3)
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [value])
  return shown
}
