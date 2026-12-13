// The chat about a room's numbers: one sentence, one chart, what it means. useChat() runs it, <Talk> draws it; the assistant of the panel (admin/ai.tsx) is where it stands.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { engine, explain as steps, figures, isPoint, langOf, marketOf, pointOf, sentences, sims, titles, topicFor, topicOf, type AskEvent, type Source, type Topic } from '../shared/ask.ts'
import { took } from '../shared/brief.ts'
import { type Lang, type Snapshot } from '../shared/game.ts'
import { votesLine } from '../shared/tasks.ts'
import './ask.css'
import { covers, drawable, Figure, Mini, namesOf, pieces, valuesOf, type About, type Fig, type Link } from './figure.tsx'
import type { FigureKind } from '../shared/figures.ts'
import { useI18n, type Key } from './i18n.ts'
import { beat, Decrypt, still } from './kit.tsx'

export const MAX = 400
const QUIET = 30_000                 // the server gives two models 9 seconds each
const at = (n: number) => ({ '--n': n }) as CSSProperties
const media = (q: string) => {
  const m = matchMedia(q)
  return [(f: () => void) => { m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => m.matches] as const
}
export const TOUCH = media('(pointer: coarse)')

/** The views of the wall, by the names the host gives them. */
export type Scene = 'result' | 'why' | 'who' | 'trust' | 'spread' | 'ears' | 'next'
const SCENE: Record<FigureKind, Scene> = { line: 'result', heads: 'trust', pair: 'result', moments: 'why', reach: 'why', groups: 'who', trusted: 'trust', tree: 'spread', zero: 'spread', makers: 'ears', ears: 'ears', plan: 'next' }

export interface Turn {
  id: number; q: string; text: string; busy: boolean; note: 'stopped' | 'lost' | 'down' | null
  topic: Topic | null; market: string | null; lang?: Lang; at: string; from: Source | null; by?: 'claude'; follow: string[]
  about?: About
  figs: (Fig & { at: number })[]      // at: how much text stands before it
  seen: Snapshot | null               // the numbers the answer was written from: its words link to these, the chart moves on
}
/** The answer being written: what has arrived but is not on screen yet, and how it ends. */
interface Job { id: number; stop: AbortController; queue: string; end: Partial<Turn> | null }
export interface Acts { ask: (q: string, from: HTMLElement, about?: About) => void; retry: (x: Turn) => void; wall?: (s: Scene, market: string | null) => void }
let ids = 0

const same = (a: Fig, b: Fig) => a.kind === b.kind && a.market === b.market && a.arg === b.arg

export interface Card { q: string; f?: Fig }
/** Three short questions about what is on the screen now: its own, the verdict, the whole room. */
export function quick(s: Snapshot, market: string | null, scene: Scene, t: (k: Key) => string): Card[] {
  if (s.kpi.fans < 5) return [{ q: t('s_how') }, { q: t('s_later') }]
  const m = s.markets.find(x => x.id === market), by = m?.pulse?.seg.age.length ? 'age' : 'type', plan: [Key, Fig] = ['askPlan', { kind: 'plan', market: null }], lead: [Key, Fig] = [m?.status === 'resolved' ? 'askWon' : 'askLead', { kind: 'line', market }]
  const own: Record<Scene, [Key, Fig]> = {
    result: lead, next: lead, why: m?.kind === 'lineup' ? ['p_s5', { kind: 'reach', market }] : [m?.kind === 'poster' ? 'askSpot' : 'p_s3', { kind: 'moments', market }],
    who: ['p_s4', { kind: 'groups', market, arg: by }], trust: ['askTrust', { kind: 'trusted', market }], spread: ['askBring', { kind: 'tree', market: null }], ears: ['s_first', { kind: 'ears', market: null }],
  }
  const all: [Key, Fig][] = [own[scene], lead, ['askDo', { kind: 'heads', market }], plan, ['askBring', { kind: 'tree', market: null }]]
  return all.filter(([q, f], i) => drawable(f, s) && all.findIndex(x => x[0] === q) === i).slice(0, 3).map(([q, f]) => ({ q: t(q), f }))
}

let opener: ((a: About, from: HTMLElement) => void) | null = null
/** Asks the chat to explain a chart. from: what was pressed. */
export const explain = (about: About, from: HTMLElement) => opener?.(about, from)
/** Whoever shows the chat answers to explain(). */
export function useOpener(f: (a: About, from: HTMLElement) => void) { opener = f; useEffect(() => () => { opener = null }, []) }
/** A question mark for the title bar of a window. */
export function Explain({ about }: { about: About }) {
  return (
    <button type="button" className="explain" aria-label={useI18n().t('l_explain')} onClick={e => explain(about, e.currentTarget.closest<HTMLElement>('.win, .fig') ?? e.currentTarget)}>
      <Pixels rows={['.###.', '#...#', '...#.', '..#..', '.....', '..#..']} />
    </button>
  )
}
/** A small sign drawn cell by cell. */
export const Pixels = ({ rows }: { rows: string[] }) => <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} className="pixels" shapeRendering="crispEdges" aria-hidden="true"><path fill="currentColor" d={rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')} /></svg>
export const UP = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..']

// ------------------------------------------------------------- the conversation

/** "60 of the 63 fans here are simulated." comes from the server as a piece of its own. The votes line under the answer says it already. */
const letters = (t: string) => t.replace(/[\d\s.,]+/g, '')
const isSims = (t: string, s: Snapshot) => (['en', 'ro'] as const).some(l => letters(t) === letters(sims(s, l)))

export type Chat = ReturnType<typeof useChat>
/** One conversation: its answers as they arrive, and how far down the page they are read. onPin: the server did not take the PIN; the question comes back. */
export function useChat({ arena, snap, pin, market, onPin }: { arena: string; snap: Snapshot; pin: string; market: string | null; onPin: (q: string) => void }) {
  const { lang } = useI18n()
  const [turns, setTurns] = useState<Turn[]>([])
  const [top, setTop] = useState(0)                 // the newest question that has arrived at the top; older ones fold
  const [away, setAway] = useState(false)
  const log = useRef<HTMLDivElement>(null), feed = useRef(snap); feed.current = snap
  const list = useRef<Turn[]>([]), job = useRef<Job | null>(null), loop = useRef<(() => void) | null>(null)
  const stick = useRef(true), seen = useRef({ h: 0, top: 0 }), touched = useRef(false)

  const put = (next: Turn[]) => { list.current = next; setTurns(next) }
  const patch = (id: number, p: Partial<Turn>) => put(list.current.map(x => (x.id === id ? { ...x, ...p } : x)))

  /** How far the page has to go: the newest question stands at the top, and stays there. */
  const ahead = () => {
    const el = log.current, turn = el?.lastElementChild as HTMLElement | null
    return el && turn ? Math.min(el.scrollHeight - el.clientHeight, turn.offsetTop) - el.scrollTop : 0
  }
  /** One loop writes the words at a steady pace and brings the question to the top. It sleeps when there is nothing to do. */
  const flow = () => {
    if (loop.current) return
    let last = performance.now(), busy = last, due = 0
    loop.current = beat(60, now => {
      const j = job.current, el = log.current
      if (j) {
        busy = now
        const words = j.queue.match(/\s*\S+\s*/g) ?? []
        due = words.length ? due + (Math.min(100, now - last) / 1000) * (9 + words.length * 0.6) : 0      // calm, and faster the more is waiting
        const n = Math.floor(due)
        if (n > 0) {
          due -= n
          j.queue = words.slice(n).join('')
          patch(j.id, { text: list.current.find(x => x.id === j.id)!.text + words.slice(0, n).join('') })
        } else if (!words.length && j.end) { job.current = null; patch(j.id, { busy: false, ...j.end }) }
      }
      last = now
      const far = ahead()
      if (el && stick.current && far > 1) el.scrollTop += still() ? far : Math.max(1, far * 0.18)
      setAway(!stick.current && far > 120)
      if (stick.current && far <= 1) setTop(list.current.at(-1)?.id ?? 0)
      if (now - busy > (far > 1 && stick.current ? 2000 : 500)) { loop.current = null; return false }
    })
  }

  /** Ends the running answer where it is. True if there was one. */
  const halt = () => {
    const j = job.current
    if (!j) return false
    job.current = null
    j.stop.abort()
    patch(j.id, { busy: false, note: 'stopped' })
    return true
  }

  async function listen(j: Job, q: string, past: object[], about?: About) {
    let rest = '', heard = false, quiet: ReturnType<typeof setTimeout> | undefined
    const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => j.stop.abort(), QUIET) }
    const clock = () => new Date().toLocaleTimeString(lang === 'ro' ? 'ro-RO' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
    try {
      alive()
      const r = await fetch(`/api/${arena}/admin/ask`, {
        method: 'POST', signal: j.stop.signal, headers: { 'content-type': 'application/json', 'x-admin-pin': pin },
        body: JSON.stringify({ question: q, lang, market: about?.market ?? market, past, told: true, about }),
      })
      if (r.status === 401 && job.current === j) { job.current = null; put(list.current.filter(x => x.id !== j.id)); onPin(q); return }
      if (!r.ok || !r.body) throw new Error(String(r.status))
      const read = r.body.getReader(), decode = new TextDecoder()
      for (;;) {
        const { value, done } = await read.read()
        if (done) break
        alive()
        const parts = (rest + decode.decode(value, { stream: true })).split('\n\n')
        rest = parts.pop()!
        for (const p of parts) {
          const e = JSON.parse(p.slice(p.indexOf('{'))) as AskEvent
          if ('chart' in e) {
            const x = list.current.find(y => y.id === j.id)
            if (job.current === j && x && !x.figs.some(f => same(f, e.chart))) patch(j.id, { figs: [...x.figs, { ...e.chart, at: x.figs.length ? x.text.length + j.queue.length : 0 }], seen: feed.current })
            continue
          }
          if ('topic' in e) { if (job.current === j) patch(j.id, { ...e, at: clock() }) }
          else if ('text' in e) { if (!isSims(e.text, feed.current)) { j.queue += e.text; heard = true } }
          // Our own code is the normal answer to a touched chart and to a question with a fixed reply. Elsewhere it means that no model answered.
          else j.end = { follow: e.follow, from: e.from, by: e.by, ...(e.from === 'engine' && !about && list.current.find(x => x.id === j.id)?.topic !== 'other' && { note: 'down' as const }) }
        }
      }
    } catch { /* told apart below */ } finally { clearTimeout(quiet) }
    if (job.current !== j || j.end) return
    if (heard) { j.end = { note: 'lost' }; return }
    // No answer at all: the room still knows its own numbers.
    const s = feed.current, say = langOf(q, lang), topic = about ? topicFor[about.kind] : topicOf(q), m = about ? s.markets.find(x => x.id === about.market) ?? null : marketOf(q, s, market)
    patch(j.id, { note: about ? null : 'down', from: 'engine', topic, market: m?.id ?? null, lang: say, at: clock(), seen: s, ...(!about && { figs: figures(s, topic, m, q).map(f => ({ ...f, at: 0 })) }) })
    j.queue = (about && (isPoint(about) ? pointOf(about, s, say) : drawable(about, s) && steps(about, s, say).join('\n'))) || engine(s, topic, m, say)
    j.end = {}
  }

  const send = (q: string, again?: Turn, about = again?.about) => {
    halt()
    const n = again ? list.current.findIndex(x => x.id === again.id) : list.current.length
    const past = list.current.slice(0, n).filter(x => x.text).flatMap(x => [{ role: 'user', text: x.q }, { role: 'assistant', text: x.text }]).slice(-6)
    const turn: Turn = { topic: null, market: null, at: '', ...again, id: again?.id ?? ++ids, q, text: '', busy: true, note: null, from: null, by: undefined, follow: [], about, seen: snap, figs: about && drawable(about, snap) ? [{ kind: about.kind, market: about.market, arg: about.arg, other: about.other, at: 0 }] : [] }
    put(again ? list.current.map(x => (x.id === turn.id ? turn : x)) : [...list.current, turn])
    if (n === list.current.length - 1) stick.current = true
    const j: Job = job.current = { id: turn.id, stop: new AbortController(), queue: '', end: null }
    void listen(j, q, past, about)
    flow()
  }
  useEffect(() => () => { job.current?.stop.abort(); job.current = null; loop.current?.(); loop.current = null }, [])
  // Folding what came before must not move what is being read.
  useLayoutEffect(() => { if (stick.current && log.current) log.current.scrollTop += ahead() }, [top])

  /** Scrolling up lets go of the stream; coming back to the end takes hold again. */
  const onScroll = () => {
    const el = log.current!, h = el.scrollHeight, far = ahead()
    if (h === seen.current.h || touched.current) {
      if (el.scrollTop < seen.current.top - 1) stick.current = false
      else if (far < 24) stick.current = true
    }
    seen.current = { h, top: el.scrollTop }
    setAway(!stick.current && far > 120)
  }
  const hand = (on: boolean) => () => { touched.current = on }
  return {
    turns, top, away, busy: turns.some(x => x.busy), log, send, halt,
    clear: () => { halt(); put([]); setAway(false) },
    latest: () => { stick.current = true; setAway(false); flow() },
    /** A page that has just been opened starts at the newest question. */
    jump: () => { if (log.current) log.current.scrollTop += ahead() },
    hold: { onScroll, onWheel: (e: { deltaY: number }) => { if (e.deltaY < 0) stick.current = false }, onTouchStart: hand(true), onTouchEnd: hand(false), onTouchCancel: hand(false) },
  }
}

/** The questions and their answers, the newest at the top of the page, the older ones as one line each. inside: what to do with an answer stands under it. */
export function Talk({ chat, snap, here, acts, }: { chat: Chat; snap: Snapshot; here: string | null; acts: RefObject<Acts> }) {
  const { t } = useI18n(), end = chat.turns.at(-1)
  return (
    <>
      <div ref={chat.log} className="ask-log" {...chat.hold}>
        {chat.turns.map(x => x !== end && x.id < chat.top ? <Old key={x.id} x={x} snap={snap} here={here} acts={acts} /> : <Spread key={x.id} x={x} snap={snap} here={here} last={x === end} acts={acts} />)}
      </div>
      {chat.away && <button type="button" className="ask-latest" onClick={chat.latest}>{t('askLatest')} <i aria-hidden="true">↓</i></button>}
      <p className="sr" aria-live="polite">{end && (end.busy ? t('askAnswering') : `${end.text} ${end.follow.length ? t('askMoreN', { n: end.follow.length }) : ''}`)}</p>
    </>
  )
}

/** What to do with an answer: its place in the panel or on the wall, or the same in simpler words. */
function Deeds({ x, snap, acts }: { x: Turn; snap: Snapshot; acts: RefObject<Acts> }) {
  const { t } = useI18n(), f = x.figs[0], wall = acts.current.wall
  if (!f || x.busy) return null
  const about: About = { kind: f.kind, market: f.market, arg: f.arg, other: f.other }, simple = (!x.about || isPoint(x.about)) && drawable(about, snap)
  return (wall || simple) ? (
    <div className="ask-do">
      {wall && <button type="button" onClick={() => wall(SCENE[f.kind], f.market)}>{t('askWall')}</button>}
      {simple && <button type="button" onClick={e => acts.current.ask(t('askSimple'), e.currentTarget, about)}>{t('askSimple')}</button>}
    </div>
  ) : null
}

/** An older question: one line with its chart in a few pixels. A tap unfolds it. */
const Old = memo(function Old({ x, snap, here, acts }: { here: string | null; x: Turn; snap: Snapshot; acts: RefObject<Acts> }) {
  const [open, set] = useState(false)
  return (
    <div className="ask-old">
      <button type="button" aria-expanded={open} onClick={() => set(!open)}>{x.figs[0] && <Mini f={x.figs[0]} snap={x.seen ?? snap} />}<span>{x.q}</span><time>{x.at}</time></button>
      {open && <Spread x={x} snap={snap} here={here} last={false} acts={acts} />}
    </div>
  )
})

const Spread = memo(function Spread({ x, snap, here, last, acts }: { here: string | null; x: Turn; snap: Snapshot; last: boolean; acts: RefObject<Acts> }) {
  const { t, lang } = useI18n()
  const [copied, setCopied] = useState(false)
  const [hot, setHot] = useState<{ fig: number; mark: string } | null>(null)      // the mark or the word under the hand
  useEffect(() => { if (!copied) return; const id = setTimeout(() => setCopied(false), 1500); return () => clearTimeout(id) }, [copied])
  const from = x.from ?? (x.text && x.topic && x.topic !== 'other' ? 'room' : null)      // a stopped answer never got its mark
  const source = from === 'engine' && x.topic === 'other' ? null : from && { room: t('askLive', { t: x.at }), game: t('askGame'), general: t('askGeneral'), engine: x.about ? t('askLive', { t: x.at }) : t('askPlain') }[from]
  const votes = !x.busy && (from === 'room' || from === 'engine' && (x.topic !== 'other' || /\d/.test(x.text))) ? votesLine(snap, snap.markets.find(m => m.id === x.market) ?? null, lang) : null
  const copy = () => navigator.clipboard.writeText([x.q, x.text.trim(), source, votes].filter(Boolean).join('\n\n')).then(() => setCopied(true), () => {})
  const figs = x.figs.filter(f => !x.busy || x.text.length >= f.at)
  const names = useMemo(() => namesOf(x.figs, x.seen ?? snap, x.lang ?? lang), [x.figs, x.seen, x.lang, lang])   // eslint-disable-line
  const values = useMemo(() => valuesOf(x.figs, x.seen ?? snap), [x.figs, x.seen])   // eslint-disable-line
  // The options named in the sentence that is being written are lit; after the last sentence everything is.
  const title = useMemo(() => titles(x.seen ?? snap), [x.seen]), [ready, left] = sentences(x.text, title)   // eslint-disable-line
  const now = x.busy ? (left || (ready.at(-1) ?? '')).toLowerCase() : ''
  const lit = hot ? [hot.mark] : now && !still() ? [...new Set(names.filter(k => k.fig === 0 && now.includes(k.text.toLowerCase())).map(k => k.mark))] : []
  // One sentence, the chart, then the rest and what to do about it. A whole chart that is explained speaks in three steps of its own.
  const whole = !!x.about && !isPoint(x.about), f = x.figs[0], [pick, setPick] = useState(0), shown = figs[pick] ?? figs[0], first = whole || !f ? '' : ready[0] ?? x.text, told = !x.busy || !!ready.length
  const mean = useMemo(() => {
    const a = f && { kind: f.kind, market: f.market, arg: f.arg, other: f.other }, s = x.seen ?? snap
    const says = a && told && !whole && x.topic !== 'other' && drawable(a, s) ? steps(a, s, x.lang ?? lang)[2] : null
    if (!says || first.includes(says)) return null
    // The points and the verdict can name two options. Said without a word about it, that reads like a mistake.
    const m = a!.kind === 'line' || a!.kind === 'heads' ? s.markets.find(m => m.id === a!.market) : null, v = m?.status === 'open' ? m.pulse?.verdict.o : null, lead = m && m.outcomes.reduce((b, o) => (o.p > b.p ? o : b)), name = m && v != null && m.outcomes[v]
    return name && name !== lead ? `${t('askBut', { w: took(m!, x.lang ?? lang), a: name.name[x.lang ?? lang], b: lead!.name[x.lang ?? lang] })} ${says}` : says
  }, [f, told, x.seen, first])   // eslint-disable-line
  const rest = x.text.slice(first.length).replace(mean ?? '', '')
  const ties = { last: [] as Link[] }, words = { names, values, hot, onHot: setHot, before: ties }
  return (
    <article className={`ask-turn ${last ? 'now' : ''}`}>
      {(last || x.busy) && <Decrypt as="h2" className={`ask-q ${x.q.length > 90 ? 'is-huge' : x.q.length > 46 ? 'is-long' : ''}`} text={x.q} ms={280} />}
      {first && <div className="ask-lead" lang={x.lang}><Words {...words} text={first} live={x.busy} mute={!!rest.trim()} /></div>}
      {shown
        ? <div className="ask-figs"><Figure key={`${shown.kind}${shown.market}${shown.arg}`} kind={shown.kind} market={shown.market} arg={shown.arg} other={shown.other} snap={snap} drawn={whole} plain={!shown.market || shown.market === here} lit={lit} onLight={mark => setHot(mark ? { fig: shown === x.figs[1] ? 1 : 0, mark } : null)} onAsk={(q, about, el) => acts.current.ask(q, el, about)} />
            {!x.busy && last && figs[1] && <button type="button" className="ask-next" onClick={() => setPick(1 - pick)}>{t('askNext')}</button>}</div>
        : x.busy && x.topic !== 'other' && <div className="ask-figs"><div className="ask-frame" aria-hidden="true"><i /></div></div>}
      <div className="ask-side">
        {x.note === 'down' && <p className="ask-note">{t('askDown')}</p>}
        {mean && <p className="ask-mean"><b>{t('askMean')}</b> {mean}</p>}
        {(!first || rest.trim()) && <div className="ask-a" lang={x.lang} aria-busy={x.busy}><Words {...words} text={rest} live={x.busy} steps={whole} /></div>}
        {!x.busy && (
          <>
            {x.note === 'stopped' && <p className="ask-note">{t('askStopped')}</p>}
            {x.note === 'lost' && <p className="ask-note">{t('askLost')}</p>}
            {last && <Deeds x={x} snap={snap} acts={acts} />}
            <div className="ask-foot">
              {source && <span className={`ask-src ${from === 'general' ? 'hollow' : ''}`}>{source}</span>}
              {x.text && from !== 'engine' && (x.by ? <span className="tag ai" role="img" aria-label={t('askClaude')}>AI</span> : <span className="tag ai">AI</span>)}
              <span className="ask-acts">
                {x.text && navigator.clipboard && <button type="button" onClick={copy}>{t(copied ? 'askCopied' : 'askCopy')}</button>}
                {(x.note || last) && <button type="button" onClick={() => acts.current.retry(x)}>{t('retry')}</button>}
              </span>
            </div>
            {votes && <p className="ask-votes">{votes}</p>}
          </>
        )}
      </div>
      {!x.busy && last && x.follow.length > 0 && (
        <div className="ask-more" role="group" aria-label={t('askMore')}>
          {x.follow.map((q, n) => <button key={q} type="button" style={at(n)} onClick={e => acts.current.ask(q, e.currentTarget)}><span>{q}</span><i aria-hidden="true">→</i></button>)}
        </div>
      )}
    </article>
  )
})
/**
 * Plain paragraphs and "- " lists. While it is being written every word is its own element, so only new ones fade in.
 * Names and numbers that stand in a chart are tied to their marks: touching one lights the other.
 */
/** mute: the text goes on elsewhere, so no cursor. before: what was named last, shared by the parts of one answer. */
function Words({ text, live, mute, steps, names, values, hot, onHot, before }: { text: string; live: boolean; mute?: boolean; steps?: boolean; before: { last: Link[] }; names: Link[]; values: ReturnType<typeof valuesOf>; hot: { fig: number; mark: string } | null; onHot: (h: { fig: number; mark: string } | null) => void }) {
  const blocks: { list: boolean; lines: string[] }[] = []
  const all = text.split('\n').filter(l => l.trim())
  for (const l of all) {
    const list = /^\s*-(\s|$)/.test(l), top = blocks.at(-1)
    if (list && top?.list) top.lines.push(l.replace(/^\s*-\s*/, ''))
    else blocks.push({ list, lines: [list ? l.replace(/^\s*-\s*/, '') : l] })
  }
  const line = (s: string, end: boolean): ReactNode => {
    const parts = names.length || values.length ? pieces(s, names, values, before) : [s]
    let n = 0
    return (
      <>
        {parts.map((p, i) => {
          const k = typeof p === 'string' ? null : p, on = k && hot && hot.fig === k.fig && (covers(hot.mark, k.mark) || covers(k.mark, hot.mark))
          const look = k ? `ask-k ${k.num ? 'num' : ''} ${k.l ? `k-${k.l}` : ''} ${on ? 'on' : ''}` : undefined
          if (live) return (typeof p === 'string' ? p : p.text).match(/\s*\S+|\s+$/g)?.map(w => <span key={n++} className={`ask-w ${look ?? ''}`}>{w}</span>)
          if (!k) return p as string
          const me = { fig: k.fig, mark: k.mark }
          return <span key={i} className={look} role="button" tabIndex={0} onPointerEnter={e => { if (e.pointerType === 'mouse') onHot(me) }} onPointerLeave={e => { if (e.pointerType === 'mouse') onHot(null) }} onFocus={() => onHot(me)} onBlur={() => onHot(null)}>{k.text}</span>
        })}
        {live && end && !mute && <i className="ask-cur" />}
      </>
    )
  }
  if (live && !blocks.length) return <div className="ask-text"><p><i className="ask-cur" /></p></div>
  if (steps) return <ol className="ask-text ask-steps">{blocks.flatMap(b => b.lines).map((l, i, a) => <li key={i}><b className="display" aria-hidden="true">{i + 1}</b><span>{line(l, i === a.length - 1)}</span></li>)}</ol>
  return (
    <div className="ask-text">
      {blocks.map((b, i) => {
        const end = i === blocks.length - 1
        return b.list ? <ul key={i}>{b.lines.map((l, n) => <li key={n}>{line(l, end && n === b.lines.length - 1)}</li>)}</ul> : <p key={i}>{line(b.lines[0], end)}</p>
      })}
    </div>
  )
}

// ------------------------------------------------------------- the dot

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], TONES = [[10, 10, 11], [44, 245, 165], [242, 239, 230]]      // ink, mint, bone
const SPARK = ['.....##.....', '.....##.....', '.....##.....', '....####....', '...######...', '############', '############', '...######...', '....####....', '.....##.....', '.....##.....', '.....##.....']
/** The living mark of the AI: a ball in two tones that breathes while a light goes round it, with a spark in it. It goes round faster while an answer is written. */
export const Orb = memo(function Orb({ busy }: { busy: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), fast = useRef(busy)
  fast.current = busy
  useEffect(() => {
    const g = ref.current!.getContext('2d')!, N = 24, img = g.createImageData(N, N), px = img.data
    let a = 0.6, air = 0, last = performance.now()
    const draw = () => {
      const R = 11.4 + Math.sin(air) * 0.6, lx = Math.cos(a) * 0.75, ly = Math.sin(a) * 0.45 - 0.35, lz = 0.62
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4, u = (x - 11.5) / R, v = (y - 11.5) / R, r = u * u + v * v
        px[i + 3] = r > 1 ? 0 : 255
        if (r > 1) continue
        const lit = Math.max(0, u * lx + v * ly + Math.sqrt(1 - r) * lz), tone = SPARK[y - 6]?.[x - 6] === '#' ? 0 : Math.min(2, Math.floor(0.45 + lit * 1.75 + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 - 0.05))
        px.set(TONES[tone], i)
      }
      g.putImageData(img, 0, 0)
    }
    draw()
    if (still()) return
    return beat(15, now => { const d = Math.min(200, now - last) / 1000; last = now; a += d * (fast.current ? 5 : 0.7); air += d * (fast.current ? 6 : 1.6); draw() })
  }, [])
  return <canvas ref={ref} width={24} height={24} aria-hidden="true" />
})

/** Send, or stop what is being written. Two elements: one that turned into a send button under the click would send what was typed meanwhile. */
export function SendKey({ busy, text, onStop }: { busy: boolean; text: string; onStop: () => void }) {
  const { t } = useI18n(), some = !!text.trim()
  return (
    <>
      {text.length > MAX - 80 && <span className="ask-n">{text.length}/{MAX}</span>}
      {busy && !some
        ? <button key="stop" type="button" className="ask-send on" aria-label={t('askStop')} onClick={onStop}><i className="ask-stop" aria-hidden="true" /></button>
        : <button key="send" type="submit" className={`ask-send ${some ? 'on' : ''}`} aria-label={t('askSend')} aria-disabled={!some}><Pixels rows={UP} /></button>}
    </>
  )
}
