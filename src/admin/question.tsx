// One question: its result, why, who, the company's own look at it and what to do next, with the decision always beside it.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { template } from '../../shared/brief.ts'
import { pct, type Brief, type Market } from '../../shared/game.ts'
import { say } from '../desk.tsx'
import { useI18n, type Key } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { advice, glue } from '../scenes.tsx'
import { brandOf } from './brands.ts'
import { Counted, CountedTake } from './charts/counted.tsx'
import { Groups, GroupsTake, useBy } from './charts/groups.tsx'
import { Lean, LeanTake } from './charts/lean.tsx'
import { Moments, MomentsTake } from './charts/moments.tsx'
import { Blk, Pic, top } from './charts/pix.tsx'
import { usePlay } from './charts/play.tsx'
import { Change, Reasons, ReasonsTake } from './charts/reasons.tsx'
import { Votes, VotesTake } from './charts/votes.tsx'
import { Announce, Decision, type Act } from './decision.tsx'
import type { Ctx, View } from './types.ts'
import './question.css'

export default function Question({ ctx, m, view }: { ctx: Ctx; m: Market; view: View }) {
  const { t, lang } = useI18n(), { snap, arena } = ctx, brand = brandOf(arena), n = snap.markets.length, at = snap.markets.findIndex(x => x.id === m.id)
  const has: View[] = ['result', ...(m.kind !== 'plain' || m.pulse?.why[top(m)]?.length ? ['why' as const] : []), 'who', ...(brand.has(m) ? ['own' as const] : []), 'next']
  const now = has.includes(view) ? view : 'result', [closing, setClosing] = useState(false)
  const turn = (by: number) => ctx.go({ view: has[(has.indexOf(now) + by + has.length) % has.length] }), step = (by: number) => ctx.go({ market: snap.markets[(at + by + n) % n].id, view: now })
  const act = (a: Act) => { if (a === 'close') setClosing(true); else ctx.ai('rematch', m.id) }

  // Left and right walk the views; with Shift, the questions. Up and down stay what they are on every page: they scroll.
  const keys = useRef((_: KeyboardEvent) => {})
  keys.current = e => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || document.querySelector('dialog[open]') || (e.target as Element).closest?.('input, textarea, select, video, [contenteditable], .sh-ai')) return
    e.preventDefault()
    if (e.shiftKey) step(by); else turn(by)
  }
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const tabs = useRef<HTMLElement>(null)
  useEffect(() => { tabs.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [now])

  return (
    <div className="qn">
      <header className="qn-top">
        <button type="button" className="qn-back" onClick={() => ctx.go({ place: 'tests' })}><Arrow back />{t('nav_tests')}</button>
        <p className={`qn-state is-${m.status}`}>{t(m.status === 'open' ? 'v_open' : 'v_closed')}</p>
        {n > 1 && <div className="qn-step"><button type="button" aria-label={t('v_prev')} onClick={() => step(-1)}><Arrow back /></button><span>{t('v_of', { a: at + 1, n })}</span><button type="button" aria-label={t('v_nextQ')} onClick={() => step(1)}><Arrow /></button></div>}
        <Menu ctx={ctx} m={m} />
      </header>
      <h1>{glue(m.question[lang])}</h1>
      <nav ref={tabs} className="qn-tabs" aria-label={t('v_views')}>{has.map(v => <button key={v} type="button" aria-current={v === now ? 'page' : undefined} onClick={() => ctx.go({ view: v })}>{v === 'own' ? brand.own[lang] : t(`v_${v}` as Key)}</button>)}</nav>
      <div className="qn-body">
        <div className="qn-view" key={now}>
          {now === 'result' ? <Result m={m} /> : now === 'why' ? <Why ctx={ctx} m={m} /> : now === 'who' ? <Who m={m} /> : now === 'own' ? <brand.Own ctx={ctx} m={m} /> : <Next ctx={ctx} m={m} onAct={act} />}
        </div>
        <Decision m={m} onAct={act} />
      </div>
      {closing && <Announce ctx={ctx} m={m} onClose={() => setClosing(false)} />}
    </div>
  )
}
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true"><path d={back ? 'M5 0h1v2H5zM4 1h1v2H4zM3 2h1v4H3zM2 3h1v2H2zM4 5h1v2H4zM5 6h1v2H5z' : 'M2 0h1v2H2zM3 1h1v2H3zM4 2h1v4H4zM5 3h1v2H5zM3 5h1v2H3zM2 6h1v2H2z'} fill="currentColor" /></svg>

/** What one does with a question that is not a decision. It closes with a click anywhere else, as a menu does. */
function Menu({ ctx, m }: { ctx: Ctx; m: Market }) {
  const { t } = useI18n(), box = useRef<HTMLDetailsElement>(null), [said, setSaid] = useState(''), daily = ctx.desk?.daily.on && ctx.desk.daily.market === m.id
  useEffect(() => {
    const off = (e: Event) => { const b = box.current; if (b?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !b.contains(e.target as Node))) { b.open = false; if (e instanceof KeyboardEvent) { e.preventDefault(); b.querySelector('summary')!.focus() } } }
    addEventListener('pointerdown', off); addEventListener('keydown', off, true)
    return () => { removeEventListener('pointerdown', off); removeEventListener('keydown', off, true) }
  }, [])
  useEffect(() => { if (!said) return; const late = setTimeout(() => setSaid(''), 4000); return () => clearTimeout(late) }, [said])
  const run = (f: () => Promise<unknown>, done: string) => { box.current!.open = false; f().then(() => setSaid(done), e => setSaid(say(t, e))) }
  return (
    <div className="qn-more">
      <details ref={box}>
        <summary aria-label={t('v_more')}><i /><i /><i /></summary>
        <div>
          {m.status === 'open' && <button type="button" disabled={daily} onClick={() => run(async () => { await ctx.admin('daily', { on: true, market: m.id }); await ctx.reload() }, t('v_dailyDone'))}>{t(daily ? 'v_dailyIs' : 'v_daily')}</button>}
          <a href={`${location.pathname.split('/t/')[0]}/screen/${encodeURIComponent(m.id)}`} target="_blank" rel="noreferrer" onClick={() => { box.current!.open = false }}>{t('v_screen')}</a>
          <button type="button" onClick={() => run(() => navigator.clipboard.writeText(`${location.origin}/${ctx.arena}`), t('v_copied'))}>{t('v_copy')}</button>
        </div>
      </details>
      <p role="status">{said}</p>
    </div>
  )
}

// ------------------------------------------------------------- the views

const Result = ({ m }: { m: Market }) => { const { t } = useI18n(); return <><Blk title={t('c_votesH')}><Votes m={m} /><VotesTake m={m} /></Blk><Blk title={t('c_lean')}><Lean m={m} /><LeanTake m={m} /></Blk></> }

function Why({ ctx, m }: { ctx: Ctx; m: Market }) {
  const { t } = useI18n(), play = usePlay(m, ctx.arena)
  return (
    <>
      {m.kind !== 'plain' && <Blk title={t(m.kind === 'poster' ? 'c_spot' : m.kind === 'lineup' ? 'c_acts' : 'c_moment')}><Moments m={m} play={play} /><MomentsTake m={m} /></Blk>}
      <Blk title={t('c_reasons')}><Reasons m={m} /><ReasonsTake m={m} /></Blk>
      {!!m.pulse?.change.length && <Blk title={t('c_change')}><Change m={m} /></Blk>}
    </>
  )
}

function Who({ m }: { m: Market }) {
  const { t, lang } = useI18n(), { by, all, pick } = useBy(m)
  return (
    <>
      <Blk title={t('c_groups')} aside={pick}><Groups key={by} m={m} by={by} all={all} /><GroupsTake m={m} by={by} all={all} /></Blk>
      <Blk title={t('c_counted')}><Counted m={m} /><CountedTake m={m} /></Blk>
      <Blk title={t('c_first')}>
        {m.firsts.length ? <ol className="qn-firsts">{m.firsts.slice(0, 3).map(f => <li key={f.handle}><span className="display">{f.handle}</span><span>{t('c_firstAt')}</span><b>{pct(f.p)}%</b></li>)}</ol>
          : <p>{t(m.status === 'open' ? 'c_firstLater' : 'c_firstNone', { x: m.question[lang] })}</p>}
      </Blk>
    </>
  )
}

function Next({ ctx, m, onAct }: { ctx: Ctx; m: Market; onAct: (a: Act) => void }) {
  const { t, lang } = useI18n(), [idea, setIdea] = useState<{ lang: string; text: string | null } | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState('')
  const { does, why, apart } = advice(m, lang), steps = [apart ? why : `${does}: ${why}`, ...template(ctx.snap, m.id, lang).slice(1)], won = m.outcomes.findIndex(o => o.id === m.winner), i = won >= 0 ? won : m.pulse?.verdict.o ?? top(m), mine = idea?.lang === lang ? idea : null
  const ask = async () => { setBusy(true); setBad(''); try { setIdea({ lang, text: (await ctx.admin<Brief>('brief', { market: m.id, lang })).idea ?? null }) } catch (e) { setBad(say(t, e)) } finally { setBusy(false) } }
  const row = (x: ReactNode, key: string | number, mark: ReactNode) => <li key={key}>{mark}<p>{x}</p></li>
  return (
    <Blk title={t('v_nextH')}>
      <div className="nx">
        <Pic m={m} i={i} live letter ratio={m.kind === 'poster' ? '2 / 3' : '16 / 9'} />
        <ol className="m-rise">{steps.map((s, k) => row(s, k, <b className="display" aria-hidden="true">{k + 1}</b>))}{mine?.text && row(mine.text, 'ai', <b className="nx-ai">AI</b>)}</ol>
      </div>
      {(bad || mine && !mine.text) && <p className="error" role="alert">{bad || t('v_noIdea')}</p>}
      <div className="nx-do">
        {m.status === 'open' && m.history.length > 0 && <Slab kind="ink" arrow={false} busy={busy} disabled={busy || !ctx.online} onClick={() => void ask()}>{t(busy ? 'v_thinking' : mine?.text ? 'v_idea2' : 'v_idea')}</Slab>}
        {m.history.length > 0 && <Slab kind="ghost" arrow={false} onClick={() => onAct('rematch')}>{t('d_rematch')}</Slab>}
        <Slab kind="ghost" arrow={false} onClick={() => ctx.go({ place: 'tests', view: 'own' })}>{t('v_testOwn')}</Slab>
      </div>
    </Blk>
  )
}
