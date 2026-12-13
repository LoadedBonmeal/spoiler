// The decision in one line under every scene of a question, and the two steps that close it.
import { useEffect, useRef, useState } from 'react'
import { inText } from '../../shared/brief.ts'
import { backing, pct, type Market, type Snapshot } from '../../shared/game.ts'
import { say } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { buzz } from '../native.tsx'
import { Let, Name, Pic, Stamp, toneOf, verdictOf, VotesLine } from './charts/pix.tsx'
import type { Ctx } from './types.ts'

const up = (s: string) => s.replace(/^\p{L}/u, x => x.toUpperCase())
/** The option the decision is about. null: all of them, or none yet. */
const about = (m: Market) => (m.status === 'resolved' ? m.outcomes.findIndex(o => o.id === m.winner) : m.pulse?.n ? m.pulse.verdict.o : null)

/** How many chose an option. It lights up once when one more does. */
function Votes({ n }: { n: number }) {
  const was = useRef(n), more = n > was.current
  useEffect(() => { was.current = n }, [n])
  return <b key={n} className="display m-flash" data-in={more ? '' : undefined}>{n}</b>
}

/** onAct: closes an open question, or starts the rematch of a closed one. Without it the strip only tells. */
export function Strip({ m, onAct }: { m: Market; onAct?: () => void }) {
  const { t, lang } = useI18n(), v = verdictOf(m), i = about(m), open = m.status === 'open', name = i !== null ? m.outcomes[i].name[lang] : v === 'drop' ? t(m.kind === 'duel' ? 'd_both' : 'd_all3') : ''
  return (
    <section className="st-strip" aria-label={t('d_title')}>
      <p className="ss-what"><Stamp key={m.id} v={v} size={0} />{i !== null && <Let l={toneOf(m, i)} size={0} />}{name && <b className="display" title={name}>{name}</b>}</p>
      <p className="ss-votes" aria-label={m.outcomes.map(o => `${o.name[lang]}: ${o.backers}`).join(', ')}>{m.outcomes.map((o, k) => <span key={o.id} aria-hidden="true"><Let l={toneOf(m, k)} size={0} /><Votes n={o.backers} /></span>)}</p>
      <VotesLine m={m} />
      {onAct && <Slab kind={open ? 'go' : 'ghost'} aria-label={t(open ? 'd_close' : 'd_re')} onClick={onAct}>{t(open ? 'd_close' : 'd_re')}</Slab>}
    </section>
  )
}
/** Under the company's board there is no single question: only who all of it rests on. */
export const RoomStrip = ({ snap }: { snap: Snapshot }) => <section className="st-strip is-room"><VotesLine m={snap.markets[0]} room={snap.kpi} /></section>

/** Closing a question: which one won, and then one time "yes". Every phone and the big screen hear of it at once. */
export function Announce({ ctx, m, onClose }: { ctx: Ctx; m: Market; onClose: () => void }) {
  const { t, lang } = useI18n(), box = useRef<HTMLDialogElement>(null), [won, setWon] = useState<number | null>(null), [busy, setBusy] = useState(false), [early, setEarly] = useState(true), [bad, setBad] = useState(''), p = m.outcomes.map(o => backing(m, o)), first = m.outcomes.some(o => o.backers) ? p.indexOf(Math.max(...p)) : null      // all votes, like Result, the phones and the report
  useEffect(() => { box.current?.showModal() }, [])
  // The second press of a double click must not land on what has just appeared under it.
  useEffect(() => { box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); setEarly(true); const id = setTimeout(setEarly, 450, false); return () => clearTimeout(id) }, [won])
  useEffect(() => { if (m.status !== 'open' && !busy) onClose() }, [m.status])   // eslint-disable-line -- somebody else was faster
  const send = async () => {
    if (busy || early) return
    setBusy(true); setBad('')
    try { await ctx.admin('resolve', { market: m.id, winner: m.outcomes[won!].id }); buzz(30); void ctx.reload().catch(() => {}); onClose() }
    catch (e) { setBad(say(t, e)); setBusy(false) }
  }
  return (
    <dialog ref={box} className="an" aria-labelledby="an-h" onClose={onClose} onCancel={e => { if (busy) e.preventDefault(); else if (won !== null) { e.preventDefault(); setWon(null) } }}>
      <div key={won === null ? 0 : 1}>
        <h2 id="an-h" tabIndex={-1}>{won === null ? t('d_which') : t('d_sure', { x: inText(m.outcomes[won], lang) })}</h2>
        {won === null ? <>
          <p>{m.question[lang]}{m.criterion[lang] && <> {up(m.criterion[lang])}.</>}</p>
          <ul>{m.outcomes.map((o, i) => <li key={o.id} className={i === first ? 'is-first' : ''}><button type="button" onClick={() => { if (!early) { buzz(); setWon(i) } }}><Pic m={m} i={i} live={i === first} ratio="16 / 9" /><Name m={m} i={i} size={0} /><b className="display">{pct(p[i])}%</b></button></li>)}</ul>
          <div className="an-do"><Slab kind="ghost" arrow={false} onClick={onClose}>{t('d_notNow')}</Slab></div>
        </> : <>
          <span className="an-won"><Pic m={m} i={won} live letter ratio="16 / 9" /></span>
          <p>{t('d_sureSub')}</p>
          {bad && <p className="error" role="alert">{bad}</p>}
          <div className="an-do"><Slab kind="go" busy={busy} disabled={busy || !ctx.online} onClick={() => void send()}>{t('d_close')}</Slab><Slab kind="ghost" arrow={false} disabled={busy} onClick={() => setWon(null)}>{t('d_other')}</Slab></div>
        </>}
      </div>
    </dialog>
  )
}
