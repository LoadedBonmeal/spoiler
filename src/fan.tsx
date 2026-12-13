import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react'
import { count, leader, markOf, NAME, pct, SURE, type Lang, type Market, type Me, type MyCall, type MyTake, type Outcome, type Snapshot } from '../shared/game.ts'
import { AGES, LEVELS, moment, PAY, pictureOf, TYPES, type Seg, type Take } from '../shared/pulse.ts'
import { CHANGE, WHY } from '../shared/tags.ts'
import { useI18n, type I18n, type Key } from './i18n.ts'
import { Decrypt, Slab, still, Win } from './kit.tsx'
import { picture } from './living.ts'
import { fly, travel, useIn } from './motion.ts'
import { go } from './nav.ts'
import { api, store, useCode, useFan, useLive, uuid, type Code } from './net.ts'
import { Block, Heat, LangToggle, lastRound, LiveQr, Num, partsOf, Pct, Photos, Piece, slipNo, useRoll, useSpec } from './parts.tsx'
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
/** Posters and upright videos: their pictures stand side by side, never in wide strips. */
const upright = (m: Market) => m.kind === 'poster' || m.outcomes.every(o => o.media?.tall)
/** „Te-ai” never breaks after its hyphen: a word joiner stands on both sides. */
const tie = (s: string) => s.replace(/(?<=\p{L})-(?=\p{L})/gu, '\u2060-\u2060')
/** What a test has paid in all. */
const paidOf = (t?: MyTake) => Object.values(t?.paid ?? {}).reduce((a, b) => a + b, 0)
type Act = (action: string, body: object) => Promise<Me>

type Tab = 'tests' | 'mine' | 'crowd'
const TABS: [Tab, Key][] = [['tests', 'f_tests'], ['mine', 'f_mine'], ['crowd', 'f_lume']]
/** What the sheet opens with: a test, the option that was tapped, or only the question why. */
interface Pick { m: string; o?: string; why?: boolean }
/** The large picture of the screen that is on top: pictures travel from it and to it. */
const onTop = () => document.querySelector<HTMLElement>('dialog[open] .f-pic, .receipt .f-pic')

export function Fan({ arena }: { arena: string }) {
  const { t } = useI18n()
  const [tab, setTab] = useState<Tab>('tests')
  const [deep, setDeep] = useState(false)      // the full feed starts when the crowd is opened, and stays
  const { snap, online, missing } = useLive(arena, deep ? 'stage' : 'fan')
  const { me, state, refresh, start, act } = useFan(arena)
  const [focus, setFocus] = useState<string | null>(null)      // the test on the card. Null: whatever comes next
  const [pick, setPick] = useState<Pick | null>(null)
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
  // The light behind the page is the question on the receipt or the card, or the last one this fan has called. Before that it has no colour.
  const lit = markets.find(m => m.outcomes.some(o => o.id === receipt?.id)) ?? (card?.status === 'open' && !isSealed(card, me) ? card : called.at(-1))
  useLight(lit, !!lit, 0.5)

  const top = useRef<HTMLElement>(null), sheet = useRef(false)
  // The sheet is gone and the focus with it: it goes to what stands there now.
  useEffect(() => { if (sheet.current && !pick) document.querySelector<HTMLElement>('.receipt, .test')?.focus({ preventScroll: true }); sheet.current = !!pick }, [pick])
  if (missing || state === 'missing' || state === 'full') return <Notice title={t(state === 'full' ? 'errFull' : 'unknown')} button={t('allRooms')} onClick={() => go('/')} />
  if (state === 'reset') {
    return <Notice title={t('newRound')} sub={t('f_round')} button={t('startAgain')} onClick={() => { setReceipt(null); setPick(null); setFocus(null); setTab('tests'); void start() }} />
  }
  if (state === 'bot') return <Notice title={t('bot')} sub={t('botSub')} button={t('retry')} onClick={start} />
  if (state === 'CODE_OLD' || state === 'CODE_USED' || state === 'NEED_CODE') return <Gate why={state} />
  if (state === 'error') return <Notice title={t('failed')} button={t('retry')} onClick={start} />

  const look = partner(arena), all = markets.flatMap(m => m.outcomes.map(o => ({ m, o })))
  const picked = markets.find(m => m.id === pick?.m), mine = me?.calls.find(c => c.outcome === receipt?.id), shown = mine && all.find(x => x.o.id === receipt?.id)
  const turn = (id: string | null) => { setReceipt(id ? { id } : null); scrollTo(0, 0) }
  const show = (x: Tab) => { if (tab === x && !shown) return; if (x === 'crowd') setDeep(true); setReceipt(null); setTab(x); scrollTo(0, 0) }
  /** Puts a test on the card. The picture of its line becomes the card's first one. */
  const open = (m: Market, from?: HTMLElement | null) => {
    travel(from, () => { setTab('tests'); setReceipt(null); setFocus(m.id); scrollTo(0, 0) }, () => top.current?.querySelector<HTMLElement>('.tile-pic'))
    top.current?.focus({ preventScroll: true })
  }
  // Opens inside the tap itself, or an iPhone stays silent. A question with nothing to play is answered on its card.
  const next = (m: Market) => { if (m.kind === 'plain') return open(m); setReceipt(null); setTab('tests'); setFocus(m.id); setPick({ m: m.id }) }

  return (
    <div className={`fan ${shown ? 'on-slip' : `on-${tab}`}`}>
      <header className="f-bar">
        {shown ? <button type="button" className="f-home" aria-label={t('back')} onClick={() => turn(null)}>←</button>
          : look || history.length > 1 ? <button type="button" className="f-home" aria-label={t('allRooms')} onClick={() => go('/')}>←</button> : <span />}
        {look ? <img className="f-logo" src={look.logo} alt={look.name} /> : <span className="f-logo display">{NAME}</span>}
        {me ? <Wallet me={me} onClick={() => show('mine')} /> : <span />}
      </header>
      {!online && <p className="f-offline" role="status">{t('reconnecting')}</p>}
      {!shown && <nav className="f-tabs">{TABS.map(([x, k]) => <button key={x} type="button" aria-current={tab === x ? 'page' : undefined} onClick={() => show(x)}>{t(k)}</button>)}</nav>}

      {shown && me ? (
        <Receipt key={shown.o.id} me={me} call={mine} m={shown.m} o={shown.o} was={receipt!.was} arena={arena} next={queue[0]} onNext={next} onCrowd={() => show('crowd')} onWhy={() => setPick({ m: shown.m.id, o: shown.o.id, why: true })} />
      ) : tab === 'mine' ? (
        <Mine me={me} arena={arena} act={act} refresh={refresh} all={all} onOpen={turn} onWhy={(m, o) => setPick({ m, o, why: true })} onStart={next} />
      ) : tab === 'crowd' && snap ? (
        <Crowd snap={snap} markets={markets} me={me} room={arena} next={queue[0]} onNext={next} />
      ) : (
        <main className="f-two">
          {card ? <Card ref={top} m={card} me={me} room={arena} next={queue.find(m => m !== card)} act={act} onPlay={o => setPick({ m: card.id, o })} onSlip={turn} onNext={next} onCrowd={() => show('crowd')} /> : <p className="empty">{t('loading')}</p>}
          {me && <More markets={markets.filter(m => m !== card)} me={me} room={arena} past={past} act={act} onOpen={open} all={markets} />}
        </main>
      )}

      {picked && me && (
        <Sheet key={`${picked.id} ${pick!.o}`} m={picked} first={pick!.o} why={pick!.why} me={me} room={arena} online={online} act={act}
          onClose={() => setPick(null)}
          onDone={(id, was) => travel(onTop(), () => { setPick(null); setFocus(null); setReceipt({ id, was }); scrollTo(0, 0) }, onTop)} />
      )}
    </div>
  )
}

/** The tests that are not on the card: what is left to do, and behind a line what is done. */
function More({ markets, me, room, past, act, onOpen, all }: { markets: Market[]; me: Me; room: string; past: Set<string>; act: Act; onOpen: (m: Market, from: HTMLElement | null) => void; all: Market[] }) {
  const { t } = useI18n(), first = todo(markets, me), locked = markets.filter(m => isLocked(m, me)), done = markets.filter(m => !first.includes(m) && !locked.includes(m)).sort((a, b) => +past.has(a.id) - +past.has(b.id))
  const line = (m: Market) => <Line key={m.id} m={m} me={me} room={room} onOpen={onOpen} />, list = useIn<HTMLDivElement>()
  return (
    <aside className="f-more">
      {first.length + locked.length > 0 && <><h2>{t('fan_more')}</h2><div ref={list} className="f-lines m-rise">{[...first, ...locked].map(line)}</div></>}
      {!me.seg && (me.calls.length > 0 || Object.keys(me.takes).length > 0) && <Segment act={act} />}
      {done.length > 0 && <Drawer title={t('f_done', { n: done.length })} open={!first.length}><div className="f-lines">{done.map(line)}</div></Drawer>}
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
      <Slab kind="go" onClick={() => go('/')}>{t('allRooms')}</Slab>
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
 * The options of a question as large pictures, each with its letter and its name. They move one after the other, and the one
 * under the finger at once. stack: one above the other, as wide as the page. An option with nothing to look at is a line.
 */
function Tiles({ m, room, stack, off, shares, tag, onTap }: { m: Market; room: string; stack?: boolean; off?: (o: Outcome) => boolean; shares?: boolean; tag?: (o: Outcome) => string | null; onTap: (o: Outcome, pic: HTMLElement | null) => void }) {
  const { lang } = useI18n(), pics = m.outcomes.filter(o => hasPic(m, o)), closed = m.status === 'resolved'
  const tile = (o: Outcome, i: number) => {
    const pic = pics.includes(o), [first, second] = m.kind === 'plain' || !pic ? [o.name[lang], o.note[lang]] : [partsOf(m, o, lang)[0], ''], says = tag?.(o)
    return (
      <button key={o.id} type="button" disabled={off?.(o)} onClick={e => onTap(o, e.currentTarget.querySelector<HTMLElement>('.tile-pic'))} className={`${pic ? 'tile' : 'tile is-line'} ${closed ? (o.id === m.winner ? 'won' : 'lost') : ''}`}>
        {pic && <span className="tile-pic"><Piece m={m} o={o} room={room} at={i} of={closed ? +(o.id === m.winner) : pics.length} /></span>}
        <Block l={o.letter} />
        <span className="tile-name"><b className={`display ${/\S{11}/.test(first) ? 'is-long' : ''}`}>{first}</b>{second && <small>{second}</small>}</span>
        {says && <span className="tag">{says}</span>}
        {shares ? <span className="tile-pct display"><Pct p={o.p} /></span> : !pic && !off?.(o) && <i aria-hidden="true">→</i>}
      </button>
    )
  }
  return <div className={`tiles of-${pics.length} ${stack ? 'is-stack' : ''} ${upright(m) ? 'is-poster' : ''}`} data-row>{m.outcomes.map(tile)}</div>
}

/**
 * The one test of the page: its question, its options as moving pictures, one sentence and one thing to do.
 * After the choice the crowd's shares stand under the pictures.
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
  const tap = (o: Outcome, pic: HTMLElement | null) => {
    if (closed || !sealed) return onSlip(calls.find(c => c.outcome === o.id)!.outcome)
    if (plain) travel(pic, () => onPlay(o.id), onTop); else onPlay(o.id)
  }
  return (
    <section ref={ref} tabIndex={-1} className="test" aria-labelledby="test-q">
      <h1 id="test-q"><Decrypt key={m.id + lang} text={m.question[lang]} /></h1>
      {locked ? <div className="tiles is-locked" aria-hidden="true">{m.outcomes.map(o => <span key={o.letter} className="tile"><Block l={o.letter} /></span>)}</div>
        : <Tiles key={m.id} m={m} room={room} stack={plain} shares={!sealed} onTap={tap} off={o => !me || (!sealed && !calls.some(c => c.outcome === o.id))}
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
    <button type="button" className="f-line" onClick={e => onOpen(m, calls.length || closed || locked ? null : e.currentTarget.querySelector<HTMLElement>('.f-thumb'))}>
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
function Share({ o, after = 0 }: { o: Outcome; after?: number }) {
  return <span className="f-share"><span ref={useIn<HTMLSpanElement>(o.id)} className="m-cells" style={{ '--after': `${after}ms`, '--n': 20 } as CSSProperties}><Cells p={o.p} l={o.letter} /></span><b className="display"><Pct p={o.p} /></b></span>
}

/** What the crowd says about one question this fan has answered, and behind lines that open: who brought whom, who knew first, who listens best. */
function Crowd({ snap, markets, me, room, next, onNext }: { snap: Snapshot; markets: Market[]; me: Me | null; room: string; next?: Market; onNext: (m: Market) => void }) {
  const { t, lang } = useI18n()
  const [pick, setPick] = useState<string | null>(null)
  const no = (m: Market) => lastCall(m, me)?.no ?? (lastRound(m) ? -1 : 0)
  const seen = markets.filter(m => !isSealed(m, me)).sort((a, b) => no(b) - no(a)), at = Math.max(0, seen.findIndex(m => m.id === pick))
  const m: Market | undefined = me?.calls.length || seen.some(m => !lastRound(m)) ? seen[at] : undefined      // last round alone says nothing about tonight
  const full = !snap.kpi.fans || snap.tree.length > 0      // the light feed leaves these lists empty
  const vote = m && lastCall(m, me), lead = m && leader(m), name = lead?.name[lang] ?? ''
  const step = (d: number) => <button type="button" aria-label={t(d < 0 ? 'fan_prev' : 'fan_next')} onClick={() => setPick(seen[(at + d + seen.length) % seen.length].id)}>{d < 0 ? '‹' : '›'}</button>
  return (
    <main className="f-two">
      <section className="test">
        <h1><Decrypt key={(m?.id ?? '') + lang} text={m ? m.question[lang] : t('callFirst')} /></h1>
        {m && <ul key={m.id} className="shares" data-row>{m.outcomes.map((o, i) => <li key={o.letter} className={o === lead ? 'is-lead' : ''}><span className="f-thumb"><Piece m={m} o={o} room={room} of={+(o === lead)} /></span><b className="display">{o.name[lang]}</b><Share o={o} after={i * 80} /></li>)}</ul>}
        {m && <Votes m={m} />}
        {m && <p className="says">{m.winner ? t('fan_won', { x: name }) : !vote ? t('fan_leads', { x: name }) : vote.outcome === lead!.id ? t('fan_leadsYou', { x: name }) : t('fan_leadsNot', { x: name, y: nameOf(m, vote.outcome, lang) })}</p>}
        {m && seen.length > 1 && <nav className="step">{step(-1)}<span>{t('fan_of', { a: at + 1, b: seen.length })}</span>{step(1)}</nav>}
        {!m && next && <Slab kind="go" onClick={() => onNext(next)}>{next.kind === 'plain' ? next.question[lang] : loadText(next, t)}</Slab>}
      </section>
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
              <Names all={snap.ears.slice(0, 5).map(e => [e.handle, `${e.best.name[lang]} · ${pct(e.best.p)}%`])} none={t(snap.markets.some(x => x.status === 'resolved') ? 'nobodyFirst' : 'earsLater')} />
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
/** Hear or see it, choose one, say what the others will do, say why. The last screen before the receipt; a question with nothing to play starts at the third. */
function Sheet(p: { m: Market; first?: string; why?: boolean; me: Me; room: string; online: boolean; act: Act; onClose: () => void; onDone: (id: string, was?: number) => void }) {
  const { lang, t } = useI18n(), { m, me } = p
  const box = useRef<HTMLDialogElement>(null), opened = useRef(m.kind === 'plain' && read.id === m.id ? Math.max(read.at, performance.now() - 30_000) : performance.now()), was = useRef(paidOf(me.takes[m.id]))
  const tapped = m.outcomes.find(o => o.id === p.first)
  const take = useRef<() => Take>(() => ({ ms: Math.round(performance.now() - opened.current), heard: [0, 0, 0], taps: [] }))
  // A choice that may have landed goes out again before anything else plays.
  const [at, setAt] = useState<{ step: 'play' | 'choose' | 'crowd' | 'why'; o?: Outcome }>(() => (p.why ? { step: 'why', o: tapped } : tapped && (m.kind === 'plain' || store.get(`sent:${tapped.id}`)) ? { step: 'crowd', o: tapped } : { step: 'play' }))
  const { step, o } = at, sent = step === 'why', leave = () => (sent && o ? p.onDone(o.id, was.current) : p.onClose())
  useLayoutEffect(() => { box.current?.showModal(); box.current?.focus() }, [])      // the window, not its ×: Safari frames a button that gets the focus by itself
  useEffect(() => { if (step !== 'play') box.current?.focus() }, [step])              // the button that was pressed is gone
  const pick = (o: Outcome, pic: HTMLElement | null) => travel(pic, () => setAt({ step: 'crowd', o }), onTop)
  const back = step === 'choose' || (step === 'crowd' && m.kind !== 'plain' && !store.get(`sent:${o!.id}`)) ? () => setAt({ step: step === 'crowd' && m.kind !== 'lineup' ? 'choose' : 'play' }) : undefined
  const win = { closeLabel: t('close'), onClose: leave, tag: back && <button type="button" className="f-back" aria-label={t('f_back')} onClick={back}>←</button> }
  return (
    <dialog ref={box} tabIndex={-1} className="f-sheet" aria-label={o ? o.name[lang] : m.question[lang]} onCancel={e => { e.preventDefault(); leave() }} onClick={e => { if (e.target === box.current && !sent) leave() }}>
      {step === 'play' ? <Player m={m} me={me} room={p.room} first={p.first} before={take.current().heard.some(Boolean) ? take.current() : undefined} onClose={leave}
          onChoose={so => { take.current = so; setAt({ step: 'choose' }) }} onPick={(x, so, pic) => { take.current = so; pick(x, pic) }} />
        : step === 'choose' ? <Win {...win} className="f-choose" title={<Decrypt text={m.question[lang]} />}><Tiles m={m} room={p.room} stack onTap={pick} /></Win>
        : step === 'crowd' ? <Stake {...p} o={o!} take={take} win={win} onSent={ask => (ask ? setAt({ step: 'why', o }) : p.onDone(o!.id, was.current))} />
        : <Why {...p} o={o!} win={win} onEnd={leave} />}
    </dialog>
  )
}
type Frame = { closeLabel: string; onClose: () => void; tag?: ReactNode }
/** The chosen option, large and moving, with its name. The same on every screen after the choice. */
const Chosen = ({ m, o, room, children }: { m: Market; o: Outcome; room: string; children?: ReactNode }) => (
  <div className={`f-held ${m.kind === 'poster' ? 'is-poster' : ''}`}>
    <div className="f-pic">{hasPic(m, o) ? <Piece m={m} o={o} room={room} of={1} /> : <span className={`f-word c-${o.letter}`}><b className="display">{o.letter}</b></span>}</div>
    <p className="f-name display"><Block l={o.letter} />{o.name[useI18n().lang]}</p>{children}
  </div>
)

const HOW: Key[] = ['f_crowd1', 'f_crowd2', 'f_crowd3'], CROWD = [25, 50, 75]
/** One tap says how strongly the fan believes in it and how many of the others will follow. */
function Stake({ m, o, me, room, online, act, take, win, onSent }: { m: Market; o: Outcome; me: Me; room: string; online: boolean; act: Act; take: RefObject<() => Take>; win: Frame; onSent: (ask: boolean) => void }) {
  const { t } = useI18n()
  // A choice whose answer never came back, as "id points take button". It can only be sent again as it was,
  // even after closing the sheet or reloading, so it lands once.
  const sentKey = `sent:${o.id}`, [sent, setSent] = useState(() => store.get(sentKey)), again = sent === null ? null : Number(sent.split(' ')[3] ?? SURE.indexOf(Number(sent.split(' ')[1]) as never))
  const [busy, setBusy] = useState<number | null>(null), [error, setError] = useState<Key | null>(null), cells = useIn<HTMLDivElement>()
  const left = SURE[2] - me.calls.reduce((a, c) => a + (c.market === m.id ? c.points : 0), 0), closed = m.status === 'resolved', full = left < SURE[0] && !sent
  const wrong = closed ? 'errClosed' : full ? 'f_enough' : error
  async function send(i: number) {
    if (busy !== null) return
    setBusy(i); setError(null)
    const tag = sent ?? `${uuid()} ${Math.min(SURE[i], left)} ${JSON.stringify(take.current())} ${i}`
    store.set(sentKey, tag); setSent(tag)
    const settled = () => { store.del(sentKey); setSent(null) }
    const [request, points, read] = tag.split(' ')
    try {
      const now = await act('call', { outcome: o.id, points: Number(points), request, ...(read && { take: JSON.parse(read) }) })
      settled()
      navigator.vibrate?.(20)
      if (!now.calls.some(c => c.outcome === o.id && c.guessed)) void act('guess', { outcome: o.id, pct: CROWD[i] }).catch(() => {})   // never holds up the next screen
      onSent(!!now.takes[m.id] && !now.takes[m.id].why)
    } catch (e) {
      const code = (e as Error).message, lost = code === 'NET' || code === 'OOPS'
      if (!lost) settled()
      setError(lost ? 'errNet' : code === 'SHORT' ? 'f_enough' : code === 'CLOSED' ? 'errClosed' : code === 'LIMIT' ? 'errLimit' : code === 'LOCKED' ? 'e_LOCKED' : 'failed')
    } finally { setBusy(null) }
  }
  return (
    <Win {...win} className="f-stake" title={<Decrypt text={t(m.kind === 'lineup' ? 'f_crowd_lineup' : m.kind === 'plain' || !o.media ? 'f_crowd_same' : 'f_crowd_q')} />}>
      <Chosen m={m} o={o} room={room} />
      <div className="f-side">
        <div className={`f-crowd m-rise s-${o.letter}`} ref={cells} role="group" aria-label={t('f_crowd_q')}>
          {HOW.map((k, i) => (
            <button key={k} type="button" aria-busy={busy === i} aria-pressed={busy === i || again === i} disabled={busy !== null || !online || full || (again !== null ? again !== i : closed)} onClick={() => void send(i)}>
              <span className="crowd16" aria-hidden="true">{Array.from({ length: 16 }, (_, n) => <i key={n} className={n < (i + 1) * 4 ? 'is-on' : ''} style={{ '--i': n } as CSSProperties} />)}</span>
              <b>{t(k)}</b>
            </button>
          ))}
        </div>
        {wrong ? <p className="error" role="alert">{t(wrong)}</p> : <p className="f-note" role="status">{t(online ? 'f_crowd_note' : 'reconnecting')}</p>}
      </div>
    </Win>
  )
}

/** Why this one, what to change, and would you act on it: one question at a time, one tap each, and the next one comes by itself. Fixed answers, so every one can be counted. */
function Why({ m, o, room, act, online, win, onEnd }: { m: Market; o: Outcome; room: string; act: Act; online: boolean; win: Frame; onEnd: () => void }) {
  const { t, lang } = useI18n()
  const [said, setSaid] = useState<number[]>([]), [tap, setTap] = useState<number | null>(null), [error, setError] = useState<Key | null>(null), at = said.length, list = useIn<HTMLDivElement>(at)
  const [ask, all] = ([['p_why', WHY[m.kind].map(x => x[lang])], ['p_change', CHANGE[m.kind].map(x => x[lang])], [`want_${m.vertical}`, [t('p_yes'), t('p_no')]]] as [Key, string[]][])[at]
  async function pick(i: number) {
    setTap(i); setError(null)
    if (at < 2) return void setTimeout(() => { setSaid([...said, i]); setTap(null) }, still() ? 0 : 140)      // long enough to see what was pressed
    // The room takes the three answers together. If that fails, the last tap sends them again.
    try { await act('feedback', { market: m.id, why: [said[0]], change: said[1], want: i === 0 }); onEnd() }
    catch (e) { setError((e as Error).message === 'CLOSED' ? 'errClosed' : refused(e)); setTap(null) }
  }
  return (
    <Win {...win} className="f-why" title={<Decrypt key={ask} text={t(ask)} />}>
      <Chosen m={m} o={o} room={room} />
      <div className="f-side">
        <span className="ask-at" role="img" aria-label={t('fan_of', { a: at + 1, b: 3 })}>{[0, 1, 2].map(i => <i key={i} className={i <= at ? 'is-on' : ''} />)}</span>
        <div key={at} ref={list} className={`ask-all m-rise of-${all.length}`} role="group" aria-label={t(ask)}>
          {all.map((x, i) => <button key={i} type="button" aria-pressed={tap === i} disabled={tap !== null || !online} onClick={() => void pick(i)}>{x}</button>)}
        </div>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <button type="button" className="link" onClick={onEnd}>{t('p_skip')}</button>
      </div>
    </Win>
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

/** One choice: the picture, what the crowd says now, what it earned, and the next test. Straight after the test it comes out of the printer and the Pulse flies to its number. */
function Receipt({ me, call, m, o, was, arena, next, onNext, onCrowd, onWhy }: { me: Me; call: MyCall; m: Market; o: Outcome; was?: number; arena: string; next?: Market; onNext: (m: Market) => void; onCrowd: () => void; onWhy: () => void }) {
  const { t, lang, num } = useI18n()
  const [saved, setSaved] = useState<{ src: string; link: string; copied: boolean } | null>(null), [failed, setFailed] = useState(false)
  const url = `${location.origin}/${arena}`, id = me.id, name = o.name[lang]
  const invite = useCallback(() => api<Code>(`${arena}/invite`, { link: true }, { authorization: `Bearer ${id}` }, 5000), [arena, id])
  // Safari shares only straight from the tap, so one link is always ready before it.
  const spare = useRef<string | null>(null)
  const stock = useCallback(async () => (spare.current = `${url}?k=${(await invite()).code}`), [invite, url])
  useEffect(() => { void stock().catch(() => {}) }, [stock])
  const words = t('share', { x: name, p: pct(call.p) })

  const take = me.takes[m.id], closed = m.status === 'resolved', won = m.winner === o.id, mark = markOf(m, me)
  const spec = useSpec({ m, o, no: call.no, take }, call.p), face = JSON.stringify(spec)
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
  async function share() {
    setFailed(false)
    try {
      const link = spare.current ?? await stock(), file = new File([shot.current ?? await draw()], `spoiler-${slipNo(call.no)}.png`, { type: 'image/png' }), all = { files: [file], text: words, url: link }
      try {
        if (!navigator.canShare?.(all)) throw new Error('no files')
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

  const guess = call.guessed ? HOW[Math.max(0, SURE.findIndex(x => call.points <= x))] : null
  const got = [take?.paid.vote && [`f_did_${kindOf(m)}`, take.paid.vote], take?.paid.feedback && ['f_did_why', take.paid.feedback], take?.paid.daily && ['f_did_day', take.paid.daily]].filter(x => !!x) as [Key, number][]
  const fresh = was !== undefined, sum = paidOf(take), total = useRef<HTMLLIElement>(null), [n, setN] = useState(was ?? sum), shown = useRoll(n)
  // The lines above always add up to it. It counts up here and flies to the number in the bar.
  useEffect(() => {
    const t = setTimeout(() => { setN(sum); if (n < sum) fly(`+${num(sum - n)}`, total.current, document.querySelector('.f-wallet')) }, fresh ? 700 : 0)
    return () => clearTimeout(t)
  }, [sum])   // eslint-disable-line
  const print = useIn<HTMLDivElement>(fresh ? 0 : null), stamp = useIn<HTMLSpanElement>(mark)
  return (
    <main className="f-two receipt" tabIndex={-1}>
      <LevelUp me={me} />
      <Chosen m={m} o={o} room={arena}>{mark && <span ref={stamp} className="f-stamp display m-stamp" style={{ '--after': '300ms' } as CSSProperties}>{t(mark === 'first' ? 'f_mark_first' : 'f_mark_right')}</span>}</Chosen>
      <div className="f-side">
        <h1><Decrypt text={t('f_chose', { x: name })} /></h1>
        <div ref={print} className="f-paper m-print">
          <Share o={o} after={fresh ? 300 : 0} />
          <p>{closed ? t(won ? 'fan_won' : 'f_lost', { x: nameOf(m, m.winner, lang) }) : guess ? t('f_said', { g: t(guess), p: pct(o.p) }) : t('f_now', { p: pct(o.p) })}</p>
          <Votes m={m} />
          <ul>
            {got.map(([k, n]) => <li key={k}><span>{t(k)}</span><b className="display">+{n}</b></li>)}
            <li ref={total} className="f-sum"><span><i className="pulse-mark" />{t('f_sum')}</span><b className="display">{num(Math.round(shown))}</b></li>
            {!closed && take && !take.why && <li><button type="button" onClick={onWhy}><span>{t('f_do_why')}</span><b className="display">+{PAY.feedback}</b></button></li>}
          </ul>
        </div>
        {!closed && <p className="f-note">{t(take && !take.paid.vote ? endOf(kindOf(m)) : 'f_wait')}</p>}
        <div className="f-ways">
          <Slab kind="go" onClick={() => (next ? onNext(next) : onCrowd())}>{t(next ? 'f_next' : 'fan_see')}</Slab>
          <Slab kind="ghost" arrow={false} disabled={!spec} onClick={share}>{t('f_friend')}</Slab>
        </div>
        {failed && <p className="error" role="alert">{t('failed')}</p>}
        {take && m.kind !== 'plain' && <WithCrowd m={m} take={take} vote={me.calls.filter(c => c.market === m.id).at(-1)!.outcome} />}
      </div>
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
function Mine({ me, arena, act, refresh, all, onOpen, onWhy, onStart }: { me: Me | null; arena: string; act: Act; refresh: () => Promise<void>; all: { m: Market; o: Outcome }[]; onOpen: (id: string) => void; onWhy: (m: string, o: string) => void; onStart: (m: Market) => void }) {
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
        {due.length > 0 && <ul className="gifts">{due.map(gift)}</ul>}
        {today && <Today me={me} m={today} room={arena} onWhy={onWhy} onStart={onStart} />}
        {gifts.length > due.length && <section><h2>{t('p_rewards')}</h2><ul className="gifts">{gifts.filter(r => !due.includes(r)).map(gift)}</ul></section>}
      </section>
      <aside className="f-col">
        <section>
          <h2>{t('f_marks')}</h2>
          {marks.some(Boolean) ? <p className="f-marks">{(['first', 'right'] as const).map(k => { const n = marks.filter(x => x === k).length; return n > 0 && <span key={k} className={`f-stamp display is-${k}`}>{t(k === 'first' ? 'f_mark_first' : 'f_mark_right')}{n > 1 && ` × ${n}`}</span> })}</p> : <p className="f-note">{t('f_marks0')}</p>}
        </section>
        <section>
          <h2>{t('f_choices')}</h2>
          {!me.calls.length && <p className="f-note">{t('f_no_choices')}</p>}
          <div className="f-lines">
            {me.calls.map(c => {
              const x = all.find(y => y.o.id === c.outcome), mark = x && x.m.winner === c.outcome && markOf(x.m, me)
              return x && (
                <button key={c.outcome} type="button" className="f-line" onClick={() => onOpen(c.outcome)}>
                  <span className="f-thumb"><Piece m={x.m} o={x.o} room={arena} /></span>
                  <span><b className="display">{x.o.name[lang]}</b><small>{mark ? t(mark === 'first' ? 'f_mark_first' : 'f_mark_right') : x.m.winner ? t('f_lost', { x: nameOf(x.m, x.m.winner, lang) }) : x.m.question[lang]}</small></span>
                </button>
              )
            })}
          </div>
        </section>
        <Friend me={me} arena={arena} />
        <Drawer title={t('f_how')}><ul className="earn">{EARN.map(([n, what]) => <li key={what}><b className="display">+{n}</b><span>{t(what)}</span></li>)}</ul><p>{t('f_cash')}</p></Drawer>
        <LangToggle />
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
function Today({ me, m, room, onWhy, onStart }: { me: Me; m: Market; room: string; onWhy: (m: string, o: string) => void; onStart: (m: Market) => void }) {
  const { t, lang } = useI18n()
  const take = me.takes[m.id], call = lastCall(m, me), { done, streak } = me.daily
  const marked = !!take && moment({ kind: m.kind, durs: m.outcomes.map(o => o.media?.dur ?? 0) }, { ms: 0, heard: [], taps: take.taps, acts: take.acts }, m.outcomes.findIndex(o => o.id === call?.outcome), !!call?.guessed)
  const steps = [!!take?.all, marked, !!call, !!call?.guessed, !!take?.why], ask = !!call && !!take && !take.why
  return (
    <section>
      <h2>{t('p_daily')}</h2>
      <button type="button" className="f-line" disabled={done || (!!call && !ask)} onClick={() => (ask ? onWhy(m.id, call.outcome) : onStart(m))}>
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
