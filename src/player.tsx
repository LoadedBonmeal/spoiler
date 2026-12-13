import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import { FILMS, lengthOf, SONGS } from '../shared/material.ts'
import type { Letter, Market, Me, Outcome } from '../shared/game.ts'
import { PAY, pictureOf, type Media, type Take } from '../shared/pulse.ts'
import { useI18n } from './i18n.ts'
import { beat, Decrypt, onSize, Slab, still, Win } from './kit.tsx'
import { buzz } from './native.tsx'
import { Block, drawWord, faceOf, isReal, partsOf, Piece, wordOf } from './parts.tsx'
import './player.css'
import { COLOR, ring, setMood } from './sky.tsx'
import { drawAct, drawCover, drawFilm, drawPoster, drawStill, drawWall, fetchArt, isPoster, onArt, type Extra } from './stage.ts'
import { peaks, render, score } from './synth.ts'
import { tube, type Tube, type TubeState } from './tube.ts'
import { Pick } from './views.tsx'

// ------------------------------------------------------------- sound

const COLS = 32
/** What a piece shows: a wave for sound alone, a film, a poster, what a host uploaded, or a section of a YouTube video in YouTube's own player. */
type Look = 'wave' | 'film' | 'poster' | 'video' | 'image' | 'tube'
const lookOf = (m: Media): Look =>
  m.src === 'yt' ? 'tube' : m.src === 'code' ? (SONGS[m.id] ? 'wave' : FILMS[m.id] ? 'film' : 'poster') : m.type?.startsWith('image') ? 'image' : m.type?.startsWith('video') ? 'video' : 'wave'
const urlOf = (m: Media, room: string) => `/api/${room}/media/${m.id}`

const sounds = new Map<string, Promise<AudioBuffer>>()
function sound(m: Pick<Media, 'id'>, room = ''): Promise<AudioBuffer> {
  let p = sounds.get(m.id)
  if (!p) {
    p = SONGS[m.id] ? render(SONGS[m.id]) : FILMS[m.id] ? score(FILMS[m.id])
      : fetch(`/api/${room}/media/${m.id}`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then(b => new OfflineAudioContext(1, 1, 32_000).decodeAudioData(b))
    sounds.set(m.id, p)
    p.catch(() => sounds.delete(m.id))
  }
  return p
}
const columns = new Map<string, Promise<number[]>>()
/** The 32 columns of a song, 0 to 1. Rendered once. */
export function loudness(song: string): Promise<number[]> {
  let p = columns.get(song)
  if (!p) columns.set(song, p = sound({ id: song }).then(b => peaks(b, COLS, lengthOf(SONGS[song]) / 1000)))
  return p
}
/** Renders the demo material of a question ahead of time, one piece after the other, so the first sound is instant. */
export async function warm(m: Market): Promise<void> {
  for (const x of [...m.outcomes, ...(m.acts ?? [])]) { const real = pictureOf(x); if (real) fetchArt(real) }
  for (const o of m.outcomes) if (o.media?.src === 'code') fetchArt(o.media.id)
  for (const o of m.outcomes) if (o.media?.src === 'code' && !isPoster(o.media.id)) await sound(o.media)
}
/** What the fan is about to hear or see: for "Listen · 3 hooks · 37 s". */
export function loadOf(m: Market): { n: number; seconds: number } {
  const all = m.outcomes.flatMap(o => (o.media ? [o.media.dur] : []))
  return { n: all.length, seconds: Math.round(all.reduce((a, b) => a + b, 0) / 1000) }
}

let speaker: AudioContext | null = null
/** One sound output for the whole visit. A tap has to wake it; on an iPhone "playback" sounds even with the ringer off. */
export function wake(): AudioContext {
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'
  speaker ??= new AudioContext()
  if (speaker.state !== 'running') void speaker.resume().catch(() => {})
  return speaker
}
/** What is in the ear now, not what was handed to the loudspeaker: headphones without a wire are a fifth of a second late. */
const ear = (c: AudioContext) => c.currentTime - (c.outputLatency || c.baseLatency || 0)

// ------------------------------------------------------------- the wave

/** What the stage knows of a piece: its 32 columns and how loud it is 24 times a second. */
interface Shape { cols: number[]; live: number[] }
const shapes = new Map<string, Shape>()
const FLAT: Shape = { cols: Array(COLS).fill(0), live: [0] }
const shapeOf = (id: string, b: AudioBuffer, ms: number): Shape => {
  let s = shapes.get(id)
  if (!s) shapes.set(id, s = { cols: peaks(b, COLS, ms / 1000), live: peaks(b, Math.max(1, Math.round((ms / 1000) * 24)), ms / 1000) })
  return s
}
const loud = (s: Shape, ms: number) => (ms < 0 ? 0 : s.live[Math.min(s.live.length - 1, Math.floor((ms / 1000) * 24))])

/** A few seconds of a piece, for the wall. at: which ms of it sounds now, loud: how loud that is, 0 to 1. Where no sound comes (a silent film, a blocked loudspeaker) the clock runs on alone. */
export interface Part { at: () => number; loud: () => number; stop: () => void }
export function playPart(media: Media, room: string, from: number, to: number): Part {
  const out = wake()
  let now = () => from, shape = FLAT, stop = () => {}, over = false
  const patience = new Promise<never>((_, no) => setTimeout(no, 2500))
  Promise.race([Promise.all([sound(media, room), out.resume()]), patience]).then(([b]) => {
    if (over) return
    const node = new AudioBufferSourceNode(out, { buffer: b }), gain = new GainNode(out, { gain: 0 }), start = out.currentTime + 0.02
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + 0.03)
    node.connect(gain).connect(out.destination); node.start(start, from / 1000, (to - from) / 1000 + 0.3)
    shape = shapeOf(media.id, b, media.dur)
    now = () => from + Math.max(0, ear(out) - start) * 1000
    stop = () => { gain.gain.setTargetAtTime(0, out.currentTime, 0.015); node.stop(out.currentTime + 0.1) }
  }, () => { const t0 = performance.now(); now = () => from + performance.now() - t0 })
  return { at: () => now(), loud: () => loud(shape, now()), stop: () => { over = true; stop() } }
}

/** Sizes a canvas in page pixels and clears it. */
function sheet(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const k = Math.min(3, devicePixelRatio || 1), g = c.getContext('2d')!
  if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); c.style.width = `${w}px`; c.style.height = `${h}px` }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h)
  return g
}
const REST = '#26262b', BONE = '#f2efe8'
interface Hit { o: number; v: number; born: number }      // a mark: option, its place in ms, when it was made
interface Scene { shape: Shape; color: string; ms: number; dur: number; hits: Hit[]; now: number; calm: boolean }

/** 32 columns of blocks. The played ones dance behind the playhead, and a mark sends a wave through all of them. */
function drawWave(c: HTMLCanvasElement, wide: number, rows: number, s: Scene) {
  const pitch = Math.floor(wide / COLS), cell = pitch - 2, g = sheet(c, COLS * pitch - 2, (rows + 2) * pitch - 2), at = (s.ms / s.dur) * COLS, head = Math.min(COLS - 1, Math.floor(at))
  const marked = new Map(s.hits.map(h => [Math.min(COLS - 1, Math.floor((h.v / s.dur) * COLS)), h]))
  for (let x = 0; x < COLS; x++) {
    const past = x < head || s.ms >= s.dur, play = x === head && !past && s.ms > 0
    let h = 1 + Math.round((rows - 1) * s.shape.cols[x] ** 1.3)
    if (!s.calm) {
      if (play) h = Math.max(2, Math.round(rows * loud(s.shape, s.ms) ** 1.1))
      else if (past && s.ms < s.dur) h += Math.round(loud(s.shape, s.ms - (head - x) * 60) ** 2 * 2) - 1
      for (const m of s.hits) { const age = (s.now - m.born) / 1000, d = Math.abs(x - (m.v / s.dur) * COLS) - age * 46; if (age < 0.7 && Math.abs(d) < 2) h += Math.round(3 * (1 - age / 0.7)) }
    }
    h = Math.max(1, Math.min(rows, h))                        // two rows stay free: a mark floats one above its column
    const m = marked.get(x)
    g.fillStyle = play || m ? BONE : past ? s.color : REST
    for (let y = 0; y < h; y++) g.fillRect(x * pitch, (rows + 1 - y) * pitch, cell, cell)
    if (!m) continue
    const k = s.calm ? 1 : 1 + 0.6 * (1 - Math.min(4, Math.floor((s.now - m.born) / 40)) / 4), w = cell * k
    g.fillStyle = BONE
    g.fillRect(x * pitch + (cell - w) / 2, (rows - h) * pitch + (cell - w) / 2, w, w)
  }
}

/** The line under a picture: one bar a shot, marks above it. slim: the bar alone, with the marks in it. */
function drawStrip(c: HTMLCanvasElement, wide: number, cuts: number[], s: Scene, slim: boolean) {
  const g = sheet(c, wide, slim ? 12 : 28), x = (ms: number) => Math.round(((ms / s.dur) * wide) / 4) * 4, at = s.ms >= s.dur ? wide : x(s.ms)
  if (slim) g.translate(0, -12)
  cuts.forEach((from, i) => {
    const a = x(from), b = i + 1 < cuts.length ? x(cuts[i + 1]) - 4 : wide
    g.fillStyle = REST; g.fillRect(a, 12, b - a, 12)
    if (at > a) { g.fillStyle = s.color; g.fillRect(a, 12, Math.min(b, at) - a, 12) }
  })
  g.fillStyle = BONE
  if (s.ms > 0 && s.ms < s.dur) g.fillRect(Math.min(at, wide - 4), 8, 4, 20)
  for (const m of s.hits) { const k = s.calm ? 1 : 1 + 0.6 * (1 - Math.min(4, Math.floor((s.now - m.born) / 40)) / 4), w = 8 * k; g.fillRect(Math.min(wide - 8, (m.v / s.dur) * wide - 4) + (8 - w) / 2, (8 - w) / 2 + (slim ? 14 : 0), w, w) }
}

// ------------------------------------------------------------- the player

type Run = 'load' | 'play' | 'pause' | 'ask' | 'late' | 'fail' | 'end'      // ask: the browser wants a tap before it makes sound. late: see tube.ts
interface Spot { o: number; zone: number; x: number; y: number; born: number }
/** before: what the fan has already heard, when they come back from the choice. pic: the picture of the one they picked, if it is on the screen. */
interface Props { m: Market; me: Me; room: string; first?: string; before?: Take; onPick: (o: Outcome, take: () => Take, pic: HTMLElement | null) => void; onClose?: () => void }

/**
 * Draws its own window (the title is the option that plays, with pause and the x), so it stands directly inside
 * <dialog class="sheet">. Mount it from the click itself, with no wait before it, or the browser allows no sound.
 * Unmount it for the choice: take() goes on counting. It borrows the light behind the page and gives it back.
 */
export function Player(p: Props): ReactElement { return p.m.kind === 'lineup' ? <Lineup {...p} /> : <Deck {...p} /> }

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
/** Whose video it is and which part of it plays. It stands under YouTube's player, never on it. */
export function Credit({ media: { by, from = 0, dur } }: { media: Media }) {
  const { t } = useI18n()
  return <p className="pl-by"><span>{by ? t('y_credit', { x: by }) : 'YouTube'}</span><span>{clock(from)} – {clock(from + dur)}</span></p>
}
/** YouTube does not play it here: the way to where it does, and another try. late: it may still come, so the way out shows itself only after a while. */
function Refused({ media, late, again }: { media: Media; late?: boolean; again: () => void }) {
  const { t } = useI18n()
  return (
    <div className="pl-fail">
      {!late && <p role="alert">{t('y_noTube')}</p>}
      <a className="slab slab-ghost" target="_blank" rel="noopener" href={`https://www.youtube.com/watch?v=${media.id}&t=${Math.floor((media.from ?? 0) / 1000)}s`}><span>{t('y_openTube')}</span><i aria-hidden="true">↗</i></a>
      <Slab kind="ghost" arrow={false} onClick={again}>{t('retry')}</Slab>
    </div>
  )
}

function Deck({ m, me, room, first, before, onPick, onClose }: Props) {
  const { t, lang, num2 } = useI18n()
  const list = m.outcomes.filter(o => o.media), n = list.length, looks = list.map(o => lookOf(o.media!)), posters = m.kind === 'poster'
  const due = list.map(o => (posters ? 3000 : o.media!.dur)), mute = looks.map(l => l === 'poster' || l === 'image')
  // Everything that changes many times a second lives here and not in React. Positions and lengths are milliseconds.
  const [d] = useState(() => ({
    t0: performance.now() - (before?.ms ?? 0), i: Math.max(0, first ? list.findIndex(o => o.id === first) : [...me.code].reduce((a, c) => a + c.charCodeAt(0), 0) % n),
    run: 'load' as Run, turn: 0, zero: 0, last: 0, wait: false, wide: 0, band: 0, cols: 0, rows: 0, size: '', stuck: 0, drawn: 0, born: 0, struck: false, src: null as { node: AudioBufferSourceNode; gain: GainNode } | null, tube: null as Tube | null,
    heard: list.map((_, i) => before?.heard[i] ?? 0), at: list.map(() => 0), shape: list.map(() => FLAT),
    hits: (posters ? [] : before?.taps ?? []).map(([o, v]): Hit => ({ o, v, born: 0 })), spots: (posters ? before?.taps ?? [] : []).map(([o, zone]): Spot => ({ o, zone, x: ((zone % 3) + 0.5) / 3, y: (Math.floor(zone / 3) + 0.5) / 4, born: 0 })), next: undefined as ReturnType<typeof setTimeout> | undefined, bad: [] as number[],      // bad: what YouTube would not play
  }))
  const [view, setView] = useState({ i: d.i, run: 'load' as Run, wait: false })
  const [full, setFull] = useState<number[]>(() => list.map(() => 0))         // eighths heard, 9 once it counts as heard
  const [said, setSaid] = useState<{ text: string; ms?: number } | null>(null)
  const box = useRef<HTMLDivElement>(null), tap = useRef<HTMLButtonElement>(null)
  const pic = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null), strip = useRef<HTMLCanvasElement>(null), film = useRef<HTMLVideoElement>(null), hall = useRef<HTMLDivElement>(null)
  const tubed = looks.includes('tube'), upright = list.map(o => !!o.media!.tall), all = full.every(f => f === 9), done = full.every((f, i) => f === 9 || d.bad.includes(i))

  const show = useCallback((run: Run) => { d.run = run; d.wait = run === 'late'; setView({ i: d.i, run, wait: d.wait }) }, [d])
  /** The browser plays it, not our own loudspeaker. */
  const silent = (i: number) => looks[i] === 'video' || looks[i] === 'tube'
  const place = () => {
    const look = looks[d.i]
    return look === 'tube' ? Math.max(0, (d.tube?.at() ?? 0) - (list[d.i].media!.from ?? 0)) : look === 'video' ? (film.current?.currentTime ?? 0) * 1000 : mute[d.i] ? performance.now() - d.zero : speaker ? Math.max(0, (ear(speaker) - d.zero) * 1000) : 0
  }
  /** Adds what has sounded since the last look to the heard time. */
  const count = () => {
    if (d.run !== 'play') return
    const now = posters ? place() : Math.min(due[d.i], place())
    d.heard[d.i] += Math.max(0, now - d.last); d.last = now
  }
  const halt = () => {
    count(); clearTimeout(d.next); d.turn++
    if (d.run === 'play') d.at[d.i] = d.last
    if (d.src && speaker) { const { node, gain } = d.src, now = speaker.currentTime; gain.gain.setTargetAtTime(0, now, 0.008); node.stop(now + 0.05); d.src = null }
    film.current?.pause(); d.tube?.pause()
  }
  /** Plays an option from where it was left. Its picture grows out of the one before. */
  const go = (i: number) => {
    halt()
    const turn = ++d.turn, { media } = list[i], look = looks[i], from = posters || d.at[i] >= due[i] - 50 ? 0 : d.at[i], mine = () => d.turn === turn
    d.i = i; d.last = d.at[i] = from; d.stuck = 0; d.born = performance.now()
    show('load'); setSaid(null)
    const fail = () => { if (mine()) show('fail') }
    if (mute[i]) {
      const start = () => { if (mine()) { d.zero = performance.now() - from; show('play') } }
      if (media!.src === 'code') return start()
      const img = new Image(); img.onload = start; img.onerror = fail; img.src = urlOf(media!, room)
      return
    }
    if (look === 'tube') {
      const start = media!.from ?? 0
      d.bad = d.bad.filter(k => k !== i)
      d.tube ??= tube(hall.current!, (s, error) => live.current.told(s, error))
      d.tube.play(media!.id, start + from, start + due[i])
      return
    }
    const out = wake()
    if (look === 'video') {
      const v = film.current!, src = new URL(urlOf(media!, room), location.href).href
      if (v.src !== src || v.error) v.src = src
      v.currentTime = from / 1000
      v.play().then(() => { if (mine()) { d.last = v.currentTime * 1000; show('play') } }, e => { if (mine()) show((e as Error).name === 'NotAllowedError' ? 'ask' : 'fail') })
      return
    }
    sound(media!, room).then(b => {
      if (!mine()) return
      d.shape[i] = shapeOf(media!.id, b, due[i])
      const node = new AudioBufferSourceNode(out, { buffer: b }), gain = new GainNode(out, { gain: 0 }), at = out.currentTime + 0.02
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + 0.01)
      node.connect(gain).connect(out.destination); node.start(at, from / 1000)
      d.src = { node, gain }; d.zero = at - from / 1000
      show('play')
      void list.reduce((a, o, k) => a.then(() => (looks[k] === 'wave' || looks[k] === 'film' ? sound(o.media!, room).then(x => { d.shape[k] = shapeOf(o.media!.id, x, due[k]) }, () => {}) : undefined)), Promise.resolve() as Promise<unknown>)
    }).catch(fail)
  }
  /** What YouTube's player says about itself. */
  const told = (s: TubeState, error?: number) => {
    if (looks[d.i] !== 'tube') return
    if (s === 'play' && d.run !== 'play') {
      clearTimeout(d.next); d.last = Math.min(due[d.i], place()); show('play')
      if (document.activeElement?.tagName === 'IFRAME') tap.current?.focus({ preventScroll: true })      // or the keys stay with YouTube
    } else if (s === 'rest' && d.run === 'play') { count(); d.at[d.i] = d.last; show('pause') }
    else if (s === 'end' && d.run === 'play') over()
    else if ((s === 'ask' || s === 'late') && ['load', 'ask', 'late'].includes(d.run)) show(s)
    else if (s === 'fail') {
      clearTimeout(d.next); count()
      if (error === undefined) { d.tube?.end(); d.tube = null }
      d.bad.push(d.i); show('fail')
    }
  }
  /** Heard to the end. The last video goes back to its red button. */
  const over = () => {
    const { id, from = 0 } = list[d.i].media!
    d.heard[d.i] += Math.max(0, due[d.i] - d.last); d.last = due[d.i]
    d.src = null; halt()            // what still rings may ring out
    d.at[d.i] = due[d.i]; eighths(); show('end')
    if (!follow(400) && looks[d.i] === 'tube') d.tube?.cue(id, from, from + due[d.i])
  }
  /** The next option nobody has shown this fan yet, if there is one. */
  const follow = (wait: number) => {
    const i = list.map((_, k) => (d.i + 1 + k) % n).find(k => !heard(k) && !d.bad.includes(k))
    clearTimeout(d.next)
    if (i !== undefined) d.next = setTimeout(() => go(i), wait)
    return i !== undefined
  }
  const heard = (i: number) => d.heard[i] >= due[i] * 0.8 || (posters && d.spots.some(s => s.o === i))
  const eighths = () => {
    const now = list.map((_, i) => (heard(i) ? 9 : Math.floor((8 * d.heard[i]) / due[i])))
    setFull(was => (was.every((v, i) => v === now[i]) ? was : now))
  }
  const pause = () => { if (d.run !== 'play') return; halt(); show('pause') }

  /** The style sheet says how large the picture is, this how many cells fit into it. One cell is a whole number of device pixels. */
  const fit = () => {
    const b = box.current!, p = b.querySelector<HTMLElement>('.pl-pic')!, w = p.clientWidth, high = p.clientHeight, video = looks[d.i] === 'tube', size = `${w} ${high} ${lang} ${b.clientWidth} ${video}`
    if (!w || !high) return false                                    // no size before the dialog opens
    if (d.size === size) return true
    d.size = size
    const dpr = Math.min(3, devicePixelRatio || 1), px = Math.max(1, Math.round((w * dpr) / 210))
    d.wide = w; d.cols = Math.ceil((w * dpr) / px); d.rows = Math.ceil((Math.max(high, video ? w / 1.6 : 0) * dpr) / px)      // a low, wide frame is a slice of a picture that fills it, or its sides would stay black
    d.band = b.clientWidth - 2 * parseFloat(getComputedStyle(strip.current ?? b).marginLeft)
    const set = (c: HTMLCanvasElement | null, cols: number, rows: number, cell: number) => { if (c) { c.style.width = `${(cols * cell) / dpr}px`; c.style.height = `${(rows * cell) / dpr}px` } }
    const c = pic.current
    if (c) { c.width = d.cols; c.height = d.rows; set(c, d.cols, d.rows, px); c.style.marginTop = `${0.4 * Math.min(0, high - (d.rows * px) / dpr)}px` }
    if (posters) {
      const cell = Math.max(1, Math.floor(Math.min((w * dpr) / 120, ((high - 24) * dpr) / 180)))
      set(front.current, 120, 180, cell); p.style.setProperty('--w', `${(120 * cell) / dpr}px`); p.style.setProperty('--h', `${(180 * cell) / dpr}px`)
    }
    return true
  }
  const paint = (now: number) => {
    if (!fit()) return
    const i = d.i, { media, letter } = list[i], id = media!.id, look = looks[i], color = COLOR[letter], calm = still()
    const ms = d.run === 'play' ? d.last : d.run === 'end' ? due[i] : d.at[i], g = pic.current?.getContext('2d'), tapped = Math.max(0, ...d.hits.map(h => h.born), ...d.spots.map(h => h.born))
    const x: Extra = { w: d.cols, h: d.rows, grow: calm ? 1 : (now - d.born) / 280, kick: calm ? 0 : Math.max(0, 1 - (now - tapped) / 260) }
    const s: Scene = { shape: d.shape[i], color, ms, dur: due[i], hits: d.hits.filter(h => h.o === i), now, calm }
    if (g && look === 'tube') {
      const on = d.run === 'play' && !d.wait, u = d.cols / d.wide, at = (v: number) => (v / due[i]) * d.cols, still = (lit: number) => drawStill(g, pictureOf(list[i])!, null, d.cols, d.rows, calm ? 0 : ms, lit, color, x.grow, x.kick)
      still(on ? 0.1 : 0)
      // Nothing of the sound reaches us, so the light on it is the second that plays, and the bone columns are the fan's own.
      if (on && !calm && x.grow! >= 1) { g.save(); g.beginPath(); g.rect(at(ms) - 6 * u, 0, 12 * u, d.rows); g.clip(); still(1.4); g.restore() }
      g.fillStyle = BONE
      for (const h of s.hits) g.fillRect(Math.round(Math.min(d.cols - 4 * u, at(h.v) - 2 * u)), 0, Math.max(1, Math.round(4 * u)), d.rows)
    }
    else if (g && SONGS[id]) drawCover(g, id, calm ? 0 : ms, due[i], calm ? 0.6 : d.run === 'play' ? loud(s.shape, ms) : 0.25, color, x)
    else if (g && look === 'film') drawFilm(g, id, ms, color, lang, calm, x)
    else if (g && look === 'poster') drawWall(g, id, color, x)
    else g?.clearRect(0, 0, d.cols, d.rows)
    if (look === 'wave' && front.current) drawWave(front.current, d.wide, Math.max(4, Math.floor((d.rows / d.cols) * (SONGS[id] ? 13 : 24))), s)
    if (posters && front.current) {
      const f = front.current.getContext('2d')!
      f.setTransform(4, 0, 0, 4, 0, 0)
      if (look === 'poster') drawPoster(f, id, color, lang, { grow: x.grow, kick: x.kick }); else f.clearRect(0, 0, 60, 90)
      for (const k of d.spots) if (k.o === i) {
        const r = calm ? 4 : 4 + Math.max(0, 3 - Math.floor((now - k.born) / 40)) * 2, a = Math.round(k.x * 60), b = Math.round(k.y * 90)
        for (const [q, tone] of [[r + 1, '#0a0a0b'], [r, BONE], [r - 1, BONE], [r - 2, '#0a0a0b']] as const) { f.fillStyle = tone; f.fillRect(a - q, b - q, 2 * q + 1, 1); f.fillRect(a - q, b + q, 2 * q + 1, 1); f.fillRect(a - q, b - q, 1, 2 * q + 1); f.fillRect(a + q, b - q, 1, 2 * q + 1) }
      }
    }
    if (strip.current) drawStrip(strip.current, d.band, look === 'film' ? FILMS[id].shots.map(([at]) => at * 1000) : [0], s, tubed)
  }
  const light = () => {
    const i = d.i, l = INDEX.indexOf(list[i].letter), part = mute[i] || silent(i) || still() ? 0.8 : loud(d.shape[i], d.last)
    setMood({ p: [0, 1, 2].map(k => +(k === l)), open: true, light: d.run === 'play' ? 0.5 + 0.5 * part : 0.4 })
  }
  /** YouTube has the word but not our section yet: an advertisement may be running. Clock, marks and strip wait, and the fan is told. */
  const waits = (now: number) => looks[d.i] === 'tube' && (d.run === 'late' || (now - d.born > 1200 && (d.run === 'load' || (d.run === 'play' && (d.tube?.at() ?? 0) < (list[d.i].media!.from ?? 0) - 700))))
  const step = (now: number) => {
    const fresh = now - d.born < 320 || d.hits.some(h => now - h.born < 700) || d.spots.some(s => now - s.born < 300)
    if (now - d.drawn < (fresh ? 30 : posters ? 80 : 45)) return
    d.drawn = now
    // The browser holds the sound back: say so after a third of a second, and go on by itself once it lets go.
    const held = !mute[d.i] && !silent(d.i) && speaker?.state !== 'running'
    if (d.run === 'play' && held) { if (++d.stuck > 7) show('ask') } else d.stuck = 0
    if (d.run === 'ask' && !held && !silent(d.i)) show('play')
    count(); eighths()
    const wait = waits(now)
    if (wait !== d.wait) { d.wait = wait; setView(v => ({ ...v, wait })) }
    if (d.run === 'play' && !posters && d.last >= due[d.i] - 5) over()
    paint(now); light()
  }
  const live = useRef({ step, go, halt, pause, paint, told }); live.current = { step, go, halt, pause, paint, told }

  useLayoutEffect(() => {
    const before = setMood({}), L = live
    L.current.go(d.i)
    const again = () => L.current.paint(performance.now()), stop = beat(30, now => L.current.step(now)), unsize = onSize(again), unart = onArt(again)
    const hide = () => { if (document.hidden) L.current.pause() }
    const soon = setTimeout(() => tap.current?.focus({ preventScroll: true }), 60)      // after the dialog has placed its own focus
    document.addEventListener('visibilitychange', hide)
    return () => {
      L.current.halt(); d.tube?.end(); d.tube = null; stop(); unsize(); unart(); clearTimeout(soon)
      document.removeEventListener('visibilitychange', hide); setMood(before)
      void speaker?.suspend().catch(() => {})
    }
  }, [])   // eslint-disable-line

  // A button that went away while it had the focus (another try, a way out) leaves the keys with nobody.
  useEffect(() => { if (document.activeElement?.matches('body, dialog')) tap.current?.focus({ preventScroll: true }) }, [view.run])
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const i = Number(e.key) - 1
      if (i >= 0 && i < n) live.current.go(i)
      else if (e.key.toLowerCase() === 'p' && !posters) { if (d.run === 'play') live.current.pause(); else if (d.run !== 'load') live.current.go(d.i) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [n, posters, d])

  /** A press on the stage. x, y: page pixels. late: milliseconds since the finger came down. */
  const press = (x: number, y: number, late: number) => {
    const i = d.i
    if (d.run === 'ask' || d.run === 'pause') { wake(); return d.run === 'pause' || silent(i) ? go(i) : undefined }
    if (d.run === 'end') return all ? go(i) : undefined
    if (d.run !== 'play' || d.wait) return
    const letter = list[i].letter, now = performance.now()
    count()
    if (posters) {
      const r = tap.current!.getBoundingClientRect(), u = Math.min(0.999, Math.max(0, (x - r.left) / r.width)), v = Math.min(0.999, Math.max(0, (y - r.top) / r.height))
      const mine = d.spots.filter(s => s.o === i)
      if (mine.length > 2) d.spots.splice(d.spots.indexOf(mine[0]), 1)
      d.spots.push({ o: i, zone: Math.floor(v * 4) * 3 + Math.floor(u * 3), x: u, y: v, born: now })
      setSaid({ text: t('p_spot') })
      follow(Math.max(1100, 3000 - d.last))
    } else {
      const at = Math.round(Math.max(0, Math.min(due[i], d.last - Math.min(300, Math.max(0, late)))))
      d.hits.push({ o: i, v: at, born: now })
      // The server takes twelve marks. The thirteenth pushes out the oldest of the option that has the most.
      if (d.hits.length > 12) { const of = list.map((_, k) => d.hits.filter(h => h.o === k).length), k = of.indexOf(Math.max(...of)); d.hits.splice(d.hits.findIndex(h => h.o === k), 1) }
      setSaid({ text: t(looks[i] === 'tube' ? 'y_marked' : 'p_marked', { x: num2(at / 1000, 1) }), ms: at })
    }
    buzz(); if (!still()) ring(letter, x, y)
    eighths(); paint(now)
  }
  // A mark counts when the finger lands. Everything else waits for the click: only a click may start sound on an iPhone.
  const down = (e: PointerEvent) => { if ((d.struck = e.button === 0 && d.run === 'play')) press(e.clientX, e.clientY, performance.now() - e.timeStamp) }
  const middle = (e: { currentTarget: Element }) => { const r = e.currentTarget.getBoundingClientRect(); return [r.left + r.width * (posters ? 0.5 : d.last / due[d.i]), r.top + r.height / 2] as const }
  const typed = (e: KeyboardEvent) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) press(...middle(e), performance.now() - e.timeStamp) }
  const take = useRef(() => {
    count()
    const taps = posters ? d.spots.map(s => [s.o, s.zone] as [number, number]) : d.hits.map(h => [h.o, h.v] as [number, number])
    return { ms: Math.round(performance.now() - d.t0), heard: [0, 1, 2].map(i => Math.round(d.heard[i] ?? 0)), taps }
  })

  const now = list[view.i], look = looks[view.i], { run, wait } = view, name = now.name[lang], runs = run === 'play' || run === 'load', video = look === 'tube', stuck = video && (run === 'fail' || run === 'late')
  const hint = wait ? t('y_wait') : done && run !== 'play' && run !== 'load' ? t('y_pick') : run === 'fail' ? ' '
    : !video ? said?.text ?? t(posters ? 'p_tapPoster' : 'p_tapHook') : run === 'ask' ? t('y_press') : run === 'pause' ? t('y_paused') : said?.text ?? t('y_tap')
  const line = look !== 'wave' && !posters && <canvas className="pl-strip" ref={strip} aria-hidden="true" />
  const chosen = (o: Outcome) => onPick(o, take.current, o === list[d.i] ? box.current!.querySelector<HTMLElement>('.pl-pic') : null)
  return (
    <Win className={`player deck kind-${m.kind} ${tubed ? 'has-tube' : ''}`} onClose={onClose} closeLabel={t('close')}
      title={<><Block l={now.letter} size={40} /><Decrypt key={now.id} text={name} /></>}
      tag={!posters && !video && <button type="button" className="pl-pause" aria-label={t(runs ? 'p_pause' : 'p_play')} onClick={() => (d.run === 'play' ? pause() : d.run !== 'load' && go(d.i))}>
        <svg viewBox="0 0 8 8" aria-hidden="true"><path d={runs ? 'M1 0h2v8H1zM5 0h2v8H5z' : 'M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z'} /></svg>
      </button>}>
      <div className={`pl-stage run-${run} ${tubed && (!video || run === 'fail') ? 'no-tube' : upright[view.i] ? 'is-tall' : ''}`} ref={box} style={{ '--hue': COLOR[now.letter] } as CSSProperties}>
        {tubed && <>
          {/* Our own picture stands here until YouTube's player has loaded, and again at rest and at the end, when YouTube would show titles and other videos. The player is hidden then; nothing ever lies on it. */}
          <div className="pl-screen"><div className="pl-tube" ref={hall} />{video && <div className="pl-still" onClick={() => d.run !== 'load' && go(d.i)}><Piece m={m} o={now} room={room} of={1} /></div>}</div>
          {video && <Credit media={now.media!} />}{line}
        </>}
        <div className="pl-pic">
          <canvas ref={pic} aria-hidden="true" />
          {look === 'image' && <img key={now.id} alt="" src={run === 'fail' ? undefined : urlOf(now.media!, room)} />}
          {looks.includes('video') && <video playsInline preload="auto" hidden={look !== 'video'} ref={film} />}
          {(posters || look === 'wave') && <canvas key={look} className="pl-front" ref={front} {...(posters && { width: 240, height: 360 })} aria-hidden="true" />}
          {now.media!.src === 'code' && !now.media!.id.startsWith('real/') && <span className="pl-ai" role="img" aria-label={t('p_ai')}>AI</span>}
          {(run === 'load' || wait) && <span className="pl-load" aria-hidden="true"><i /><i /><i /></span>}
          {video && run === 'ask' && <span className="pl-rise" aria-hidden="true"><i /><i /><i /></span>}
          {(run === 'pause' || (run === 'ask' && !video)) && <svg className="pl-go" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z" /></svg>}
          <button type="button" ref={tap} className="pl-tap" hidden={video && run === 'fail'} aria-label={run !== 'play' ? `${t('p_play')}: ${name}` : posters ? `${t('p_tapPoster')} ${name}` : t('p_mark')}
            onPointerDown={down} onKeyDown={typed} onKeyUp={e => { e.currentTarget.dataset.keys = ''; if (e.key === ' ') e.preventDefault() }}
            onClick={e => { if (!d.struck) press(...middle(e), 0); d.struck = false }} />
          {stuck ? <Refused media={now.media!} late={run === 'late'} again={() => go(d.i)} /> : run === 'fail' && <div className="pl-fail"><p role="alert">{t('p_noLoad')}</p><Slab kind="ghost" arrow={false} onClick={() => go(d.i)}>{t('retry')}</Slab></div>}
        </div>
        {!tubed && line}
        <p className={`pl-hint ${said ? 'is-said' : ''}`}><Decrypt key={`${hint}${said?.ms ?? d.spots.length}`} text={hint} /></p>
        <span className="sr" role="status">{video || said ? hint : ''}</span>
      </div>
      <div className="pl-side">
        <div className={`pl-rows ${all ? 'is-all' : ''}`} role="group" aria-label={m.question[lang]}>
          {m.outcomes.map((o, k) => {
            const i = list.indexOf(o), f = full[i], [first, second] = partsOf(m, o, lang), title = <b className="display">{o.name[lang].startsWith(second) ? first : o.name[lang]}</b>
            return (
              <div key={o.id} className={`pl-row ${i === view.i ? 'on' : ''} ${f === 9 ? 'is-heard' : ''}`} style={{ '--hue': COLOR[o.letter], '--n': k } as CSSProperties}>
                {i < 0 ? <span className="pl-play"><Block l={o.letter} /><span>{title}</span></span> : (
                  <button type="button" className="pl-play" aria-pressed={i === view.i} aria-label={f === 9 ? `${o.name[lang]}, ${t('p_heard')}` : `${t('p_play')}: ${o.name[lang]}`} onClick={() => go(i)}>
                    <Block l={o.letter} /><span>{title}<span className="pl-cells" aria-hidden="true">{Array.from({ length: 8 }, (_, c) => <i key={c} className={c < f ? 'on' : ''} />)}</span></span>
                  </button>
                )}
                <button type="button" className="pl-pick" aria-label={`${t('p_pick')}: ${o.name[lang]}`} onClick={() => chosen(o)}>{t('p_pick')}</button>
              </div>
            )
          })}
        </div>
        {!me.takes[m.id] && <p className={`pl-earn ${all ? 'is-all' : ''}`}>{all ? t('p_earned', { n: PAY.vote }) : t(n < 3 ? 'p_earnBoth' : m.kind === 'hook' ? 'p_earnAll' : 'p_earnSee')}</p>}
      </div>
    </Win>
  )
}
const INDEX: Letter[] = ['A', 'B', 'C']

// ------------------------------------------------------------- line-up

const SIDES = [['all', 'y_all'], ['int', 'y_int'], ['ro', 'y_ro']] as const
function Lineup({ m, onPick, onClose }: Props) {
  const { t, lang } = useI18n(), all = m.acts!, real = isReal(m)
  const [t0] = useState(() => performance.now()), [acts, setActs] = useState<number[]>([]), [step, setStep] = useState<1 | 2>(1), [many, setMany] = useState(0)
  const [side, setSide] = useState<(typeof SIDES)[number][0]>('all'), [ear, setEar] = useState<number | null>(null), [run, setRun] = useState<TubeState | ''>('')      // ear: the act that is heard
  const mine = useRef(acts); mine.current = acts
  const take = useRef((): Take => ({ ms: Math.round(performance.now() - t0), heard: [0, 0, 0], taps: [], acts: mine.current }))
  const hall = useRef<HTMLDivElement>(null), yt = useRef<Tube | null>(null)
  const toggle = (i: number) => {
    if (acts.includes(i)) { setMany(0); setActs(acts.filter(a => a !== i)) }
    else if (acts.length === 3) setMany(many + 1)
    else { buzz(); setActs([...acts, i]) }
  }
  /** Ten seconds of an act, in the one player above the list. */
  const hear = (i: number) => {
    const { id, from = 0, dur } = all[i].clip!
    setEar(i); setRun(''); setMany(0)
    yt.current ??= tube(hall.current!, (s, error) => { if (s === 'fail' && error === undefined) { yt.current?.end(); yt.current = null } setRun(s) })
    yt.current.play(id, from, from + dur)
    hall.current!.closest('.pl-list')!.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })
  }
  useEffect(() => {
    const hide = () => { if (document.hidden) yt.current?.pause() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); yt.current?.end() }
  }, [])
  const title = useRef<HTMLDivElement>(null)
  useEffect(() => { if (step === 2) title.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }) }, [step])
  const face = (a: number, on: boolean, at?: () => number) => <Act look={faceOf(all[a])} word={wordOf(m, a, lang)} on={on} at={at} />
  const home = (a: number) => !real ? <span className="pl-ai" role="img" aria-label={t('p_ai')}>AI</span> : all[a].home && <i className="pl-home display" aria-hidden="true">{all[a].home === 'ro' ? 'RO' : 'INT'}</i>
  const here = (o: Outcome) => { const n = o.acts!.filter(a => acts.includes(a)).length; return !real || !n ? '' : acts.length === 1 ? t('y_hereOnly') : t(n === 1 ? 'y_here1' : 'y_here', { n, m: acts.length }) }
  const note = real && <p className="pl-note">{t('y_test')}</p>, clip = ear === null ? null : all[ear].clip!
  return (
    <Win className={`player kind-lineup ${real ? 'is-real' : ''}`} onClose={onClose} closeLabel={t('close')} title={<Decrypt key={step} text={step === 1 ? t('p_gate') : m.question[lang]} mode="idle" />}>
      {step === 1 ? (
        <>
          <div className="pl-list">
            {note}
            {all.some(a => a.home === 'ro') && all.some(a => a.home === 'int') && <Pick label={t('p_acts')} all={SIDES.map(([v, k]) => [v, t(k)])} now={side} onPick={setSide} />}
            {all.some(a => a.clip) && (
              <section className="pl-shelf" hidden={!clip} aria-label={ear === null ? '' : t('y_hear', { x: all[ear].name[lang] })}>
                <div className="pl-tube" ref={hall} hidden={run === 'fail' || run === 'end'} />
                {run === 'end' && ear !== null && <button type="button" className="pl-screen" aria-label={t('y_hear', { x: all[ear].name[lang] })} onClick={() => hear(ear)}>{face(ear, true)}<span /><svg className="pl-go" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z" /></svg></button>}
                {clip && ear !== null && (
                  <div>
                    <div className="pl-heard">
                      <b className="display">{all[ear].name[lang]}</b>
                      <Slab kind={acts.includes(ear) ? 'ghost' : 'go'} arrow={false} aria-label={`${t('p_pick')}: ${all[ear].name[lang]}`} aria-pressed={acts.includes(ear)} onClick={() => toggle(ear)}>{t(acts.includes(ear) ? 'y_picked' : 'p_pick')}</Slab>
                      <button type="button" className="win-x" aria-label={t('close')} onClick={() => { yt.current?.pause(); setEar(null) }}>×</button>
                    </div>
                    {(run === 'ask' || run === 'late') && <p className="pl-hint" role="status">{t(run === 'ask' ? 'y_press' : 'y_wait')}</p>}{(run === 'fail' || run === 'late') && <Refused media={clip} late={run === 'late'} again={() => hear(ear)} />}
                    {run !== 'fail' && <Credit media={clip} />}
                  </div>
                )}
              </section>
            )}
            <div className={`pl-acts ${many ? `shake-${many % 2}` : ''}`} role="group" style={{ '--cols': Math.ceil(all.length / 2) } as CSSProperties}>
              {all.map((a, i) => {
                const at = acts.indexOf(i), plays = ear === i && run === 'play', { from = 0, dur = 1 } = a.clip ?? {}
                return (
                  <div key={i} className="pl-act" hidden={side !== 'all' && a.home !== side}>
                    <button type="button" aria-pressed={at >= 0} onClick={() => toggle(i)}>
                      {face(i, at >= 0, plays ? () => ((yt.current?.at() ?? 0) - from) / dur : undefined)}<span>{wordOf(m, i, lang) ? <b className="sr">{a.name[lang]}</b> : <b className={`display ${/\S{9}/.test(a.name[lang]) ? 'is-long' : ''}`}>{a.name[lang]}</b>}<small>{a.tag[lang]}</small></span>{home(i)}{at >= 0 && <i className="pl-no display" aria-hidden="true">{at + 1}</i>}
                    </button>
                    {a.clip && <button type="button" className="pl-hear" aria-label={t('y_hear', { x: a.name[lang] })} aria-pressed={ear === i} onClick={() => hear(i)}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z" /></svg><small>{Math.round(dur / 1000)} s</small></button>}
                  </div>
                )
              })}
            </div>
          </div>
          <p className="pl-hint" role="status">{many ? t(real ? 'y_four' : 'p_three') : ' '}</p>
          <Slab kind="go" disabled={!acts.length} onClick={() => { yt.current?.end(); yt.current = null; setStep(2) }}>{real ? t('y_sets', { n: acts.length }) : t('p_lineups')}</Slab>
        </>
      ) : (
        <>
          {note}
          <div className="pl-sets" ref={title} role="group">
            {m.outcomes.map((o, i) => (
              <button key={o.id} type="button" className="pl-set" style={{ '--n': i, '--acts': o.acts!.length } as CSSProperties} onClick={e => onPick(o, take.current, e.currentTarget.querySelector<HTMLElement>('.pl-bill')!)}>
                <span className="pl-bill">{o.acts!.map(a => <span key={a} className={acts.includes(a) ? 'on' : ''}>{face(a, acts.includes(a))}<em className={wordOf(m, a, lang) && 'sr'}>{all[a].name[lang]}</em>{home(a)}</span>)}</span>
                <span className="pl-name"><Block l={o.letter} /><span><b className="display">{o.name[lang]}</b>{here(o) && <small>{here(o)}</small>}</span><i aria-hidden="true">→</i></span>
              </button>
            ))}
          </div>
        </>
      )}
    </Win>
  )
}
/** An act on its stage, as large as its place. Picked, the light goes up. word: its name instead of a picture. at: how far its clip is, 0 to 1; a column of light goes with it. */
function Act({ look, word, on, at }: { look: number | string; word?: string; on: boolean; at?: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null), lit = useRef(0), place = useRef(at), runs = !!at && !still()
  place.current = at
  useLayoutEffect(() => {
    const c = ref.current!, start = performance.now(), from = lit.current
    const paint = () => {
      const w = c.parentElement!.clientWidth, h = c.parentElement!.clientHeight, dpr = Math.min(3, devicePixelRatio || 1), px = Math.max(1, Math.round(1.7 * dpr)), cols = Math.ceil((w * dpr) / px), rows = Math.ceil((h * dpr) / px)
      if (!w) return
      if (c.width !== cols || c.height !== rows) { c.width = cols; c.height = rows; c.style.width = `${(cols * px) / dpr}px`; c.style.height = `${(rows * px) / dpr}px` }
      const g = c.getContext('2d')!, foot = Math.round(((c.nextElementSibling as HTMLElement).offsetHeight + 10) * dpr / px)
      const draw = (light: number) => (word ? drawWord(g, word, cols, rows, light) : drawAct(g, look, cols, rows, light, { foot }))
      draw(lit.current)
      if (!runs || !place.current) return
      const u = dpr / px; g.save(); g.beginPath(); g.rect(place.current() * cols - 6 * u, 0, 12 * u, rows); g.clip(); draw(1.8); g.restore()
    }
    const stop = beat(30, now => {
      const k = still() ? 1 : Math.min(1, (now - start) / (on ? 420 : 160))
      lit.current = k === 1 ? +on : from + (+on - from) * k
      paint()
      return k < 1 || runs
    })
    const unsize = onSize(paint), unart = onArt(paint)
    return () => { stop(); unsize(); unart() }
  }, [look, word, on, runs])
  return <canvas ref={ref} aria-hidden="true" />
}
