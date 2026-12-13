// The people behind the numbers: whose answers count, who brings others, who knew first, and what they are waiting for.
import { count, pct } from '../../shared/game.ts'
import { LEVELS } from '../../shared/pulse.ts'
import { Claims, Quality } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { Block } from '../parts.tsx'
import { inviters } from '../scenes.tsx'
import { Chains } from '../stats.tsx'
import type { Ctx } from './types.ts'

export default function Fans({ ctx }: { ctx: Ctx }) {
  const { t, lang, num } = useI18n(), { snap, desk, admin, reload } = ctx, k = snap.kpi, fans = (n: number) => count(lang, n, num(n), t('d_fan1'), t('d_fans'))
  return (
    <div className="sh-pg">
      <h1>{t('fa_h1')}</h1>
      <p className="pg-sub">{t('fa_sub')}</p>
      <div className="sh-grid">
        <section className="sh-blk sh-w7">
          <h2>{t('fa_quality')}</h2>
          {desk && <div className="sh-form"><Quality desk={desk} admin={admin} reload={reload} /></div>}
        </section>
        <section className="sh-blk sh-w5">
          <h2>{t('fa_claims')}</h2>
          {desk && <div className="sh-form"><Claims desk={desk} admin={admin} reload={reload} /></div>}
        </section>
        <section className="sh-blk sh-w12">
          <h2>{t('fa_friends')}</h2>
          {!k.invited ? <p className="dust">{t('noSpread')}</p> : (
            <div className="fa-tree">
              <Chains snap={snap} per={15} />
              <div>
                <ol className="sh-list">{inviters(snap).slice(0, 3).map(f => <li key={f.code}><span className="display">{f.handle}</span><small>{t('fa_reach')}</small><b className="display">+{num(f.reach)}</b></li>)}</ol>
                <p>{t('fa_friendsSub', { a: num(k.invited), b: fans(k.fans) })}</p>
              </div>
            </div>
          )}
        </section>
        <section className="sh-blk sh-w7">
          <h2>{t('fa_first')}</h2>
          {!snap.ears.length ? <p className="dust">{t(snap.markets.some(m => m.status === 'resolved') ? 'nobodyFirst' : 'earsLater')}</p> : <>
            <p className="dust">{t('fa_firstSub')}</p>
            <ol className="sh-list">{snap.ears.slice(0, 5).map(e => <li key={e.code}><span className="display">{e.handle}</span><small><Block l={e.best.letter} size={20} />{e.best.name[lang]}</small><b className="display">{pct(e.best.p)}%</b></li>)}</ol>
          </>}
        </section>
        <section className="sh-blk sh-w5">
          <h2>{t('fa_makers')}</h2>
          {!snap.makers.length ? <p className="dust">{t('p_wMakers')}</p> : (
            <ol className="sh-list">{snap.makers.slice(0, 5).map(x => <li key={x.code}><span className="display">{x.handle}</span><small>{LEVELS[x.level][lang]}</small><b className="display">{num(x.pulse)}</b></li>)}</ol>
          )}
        </section>
      </div>
    </div>
  )
}
