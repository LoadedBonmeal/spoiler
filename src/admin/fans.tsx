// The people behind the numbers: whose answers count, who brings others, who knew first, who listens best. One question on each page.
import type { ReactNode } from 'react'
import { count, pct } from '../../shared/game.ts'
import { LEVELS } from '../../shared/pulse.ts'
import { Quality } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { inviters } from '../scenes.tsx'
import { Chains } from '../stats.tsx'
import { Let } from './charts/pix.tsx'
import type { Ctx } from './types.ts'

interface P { ctx: Ctx }
const None = ({ children }: { children: ReactNode }) => <p className="pg-none">{children}</p>

export function Answers({ ctx }: P) {
  const { t } = useI18n(), { desk, admin, reload } = ctx
  return <><div className="pg-form">{desk && <Quality desk={desk} admin={admin} reload={reload} />}</div><p className="pg-says">{t('fa_sub')}</p></>
}

/** Every fan is a square, joined to whoever brought them. */
export function Friends({ ctx: { snap } }: P) {
  const { t, lang, num } = useI18n(), k = snap.kpi
  if (!k.invited) return <None>{t('noSpread')}</None>
  return (
    <>
      <div className="fa-tree">
        <Chains snap={snap} per={15} />
        <ol className="pg-rows is-names">{inviters(snap).slice(0, 3).map((f, i) => <li key={f.code}><b className="display">{f.handle}</b><strong className="display">+{num(f.reach)}{!i && <small>{t('fa_reach')}</small>}</strong></li>)}</ol>
      </div>
      <p className="pg-says">{t('fa_friendsSub', { a: num(k.invited), b: count(lang, k.fans, num(k.fans), t('d_fan1'), t('d_fans')) })}</p>
    </>
  )
}

export function First({ ctx: { snap } }: P) {
  const { t, lang } = useI18n(), best = snap.ears.slice(0, 5)
  if (!best.length) return <None>{t(snap.markets.some(m => m.status === 'resolved') ? 'nobodyFirst' : 'earsLater')}</None>
  // Their calls may belong to several questions: these are named, or counted.
  const of = snap.markets.filter(q => q.status === 'resolved' && best.some(e => q.outcomes.some(o => o.id === q.winner && o.name.en === e.best.name.en)))
  return (
    <>
      <ol className="pg-rows">{best.map((e, i) => <li key={e.code}><b className="display">{e.handle}</b><span><Let l={e.best.letter} size={28} />{e.best.name[lang]}</span><strong className="display">{pct(e.best.p)}%{!i && <small>{t('c_then')}</small>}</strong></li>)}</ol>
      <p className="pg-says">{of.length > 2 ? t('w_early3', { n: of.length }) : of.length > 0 && t('w_early', { x: of.map(q => (lang === 'ro' ? `„${q.question.ro}”` : `“${q.question.en}”`)).join(lang === 'ro' ? ' și ' : ' and ') })}</p>
    </>
  )
}

export function Best({ ctx: { snap } }: P) {
  const { t, lang, num } = useI18n()
  if (!snap.makers.length) return <None>{t('p_wMakers')}</None>
  return (
    <>
      <ol className="pg-rows">{snap.makers.slice(0, 5).map((x, i) => <li key={x.code}><b className="display">{x.handle}</b><span>{LEVELS[x.level][lang]}</span><strong className="display">{num(x.pulse)}{!i && <small>{t('p_pulse')}</small>}</strong></li>)}</ol>
      <p className="pg-says">{t('fa_bestSub')}</p>
    </>
  )
}
