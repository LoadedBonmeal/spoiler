import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { backing, count, markOf, NAME, pct, SURE, type Lang, type Market, type Me, type MyCall, type MyTake, type Outcome, type Snapshot } from '../shared/game.ts'
import { AGES, LEVELS, moment, PAY, pictureOf, TYPES, type Seg, type Take } from '../shared/pulse.ts'
import { CHANGE, WHY } from '../shared/tags.ts'
import { useI18n, type I18n, type Key } from './i18n.ts'
import { Decrypt, setScene, Slab, still, Win } from './kit.tsx'
import { picture } from './living.ts'
import { fly, print, travel, useIn } from './motion.ts'
import { buzz, go, Pager, Sheet, slide } from './native.tsx'
import { api, store, useCode, useFan, useLive, uuid, type Code } from './net.ts'
import { Block, Heat, LangToggle, lastRound, LiveQr, Num, partsOf, Pct, Photos, Piece, Slip, slipNo, useRoll, useSpec, type Pic } from './parts.tsx'
import { partner } from './partners.ts'
import { loadOf, Player, warm } from './player.tsx'
import './room.css'
import './fan.css'
import { useLight } from './sky.tsx'
import { Tree } from './stats.tsx'
import { Cells } from './views.tsx'

/** Sealed board: the crowd stays hidden until this fan has made a call on the question. */
const isSealed = (m: Market, me: Me | null) => m.status === 'open' && !me?.calls.some(c => c.market === m.id)
/** Early tests are for fans from the second level up, or for who bought the way in. */
const isLocked = (m: Market, me: Me | null) => !!m.early && !me?.early && m.status === 'open' && isSealed(m, me)
/** The room never sends the material of an early test. A fan who may open it has it with their own data. */
const filled = (m: Market, me: Me | null): Market => (m.early && me?.early ? { ...m, outcomes: m.outcomes.map(o => ({ ...o, media: me.unlocked[o.id] ?? o.media })) } : m)
/** Tests to do next: the one a friend sent me to, then in the order of the room. A new fan starts with the first one; from the second on, today's challenge comes first. */
const todo = (markets: Market[], me: Me) => {
  const first = (m: Market) => 4 * +(m.id === me.host?.call?.market) + +(!!me.calls.length && m.id === me.daily.market)
  return markets.filter(m => m.status === 'open' && isSealed(m, me) && !isLocked(m, me)).sort((a, b) => first(b) - first(a))
}
const lastCall = (m: Market, me: Me | null) => me?.calls.filter(c => c.market === m.id).at(-1)
const nameOf = (m: Market, id: string | null | undefined, lang: Lang) => m.outcomes.find(o => o.id === id)?.name[lang] ?? ''
/** The option most fans chose, or the one that won. */
const ahead = (m: Market) => m.outcomes.find(o => o.id === m.winner) ?? m.outcomes.reduce((a, o) => (o.backers > a.backers ? o : a))
/** „Te-ai” never breaks after its hyphen: a word joiner stands on both sides. */
const tie = (s: string) => s.replace(/(?<=\p{L})-(?=\p{L})/gu, '\u2060-\u2060')
/** What a test has paid in all. */
const paidOf = (t?: MyTake) => Object.values(t?.paid ?? {}).reduce((a, b) => a + b, 0)
type Act = (action: string, body: object) => Promise<Me>

type Tab = 'tests' | 'mine' | 'crowd'
const TABS: [Tab, Key][] = [['tests', 'f_tests'], ['mine', 'f_mine'], ['crowd', 'f_lume']]
/** The large picture of the sheet: the one that was picked travels to it. */
/** A long question is set smaller on a phone: three lines, and the list below it still shows. */
const long = (m: Market, lang: Lang) => (m.question[lang].length > 36 ? 'is-long' : undefined)
const onTop = () => document.querySelector<HTMLElement>('.f-step .f-pic')

/** One step in the history for everything that lies on top of the page, a test or a ticket. So the phone's back gesture closes what is on top, and only then the room. */
function useSteps(deep: number, close: () => void) {
  const shut = useRef(close), at = useRef(0)
  shut.current = close
  useEffect(() => {
    while (at.current < deep) history.pushState({ ...history.state, sheet: ++at.current }, '')
    const more = at.current - deep
    if (more > 0) { at.current = deep; history.go(-more) }
  }, [deep])
  useEffect(() => {
    const back = () => { const n: number = history.state?.sheet ?? 0, closes = n < at.current; at.current = n; if (closes) shut.current() }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])
}

export function Fan({ arena }: { arena: string }) {
  const { t, lang } = useI18n()
  const [tab, setTab] = useState<Tab>('tests')
  const [deep, setDeep] = useState(false)      // the full feed starts when the crowd is opened, and stays
  const { snap, online, missing } = useLive(arena, deep ? 'stage' : 'fan')
  const { me, state, refresh, start, act } = useFan(arena)
  const [focus, setFocus] = useState<string | null>(null)      // the test on the card. Null: whatever comes next
  const [pick, setPick] = useState<{ m: string; o?: string; n: number } | null>(null), [up, setUp] = useState(false)      // the test in the sheet, with the option that was tapped. It stays there until the sheet is down
  const [receipt, setReceipt] = useState<{ id: string; was?: number } | null>(null)      // was: what this test had paid before, if it has just been answered

  // A closed question, a new round or a friend's first call changes my Pulse: fetch again.
  // Checked on every push and reconnect, so a missed answer is retried. Spread out, because
  // the whole hall learns about a closed question in the same instant.
  const latest = useRef(me)
  latest.current = me
  useEffect(() => {
    const now = latest.current
    if (!snap || !now || !online) return
    const closed = snap.markets.filter(m => m.status === 'resolved').length
    if (now.round === snap.round && now.closed === closed && !snap.paid?.includes(now.code)) return
    const later = setTimeout(() => void refresh(), Math.random() * 800)
    return () => clearTimeout(later)
  }, [snap, online, refresh])
  useEffect(() => { if (tab === 'mine') void refresh() }, [tab, refresh])
  // Closed before this page opened: these go last. One that closes now keeps its place, so nothing moves under a thumb.
  const past = useMemo(() => new Set(snap?.markets.filter(m => m.status === 'resolved').map(m => m.id)), [snap?.round])   // eslint-disable-line
  const markets = (snap?.markets ?? []).map(m => filled(m, me)), queue = me ? todo(markets, me) : []
  // One test at a time. It stays on the card until the fan moves on, even when it is called or closes meanwhile.
  const called = markets.filter(m => m.status === 'open' && !isSealed(m, me))
  // A new fan reads the first question while the door still checks them. Who comes back waits the moment until their own card is known.
  const isNew = useRef(!store.get(`fan:${arena}`)).current
  const card = markets.find(m => m.id === focus) ?? (me ? queue[0] ?? called.at(-1) ?? markets[0] : isNew ? markets.find(m => m.status === 'open' && !m.early) : undefined), held = (me && card?.id) ?? null
  useEffect(() => { setFocus(held) }, [held])
  const all = markets.flatMap(m => m.outcomes.map(o => ({ m, o })))
  const picked = markets.find(m => m.id === pick?.m), mine = me?.calls.find(c => c.outcome === receipt?.id), shown = mine && all.find(x => x.o.id === receipt?.id)
  // The light behind the page is the question on the ticket or the card, or the last one this fan has called. Before that it has no colour.
  const lit = shown?.m ?? (card?.status === 'open' && !isSealed(card, me) ? card : called.at(-1))
  useLight(lit, !!lit, 0.85)
  useLayoutEffect(() => { setScene(shown ? 'spoiled' : 'sealed'); return () => setScene('sealed') }, [!shown])   // eslint-disable-line

  // Every tab is where it was left, like the pages of an app.
  const top = useRef<HTMLElement>(null), left = useRef<Partial<Record<Tab, number>>>({}), seen = useRef(new Set<Tab>(['tests'])), taps = useRef(0)
  const turn = (id: string | null) => { if (id && !shown) left.current[tab] = scrollY; setReceipt(id ? { id } : null); requestAnimationFrame(() => scrollTo(0, id ? 0 : left.current[tab] ?? 0)) }
  useSteps(+up + +!!shown, () => (up ? setUp(false) : turn(null)))
  if (missing || state === 'missing' || state === 'full') return <Notice title={t(state === 'full' ? 'errFull' : 'unknown')} button={t('allRooms')} onClick={() => go('/', 'back')} />
  if (state === 'reset') {
    return <Notice title={t('newRound')} sub={t('f_round')} button={t('startAgain')} onClick={() => { setReceipt(null); setPick(null); setUp(false); setFocus(null); setTab('tests'); void start() }} />
  }
  if (state === 'bot') return <Notice title={t('bot')} sub={t('botSub')} button={t('retry')} onClick={start} />
  if (state === 'CODE_OLD' || state === 'CODE_USED' || state === 'NEED_CODE') return <Gate why={state} />
  if (state === 'error') return <Notice title={t('failed')} button={t('retry')} onClick={start} />

  const look = partner(arena)
  const move = (dir: 'push' | 'back', id: string | null) => slide(dir, () => flushSync(() => turn(id)))
  const show = (x: Tab) => {
    if (tab === x && !shown) return scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })
    if (!shown) left.current[tab] = scrollY
    if (x === 'crowd') setDeep(true)
    seen.current.add(x)
    slide('tab', () => { flushSync(() => { setReceipt(null); setTab(x) }); scrollTo(0, left.current[x] ?? 0) })
  }
  /** Puts a test on the card. The picture of its line becomes the card's first one. */
  const open = (m: Market, from?: HTMLElement | null) => {
    travel(from, () => { setTab('tests'); setReceipt(null); setFocus(m.id); scrollTo(0, 0) }, () => top.current?.querySelector<HTMLElement>('.tile-pic'))
    top.current?.focus({ preventScroll: true })
  }
  // Opens inside the tap itself, or an iPhone stays silent.
  const play = (m: Market, o?: string) => { setFocus(m.id); setPick({ m: m.id, o, n: ++taps.current }); setUp(true) }
  // A question with nothing to play is answered on its card. The ticket waits below the next test.
  const next = (m: Market) => (m.kind === 'plain' ? print(() => open(m)) : play(m))
  const page = (x: Tab, what: ReactNode) => <div key={x} className="f-page" hidden={!!shown || tab !== x}>{what}</div>

  return (
    <div className={`fan ${shown ? 'on-slip' : `on-${tab}`} ${up ? 'is-under' : ''}`}>
      <header className="f-bar" data-scene="sealed" data-stay>
        {shown ? <button type="button" className="f-home" aria-label={t('back')} onClick={() => move('back', null)}>←</button>
          : look || history.length > 1 ? <button type="button" className="f-home" aria-label={t('allRooms')} onClick={() => go('/', 'back')}>←</button> : <span />}
        {look ? <img className="f-logo" src={look.logo} alt={look.name} /> : <span className="f-logo display">{NAME}</span>}
        <span className="f-end"><LangToggle />{me && <Wallet me={me} onClick={() => show('mine')} />}</span>
      </header>
      {!online && <p className="f-offline" role="status">{t('reconnecting')}</p>}
      {!shown && <nav className="f-tabs" data-scene="sealed" data-stay>{TABS.map(([x, k]) => <button key={x} type="button" aria-current={tab === x ? 'page' : undefined} onClick={() => show(x)}>{t(k)}</button>)}</nav>}

      {page('tests', (
        <main className="f-two">
          {card ? <Card ref={top} m={card} me={me} room={arena} next={queue.find(m => m !== card)} act={act} onPlay={o => play(card, o)} onSlip={id => move('push', id)} onNext={next} onCrowd={() => show('crowd')} /> : <p className="empty">{t('loading')}</p>}
          {me && <More markets={markets.filter(m => m !== card)} me={me} room={arena} past={past} act={act} onOpen={open} all={markets} />}
        </main>
      ))}
      {seen.current.has('mine') && page('mine', <Mine me={me} arena={arena} act={act} refresh={refresh} all={all} onOpen={id => move('push', id)} onStart={next} />)}
      {seen.current.has('crowd') && snap && page('crowd', <Crowd snap={snap} markets={markets} me={me} room={arena} onAnswer={m => (m.kind === 'plain' ? open(m) : play(m))} />)}
      {shown && me && (
        <Receipt key={shown.o.id} me={me} call={mine} m={shown.m} o={shown.o} was={receipt!.was} arena={arena} act={act} online={online} next={queue[0]} onNext={next} onCrowd={() => show('crowd')} />
      )}

      <div className="f-over" data-scene="sealed">
        {picked && me && (
          <Sheet open={up} own={false} label={picked.question[lang]} onClose={() => setUp(false)}>
            <Test key={pick!.n} m={picked} first={pick!.o} me={me} room={arena} online={online} act={act} onClose={() => setUp(false)}
              onDone={(id, was) => print(() => { setPick(null); setUp(false); setFocus(null); setReceipt({ id, was }); scrollTo(0, 0) })} />
          </Sheet>
        )}
      </div>
    </div>
  )
}

/** The tests that are not on the card: first what is left to do, then what is done. */
function More({ markets, me, room, past, act, onOpen, all }: { markets: Market[]; me: Me; room: string; past: Set<string>; act: Act; onOpen: (m: Market, from: HTMLElement | null) => void; all: Market[] }) {
  const { t } = useI18n(), first = todo(markets, me), list = useIn<HTMLDivElement>()
  const place = (m: Market) => (first.includes(m) ? first.indexOf(m) : isLocked(m, me) ? 100 : past.has(m.id) ? 300 : 200)
  return (
    <aside className="f-more">
      {markets.length > 0 && <><h2>{t('fan_more')}</h2><div ref={list} className="f-lines m-rise">{[...markets].sort((a, b) => place(a) - place(b)).map(m => <Line key={m.id} m={m} me={me} room={room} onOpen={onOpen} />)}</div></>}
      {!me.seg && (me.calls.length > 0 || Object.keys(me.takes).length > 0) && <Segment act={act} />}
      <Photos markets={all} />
    </aside>
  )
}

function Notice(p: { title: string; sub?: string; button?: string; onClick?: () => void }) {
  return (
    <main className="notice">
      <Win title={p.title} tone="paper">
        {p.sub && <p>{p.sub}</p>}
        {p.button && <Slab kind="go" onClick={p.onClick}>{p.button}</Slab>}
      </Win>
    </main>
  )
}

const SIGN = { CODE_OLD: ['codeOld', 'codeOldSub'], CODE_USED: ['codeUsed', 'codeUsedSub'], NEED_CODE: ['needCode', 'needCodeSub'] } as const

/** The door: no code, or one that no longer works. Says nothing about the room behind it. */
function Gate({ why }: { why: keyof typeof SIGN }) {
  const { t } = useI18n()
  const [title, sub] = SIGN[why]
  return (
    <main className="door">
      <LiveQr now={null} url="" title={t('sealed')} />
      <Decrypt as="h1" text={t(title)} mode="idle" />
      <p>{t(sub)}</p>
      <Slab kind="go" onClick={() => go('/', 'back')}>{t('allRooms')}</Slab>
    </main>
  )
}

/** The one number a fan has. It rolls to its new value. */
function Wallet({ me, onClick }: { me: Me; onClick: () => void }) {
  const { t, num } = useI18n()
  return <button type="button" className="f-wallet" onClick={onClick} aria-label={`${num(me.pulse.left)} ${t('f_pulse')}. ${t('f_mine')}`}><i className="pulse-mark" /><b className="display"><Num n={me.pulse.left} f={num} /></b></button>
}

/** A row of choices. The arrow keys move inside it, Tab leaves it. */
function Pills({ label, all, on, disabled, onTap }: { label: string; all: string[]; on: number[]; disabled?: boolean; onTap: (i: number, row: HTMLElement) => void }) {
  return (
    <div className="pills" role="group" aria-label={label} onKeyDown={e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], list = [...e.currentTarget.children] as HTMLElement[]
      if (!d) return
      e.preventDefault()
      list[(list.indexOf(e.target as HTMLElement) + d + list.length) % list.length].focus()
    }}>
      {all.map((x, i) => <button key={i} type="button" aria-pressed={on.includes(i)} disabled={disabled} tabIndex={i === (on[0] ?? 0) ? 0 : -1} onClick={e => onTap(i, e.currentTarget.parentElement!)}>{x}</button>)}
    </div>
  )
}

/** Two taps, once, and only if the fan wants to: how old, and how they follow. */
function Segment({ act }: { act: Act }) {
  const { t, lang } = useI18n()
  const [on, set] = useState<Seg>([null, null])
  async function send([age, type]: Seg) {
    try { await act('seg', { age, type }) } catch { /* the taps stay: the next one sends again */ }
  }
  const tap = (next: Seg) => { set(next); if (next.every(x => x !== null)) void send(next) }
  return (
    <div className="seg">
      <h2>{t('p_seg')}</h2>
      <Pills label={t('p_segAge')} all={AGES.map(x => x[lang])} on={on[0] === null ? [] : [on[0]]} onTap={i => tap([i, on[1]])} />
      <Pills label={t('p_segType')} all={TYPES.map(x => x[lang])} on={on[1] === null ? [] : [on[1]]} onTap={i => tap([on[0], i])} />
      <button type="button" className="link" onClick={() => void send([null, null])}>{t('p_skip')}</button>
    </div>
  )
}

const BAD_NAME: Record<string, Key> = { NAME_BAD: 'nameBad', NAME_TAKEN: 'nameTaken', NAME_WAIT: 'nameWait', NET: 'failed' }

/** The fan's name. A tap turns it into a field where it stands. */
function Name({ me, act }: { me: Me; act: Act }) {
  const { t } = useI18n()
  const [edit, setEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Key | null>(null)
  const btn = useRef<HTMLButtonElement>(null), back = useRef(false)
  const shut = (focus: boolean) => { back.current = focus; setEdit(false); setError(null) }
  useEffect(() => { if (!edit && back.current) { back.current = false; btn.current?.focus() } }, [edit])
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name')).trim()
    if (busy) return
    if (name.toUpperCase() === me.handle) return shut(true)
    setBusy(true); setError(null)
    try { await act('rename', { name }); shut(true) }
    catch (e) { setError(BAD_NAME[(e as Error).message] ?? 'failed') } finally { setBusy(false) }
  }
  if (!edit) {
    return (
      <button ref={btn} type="button" className="name" aria-label={`${me.handle}. ${t('rename')}`} onClick={() => setEdit(true)}>
        <Decrypt text={me.handle} />
        <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M5 0h2v1h1v2H7v1H6v1H5v1H4v1H3v1H0V5h1V4h1V3h1V2h1V1h1zM1 6v1h1V6z" /></svg>
      </button>
    )
  }
  return (
    <form className="name-edit" onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') shut(true) }}>
      <span>
        <input name="name" aria-label={t('rename')} aria-describedby="name-hint" aria-invalid={!!error} defaultValue={me.handle} autoFocus maxLength={16} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          onFocus={e => e.target.select()} onBlur={e => { if (!busy && e.target.value.trim().toUpperCase() === me.handle) shut(false) }} />
        <button type="submit" aria-label={t('save')} aria-busy={busy}><Tick /></button>
      </span>
      <small id="name-hint" role={error ? 'alert' : undefined}>{t(error ?? 'nameHint')}</small>
    </form>
  )
}

const Tick = () => <svg className="tick" viewBox="0 0 8 8" aria-hidden="true"><path d="M7 1h1v2H7v1H6v1H5v1H4v1H3v-1H2V5H1V4H0V3h1v0h1v1h1v1h1V4h1V3h1V2h1z" /></svg>

// ------------------------------------------------------------- tests

const LOAD: Record<string, Key> = { hook: 'p_listen', teaser: 'p_watch', poster: 'p_look', duel: 'p_watch', lineup: 'p_acts' }
/** Two songs are heard like a hook, not seen like a film. */
const kindOf = (m: Market) => (m.kind === 'duel' && m.vertical === 'music' ? 'hook' : m.kind)
const loadText = (m: Market, t: I18n['t']) => { const { n, seconds } = loadOf(m); return t(LOAD[kindOf(m)], { n, s: seconds }) }
/** Has this option something to look at? */
const hasPic = (m: Market, o: Outcome) => !!(o.media || o.acts || m.pic || pictureOf(o))

/** A line that opens. `group`: only one of a group is open at a time. */
function Drawer({ title, group, open, onOpen, children }: { title: string; group?: string; open?: boolean; onOpen?: (on: boolean) => void; children: ReactNode }) {
  return (
    <details className="drawer" name={group} open={open} onToggle={e => onOpen?.(e.currentTarget.open)}>
      <summary><span className="display">{title}</span><i aria-hidden="true" /></summary>
      <div className="drawer-in">{children}</div>
    </details>
  )
}

/** Who a share rests on. The one place where the fan's page says how many of them are simulated. */
function Votes({ m }: { m: Market }) {
  const { t, lang, num } = useI18n(), [n, sim] = m.voted ?? [m.pulse?.n ?? 0, m.pulse?.sim ?? 0]
  return n ? <p className="f-votes">{n === 1 ? t(sim ? 'd_line1s' : 'd_line1') : t(sim ? 'd_line' : 'd_line0', { n: num(n), s: num(sim), de: lang === 'ro' && n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : '' })}</p> : null
}

/**
 * The options of a question side by side, each a picture in its colour with its letter, and its name below. They move one after the other, and the
 * one under the finger at once. An option with nothing to look at is a line.
 */
function Tiles({ m, room, off, shares, tag, onTap }: { m: Market; room: string; off?: (o: Outcome) => boolean; shares?: boolean; tag?: (o: Outcome) => string | null; onTap: (o: Outcome) => void }) {
  const { lang } = useI18n(), pics = m.outcomes.filter(o => hasPic(m, o)), closed = m.status === 'resolved', list = useIn<HTMLDivElement>()
  const tile = (o: Outcome, i: number) => {
    const pic = pics.includes(o), [first, second] = m.kind === 'plain' || !pic ? [o.name[lang], o.note[lang]] : [partsOf(m, o, lang)[0], ''], says = tag?.(o)
    return (
      <button key={o.id} type="button" disabled={off?.(o)} onClick={() => onTap(o)} className={`${pic ? 'tile' : 'tile is-line'} ${closed ? (o.id === m.winner ? 'won' : 'lost') : ''}`}>
        {pic && <span className="tile-pic"><Piece m={m} o={o} room={room} at={i} of={closed ? +(o.id === m.winner) : pics.length} /></span>}
        <Block l={o.letter} />
        <span className="tile-name"><b className={`display ${/\S{11}/.test(first) ? 'is-long' : ''}`}>{first}</b>{second && <small>{second}</small>}</span>
        {says && <span className="tag">{says}</span>}
        {shares ? <span className="tile-pct display"><Pct p={backing(m, o)} /></span> : !pic && !off?.(o) && <i aria-hidden="true">→</i>}
      </button>
    )
  }
  return <div ref={list} className={`tiles m-rise of-${pics.length}`} data-row>{m.outcomes.map(tile)}</div>
}

/**
 * The one test of the page in its window: the question, its three pictures, one sentence and one thing to do.
 * After the choice the crowd's shares stand on the pictures.
 */
function Card({ ref, m, me, room, next, act, onPlay, onSlip, onNext, onCrowd }: { ref: RefObject<HTMLElement | null>; m: Market; me: Me | null; room: string; next?: Market; act: Act; onPlay: (id?: string) => void; onSlip: (id: string) => void; onNext: (m: Market) => void; onCrowd: () => void }) {
  const { t, lang } = useI18n()
  const closed = m.status === 'resolved', sealed = isSealed(m, me), locked = isLocked(m, me), plain = m.kind === 'plain'
  useLayoutEffect(() => { read = { id: m.id, at: performance.now() } }, [m.id])
  // The sound is made ahead, once the page is quiet, so it starts with the tap.
  useEffect(() => {
    if (plain || closed || locked) return
    const t = setTimeout(() => void warm(m).catch(() => {}), 1200)
    return () => clearTimeout(t)
  }, [m.id, locked])   // eslint-disable-line
  const calls = me?.calls.filter(c => c.market === m.id) ?? [], mark = me && markOf(m, me), host = me?.host
  const says = closed ? (mark ? t(mark === 'first' ? 'f_mark_first' : 'f_mark_right') : calls.length ? t('f_lost', { x: nameOf(m, m.winner, lang) }) : t('satOut'))
    : !sealed ? '' : host && !me.calls.length ? (host.call ? t('f_host', { h: host.handle, x: host.call.name[lang] }) : t('invitedPlain', { h: host.handle })) : plain ? t('f_tap_answer') : m.context[lang]
  return (
    <section ref={ref} tabIndex={-1} className={`test ${sealed && !plain ? 'sealed' : ''}`} data-scene={closed ? 'spoiled' : undefined} aria-labelledby="test-q">
      <h1 id="test-q" className={long(m, lang)}><Decrypt key={m.id + lang} text={m.question[lang]} /></h1>
      {locked ? <div className="tiles of-3 is-locked" aria-hidden="true">{m.outcomes.map(o => <span key={o.letter} className="tile"><span className="tile-pic" /><Block l={o.letter} /></span>)}</div>
        : <Tiles key={m.id} m={m} room={room} shares={!sealed} onTap={o => (sealed ? onPlay(o.id) : onSlip(o.id))} off={o => !me || (!sealed && !calls.some(c => c.outcome === o.id))}
            tag={o => (o.id === m.winner ? `✓ ${t('winner')}` : calls.some(c => c.outcome === o.id) ? t('yourCall') : null)} />}
      {!sealed && <Votes m={m} />}
      {locked ? <Locked me={me} act={act} /> : says && <p className="says">{says}</p>}
      {locked ? null : !sealed ? <Slab kind="go" onClick={() => (next ? onNext(next) : onCrowd())}>{t(next ? 'f_next' : 'fan_see')}</Slab>
        : !plain && <Slab kind="go" busy={!me} disabled={!me} onClick={() => onPlay()}>{me ? loadText(m, t) : t('loading')}</Slab>}
      {closed && <Result m={m} me={me} />}
    </section>
  )
}

/** How it ended: what decided it, what the fan's answer did, where the crowd was caught, and who knew first. */
function Result({ m, me }: { m: Market; me: Me | null }) {
  const { t, lang } = useI18n(), r = m.pulse, v = r?.verdict, vote = lastCall(m, me)?.outcome
  const lead = v && v.o !== null ? m.outcomes[v.o] : null, i = m.outcomes.findIndex(o => o.id === m.winner), won = m.outcomes[i]
  return (
    <Drawer title={t('showAll')}>
      <p>{m.context[lang]}</p>
      {v && vote && (
        <p>{t(lead?.id === vote ? 'p_impact' : 'p_impactNo', {
          v: t(`p_v_${v.v}`), x: lead?.name[lang] ?? '', y: nameOf(m, vote, lang), n: v.o === null ? 0 : Math.round(r!.heads[v.o] * r!.n),
        }).replace(' .', '.')}</p>
      )}
      {r && won?.media && <Heat label={t('p_youCrowd')} heat={r.heat[i]} letter={won.letter} dur={won.media.dur} taps={me?.takes[m.id]?.taps.flatMap(([x, v]) => (x === i ? [v] : []))} />}
      <h3>{t('firsts')}</h3>
      <Names all={m.firsts.map(f => [f.handle, `${pct(f.p)}%`])} none={t('nobodyFirst')} />
    </Drawer>
  )
}

/** Another test: one picture, its question and where it stands. A tap puts it on the card. */
function Line({ m, me, room, onOpen }: { m: Market; me: Me; room: string; onOpen: (m: Market, from: HTMLElement | null) => void }) {
  const { t, lang } = useI18n()
  const closed = m.status === 'resolved', locked = isLocked(m, me), calls = me.calls.filter(c => c.market === m.id), mark = markOf(m, me)
  const o = m.outcomes.find(o => o.id === (m.winner ?? calls.at(-1)?.outcome)) ?? m.outcomes[0], today = !closed && me.calls.length > 0 && me.daily.market === m.id && !me.daily.done
  const state = locked ? t('p_locked') : mark ? t(mark === 'first' ? 'f_mark_first' : 'f_mark_right') : closed ? t('fan_won', { x: o.name[lang] }) : calls.length ? t('f_chose', { x: o.name[lang] }) : m.kind === 'plain' ? '' : loadText(m, t)
  return (
    <button type="button" className="f-line" data-scene={closed ? 'spoiled' : undefined} onClick={e => onOpen(m, calls.length || closed || locked ? null : e.currentTarget.querySelector<HTMLElement>('.f-thumb'))}>
      <span className="f-thumb">{locked ? <Block l={null} /> : <Piece m={m} o={o} room={room} of={+!closed && +!calls.length} />}</span>
      <span><b className="display">{tie(m.question[lang])}</b>{(state || today) && <small>{calls.length > 0 && !closed && <Block l={o.letter} size={18} />}{state}{today && <em>{state && ' '}+{PAY.daily}</em>}</small>}</span>
    </button>
  )
}

/** Names with what they did, best first. */
const Names = ({ all, none }: { all: [string, ReactNode][]; none: string }) => (all.length ? <ol className="names">{all.map(([h, what]) => <li key={h}><b>{h}</b><span>{what}</span></li>)}</ol> : <p>{none}</p>)

const REFUSED: Record<string, Key> = { SHORT_PULSE: 'e_SHORT_PULSE', LOW_LEVEL: 'e_LOW_LEVEL', SOLD_OUT: 'e_SOLD_OUT', LOW_QUALITY: 'e_LOW_QUALITY', HAVE_IT: 'e_HAVE_IT', NET: 'errNet', OOPS: 'errNet' }
const refused = (e: unknown) => REFUSED[(e as Error).message] ?? 'failed'

function Locked({ me, act }: { me: Me | null; act: Act }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false), [error, setError] = useState<Key | null>(null)
  const way = me?.rewards.find(r => r.kind === 'early')
  async function open() {
    setBusy(true); setError(null)
    try { await act('redeem', { reward: way!.id }) } catch (e) { setError(refused(e)) } finally { setBusy(false) }
  }
  return (
    <>
      <p className="says">{t('p_locked')}</p>
      {way && me!.pulse.left >= way.cost && me!.level >= way.level && <Slab kind="go" busy={busy} disabled={busy} onClick={open}>{t('p_unlock')}</Slab>}
      {error && <p className="error" role="alert">{t(error)}</p>}
    </>
  )
}

// ------------------------------------------------------------- the crowd

/** A share as twenty cells that assemble from the left, and its number. */
function Share({ o, p, after = 0 }: { o: Outcome; p: number; after?: number }) {
  return <span className="f-share"><span ref={useIn<HTMLSpanElement>(o.id)} className="m-cells" style={{ '--after': `${after}ms`, '--n': 20 } as CSSProperties}><Cells p={p} l={o.letter} /></span><b className="display"><Pct p={p} /></b></span>
}

/** One question of the crowd: three shares, who they rest on and one sentence. Sealed until this fan has answered it. */
function Shares({ m, me, room, onAnswer }: { m: Market; me: Me | null; room: string; onAnswer: (m: Market) => void }) {
  const { t, lang } = useI18n(), sealed = isSealed(m, me) || isLocked(m, me), vote = lastCall(m, me), lead = ahead(m), x = lead.name[lang]
  return (
    <section className="test">
      <h1 className={long(m, lang)}><Decrypt key={m.id + lang} text={m.question[lang]} /></h1>
      <ul className="shares" data-row>{m.outcomes.map((o, i) => (
        <li key={o.letter} className={!sealed && o === lead ? 'is-lead' : ''}>
          <span className="f-thumb">{isLocked(m, me) ? <Block l={null} /> : <Piece m={m} o={o} room={room} of={+(!sealed && o === lead)} />}</span><b className="display">{isLocked(m, me) ? o.letter : o.name[lang]}</b>
          {sealed ? <span className="f-sealed" aria-hidden="true" /> : <Share o={o} p={backing(m, o)} after={i * 80} />}
        </li>
      ))}</ul>
      {sealed ? isLocked(m, me) ? <p className="says">{t('p_locked')}</p> : <Slab kind="go" onClick={() => onAnswer(m)}>{t('f_first')}</Slab> : (
        <>
          <Votes m={m} />
          <p className="says">{m.winner ? t('fan_won', { x }) : !vote ? t('fan_leads', { x }) : vote.outcome === lead.id ? t('fan_leadsYou', { x }) : t('fan_leadsNot', { x, y: nameOf(m, vote.outcome, lang) })}</p>
        </>
      )}
    </section>
  )
}

/** What the crowd says, one question per page: a swipe or ‹ › goes to the next. Below, behind lines that open: who brought whom, who knew first, who listens best. */
function Crowd({ snap, markets, me, room, onAnswer }: { snap: Snapshot; markets: Market[]; me: Me | null; room: string; onAnswer: (m: Market) => void }) {
  const { t, lang } = useI18n(), [pick, setPick] = useState<string | null>(null)
  const no = (m: Market) => (isSealed(m, me) ? -2 : lastCall(m, me)?.no ?? (lastRound(m) ? -1 : 0))      // my newest answer first, what is still sealed last
  const order = [...markets].sort((a, b) => no(b) - no(a)), n = order.length, at = Math.max(0, order.findIndex(m => m.id === pick))
  const full = !snap.kpi.fans || snap.tree.length > 0      // the light feed leaves these lists empty
  const to = (i: number) => setPick(order[(i + n) % n].id), step = (d: number) => <button type="button" aria-label={t(d < 0 ? 'fan_prev' : 'fan_next')} onClick={() => to(at + d)}>{d < 0 ? '‹' : '›'}</button>
  return (
    <main className="f-two">
      <div className="f-swipe">
        <Pager index={at} count={n} onIndex={to} label={t('f_lume')} render={i => <Shares m={order[i]} me={me} room={room} onAnswer={onAnswer} />} />
        {n > 1 && <nav className="step">{step(-1)}<span>{t('fan_of', { a: at + 1, b: n })}</span>{step(1)}</nav>}
      </div>
      <aside className="f-more">
        {!full ? <p className="empty">{t('liveLoading')}</p> : (
          <>
            <Drawer group="crowd" title={t('tree')}>
              <p>{t('fan_friends', { a: snap.kpi.invited, b: snap.kpi.fans })}</p>
              <Tree snap={snap} />
              <Names all={snap.spreaders.slice(0, 3).map(s => [s.handle, t('fan_brought', { n: s.reach })])} none="" />
            </Drawer>
            <Drawer group="crowd" title={t('firsts')}>
              {snap.ears.length > 0 && <p>{t('fan_firstSub')}</p>}
              <Names all={snap.ears.slice(0, 5).map(e => [e.handle, e.best.name[lang]])} none={t(snap.markets.some(x => x.status === 'resolved') ? 'nobodyFirst' : 'earsLater')} />
            </Drawer>
            <Drawer group="crowd" title={t('fan_makers')}>
              {snap.makers.length > 0 && <p>{t('fan_makersSub')}</p>}
              <Names all={snap.makers.slice(0, 5).map(x => [x.handle, LEVELS[x.level][lang]])} none={t('p_wMakers')} />
            </Drawer>
          </>
        )}
      </aside>
    </main>
  )
}

// ------------------------------------------------------------- one test, one question per screen

/** When the card's question came up. What has nothing to play is read there, so a fan's time with it starts there too. */
let read = { id: '', at: 0 }
/** In the sheet: hear or see it and pick one, then one tap for what the others will do. A question with nothing to play starts there. */
function Test(p: { m: Market; first?: string; me: Me; room: string; online: boolean; act: Act; onClose: () => void; onDone: (id: string, was?: number) => void }) {
  const { m, me } = p, plain = m.kind === 'plain', tapped = m.outcomes.find(o => o.id === p.first)
  const opened = useRef(plain && read.id === m.id ? Math.max(read.at, performance.now() - 30_000) : performance.now()), was = useRef(paidOf(me.takes[m.id]))
  const take = useRef<() => Take>(() => ({ ms: Math.round(performance.now() - opened.current), heard: [0, 0, 0], taps: [] }))
  // A choice that may have landed goes out again before anything else plays.
  const [o, set] = useState(() => (tapped && (plain || store.get(`sent:${tapped.id}`)) ? tapped : undefined))
  if (!o) {
    const before = take.current()
    return <Player m={m} me={me} room={p.room} first={p.first} before={before.heard.some(Boolean) ? before : undefined} onClose={p.onClose} onPick={(x, so, pic) => { take.current = so; buzz(); travel(pic, () => set(x), onTop) }} />
  }
  return <Stake {...p} o={o} take={take} onBack={plain || store.get(`sent:${o.id}`) ? undefined : () => set(undefined)} onSent={() => p.onDone(o.id, was.current)} />
}

const HOW: Key[] = ['f_crowd1', 'f_crowd2', 'f_crowd3'], CROWD = [25, 50, 75], FILL = [3, 6, 10]
/** One tap says how strongly the fan believes in it and how many of the others will follow. That tap is the choice. */
function Stake({ m, o, me, room, online, act, take, onBack, onClose, onSent }: { m: Market; o: Outcome; me: Me; room: string; online: boolean; act: Act; take: RefObject<() => Take>; onBack?: () => void; onClose: () => void; onSent: () => void }) {
  const { t, lang } = useI18n(), name = o.name[lang], head = useRef<HTMLHeadingElement>(null)
  useEffect(() => head.current?.focus({ preventScroll: true }), [])      // the button that was pressed is gone
  // A choice whose answer never came back, as "id points take button". It can only be sent again as it was,
  // even after closing the sheet or reloading, so it lands once.
  const sentKey = `sent:${o.id}`, [sent, setSent] = useState(() => store.get(sentKey)), again = sent === null ? null : Number(sent.split(' ')[3] ?? SURE.indexOf(Number(sent.split(' ')[1]) as never))
  const [busy, setBusy] = useState<number | null>(null), [error, setError] = useState<Key | null>(null), cells = useIn<HTMLDivElement>()
  const left = SURE[2] - me.calls.reduce((a, c) => a + (c.market === m.id ? c.points : 0), 0), closed = m.status === 'resolved', full = left < SURE[0] && !sent
  const wrong = closed ? 'errClosed' : full ? 'f_enough' : error
  async function send(i: number) {
    if (busy !== null) return
    setBusy(i); setError(null); buzz()
    const tag = sent ?? `${uuid()} ${Math.min(SURE[i], left)} ${JSON.stringify(take.current())} ${i}`
    store.set(sentKey, tag); setSent(tag)
    const settled = () => { store.del(sentKey); setSent(null) }
    const [request, points, read] = tag.split(' ')
    try {
      const now = await act('call', { outcome: o.id, points: Number(points), request, ...(read && { take: JSON.parse(read) }) })
      settled()
      if (!now.calls.some(c => c.outcome === o.id && c.guessed)) void act('guess', { outcome: o.id, pct: CROWD[i] }).catch(() => {})   // never holds up the next screen
      onSent()
    } catch (e) {
      const code = (e as Error).message, lost = code === 'NET' || code === 'OOPS'
      if (!lost) settled()
      setError(lost ? 'errNet' : code === 'SHORT' ? 'f_enough' : code === 'CLOSED' ? 'errClosed' : code === 'LIMIT' ? 'errLimit' : code === 'LOCKED' ? 'e_LOCKED' : 'failed')
    } finally { setBusy(null) }
  }
  return (
    <section className="f-step">
      <header className="f-top">
        {onBack && <button type="button" className="f-back" aria-label={t('f_back')} onClick={onBack}>←</button>}
        <p className="display"><Block l={o.letter} /><b>{name}</b></p>
        <button type="button" className="f-x" aria-label={t('close')} onClick={onClose}>×</button>
      </header>
      <div className={`f-pic ${m.kind === 'poster' ? 'is-poster' : ''}`}>{hasPic(m, o) ? <Piece m={m} o={o} room={room} of={1} /> : <span className={`f-word c-${o.letter}`}><b className="display">{o.letter}</b></span>}</div>
      <div className="f-tap">
        <h2 ref={head} tabIndex={-1}><Decrypt text={t('f_crowd_q')} /></h2>
        <div className={`f-crowd m-rise s-${o.letter}`} ref={cells} role="group" aria-label={t('f_crowd_q')}>
          {HOW.map((k, i) => (
            <button key={k} type="button" aria-busy={busy === i} aria-pressed={busy === i || again === i} disabled={busy !== null || !online || full || (again !== null ? again !== i : closed)} onClick={() => void send(i)}>
              <span className="crowd12" aria-hidden="true">{Array.from({ length: 12 }, (_, n) => <i key={n} className={n < FILL[i] ? 'is-on' : ''} style={{ '--i': n } as CSSProperties} />)}</span>
              <b>{t(k)}</b>
            </button>
          ))}
        </div>
        {wrong ? <p className="error" role="alert">{t(wrong)}</p> : <p className="f-note" role="status">{t(online ? 'f_crowd_note' : 'reconnecting')}</p>}
      </div>
    </section>
  )
}

/** Why this one, what to change, and would you act on it: one question at a time under the ticket, one tap each, and the next one comes by itself. Fixed answers, so every one can be counted. */
function Why({ m, act, online, onSkip }: { m: Market; act: Act; online: boolean; onSkip: () => void }) {
  const { t, lang } = useI18n()
  const [said, setSaid] = useState<number[]>([]), [tap, setTap] = useState<number | null>(null), [error, setError] = useState<Key | null>(null), at = said.length, head = useRef<HTMLHeadingElement>(null)
  const want: Key = m.vertical === 'music' && (m.kind === 'plain' || m.kind === 'poster') ? 'want_first' : `want_${m.vertical}`
  const [ask, all] = ([['p_why', WHY[m.kind].map(x => x[lang])], ['p_change', CHANGE[m.kind].map(x => x[lang])], [want, [t('p_yes'), t('p_no')]]] as [Key, string[]][])[at]
  useEffect(() => { if (at) head.current?.focus({ preventScroll: true }) }, [at])
  async function pick(i: number) {
    setTap(i); setError(null); buzz()
    if (at < 2) return void setTimeout(() => { setSaid([...said, i]); setTap(null) }, still() ? 0 : 140)      // long enough to see what was pressed
    // The room takes the three answers together. If that fails, the last tap sends them again.
    try { await act('feedback', { market: m.id, why: [said[0]], change: said[1], want: i === 0 }) }
    catch (e) { setError((e as Error).message === 'CLOSED' ? 'errClosed' : refused(e)); setTap(null) }
  }
  return (
    <section className="ask-why" data-scene="sealed">
      <span className="ask-at" role="img" aria-label={t('fan_of', { a: at + 1, b: 3 })}>{[0, 1, 2].map(i => <i key={i} className={i <= at ? 'is-on' : ''} />)}</span>
      <h2 key={ask} ref={head} tabIndex={-1}>{t(ask)}</h2>
      <div key={at} className={`ask-all of-${all.length}`} role="group" aria-label={t(ask)}>
        {all.map((x, i) => <button key={i} type="button" aria-pressed={tap === i} disabled={tap !== null || !online} onClick={() => void pick(i)}>{x}</button>)}
      </div>
      {error ? <p className="error" role="alert">{t(error)}</p> : <button type="button" className="link" onClick={onSkip}>{t('p_skip')}</button>}
    </section>
  )
}

// ------------------------------------------------------------- the receipt

/** A level reached since this phone last looked. It says so once and goes. */
function LevelUp({ me }: { me: Me }) {
  const { lang } = useI18n(), [up, setUp] = useState(0), key = `level:${me.id}`
  useEffect(() => {
    if (me.level <= Number(store.get(key))) return
    store.set(key, String(me.level)); setUp(me.level)
  }, [me.level, key])
  useEffect(() => { if (!up) return; const t = setTimeout(() => setUp(0), 3200); return () => clearTimeout(t) }, [up])
  return up ? <p className="level-up display m-drop" data-in="" role="status">{LEVELS[up][lang]}</p> : null
}

/** The fan's own marks on the crowd's. Only after the choice: before it the crowd stays sealed. */
function WithCrowd({ m, take, vote }: { m: Market; take: MyTake; vote: string }) {
  const { t, lang, num2 } = useI18n()
  if (m.kind === 'lineup') {
    const mine = take.acts ?? []
    return (
      <Drawer title={t('p_youCrowd')}>
        <ul className="with">{m.outcomes.map(o => <li key={o.id}><Block l={o.letter} size={32} /><span>{o.acts?.map(a => <b key={a} className={mine.includes(a) ? 'tag' : ''}>{m.acts?.[a].name[lang]}</b>)}</span></li>)}</ul>
        <p>{t('p_yourActs', { n: m.outcomes.filter(o => o.acts?.some(a => mine.includes(a))).length })}</p>
      </Drawer>
    )
  }
  const i = m.outcomes.findIndex(o => o.id === vote), o = m.outcomes[i]
  if (!take.crowd || !o?.media) return null
  const taps = take.taps.flatMap(([x, v]) => (x === i ? [v] : [])), peak = take.crowd.peak[i]
  const near = peak === null || !taps.length ? null : taps.reduce((a, b) => (Math.abs(b / 1000 - peak) < Math.abs(a / 1000 - peak) ? b : a))
  const says = near === null || m.kind === 'poster' ? '' : t('p_youAt', { a: num2(near / 1000, 1), b: num2(peak!, 1) })
  return (
    <Drawer title={t('p_youCrowd')}>
      <Heat label={says || t('p_youCrowd')} heat={take.crowd.heat[i]} letter={o.letter} dur={o.media.dur} taps={taps} />
      {says && <p>{says}</p>}
    </Drawer>
  )
}

/** Where the browser cannot share a picture: the picture itself, to hold or click, and the link is copied already. */
function Saved(p: { src: string; link: string; copied: boolean; name: string; alt: string; onClose: () => void }) {
  const { t } = useI18n()
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { box.current?.showModal(); box.current?.focus() }, [])
  return (
    <dialog ref={box} tabIndex={-1} className="sheet hold" aria-label={t('l_hold')} onClose={p.onClose} onClick={e => { if (e.target === box.current) p.onClose() }}>
      <Win title={t('l_hold')} onClose={p.onClose} closeLabel={t('close')}>
        <a href={p.src} download={p.name}><img src={p.src} alt={p.alt} width={1080} height={1920} /></a>
        {p.copied ? <p role="status">{t('copied')}</p> : <label className="manual">{t('copyThis')}<input readOnly value={p.link} onFocus={e => e.target.select()} /></label>}
      </Win>
    </dialog>
  )
}

/** How far ahead of the crowd a choice was, in a word or two. They stand on the picture that is shared. */
const early = ({ p, no }: MyCall): Key[] => [pct(p) < 20 ? 'l_lone' : pct(p) < 34 ? 'l_early' : pct(p) <= 50 ? 'l_with' : 'l_late', ...(no <= 10 ? ['l_first10' as const] : [])]
const endOf = (kind: Market['kind']): Key => (kind === 'hook' ? 'fan_endHear' : kind === 'teaser' || kind === 'duel' ? 'fan_endSee' : 'fan_endTime')

/** Twenty cells: how many fans chose the same, and in bone where this fan thought it would be. */
const Guessed = ({ p, at }: { p: number; at: number | null }) => <span className="since" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i === at ? 'since-then' : i < Math.round(p * 20) ? 'is-on' : ''} />)}</span>
/** The fan's own ticket of one choice. The number is the share of fans who chose the same, and it moves while they do. */
function Ticket({ pic, big, children }: { pic: Pic; big?: boolean; children?: ReactNode }) {
  const { t, lang } = useI18n(), { m, o } = pic, p = backing(m, o), first = useRef(Math.max(0.2, p)).current      // the pattern keeps the number it was printed with, and its colour
  return <Slip big={big} live={big} name={o.name[lang]} letter={o.letter} chance={first} now={p} label={big ? t('f_same') : undefined} pic={pic} paper={m.winner === o.id} foot="">{children}</Slip>
}
/** Too low for the whole ticket and a question: it lies down. */
const LOW = matchMedia('(max-height: 760px) and (max-width: 639px)'), onLow = (f: () => void) => { LOW.addEventListener('change', f); return () => LOW.removeEventListener('change', f) }

/** What the test has paid, line by line. The lines always add up to the sum, which counts up here and flies to the number in the bar. */
function Lines({ m, take, was, onWhy }: { m: Market; take?: MyTake; was?: number; onWhy: () => void }) {
  const { t, num } = useI18n()
  const got = [take?.paid.vote && [`f_did_${kindOf(m)}`, take.paid.vote], take?.paid.feedback && ['f_did_why', take.paid.feedback], take?.paid.daily && ['f_did_day', take.paid.daily]].filter(x => !!x) as [Key, number][]
  const fresh = was !== undefined, sum = paidOf(take), total = useRef<HTMLLIElement>(null), [n, setN] = useState(was ?? sum), shown = useRoll(n), list = useIn<HTMLUListElement>(fresh ? 0 : null)
  useEffect(() => {
    const t = setTimeout(() => { setN(sum); if (n < sum) fly(`+${num(sum - n)}`, total.current, document.querySelector('.f-wallet')) }, fresh ? 500 : 0)
    return () => clearTimeout(t)
  }, [sum])   // eslint-disable-line
  return (
    <ul ref={list} className="f-paid m-rise">
      {got.map(([k, n]) => <li key={k}><span>{t(k)}</span><b className="display">+{n}</b></li>)}
      {m.status === 'open' && take && !take.why && <li><button type="button" onClick={onWhy}><span>{t('f_do_why')}</span><b className="display">+{PAY.feedback}</b></button></li>}
      <li ref={total} className="f-sum"><span><i className="pulse-mark" />{t('f_sum')}</span><b className="display">{num(Math.round(shown))}</b></li>
    </ul>
  )
}

/** One choice: the ticket, under it the three short questions, then what it earned and the next test. */
function Receipt({ me, call, m, o, was, arena, act, online, next, onNext, onCrowd }: { me: Me; call: MyCall; m: Market; o: Outcome; was?: number; arena: string; act: Act; online: boolean; next?: Market; onNext: (m: Market) => void; onCrowd: () => void }) {
  const { t, lang } = useI18n()
  const [saved, setSaved] = useState<{ src: string; link: string; copied: boolean } | null>(null), [failed, setFailed] = useState(false)
  const url = `${location.origin}/${arena}`, id = me.id, name = o.name[lang], p = backing(m, o)
  const invite = useCallback(() => api<Code>(`${arena}/invite`, { link: true }, { authorization: `Bearer ${id}` }, 5000), [arena, id])
  // Safari shares only straight from the tap, so one link is always ready before it.
  const spare = useRef<string | null>(null)
  const stock = useCallback(async () => (spare.current = `${url}?k=${(await invite()).code}`), [invite, url])
  useEffect(() => { void stock().catch(() => {}) }, [stock])
  const words = t('share', { x: name, p: pct(call.p) })

  const take = me.takes[m.id], closed = m.status === 'resolved', won = m.winner === o.id, mark = markOf(m, me)
  const pic = { m, o, no: call.no, take }, spec = useSpec(pic, useRef(p).current), face = JSON.stringify(spec)
  // The picture to share is drawn ahead as well, once the receipt has landed.
  const shot = useRef<Blob | null>(null)
  const draw = useCallback(async () => (shot.current = await picture(JSON.parse(face), {
    name, words: early(call).map(k => t(k)), who: me.handle, called: won ? t(mark === 'first' ? 'f_mark_first' : 'f_mark_right') : undefined,
    foot: `${t('slip', { n: slipNo(call.no) })}   ${partner(arena)?.name ?? NAME}`, url: `${location.host}/${arena}`,
  })), [face, name, t, me.handle, won, mark, arena, call.no, call.p])   // eslint-disable-line
  useEffect(() => {
    shot.current = null
    const wait = face ? setTimeout(() => void draw().catch(() => {}), 1200) : 0
    return () => clearTimeout(wait)
  }, [draw, face])
  /** send: through the phone's own window, with the link that brings a friend in. Otherwise only the picture, to keep. */
  async function share(send: boolean) {
    setFailed(false)
    try {
      const link = spare.current ?? await stock(), file = new File([shot.current ?? await draw()], `spoiler-${slipNo(call.no)}.png`, { type: 'image/png' }), all = { files: [file], text: words, url: link }
      try {
        if (!send || !navigator.canShare?.(all)) throw new Error('no files')
        await navigator.share(all)
      } catch (e) {
        if ((e as Error).name === 'AbortError') return      // not sent: the same link serves the next tap
        const copied = await Promise.resolve(navigator.clipboard?.writeText(`${words} ${link}`).then(() => true)).catch(() => false)
        setSaved({ src: URL.createObjectURL(file), link, copied: !!copied })
      }
      spare.current = null
      void stock().catch(() => {})
    } catch { setFailed(true) }
  }

  const [skipped, skip] = useState(false), asks = !closed && !!take && !take.why && !skipped, low = useSyncExternalStore(onLow, () => LOW.matches), row = low && asks
  const said = call.guessed ? Math.max(0, SURE.findIndex(x => call.points <= x)) : null, line = closed ? t(won ? 'fan_won' : 'f_lost', { x: nameOf(m, m.winner, lang) }) : said === null ? t('f_now', { p: pct(p) }) : t('f_said', { g: t(HOW[said]), p: pct(p) })
  const page = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), high = useRef({ asks, h: 0 }), stamp = useIn<HTMLSpanElement>(mark), paper = useIn<HTMLDivElement>(was === undefined ? null : 0)
  useEffect(() => { page.current?.focus({ preventScroll: true }) }, [asks])      // what was pressed is gone
  // The questions are over: the ticket gives way to what it earned, and is seen doing so.
  useLayoutEffect(() => {
    const el = box.current!, w = high.current
    high.current = { asks, h: el.offsetWidth }
    if (w.asks && !asks && !low && !still() && w.h !== el.offsetWidth) el.animate([{ transform: `scale(${w.h / el.offsetWidth})` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.32, .72, 0, 1)' })
  }, [asks, low])
  return (
    <main ref={page} className={`receipt ${asks ? 'is-asking' : ''}`} tabIndex={-1}>
      <h1 className="sr">{t('f_chose', { x: name })}</h1>
      <LevelUp me={me} />
      <div ref={box} className="receipt-slip" style={{ '--n': name.length } as CSSProperties}>
        <div ref={paper} className="m-print" style={{ '--after': '200ms' } as CSSProperties}>
          <Ticket pic={pic} big={!row}>{!row && <Guessed p={p} at={said === null ? null : CROWD[said] / 5 - 1} />}<span className="f-line-now">{line}</span></Ticket>
        </div>
        {mark && <span ref={stamp} className="f-stamp display m-stamp" style={{ '--after': '300ms' } as CSSProperties}>{t(mark === 'first' ? 'f_mark_first' : 'f_mark_right')}</span>}
      </div>
      {asks ? <Why m={m} act={act} online={online} onSkip={() => skip(true)} /> : (
        <div className="f-after">
          <Lines m={m} take={take} was={was} onWhy={() => skip(false)} />
          <Votes m={m} />
          {!closed && <p className="f-note">{t(take && !take.paid.vote ? endOf(kindOf(m)) : 'f_wait')}</p>}
          <div className="f-next"><Slab kind="go" onClick={() => (next ? onNext(next) : onCrowd())}>{t(next ? 'f_next' : 'fan_see')}</Slab></div>
          <div className="f-ways">
            <Slab arrow={false} disabled={!spec} onClick={() => share(true)}>{t('f_friend')}</Slab>
            <Slab kind="ghost" arrow={false} disabled={!spec} onClick={() => share(false)}>{t('f_save')}</Slab>
          </div>
          {failed && <p className="error" role="alert">{t('failed')}</p>}
          {take && m.kind !== 'plain' && <WithCrowd m={m} take={take} vote={me.calls.filter(c => c.market === m.id).at(-1)!.outcome} />}
        </div>
      )}
      {saved && <Saved {...saved} name={`spoiler-${slipNo(call.no)}.png`} alt={words} onClose={() => { URL.revokeObjectURL(saved.src); setSaved(null) }} />}
    </main>
  )
}

// ------------------------------------------------------------- mine

const EARN: [number, Key][] = [[PAY.vote, 'f_earn1'], [PAY.feedback, 'f_earn2'], [PAY.daily, 'f_earn3'], [PAY.invite, 'f_earn4']]

/** The code that brings one friend in. It is asked for only while the line is open, because it changes every fifteen seconds. */
function Friend({ me, arena }: { me: Me; arena: string }) {
  const { t } = useI18n(), [on, set] = useState(false)
  return <Drawer title={t('f_friend')} onOpen={set}>{on && <FriendCode id={me.id} arena={arena} />}<p>{me.friends ? t('friends', { n: me.friends }) : t('noFriends')}</p></Drawer>
}
function FriendCode({ id, arena }: { id: string; arena: string }) {
  const { t } = useI18n()
  const now = useCode(useCallback(() => api<Code>(`${arena}/invite`, {}, { authorization: `Bearer ${id}` }, 5000), [arena, id]))
  return <LiveQr now={now} url={`${location.origin}/${arena}`} title={t('scanMe')} />
}

/** Who I am, what I have, what I can get for it, and what I chose. */
function Mine({ me, arena, act, refresh, all, onOpen, onStart }: { me: Me | null; arena: string; act: Act; refresh: () => Promise<void>; all: { m: Market; o: Outcome }[]; onOpen: (id: string) => void; onStart: (m: Market) => void }) {
  const { t, num, lang } = useI18n(), cells = useIn<HTMLSpanElement>()
  if (!me) return <main className="f-two" />
  const today = all.find(x => x.m.id === me.daily.market)?.m, marks = [...new Set(all.map(x => x.m))].map(m => markOf(m, me))
  const gifts = me.rewards.filter(r => !r.adult || me.seg?.[0] !== 0), due = gifts.filter(r => r.code && !r.done)
  const can = (r: Gift) => !r.code && !r.done && r.left > 0 && me.level >= r.level && me.pulse.left >= r.cost, mint = gifts.find(can)?.id      // one mint button on the page
  const gift = (r: Gift) => <GiftRow key={r.id} r={r} me={me} can={can(r)} mint={r.id === mint} act={act} refresh={refresh} />, lit = toNext(me)
  return (
    <main className="f-two mine">
      <section className="f-col">
        <h1 className="sr">{t('f_mine')}</h1>
        <Name me={me} act={act} />
        <p className="f-sumup"><i className="pulse-mark" /><b className="display"><Num n={me.pulse.left} f={num} /></b><span>{t('f_pulse')}</span></p>
        <div className="f-level">
          <b className="display">{LEVELS[me.level][lang]}</b>
          <span ref={cells} className="m-cells" style={{ '--n': 10 } as CSSProperties} aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < lit ? 'is-on' : ''} />)}</span>
          <p>{nextStep(me, t, lang)}</p>
        </div>
        {marks.some(Boolean) && <p className="f-marks">{(['first', 'right'] as const).map(k => { const n = marks.filter(x => x === k).length; return n > 0 && <span key={k} className={`f-stamp display is-${k}`}>{t(k === 'first' ? 'f_mark_first' : 'f_mark_right')}{n > 1 && ` × ${n}`}</span> })}</p>}
        {due.length > 0 && <ul className="gifts">{due.map(gift)}</ul>}
        {today && <Today me={me} m={today} room={arena} onWhy={onOpen} onStart={onStart} />}
        {gifts.length > due.length && <section><h2>{t('p_rewards')}</h2><ul className="gifts">{gifts.filter(r => !due.includes(r)).map(gift)}</ul></section>}
      </section>
      <aside className="f-col">
        <section>
          <h2>{t('f_choices')}</h2>
          {!me.calls.length && <p className="f-note">{t('f_no_choices')}</p>}
          <div className="f-slips">
            {me.calls.map(c => {
              const x = all.find(y => y.o.id === c.outcome), mark = x && x.m.winner === c.outcome && markOf(x.m, me)
              return x && (
                <button key={c.outcome} type="button" onClick={() => onOpen(c.outcome)}>
                  <Ticket pic={{ ...x, no: c.no, take: me.takes[x.m.id] }}><span>{mark ? t(mark === 'first' ? 'f_mark_first' : 'f_mark_right') : x.m.winner ? t('f_lost', { x: nameOf(x.m, x.m.winner, lang) }) : x.m.question[lang]}</span></Ticket>
                </button>
              )
            })}
          </div>
        </section>
        <Friend me={me} arena={arena} />
        <Drawer title={t('f_how')}><ul className="earn">{EARN.map(([n, what]) => <li key={what}><b className="display">+{n}</b><span>{t(what)}</span></li>)}</ul><p>{t('f_cash')}</p></Drawer>
      </aside>
    </main>
  )
}

/** How much of the way to the next level is done, in ten cells. The tenth lights up only with the level itself. */
function toNext({ next: n }: Me): number {
  if (!n) return 10
  const parts = [n.takes, n.detailed, n.quality].flatMap(([a, b]) => (b ? [Math.min(1, a / b)] : []))
  return Math.min(9, Math.round((10 * parts.reduce((a, b) => a + b, 0)) / (parts.length || 1)))
}
/** The one thing that is missing for the next level. */
function nextStep({ next: n, level }: Me, t: I18n['t'], lang: Lang): string {
  if (!n) return t('p_top')
  const x = LEVELS[level + 1][lang], left = n.takes[1] - n.takes[0]
  if (left > 0) return t('f_level_next', { level: x, n: count(lang, left, String(left), lang === 'ro' ? 'test' : 'more test', lang === 'ro' ? 'teste' : 'more tests') })
  if (n.detailed[0] < n.detailed[1]) return t('p_nextDetail', { x, n: n.detailed[1] - n.detailed[0] })
  if (n.quality[0] < n.quality[1]) return t('f_level_end', { x })
  return t(n.daily ? 'p_nextHit' : 'p_nextDaily', { x })
}

/** Today's challenge: one test, and the five things it takes as cells. */
function Today({ me, m, room, onWhy, onStart }: { me: Me; m: Market; room: string; onWhy: (o: string) => void; onStart: (m: Market) => void }) {
  const { t, lang } = useI18n()
  const take = me.takes[m.id], call = lastCall(m, me), { done, streak } = me.daily
  const marked = !!take && moment({ kind: m.kind, durs: m.outcomes.map(o => o.media?.dur ?? 0) }, { ms: 0, heard: [], taps: take.taps, acts: take.acts }, m.outcomes.findIndex(o => o.id === call?.outcome), !!call?.guessed)
  const steps = [!!take?.all, marked, !!call, !!call?.guessed, !!take?.why], ask = !!call && !!take && !take.why
  return (
    <section>
      <h2>{t('p_daily')}</h2>
      <button type="button" className="f-line" disabled={done || (!!call && !ask)} onClick={() => (ask ? onWhy(call.outcome) : onStart(m))}>
        <span className="f-thumb"><Piece m={m} o={m.outcomes[0]} room={room} /></span>
        <span><b className="display">{tie(m.question[lang])}</b><span className="f-steps" aria-hidden="true">{steps.map((on, i) => <i key={i} className={on || done ? 'is-on' : ''} />)}</span><small>{done ? `${t('p_dDone')}${streak > 1 ? ` ${t('p_dDay', { n: streak })}.` : ''}` : t('f_day')}</small></span>
        {!done && <em>+{PAY.daily}</em>}
      </button>
    </section>
  )
}

type Gift = Me['rewards'][number]
function GiftRow({ r, me, can, mint, act, refresh }: { r: Gift; me: Me; can: boolean; mint: boolean; act: Act; refresh: () => Promise<void> }) {
  const { t, num, lang } = useI18n()
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Key | null>(null)
  async function get() {
    if (r.adult && !ask && me.seg?.[0] == null) return setAsk(true)
    setAsk(false); setBusy(true); setError(null)
    try { await act('redeem', { reward: r.id, adult: r.adult }) }
    catch (e) { if ((e as Error).message === 'HAVE_IT') await refresh(); else setError(refused(e)) }      // an answer that got lost: it is ours already
    finally { setBusy(false) }
  }
  const due = !!r.code && !r.done, short = r.left <= 0 ? t('p_gone') : me.level < r.level ? t('p_from', { x: LEVELS[r.level][lang] }) : t('f_reward_short', { n: num(r.cost - me.pulse.left) })
  return (
    <li className={due ? 'is-due' : can ? 'is-near' : ''}>
      <b className="display">{r.title[lang]}</b>
      {due ? <><strong className="display" aria-label={r.code!}>{r.code!.match(/../g)!.join(' ')}</strong><span>{t('p_show')}</span></>
        : r.done ? <small>{t('p_received')}</small>
        : ask ? (
          <span className="pills" role="group" aria-label="18+">
            <button type="button" onClick={get}>{t('p_adult')}</button><button type="button" onClick={() => setAsk(false)}>{t('p_notYet')}</button>
          </span>
        ) : can ? <Slab kind={mint ? 'go' : 'ghost'} arrow={false} busy={busy} disabled={busy} onClick={get}>{t('f_reward_get', { n: num(r.cost) })}</Slab> : <small>{short}</small>}
      {error && <p className="error" role="alert">{t(error)}</p>}
    </li>
  )
}
