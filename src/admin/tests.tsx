// Every question of the room, and the form for a new one.
import { useEffect, useRef, useState } from 'react'
import { backing, leader, pct } from '../../shared/game.ts'
import { AddTest } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { go } from '../native.tsx'
import { Go } from './bits.tsx'
import { best, Let, Pic, Stamp, toneOf, verdictOf } from './charts/pix.tsx'
import { toDecide } from './today.tsx'
import type { Ctx } from './types.ts'

export function Tests({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), { arena, snap } = ctx, first = toDecide(snap.markets), base = `/${arena}/admin`
  // The option in front is the one with the most votes of all, as on the result. What can be decided comes first, then what still needs fans, then what is over.
  const all = [...first, ...snap.markets.filter(m => m.status === 'open' && !first.includes(m)), ...snap.markets.filter(m => m.status !== 'open')]
  return (
    <ul className="ts">
      <li><Go className="ts-new" to={`${base}/tests/new`} go={() => go(`${base}/tests/new`)}><b className="display">{t('t_new')}</b><i aria-hidden="true">+</i></Go></li>
      {all.map(m => { const votes = m.outcomes.map(o => backing(m, o)), i = m.status === 'open' ? best(votes) : m.outcomes.indexOf(leader(m)), o = m.outcomes[i]; return (
        <li key={m.id}>
          <Go to={`${base}/t/${m.id}`} go={() => ctx.go({ market: m.id })}>
            <span className="ts-pic" data-pic={m.id}><Pic m={m} i={i} ratio="16 / 9" /></span>
            <b className="display">{m.question[lang]}</b>
            <span className="ts-o">{m.status !== 'open' || m.pulse?.n ? <><Let l={toneOf(m, i)} size={20} /><span>{o.name[lang]}</span>{m.kind !== 'lineup' && m.pulse?.n ? <em>{pct(votes[i])}%</em> : null}</> : <em>{t('t_none')}</em>}</span>
            <Stamp v={verdictOf(m)} size={26} pace={0} />
          </Go>
        </li>
      ) })}
    </ul>
  )
}

/** own: the short way, two videos that are on YouTube already. */
export function NewTest({ ctx, own }: { ctx: Ctx; own?: boolean }) {
  const [live, setLive] = useState(false), known = useRef(new Set(ctx.snap.markets.map(m => m.id))), fresh = ctx.snap.markets.find(m => !known.current.has(m.id))?.id
  // Once it is on every phone, the new test opens here too. If the room is slow to say so, the list will do.
  useEffect(() => {
    if (!live) return
    if (fresh) { ctx.go({ market: fresh }); return }
    const late = setTimeout(() => go(`/${ctx.arena}/admin/tests`, 'back'), 4000)
    return () => clearTimeout(late)
  }, [live, fresh])   // eslint-disable-line
  return (
    <div className="pg-form">
      <AddTest arena={ctx.arena} pin={ctx.pin} admin={ctx.admin} own={own ? ctx.snap.markets[0]?.vertical ?? 'brand' : undefined} usual={ctx.snap.markets[0]?.vertical} onLive={() => setLive(true)} />
    </div>
  )
}
