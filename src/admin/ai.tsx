// The assistant of the panel: it prepares work and answers questions. One thing at a time: the list of tasks, one task, or the conversation.
// A task is a draft (shared/tasks.ts) that the admin reads, changes and confirms. Until then nothing in the room has changed.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as Key$, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { count, type Letter, type Market, type Snapshot } from '../../shared/game.ts'
import { pictureOf, type Media } from '../../shared/pulse.ts'
import { callOf, copyOf, draftOf, tasksFor, type Call, type Doc, type Draft, type Field, type Task, type Values } from '../../shared/tasks.ts'
import { MAX, Pixels, quick, SendKey, Talk, TOUCH, useChat, useOpener, type Acts, type Scene } from '../ask.tsx'
import { say } from '../desk.tsx'
import type { About } from '../figure.tsx'
import { useI18n, type Key } from '../i18n.ts'
import { usePath } from '../nav.ts'
import { store } from '../net.ts'
import { Let, Pic, top } from './charts/pix.tsx'
import type { Ctx, View } from './types.ts'
import { themeOf, wishOf } from './wish.ts'
import './ai.css'

type Shown = 'home' | 'task' | 'chat'
/** One task on the desk. ask: the admin has to say what it is about. think: a model is writing. kept: what the admin typed, so a failed try loses nothing. */
interface Work {
  n: number; card: Task; market: string | null; words: string; typed: string | null      // typed: it came from the field below, so it may have been a question
  phase: 'ask' | 'think' | 'draft' | 'send' | 'done' | 'undone'
  draft: Draft | null; hint: string; values: Values; doc: Doc | null
  tried?: boolean; error?: string; back?: Call | null; before?: string[]                  // back: the call that undoes it. before: the questions there were
}
interface Note { n: number; title: string; text?: string; label: string; act: () => void }
let ids = 0

const ICONS: Record<string, string> = {
  versus: '#...#......./##..##....../###.###...../.#######..../..#######.../...######.../.######...../#######...../.###.###..../..#..##...../.....#....../............', trophy: '############/#.########.#/#.########.#/#.########.#/.##########./...######.../....####..../.....##...../.....##...../...######.../..########../............',
  scissors: '##........##/###......###/.###....###./..###..###../...######.../....####..../...######.../.###.##.###./#..#....#..#/#..#....#..#/.##......##./............', stage: '############/#..##..##..#/#..........#/#..........#/#....##....#/#....##....#/#...####...#/#..######..#/############/############/##........##/............',
  clock: '...######.../..#......#../.#...##...#./#....##....#/#....##....#/#....##....#/#....####..#/#....####..#/#..........#/.#........#./..#......#../...######...', pen: '.........##./........####/.......####./......####../.....####.../....####..../...####...../..####....../.####......./.###......../##........../............',
  flag: '##........../###########./############/############/############/###########./##........../##........../##........../##........../##........../##..........', sun: '.....##...../.#...##...#./..#......#../....####..../...######.../##.######.##/##.######.##/...######.../....####..../..#......#../.#...##...#./.....##.....',
  gift: '..##....##../.#..#..#..#./..##.##.##../############/############/############/............/.####..####./.####..####./.####..####./.####..####./.####..####.', report: '.########.../.#......##../.#.####..##./.#........#./.#.######.#./.#........#./.#.######.#./.#........#./.#.######.#./.#........#./.##########./............',
  list: '##.########./##.########./............/............/##.######.../##.######.../............/............/##.####...../##.####...../............/............', mail: '............/############/##........##/#.#......#.#/#..#....#..#/#...#..#...#/#....##....#/#..........#/#..........#/############/............/............',
  chat: '############/#..........#/#.######...#/#..........#/#.########.#/#..........#/############/..##......../..#........./............/............/............', moon: '....####..../..####....../.####......./.###......../####......../####......../####......../####.......#/.#####...##./.##########./..########../....####....',
  film: '############/#.#.#..#.#.#/############/#..........#/#...##.....#/#...####...#/#...####...#/#...##.....#/#..........#/############/#.#.#..#.#.#/############', megaphone: '.........##./.......####./.....######./#########.##/#########.##/#########.##/#########.##/.##..######./.##....####./.###.....##./..##......../............',
  poster: '.##########./.#........#./.#.##.....#./.#.##..#..#./.#....###.#./.#...#####.#/.##########./.#........#./.#.######.#./.#........#./.##########./............', calendar: '..#......#../############/############/#..........#/#.##.##.##.#/#..........#/#.##.##.##.#/#..........#/#.##.##....#/#..........#/############/............',
  target: '...######.../..#......#../.#..####..#./#..#....#..#/#.#..##..#.#/#.#.####.#.#/#.#.####.#.#/#.#..##..#.#/#..#....#..#/.#..####..#./..#......#../...######...', check: '............/..........##/.........###/........###./.......###../##....###.../###..###..../.######...../..####....../...##......./............/............',
  star: '.....##...../.....##...../....####..../....####..../..########../############/############/..########../....####..../....####..../.....##...../.....##.....',
  back: '....#......./...##......./..###......./.##########./###########./.##########./..###......./...##......./....#......./............/............/............', cross: '##........##/###......###/.###....###./..###..###../...######.../....####..../...######.../..###..###../.###....###./###......###/##........##/............',
}
const Icon = ({ of }: { of: string }) => <i className="ai-ico" aria-hidden="true"><Pixels rows={(ICONS[of] ?? ICONS.star).split('/')} /></i>
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, '0')}`
const over = () => matchMedia('(max-width: 1023px)').matches       // the assistant lies over the page
const SCENE: Record<View, Scene> = { result: 'result', why: 'why', who: 'who', own: 'why', next: 'next' }, VIEW: Partial<Record<Scene, View>> = { why: 'why', who: 'who', trust: 'who', next: 'next' }

/** The task that helps most right now: announce what is settled, or ask again where it is close. */
function first(tasks: Task[], s: Snapshot): { card: Task; market: string | null } | null {
  const close = tasks.find(t => t.id === 'close'), m = close && s.markets.find(x => x.id === close.market), again = tasks.find(t => t.id === 'rematch'), free = tasks.find(t => t.id === 'free')
  return m && m.pulse?.verdict.v === 'invest' ? { card: close!, market: m.id } : again && m ? { card: again, market: again.market } : free ? { card: free, market: null } : null
}

export default function Ai({ ctx, task, open, onClose }: { ctx: Ctx; task: { id?: string; market?: string; n: number } | null; open: boolean; onClose: () => void }) {
  const { t, lang } = useI18n(), { snap, arena, admin, online } = ctx
  const path = usePath().split('/').filter(Boolean), at = path.indexOf('t'), here = at > 0 ? path[at + 1] ?? null : null, page = snap.markets.find(m => m.id === here) ?? null, view = (at > 0 && path[at + 2] as View) || 'result'
  const [shown, show] = useState<Shown>('home'), [work, setWork] = useState<Work | null>(null), [all, setAll] = useState(false)
  const [text, setText] = useState(''), [forced, force] = useState<'ask' | 'do' | null>(null)
  const [note, setNote] = useState<Note | null>(null)
  const root = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null), live = useRef<Work | null>(null)
  live.current = work
  const tasks = useMemo(() => tasksFor(snap), [snap])
  const opened = useRef(open); opened.current = open
  const tell = (x: Omit<Note, 'n'>) => { setNote({ ...x, n: ++ids }); if (!opened.current) document.documentElement.dataset.aiNews = '' }

  // ------------------------------------------------------------- tasks

  const edit = (p: Partial<Work>) => setWork(w => w && { ...w, ...p })
  const take = (w: Work, draft: Draft, error?: string) => { if (live.current?.n === w.n) setWork({ ...w, phase: 'draft', draft, values: {}, doc: draft.text ?? null, error }) }
  /** Our own rules, at once. They need the rewards there are already, so that a new one is added to them. */
  const own = (w: Pick<Work, 'card' | 'market' | 'words'>) => draftOf(snap, w.card.id, lang, { market: w.market, text: w.words, rewards: ctx.desk?.rewards })
  async function start(card: Task, market: string | null, words = '', typed: string | null = null) {
    chat.halt()
    const w: Work = { n: ++ids, card, market, words, typed, phase: card.needs && !words ? 'ask' : 'think', draft: null, hint: '', values: {}, doc: null }
    const mine = w.phase === 'think' ? own(w) : null
    w.hint = mine?.why ?? ''
    live.current = w; setWork(w); show('task')
    if (w.phase === 'ask') return
    // An action is written by rules alone, here as on the server. Only the rewards have to be read there first.
    if (mine && (mine.wait || card.kind === 'act') && card.id !== 'reward') { take(w, mine); return }
    try { take(w, await admin<Draft>('task', { task: card.id, market, text: words, lang })) }
    catch (e) {
      if ((e as Error).message === 'BAD_PIN') { void ctx.reload().catch(() => {}); return }
      if (card.id === 'reward' || !mine) { if (live.current?.n === w.n) setWork({ ...w, phase: 'draft', error: t('ai_fail') }) } else take(w, mine)
    }
    if (!opened.current && live.current?.n === w.n) tell({ title: t('ai_ready'), text: card.title[lang], label: t('ai_see'), act: () => ctx.ai() })
  }
  const again = (w: Work) => void start(w.card, w.market, w.words, w.typed)

  async function confirm(w: Work) {
    const d = w.draft!, bad = d.fields.find(f => wrong(f, w.values, d))
    if (bad) { edit({ tried: true }); requestAnimationFrame(() => body.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return }
    const call = callOf(d, w.values)
    if (!call || !online) return
    const daily = ctx.desk?.daily, rewards = call.path === 'rewards' ? (d.call!.body.rewards as unknown[]).slice(0, -1) : null
    const back: Call | null = rewards ? { path: 'rewards', body: { rewards } } : call.path === 'daily' && daily ? { path: 'daily', body: { on: daily.on, market: daily.market } } : null
    edit({ phase: 'send', error: undefined })
    try {
      await admin(call.path, call.body)
      edit({ phase: 'done', back, before: snap.markets.map(m => m.id) })
      body.current?.scrollTo(0, 0)
      void ctx.reload().catch(() => {})
    } catch (e) {
      const why = (e as Error).message
      if (why === 'BAD_PIN') void ctx.reload().catch(() => {})
      // Without an answer nobody knows whether it was done.
      edit({ phase: 'draft', error: why === 'NET' ? t('ai_lost') : `${t('ai_fail')}${say(t, e) === t('failed') ? '' : ` ${say(t, e)}`}` })
    }
  }
  async function undo(w: Work) {
    edit({ back: null })
    try { await admin(w.back!.path, w.back!.body); edit({ phase: 'undone' }); void ctx.reload().catch(() => {}) } catch { edit({ error: t('ai_fail') }) }
  }

  // ------------------------------------------------------------- the conversation

  const chat = useChat({ arena, snap, pin: ctx.pin, market: here, onPin: q => { setText(q); void ctx.reload().catch(() => {}) } })
  const ask = (q: string, about?: About) => {
    const line = q.trim().replace(/\s+/g, ' ')
    if (!line) return
    show('chat'); chat.send(line, undefined, about)
    if (TOUCH[1]()) field.current?.blur()
  }
  const acts = useRef<Acts>(null!)
  acts.current = {
    ask: (q, _, about) => ask(q, about), retry: x => chat.send(x.q, x),
    wall: (s, m) => { leave(); ctx.go(s === 'spread' || s === 'ears' ? { place: 'fans' } : m ? { market: m, view: VIEW[s] ?? 'result' } : { place: 'today' }) },
  }
  useOpener(about => { ctx.ai(); ask(t('l_explain'), about) })
  useLayoutEffect(() => { if (shown === 'chat') chat.jump() }, [shown])   // eslint-disable-line

  const wish = useMemo(() => wishOf(text, tasks), [text, tasks]), free = tasks.find(x => x.id === 'free') ?? null
  const target = forced === 'ask' ? null : wish ?? (forced === 'do' ? free : null)
  const submit = () => {
    const q = text.trim()
    if (!q) return
    if (target) void start(target, target.market, target.needs ? themeOf(q) : '', q); else ask(q)
    setText(''); force(null)
  }
  const home = () => { chat.halt(); show('home'); requestAnimationFrame(() => body.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })) }
  /** Going to a page: on a small screen the assistant would cover it. */
  const leave = () => { if (over()) onClose() }

  // ------------------------------------------------------------- opening, keys

  const asked = useRef(0)
  useEffect(() => {
    if (!task || task.n === asked.current) return
    asked.current = task.n
    const card = task.id && tasks.find(x => x.id === task.id)
    if (card) void start(card, task.market && card.markets.includes(task.market) ? task.market : card.market)
  }, [task])   // eslint-disable-line
  const was = useRef(open)
  useEffect(() => {
    if (open && !was.current) requestAnimationFrame(() => (TOUCH[1]() ? root.current : field.current ?? root.current)?.focus({ preventScroll: true }))
    was.current = open
  }, [open, task?.n])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || document.querySelector('dialog[open]') || (e.target as Element).matches?.('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      if (opened.current) field.current?.focus(); else ctx.ai()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [ctx.ai])
  /** Escape first ends what is running; then the panel closes the assistant. */
  const keys = (e: Key$) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    if (shown === 'chat' && chat.halt()) e.preventDefault()
    else if (shown === 'task' && work?.phase === 'think') { setWork(null); show('home'); e.preventDefault() }
  }

  useWatch(ctx, (m, o) => tell({ title: t('ai_turned', { x: m.outcomes[o].name[lang] }), text: m.question[lang], label: t('ai_look'), act: () => { leave(); ctx.go({ market: m.id }) } }))

  const busy = work?.phase === 'send'
  return (
    <div ref={root} className={`ai-dock ask is-${shown}`} tabIndex={-1} onKeyDown={keys}>
      <header className="ai-top">
        {shown === 'home' ? <span className="ai-name"><Icon of="star" /><b className="display">{t('nav_ai')}</b></span>
          : <button type="button" className="ai-key" disabled={busy} onClick={home}><Icon of="back" /><span>{t('ai_back')}</span></button>}
        {shown === 'chat' && <button type="button" className="ai-key" onClick={() => { chat.clear(); home() }}><span>{t('ai_new')}</span></button>}
        <button type="button" className="ai-key is-x" aria-label={t('ai_close')} onClick={onClose}><Icon of="cross" /></button>
      </header>

      {shown === 'home' && (
        <div ref={body} className="ai-body">
          <h2 tabIndex={-1}>{t('ai_h')}</h2>
          {(work && work.phase !== 'ask' || chat.turns.length > 0) && (
            <div className="ai-left">
              {work && work.phase !== 'ask' && <button type="button" onClick={() => show('task')}><Icon of={work.phase === 'done' ? 'check' : work.card.icon} /><span>{work.phase === 'done' ? work.card.title[lang] : t('ai_resumeTask')}</span></button>}
              {chat.turns.length > 0 && <button type="button" onClick={() => show('chat')}><Icon of="chat" /><span>{t('ai_resume', { n: chat.turns.length })}</span></button>}
            </div>
          )}
          <Cards tasks={tasks} snap={snap} all={all} onAll={() => setAll(!all)} onPick={(c, m) => void start(c, m)} />
          <Watch arena={arena} />
          <section className="ai-ask"><h3>{t('ai_or')}</h3>{quick(snap, page?.id ?? first(tasks, snap)?.market ?? snap.markets[0]?.id ?? null, SCENE[view] ?? 'result', t).map(c => <button key={c.q} type="button" onClick={() => ask(c.q)}><span>{c.q}</span><i aria-hidden="true">→</i></button>)}</section>
        </div>
      )}
      {shown === 'task' && work && (
        <Desk key={work.n} w={work} ctx={ctx} box={body} edit={edit} onAgain={again} onStart={start} onConfirm={confirm} onUndo={undo} leave={leave}
          onAsk={q => { setWork(null); ask(q) }} onNow={() => { const d = own(work); if (d) take(work, d) }} onStop={() => { setWork(null); home() }} onHome={() => { setWork(null); home() }} />
      )}
      {shown === 'chat' && <Talk chat={chat} snap={snap} here={here} acts={acts} inside />}

      {(shown !== 'task' || work?.phase === 'done' || work?.phase === 'undone') && (
        <form className="ai-bar" onSubmit={e => { e.preventDefault(); submit() }}>
          {text.trim() && (
            <div className="ai-route" role="group" aria-label={t('ai_route')}>
              <button type="button" aria-pressed={!target} onMouseDown={e => e.preventDefault()} onClick={() => force('ask')}>{t('ai_toAsk')}</button>
              {(wish ?? free) && <button type="button" aria-pressed={!!target} onMouseDown={e => e.preventDefault()} onClick={() => force('do')}>{t('ai_toDo')}: {(wish ?? free)!.title[lang]}</button>}
            </div>
          )}
          <div className="ai-line">
            <Area ref={field} rows={1} maxLength={MAX} value={text} disabled={!online} placeholder={t(online ? 'ai_ph' : 'ai_phOff')} aria-label={t('ai_ph')} enterKeyHint="send" autoComplete="off" onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} />
            <SendKey busy={chat.busy && shown === 'chat'} text={text} onStop={() => { chat.halt(); if (!TOUCH[1]()) field.current?.focus() }} />
          </div>
        </form>
      )}
      <Toast note={note} onEnd={() => setNote(null)} />
    </div>
  )
}

// ------------------------------------------------------------- the list

function Cards({ tasks, snap, all, onAll, onPick }: { tasks: Task[]; snap: Snapshot; all: boolean; onAll: () => void; onPick: (c: Task, market: string | null) => void }) {
  const { t, lang } = useI18n(), now = first(tasks, snap), rest = tasks.filter(x => x.id !== now?.card.id), own = rest.filter(x => x.own), few = own.length ? own.slice(0, 4) : rest.slice(0, 4)
  const m = now && snap.markets.find(x => x.id === now.market), n = m?.pulse?.n ?? 0
  return (
    <section className="ai-cards" aria-label={t('ai_tasks')}>
      {now && (
        <button type="button" className="is-now" onClick={() => onPick(now.card, now.market)}>
          <Icon of={now.card.icon} /><b>{now.card.title[lang]}</b>
          <small>{m && now.card.id === 'close' ? t('ai_lead', { x: m.outcomes[top(m)].name[lang], n: count(lang, n, String(n), t('ai_vote1'), t('ai_votes')) }) : now.card.about[lang]}</small>
        </button>
      )}
      <div className="ai-grid">
        {(all ? rest : few).map(x => <button key={x.id} type="button" onClick={() => onPick(x, x.market)}><Icon of={x.icon} /><b>{x.title[lang]}</b><small>{x.about[lang]}</small></button>)}
      </div>
      {rest.length > few.length && <button type="button" className="ai-more" aria-expanded={all} onClick={onAll}>{t(all ? 'ai_less' : 'ai_all')}</button>}
    </section>
  )
}

// ------------------------------------------------------------- one task

/** Why a field cannot be sent like this, or null. */
function wrong(f: Field, values: Values, d: Draft): [Key, Record<string, string | number>?] | null {
  const v = values[f.key] ?? f.value, s = String(v).trim()
  if (f.type === 'number') { const n = Number(s.replace(',', '.') || NaN), a = f.min ?? 0, b = f.max; return !Number.isFinite(n) ? ['ai_num'] : n < a || b !== undefined && n > b ? ['ai_range', { a, b: b ?? '' }] : null }
  if (f.need && !s) return ['ai_need']
  // Two options with one name, or one act twice, are no choice.
  const mates = f.type === 'choice' ? d.fields.filter(x => x.type === 'choice' && x.group && x.group === f.group) : /^outcomes\.\d\.name\./.test(f.key) ? d.fields.filter(x => x.lang === f.lang && /^outcomes\.\d\.name\./.test(x.key)) : []
  const twin = s && mates.slice(0, mates.indexOf(f)).some(x => String(values[x.key] ?? x.value).trim().toLowerCase() === s.toLowerCase())
  return twin ? ['ai_twice'] : null
}

interface DeskProps {
  w: Work; ctx: Ctx; box: React.RefObject<HTMLDivElement | null>; edit: (p: Partial<Work>) => void; onAgain: (w: Work) => void; onStart: (c: Task, market: string | null, words: string, typed: string | null) => void
  onConfirm: (w: Work) => void; onUndo: (w: Work) => void; onAsk: (q: string) => void; onNow: () => void; onStop: () => void; onHome: () => void; leave: () => void
}
function Desk({ w, ctx, box, edit, onAgain, onStart, onConfirm, onUndo, onAsk, onNow, onStop, onHome, leave }: DeskProps) {
  const { t, lang } = useI18n(), { snap, online } = ctx, d = w.draft, title = useRef<HTMLHeadingElement>(null)
  const [words, setWords] = useState(w.words), [slow, setSlow] = useState(false), [copied, setCopied] = useState(false)
  useEffect(() => { title.current?.focus({ preventScroll: true }); box.current?.scrollTo(0, 0) }, [w.phase === 'done'])   // eslint-disable-line
  useEffect(() => { if (w.phase !== 'think') return; const id = setTimeout(setSlow, 2500, true); return () => clearTimeout(id) }, [w.phase])
  useEffect(() => { if (!copied) return; const id = setTimeout(setCopied, 1600, false); return () => clearTimeout(id) }, [copied])
  const call = d?.call, on = d?.fields ?? [], set = (k: string, v: string) => {
    const values = { ...w.values, [k]: v }, i = /^outcomes\.(\d)\.media\.from$/.exec(k)?.[1], sec = Number(v.replace(',', '.'))
    // "From 0:42" is called after its second, as long as nobody gave it another name.
    if (i && sec >= 0) for (const f of on) if (f.key.startsWith(`outcomes.${i}.name.`) && /^(?:From|De la) \d+:\d\d$/.test(String(values[f.key] ?? f.value))) values[f.key] = String(f.value).replace(/\d+:\d\d/, clock(sec))
    edit({ values })
  }
  const twin = (f: Field) => on.find(x => x !== f && x.lang && f.lang && x.lang !== f.lang && x.key.slice(0, -3) === f.key.slice(0, -3))
  const mine = on.filter(f => !f.lang || f.lang === lang), other = on.filter(f => f.lang && f.lang !== lang), stale = other.some(f => { const a = twin(f); return a && w.values[a.key] !== undefined && w.values[f.key] === undefined && f.value !== '' })
  const groups = [...new Set(mine.flatMap(f => f.group ?? []))], plain = mine.filter(f => !f.group), last = plain.filter(f => f.key.startsWith('criterion.')), m = snap.markets.find(x => x.id === (d?.market ?? w.market))
  // An announcement names the winner. With another winner chosen it would say something untrue.
  const told = w.doc && !(call?.path === 'resolve' && w.values.winner !== undefined && w.values.winner !== call.body.winner) ? w.doc : null, made = w.before && snap.markets.find(x => !w.before!.includes(x.id))
  const copy = () => void navigator.clipboard?.writeText(copyOf(d!, told!)).then(() => setCopied(true), () => {})
  const share = () => void navigator.share({ title: told!.title, text: copyOf(d!, told!) }).catch(() => {})
  const texts = told && <div className="ai-acts"><button type="button" className="ai-go" onClick={copy}>{t(copied ? 'ai_copied' : 'ai_copy')}</button>{'share' in navigator && <button type="button" className="ai-no" onClick={share}>{t('ai_share')}</button>}<span className="sr" role="status">{copied && t('ai_copied')}</span></div>
  const input = (f: Field) => <Input key={f.key} f={f} value={w.values[f.key] ?? f.value} bad={w.tried || w.values[f.key] !== undefined ? wrong(f, w.values, d!) : null} onSet={v => set(f.key, v)} />

  // ---- finished
  if (w.phase === 'done' || w.phase === 'undone') {
    const did = (call?.path ?? 'market') as 'market' | 'resolve' | 'daily' | 'rewards', chosen = String(w.values[did === 'resolve' ? 'winner' : 'market'] ?? (did === 'resolve' ? call?.body.winner : call?.body.market) ?? '')
    const target = did === 'market' ? made : did === 'resolve' ? m : snap.markets.find(x => x.id === chosen), daily = did === 'market' && made && tasksFor(snap).find(x => x.id === 'daily' && x.markets.includes(made.id))
    return (
      <div ref={box} className="ai-body">
        <div className="ai-done" role="status">
          <Icon of={w.phase === 'done' ? 'check' : 'back'} />
          <h2 ref={title} tabIndex={-1}>{t(w.phase === 'done' ? 'ai_done' : 'ai_undone')}</h2>
          {w.phase === 'done' && <p>{t(`ai_did_${did}`, { x: m?.outcomes.find(o => o.id === chosen)?.name[lang] ?? '' })}</p>}
        </div>
        {w.phase === 'done' && (
          <div className="ai-after">
            <button type="button" className="ai-go" onClick={() => { leave(); ctx.go(did === 'rewards' ? { place: 'room' } : target ? { market: target.id } : { place: 'tests' }) }}>{t(`ai_open_${did}`)}<i aria-hidden="true">→</i></button>
            {daily && <button type="button" className="ai-no" onClick={() => onStart(daily, made.id, '', null)}>{t('ai_next')}</button>}
            {w.back && <Undo onUndo={() => onUndo(w)} onLate={() => edit({ back: null })} />}
            {w.error && <p className="ai-bad" role="alert">{w.error}</p>}
          </div>
        )}
        {told && w.phase === 'done' && <section className="ai-tell"><h3>{t('ai_tell')}</h3><Page doc={told} votes={d!.votes} onEdit={doc => edit({ doc })} />{texts}</section>}
      </div>
    )
  }

  // ---- what is it about?
  if (w.phase === 'ask') return (
    <form className="ai-work" onSubmit={e => { e.preventDefault(); if (words.trim()) onStart(w.card, w.market, themeOf(words), null) }}>
      <div ref={box} className="ai-body">
        <h2 ref={title} tabIndex={-1}>{w.card.title[lang]}</h2>
        <p className="ai-why">{w.card.about[lang]}</p>
        <label className="ai-field"><span>{t('ai_word')}</span><Area autoFocus={!TOUCH[1]()} rows={2} maxLength={200} value={words} placeholder={t('ai_wordPh')} onChange={e => setWords(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} /></label>
        <section className="ai-ask"><h3>{t('ai_idea')}</h3>{t((['global', 'beachplease', 'nibiru', 'vidra', 'wbt'].includes(ctx.arena) ? `ai_ideas_${ctx.arena}` : 'ai_ideas_') as Key).split('|').map(x => <button key={x} type="button" onClick={() => onStart(w.card, w.market, x, null)}><span>{x}</span><i aria-hidden="true">→</i></button>)}</section>
      </div>
      <footer className="ai-foot"><div className="ai-acts"><button type="submit" className="ai-go" disabled={!words.trim()}>{t('ai_go')}<i aria-hidden="true">→</i></button><button type="button" className="ai-no" onClick={onHome}>{t('ai_cancel')}</button></div></footer>
    </form>
  )

  // ---- preparing
  if (w.phase === 'think') return (
    <div ref={box} className="ai-body is-think" aria-busy="true">
      <h2 ref={title} tabIndex={-1}>{w.card.title[lang]}</h2>
      <p className="ai-think" role="status"><span className="m-wait" aria-hidden="true"><i /><i /><i /></span>{t('ai_think')}</p>
      {w.words && <p className="ai-why">{lang === 'ro' ? '„' : '“'}{w.words}”</p>}
      {!w.words && w.hint && <p className="ai-why">{w.hint}</p>}
      <div className="ai-after">
        {slow && w.card.id !== 'free' && w.card.id !== 'reward' && <button type="button" className="ai-no" onClick={onNow}>{t('ai_now')}</button>}
        {w.typed && <button type="button" className="ai-no" onClick={() => onAsk(w.typed!)}>{t('ai_instead')}</button>}
        <button type="button" className="ai-no" onClick={onStop}>{t('ai_cancel')}</button>
      </div>
    </div>
  )

  // ---- the draft
  const choose = w.card.markets.length > 1 && !on.some(f => f.key === 'market'), busy = w.phase === 'send', acts = call?.body.acts as Market['acts'], outs = (call?.body.outcomes ?? []) as { media?: Media; acts?: number[] }[]
  return (
    <div className="ai-work">
      <div ref={box} className="ai-body m-rise" data-in="">
        <h2 ref={title} tabIndex={-1}>{w.card.title[lang]}</h2>
        {choose && (
          <label className="ai-field is-base"><span>{t('ai_base')}</span>
            <select value={d?.market ?? w.market ?? ''} disabled={busy} onChange={e => onStart(w.card, e.target.value, w.words, w.typed)}>{w.card.markets.map(id => <option key={id} value={id}>{snap.markets.find(x => x.id === id)?.question[lang]}</option>)}</select>
          </label>
        )}
        {d?.why && <p className="ai-why">{d.ai && <span className="tag ai">AI</span>}{d.why}</p>}
        {d?.wait && <div className="ai-wait"><p>{d.wait}</p>{d.text && <button type="button" className="ai-no" onClick={() => { leave(); ctx.go({ place: 'room' }) }}>{t('ai_invite')}</button>}</div>}
        {plain.filter(f => !last.includes(f)).map(input)}
        {groups.map(g => {
          const i = 'ABC'.indexOf(g), o = outs[i], src = o?.media && pictureOf({ media: o.media }), at = o?.media?.src === 'yt' ? Math.floor((Number(String(w.values[`outcomes.${i}.media.from`] ?? '').replace(',', '.')) || (o.media.from ?? 0) / 1000)) : null
          return (
            <fieldset key={g} className={`ai-opt ${src ? 'has-pic' : ''}`} disabled={busy}>
              <legend className="sr">{g}</legend>
              {src ? <Pic src={src} l={g} letter ratio="1 / 1" /> : <Let l={g} size={32} />}
              <div>
                {mine.filter(f => f.group === g).map(input)}
                {o?.acts && acts && !mine.some(f => f.group === g && f.type === 'choice') && <p className="ai-names">{o.acts.map(a => acts[a].name[lang]).join(', ')}</p>}
                {at !== null && <a href={`https://youtu.be/${o.media!.id}?t=${at}`} target="_blank" rel="noreferrer">{t('ai_watchClip', { t: clock(at) })}</a>}
              </div>
            </fieldset>
          )
        })}
        {last.map(input)}
        {other.length > 0 && (
          <details className="ai-other">
            <summary>{t(lang === 'ro' ? 'ai_other_en' : 'ai_other_ro')}{stale && <em>{t('ai_otherCheck')}</em>}</summary>
            <p>{t('ai_otherNote')}</p>
            {other.map(f => <Input key={f.key} f={f} mark={f.group} value={w.values[f.key] ?? f.value} bad={null} onSet={v => set(f.key, v)} />)}
          </details>
        )}
        {told && <Page doc={told} votes={call ? null : d!.votes} onEdit={doc => edit({ doc })} />}
        {d && (d.kind !== 'act' || d.votes) && <p className="ai-from">{d.kind !== 'act' && (d.ai ? t('ai_byAi') : w.card.id === 'free' ? null : t('ai_byRules'))}{d.votes && !(told && !call) && <span>{d.votes}</span>}</p>}
      </div>
      <footer className="ai-foot">
        {w.error && <p className="ai-bad" role="alert">{w.error}</p>}
        {!d ? <div className="ai-acts"><button type="button" className="ai-go" onClick={() => onAgain(w)}>{t('ai_retry')}</button><button type="button" className="ai-no" onClick={onHome}>{t('ai_cancel')}</button></div>
          : call ? (
            <>
              {!w.error && <p className="ai-then">{t(online ? `ai_then_${call.path}` : 'ai_off')}</p>}
              <div className="ai-acts">
                {call.path === 'resolve' ? <Hold busy={busy} off={!online} onDone={() => onConfirm(w)} /> : <button type="button" className="ai-go" aria-busy={busy || undefined} disabled={busy || !online} onClick={() => onConfirm(w)}>{t(busy ? 'ai_sending' : w.error ? 'ai_retry' : 'ai_confirm')}<i aria-hidden="true">→</i></button>}
                <button type="button" className="ai-no" disabled={busy} onClick={onHome}>{t('ai_cancel')}</button>
              </div>
            </>
          ) : told ? texts : <div className="ai-acts"><button type="button" className="ai-no" onClick={onHome}>{t('ai_cancel')}</button></div>}
      </footer>
    </div>
  )
}

/** What cannot be taken back wants a moment: the bar fills while it is pressed. With a screen reader one press is enough. */
function Hold({ busy, off, onDone }: { busy: boolean; off: boolean; onDone: () => void }) {
  const { t } = useI18n(), [on, setOn] = useState(false), [short, setShort] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false)
  const down = () => { if (busy || off || held.current) return; held.current = true; setOn(true); timer.current = setTimeout(() => { setOn(false); setShort(false); onDone() }, 600) }
  const up = () => { if (!held.current) return; clearTimeout(timer.current); if (on) setShort(true); setOn(false); setTimeout(() => { held.current = false }) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const press = (e: Key$) => e.key === ' ' || e.key === 'Enter'
  return (
    <button type="button" className={`ai-go ai-hold ${on ? 'on' : ''}`} disabled={busy || off} aria-busy={busy || undefined} onPointerDown={e => { if (!e.button) down() }} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (press(e)) { e.preventDefault(); down() } }} onKeyUp={e => { if (press(e)) up() }} onBlur={up} onClick={() => { if (!held.current) onDone() }}>
      <i aria-hidden="true" /><span>{t(busy ? 'ai_sending' : short ? 'ai_holdMore' : 'ai_hold')}</span>
    </button>
  )
}

/** Eight seconds to change one's mind. */
function Undo({ onUndo, onLate }: { onUndo: () => void; onLate: () => void }) {
  const late = useRef(onLate); late.current = onLate
  useEffect(() => { const id = setTimeout(() => late.current(), 8000); return () => clearTimeout(id) }, [])
  return <button type="button" className="ai-no ai-undo" onClick={onUndo}><span>{useI18n().t('ai_undo')}</span><i aria-hidden="true" /></button>
}

function Input({ f, value, bad, mark, onSet }: { f: Field; value: string | number; bad: ReturnType<typeof wrong>; mark?: Letter; onSet: (v: string) => void }) {
  const { t } = useI18n(), id = `ai-${f.key}`, s = String(value), near = f.type === 'line' && f.max && s.length > f.max - 12
  const all = { id, 'aria-invalid': !!bad || undefined, 'aria-describedby': bad ? `${id}-no` : undefined, lang: f.lang }
  return (
    <div className={`ai-field ${bad ? 'is-bad' : ''} is-${f.type}`}>
      <label htmlFor={id} className={f.group && !mark && f.type === 'line' ? 'sr' : undefined}>{mark && <Let l={mark} size={16} />}<span>{f.label}</span>{near && <small>{s.length}/{f.max}</small>}</label>
      {f.type === 'choice' ? <select {...all} value={s} onChange={e => onSet(e.target.value)}>{f.options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : f.type === 'number' ? <input {...all} inputMode="decimal" autoComplete="off" value={s} onChange={e => onSet(e.target.value)} />
          : <Area {...all} rows={1} maxLength={f.max} placeholder={f.group ? f.label : undefined} autoComplete="off" value={s} onChange={e => onSet(e.target.value.replace(/\n/g, ' '))} />}
      {bad && <p id={`${id}-no`} className="ai-bad">{t(bad[0], bad[1])}</p>}
    </div>
  )
}

/** A field as high as its text. */
function Area({ ref, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: React.Ref<HTMLTextAreaElement> }) {
  const own = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = own.current!, fit = () => { el.style.height = '0'; el.style.height = `${el.scrollHeight}px` }
    let wide = 0
    const size = new ResizeObserver(([e]) => { if (e.contentRect.width !== wide) { wide = e.contentRect.width; fit() } })
    fit(); size.observe(el)
    return () => size.disconnect()
  }, [rest.value])
  return <textarea {...rest} ref={el => { own.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el }} />
}

/** A text as a page: read it, change it in place, take it along. The table stays as the room counted it. */
function Page({ doc, votes, onEdit }: { doc: Doc; votes: string | null; onEdit: (d: Doc) => void }) {
  const { t } = useI18n(), [body, setBody] = useState(() => doc.body.join('\n\n'))
  return (
    <div className="ai-page">
      <Area className="display" rows={1} aria-label={t('ai_docTitle')} value={doc.title} onChange={e => onEdit({ ...doc, title: e.target.value.replace(/\n/g, ' ') })} />
      <Area rows={3} aria-label={t('ai_doc')} value={body} onChange={e => { setBody(e.target.value); onEdit({ ...doc, body: e.target.value.split(/\n{2,}/).map(x => x.trim()).filter(Boolean) }) }} />
      {doc.table && <ol className="ai-rows">{doc.table.rows.map((r, i) => <li key={i}><b>{r[0].length < 3 && <i>{r[0]}</i>}{r[0].length < 3 ? r[1] : r[0]}</b><dl>{r.map((c, k) => k > (r[0].length < 3 ? 1 : 0) && <div key={k}><dt>{doc.table!.head[k]}</dt><dd>{c}</dd></div>)}</dl></li>)}</ol>}
      {votes && <p className="ai-votes">{votes}</p>}
    </div>
  )
}

// ------------------------------------------------------------- the leader

const key = (arena: string) => `ai:watch:${arena}`
const watchers = new Set<() => void>()
function Watch({ arena }: { arena: string }) {
  const { t } = useI18n(), [on, set] = useState(() => store.get(key(arena)) === '1')
  return (
    <button type="button" className="ai-watch" role="switch" aria-checked={on} onClick={() => { store.set(key(arena), on ? '' : '1'); set(!on); watchers.forEach(f => f()) }}>
      <span><b>{t('ai_watch')}</b><small>{t('ai_watchNote')}</small></span><i aria-hidden="true" />
    </button>
  )
}
/** Says when another option takes the lead among the fans who count. Level is no change; the same question speaks at most every twenty seconds. */
function useWatch({ arena, snap }: Ctx, say: (m: Market, o: number) => void) {
  const led = useRef<Map<string, { o: number; at: number }> | null>(null), round = useRef(snap.round)
  useEffect(() => { const again = () => { led.current = null }; watchers.add(again); return () => { watchers.delete(again) } }, [])
  useEffect(() => {
    if (round.current !== snap.round) { round.current = snap.round; led.current = null }
    const was = led.current, on = store.get(key(arena)) === '1', now = new Map<string, { o: number; at: number }>()
    for (const m of snap.markets) {
      if (m.status !== 'open' || !m.pulse?.trusted) continue
      const o = top(m), p = m.pulse.headsT, old = was?.get(m.id)
      if (!old || old.o === o || p[o] <= p[old.o]) { now.set(m.id, old ?? { o, at: 0 }); continue }
      const due = on && Date.now() - old.at > 20_000
      now.set(m.id, { o, at: due ? Date.now() : old.at })
      if (due) say(m, o)
    }
    led.current = now
  }, [snap])   // eslint-disable-line
}

/** One note at a time, over the page. It waits while a hand is on it. */
function Toast({ note, onEnd }: { note: Note | null; onEnd: () => void }) {
  const { t } = useI18n(), [held, hold] = useState(false), end = useRef(onEnd); end.current = onEnd
  useEffect(() => { if (!note || held) return; const id = setTimeout(() => end.current(), 9000); return () => clearTimeout(id) }, [note, held])
  return createPortal(
    <div className="ai-toasts" role="status">
      {note && (
        <div key={note.n} className="ai-toast" onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}>
          <Icon of="star" /><p><b>{note.title}</b>{note.text && <span>{note.text}</span>}</p>
          <button type="button" className="ai-go" onClick={() => { note.act(); onEnd() }}>{note.label}</button>
          <button type="button" className="ai-key is-x" aria-label={t('ai_hide')} onClick={onEnd}><Icon of="cross" /></button>
        </div>
      )}
    </div>, document.body)
}
