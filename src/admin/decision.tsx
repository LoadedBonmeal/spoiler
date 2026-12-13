// What to do with a question, why, and on how many fans it rests: the same panel beside every view of it.
import { useEffect, useRef, useState } from 'react'
import { inText, took } from '../../shared/brief.ts'
import { pct, type Market } from '../../shared/game.ts'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { say } from '../desk.tsx'
import { advice } from '../scenes.tsx'
import { Cells, de, Let, misled, Name, Pic, shares, Stamp, toneOf, verdictOf, VotesLine } from './charts/pix.tsx'
import type { Ctx } from './types.ts'
import './question.css'

export type Act = 'close' | 'rematch'
const up = (s: string) => s.replace(/^\p{L}/u, x => x.toUpperCase())
/** The option the decision is about. null: all of them, or none yet. */
const about = (m: Market) => (m.status === 'resolved' ? m.outcomes.findIndex(o => o.id === m.winner) : m.pulse?.n ? m.pulse.verdict.o : null)

function Inside({ m, onAct, pace }: { m: Market; onAct: (a: Act) => void; pace: number }) {
  const { t, lang } = useI18n(), v = verdictOf(m), i = about(m), p = shares(m), off = !!m.pulse && !!misled(m.pulse), x = m.status === 'open' ? m.pulse?.verdict : undefined, open = m.status === 'open'
  return (
    <>
      <div className="dc-say">
        <Stamp v={v} pace={pace} />
        {i !== null ? <div className="dc-what"><Name m={m} i={i} size={28} /></div> : v === 'drop' && <div className="dc-what"><b className="display">{t(m.kind === 'duel' ? 'd_both' : 'd_all3')}</b></div>}
        <p>{up(advice(m, lang).why)}</p>
        {x?.hold && x.over !== undefined && <p className="dc-hold">{toneOf(m, x.over) === 'N' ? t(x.hold === 1 ? 'd_holdN1' : 'd_holdN', { n: x.hold, de: de(x.hold) }) : t(x.hold === 1 ? 'd_hold1' : 'd_hold', { n: x.hold, x: inText(m.outcomes[x.over], lang), de: de(x.hold) })}</p>}
      </div>
      <div className="dc-votes">
        <h2>{t(open ? 'd_votesNow' : 'd_votes')}</h2>
        <ol>{m.outcomes.map((o, k) => <li key={o.id}><Let l={toneOf(m, k)} /><span>{o.name[lang]}</span><em>{o.backers}</em><b>{pct(p[k])}%</b><Cells value={p[k]} l={toneOf(m, k)} n={10} max={30} tick={off ? m.pulse!.heads[k] : undefined} live={o.backers} pace={pace} /></li>)}</ol>
        {off && <p className="dc-note">{t('d_counted', { did: took(m, lang) })}</p>}
      </div>
      <div className="dc-foot">
        <Slab kind={v === 'wait' ? 'ghost' : 'go'} arrow={false} onClick={() => onAct(open ? 'close' : 'rematch')}>{t(open ? 'd_close' : 'd_rematch')}</Slab>
        <VotesLine m={m} />
      </div>
    </>
  )
}

/** Beside the view, above it, or on a phone as a bar at the foot of the page that opens: the width of the page decides, see question.css. */
export function Decision({ m, onAct, pace = 1 }: { m: Market; onAct: (a: Act) => void; pace?: number }) {
  const { t, lang } = useI18n(), sheet = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false), i = about(m)
  useEffect(() => { if (open) sheet.current?.showModal(); else sheet.current?.close() }, [open])
  return (
    <>
      <aside className="dc" aria-label={t('d_title')}><Inside m={m} onAct={onAct} pace={pace} /></aside>
      <button type="button" className="dc-bar" aria-haspopup="dialog" onClick={() => setOpen(true)}><Stamp v={verdictOf(m)} size={28} pace={0} />{i !== null && <Let l={toneOf(m, i)} size={28} />}<span><VotesLine m={m} /></span><i aria-hidden="true" /></button>
      <dialog ref={sheet} className="dc-sheet" aria-label={m.question[lang]} onClose={() => setOpen(false)} onClick={e => { if (e.target === sheet.current) setOpen(false) }}>
        {open && <div className="dc"><button type="button" className="dc-x" onClick={() => setOpen(false)}>{t('close')}</button><Inside m={m} pace={0} onAct={a => { setOpen(false); onAct(a) }} /></div>}
      </dialog>
    </>
  )
}

/** Closing a question: which one won, and then one time "yes". Every phone and the big screen hear of it at once. */
export function Announce({ ctx, m, onClose }: { ctx: Ctx; m: Market; onClose: () => void }) {
  const { t, lang } = useI18n(), box = useRef<HTMLDialogElement>(null), [won, setWon] = useState<number | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), p = shares(m)
  useEffect(() => { box.current?.showModal() }, [])
  useEffect(() => { box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }) }, [won])
  const send = async () => {
    setBusy(true); setBad('')
    try { await ctx.admin('resolve', { market: m.id, winner: m.outcomes[won!].id }); void ctx.reload().catch(() => {}); onClose() }
    catch (e) { setBad(say(t, e)); setBusy(false) }
  }
  return (
    <dialog ref={box} className="an" aria-labelledby="an-h" onClose={onClose} onCancel={e => { if (busy) e.preventDefault() }} onClick={e => { if (e.target === box.current && !busy) onClose() }}>
      <div>
        <h2 id="an-h" tabIndex={-1}>{won === null ? t('d_which') : t('d_sure', { x: inText(m.outcomes[won], lang) })}</h2>
        {won === null ? <>
          <p>{m.question[lang]}{m.criterion[lang] && <> {up(m.criterion[lang])}.</>}</p>
          <ul>{m.outcomes.map((o, i) => <li key={o.id}><button type="button" onClick={() => setWon(i)}><Pic m={m} i={i} ratio="16 / 9" /><Name m={m} i={i} /><b className="display">{pct(p[i])}%</b></button></li>)}</ul>
          <Slab kind="ghost" arrow={false} onClick={onClose}>{t('d_notNow')}</Slab>
        </> : <>
          <span className="an-won"><Pic m={m} i={won} live letter /></span>
          <p>{t('d_sureSub')}</p>
          {bad && <p className="error" role="alert">{bad}</p>}
          <div className="an-do"><Slab kind="go" arrow={false} busy={busy} disabled={busy || !ctx.online} onClick={() => void send()}>{t('d_close')}</Slab><Slab kind="ghost" arrow={false} disabled={busy} onClick={() => setWon(null)}>{t('d_other')}</Slab></div>
        </>}
      </div>
    </dialog>
  )
}
