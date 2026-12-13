// Every question of the room, and the form for a new one.
import { useEffect, useRef, useState } from 'react'
import { AddTest } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { Pick } from '../views.tsx'
import { Let, Pic, Stamp, toneOf, verdictOf, VotesLine } from './charts/pix.tsx'
import { Go, Icon } from './shell.tsx'
import { about } from './today.tsx'
import type { Ctx } from './types.ts'

export default function Tests({ ctx, base }: { ctx: Ctx; base: string }) {
  const { t, lang } = useI18n(), all = [...ctx.snap.markets].sort((a, b) => +(a.status !== 'open') - +(b.status !== 'open'))
  return (
    <div className="sh-pg">
      <h1>{t('nav_tests')}</h1>
      <div className="ts-new"><Slab kind="go" arrow={false} onClick={() => ctx.go({ place: 'tests', view: 'next' })}><span className="ts-plus"><Icon of="plus" />{t('t_new')}</span></Slab></div>
      <ul className="sh-tests">
        {all.map(m => { const o = about(m); return (
          <li key={m.id} className={m.status === 'open' ? '' : 'is-closed'}>
            <span className="ts-pic" data-pic={m.id}><Pic m={m} i={m.outcomes.indexOf(o)} ratio="auto" /></span>
            <h2><Go to={`${base}/t/${m.id}`} go={() => ctx.go({ market: m.id })}>{m.question[lang]}</Go></h2>
            <p className="ts-o"><Let l={toneOf(m, m.outcomes.indexOf(o))} size={20} /><span>{o.name[lang]}</span></p>
            <VotesLine m={m} />
            <Stamp v={verdictOf(m)} size={24} pace={0} />
          </li>
        ) })}
      </ul>
      {!all.length && <p className="pg-sub">{t('td_noneSub')}</p>}
    </div>
  )
}

/** own: the short way, two videos that are on YouTube already. */
export function NewTest({ ctx, own }: { ctx: Ctx; own: boolean }) {
  const { t } = useI18n(), [live, setLive] = useState(false), known = useRef(new Set(ctx.snap.markets.map(m => m.id))), fresh = ctx.snap.markets.find(m => !known.current.has(m.id))?.id
  // Once it is on every phone, the new test opens here too. If the room is slow to say so, the list will do.
  useEffect(() => {
    if (!live) return
    if (fresh) { ctx.go({ market: fresh }); return }
    const late = setTimeout(() => ctx.go({ place: 'tests' }), 4000)
    return () => clearTimeout(late)
  }, [live, fresh])   // eslint-disable-line
  return (
    <div className="sh-pg is-narrow">
      <h1>{t('t_new')}</h1>
      <p className="pg-sub"><Pick label={t('t_which')} all={[['next', t('t_full')], ['own', t('t_own')]]} now={own ? 'own' : 'next'} onPick={view => ctx.go({ place: 'tests', view })} /></p>
      <div className="sh-blk sh-form">
        <AddTest key={`${own}`} arena={ctx.arena} pin={ctx.pin} admin={ctx.admin} own={own ? ctx.snap.markets[0]?.vertical ?? 'brand' : undefined} usual={ctx.snap.markets[0]?.vertical} onLive={() => setLive(true)} />
      </div>
    </div>
  )
}
