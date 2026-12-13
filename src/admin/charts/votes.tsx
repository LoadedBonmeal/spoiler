// The result: how many chose what. The rows stay in the order A, B, C, so an option is always found where it was.
import { inText, wouldDo } from '../../../shared/brief.ts'
import { count, pct, type Lang, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { Num } from '../../parts.tsx'
import type { ChartBase } from '../types.ts'
import { Cells, de, misled, Name, Pic, shares, Split, Take, toneOf, top } from './pix.tsx'

/** "37 votes, 57% would play it again": the line below an option. A line-up is also told by how many fans it reaches. */
function under(m: Market, i: number, lang: Lang, t: ReturnType<typeof useI18n>['t']): string {
  const n = m.outcomes[i].backers, r = m.pulse, set = r?.reach?.sets[i], w = r?.want[i], votes = count(lang, n, String(n), t('c_vote1'), t('c_votes'))
  return set ? `${votes}, ${t('c_reaches', { p: pct(set.reach) })}` : w != null && toneOf(m, i) !== 'N' ? `${votes}, ${t('c_would', { p: w, x: wouldDo(m, lang) })}` : votes
}
/** The sentence below the result. */
export function VotesTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), p = shares(m).map(pct), lead = top(m), next = Math.max(...p.filter((_, i) => i !== lead)), w = m.pulse?.want[lead], x = inText(m.outcomes[lead], lang), won = m.outcomes.find(o => o.id === m.winner)
  if (m.history.length < 5) return null      // a lead of one vote says nothing
  if (toneOf(m, lead) === 'N') return <Take b={t('c_noneLeads', { p: p[lead] })} />
  return <Take b={won ? t(won === m.outcomes[lead] ? 'c_wonTop' : 'c_wonOther', { x: inText(won, lang), y: x }) : p[lead] === next ? t('c_level') : t(p[lead] - next === 1 ? 'c_leads1' : 'c_leads', { x, n: p[lead] - next, de: de(p[lead] - next) })}>{!won && w != null && t('c_ofFans', { p: w, x: wouldDo(m, lang) })}</Take>
}

export function Votes({ m, pace = 1 }: ChartBase) {
  const { t, lang } = useI18n(), p = shares(m), lead = m.history.length ? top(m) : -1, off = !!m.pulse && !!misled(m.pulse)
  if (m.kind === 'duel') return (
    <div className="vt-duel">
      {[0, 1].map(i => <span key={i} data-pic={i === (lead === 1 ? 1 : 0) ? m.id : undefined}><Pic m={m} i={i} live={i === lead} letter /></span>)}
      <Split m={m} pace={pace} under={[under(m, 0, lang, t), under(m, 1, lang, t)]} />
    </div>
  )
  return (
    <ol className={`vt ${m.kind === 'plain' || m.kind === 'poster' ? 'is-big' : m.kind === 'lineup' ? 'is-trio' : ''}`}>
      {m.outcomes.map((o, i) => (
        <li key={o.id} className={i === lead ? 'is-top' : undefined}>
          <span className="vt-pic" data-pic={i === Math.max(0, lead) ? m.id : undefined}><Pic m={m} i={i} live={i === lead} ratio="var(--ratio)" /></span>
          <div className="vt-mid"><Name m={m} i={i} />{o.id === m.winner && <b className="vt-won">{t('d_won')}</b>}</div>
          <strong><Num n={pct(p[i])} f={n => `${n}%`} /></strong>
          <span className="vt-bar"><Cells value={p[i]} l={o.letter} tick={off ? m.pulse!.heads[i] : undefined} live={o.backers} pace={pace} label={`${pct(p[i])}%`} /></span>
          <small>{under(m, i, lang, t)}</small>
        </li>
      ))}
    </ol>
  )
}
