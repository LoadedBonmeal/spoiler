// What the admin sees first: what can be decided now, the company's own board, what still needs fans.
import { useCallback, type CSSProperties } from 'react'
import { count, kFactor, leader, pct, type Market } from '../../shared/game.ts'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { api, useCode, type Code } from '../net.ts'
import { LiveQr, Num } from '../parts.tsx'
import { advice } from '../scenes.tsx'
import { Let, Pic, Stamp, toneOf, verdictOf, VotesLine } from './charts/pix.tsx'
import { Go } from './shell.tsx'
import type { Brand, Ctx } from './types.ts'

const up = (s: string) => s.replace(/^\p{L}/u, x => x.toUpperCase())
export const ready = (m: Market) => m.status === 'open' && !!m.pulse && m.pulse.verdict.v !== 'wait'
/** The option a decision is about, or the one in front. */
export const about = (m: Market) => (m.status === 'open' && m.pulse?.verdict.o != null ? m.outcomes[m.pulse.verdict.o] : leader(m))

/** The code of the room, for as long as the page that shows it is open. */
export function RoomCode({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n(), { arena, pin } = ctx
  const now = useCode(useCallback(() => api<Code>(`${arena}/code`, undefined, { 'x-admin-pin': pin }, 5000), [arena, pin]))
  return <LiveQr now={now} url={`${location.origin}/${arena}`} title={t('r_code')} />
}

export default function Today({ ctx, brand, base }: { ctx: Ctx; brand: Brand; base: string }) {
  const { t, lang, num, num2 } = useI18n(), { snap } = ctx, k = snap.kpi
  const open = snap.markets.filter(m => m.status === 'open'), closed = snap.markets.filter(m => m.status !== 'open').slice(-3).reverse()
  // The most solid decision first, then the one with the most fans behind it.
  const now = open.filter(ready).sort((a, b) => (b.pulse!.verdict.hold ?? -1) - (a.pulse!.verdict.hold ?? -1) || b.pulse!.trusted - a.pulse!.trusted)
  const wait = open.filter(m => !ready(m)), fans = (n: number) => count(lang, n, num(n), t('d_fan1'), t('d_fans'))
  if (!snap.markets.length) return (
    <div className="sh-pg is-narrow">
      <h1>{t('td_none')}</h1><p className="pg-sub">{t('td_noneSub')}</p>
      <Slab kind="go" onClick={() => ctx.go({ place: 'tests', view: 'next' })}>{t('t_new')}</Slab>
      <div className="rm-qr"><RoomCode ctx={ctx} /></div>
    </div>
  )
  return (
    <div className="sh-pg">
      <h1>{t('td_h1')}</h1>
      <p className="pg-sub">{t('td_sub', { a: count(lang, open.length, String(open.length), t('td_open1'), t('td_open')), n: now.length })}</p>

      {now.length > 0 && (
        <section aria-label={t('td_now')}>
          <ul className="td-cards">
            {now.slice(0, 3).map((m, i) => { const o = about(m), at = m.outcomes.indexOf(o); return (
              <li key={m.id} className="td-card" style={{ '--n': i } as CSSProperties}>
                <span className="td-pic" data-pic={m.id}><Pic m={m} i={at} live={!i} /></span>
                <Stamp v={verdictOf(m)} size={32} pace={0} />
                <p className="td-o"><Let l={toneOf(m, at)} /><span>{o.name[lang]}</span>{m.kind !== 'lineup' && <b className="display">{pct(m.pulse!.headsT[at])}%</b>}</p>
                <h2><Go to={`${base}/t/${m.id}`} go={() => ctx.go({ market: m.id })}>{m.question[lang]}</Go></h2>
                <p>{up(advice(m, lang).why)}</p>
                <VotesLine m={m} />
              </li>
            ) })}
          </ul>
        </section>
      )}

      <brand.Overview ctx={ctx} />

      {wait.length > 0 && (
        <section className="sh-blk">
          <h2>{t('td_wait')}</h2>
          <ul className="td-wait">
            {wait.map(m => { const n = m.pulse?.trusted ?? 0, need = Math.max(0, 20 - n); return (
              <li key={m.id}>
                <Go to={`${base}/t/${m.id}`} go={() => ctx.go({ market: m.id })}>{m.question[lang]}</Go>
                <span className="td-bar" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
                <span className="dust">{need ? t('td_need', { x: count(lang, need, String(need), t('td_more1'), t('td_more')) }) : up(advice(m, lang).why)}</span>
              </li>
            ) })}
          </ul>
        </section>
      )}

      <section className="sh-blk">
        <h2>{t('td_room')}</h2>
        <dl className="td-three">
          <div><dt>{t('td_fans')}</dt><dd><Num n={k.fans} f={num} /></dd></div>
          <div><dt>{t('td_answers')}</dt><dd><Num n={k.calls} f={num} /></dd></div>
          <div><dt>{t('td_friends')}{k.invited > 0 && <small>{t('td_each', { n: num2(kFactor(k), 1) })}</small>}</dt><dd><Num n={k.invited} f={num} /></dd></div>
        </dl>
        {k.sim > 0 && <p className="sh-vl">{t('d_room', { n: fans(k.fans), s: num(k.sim) })}</p>}
      </section>

      {closed.length > 0 && (
        <section className="sh-blk">
          <h2>{t('td_closed')}</h2>
          <ul className="td-closed">
            {closed.map(m => <li key={m.id}><Go to={`${base}/t/${m.id}`} go={() => ctx.go({ market: m.id })}><Let l={toneOf(m, m.outcomes.indexOf(leader(m)))} size={32} /><span><b>{leader(m).name[lang]}</b> {t('td_won')}<small>{m.question[lang]}</small></span></Go></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
