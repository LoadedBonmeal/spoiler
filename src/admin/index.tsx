// The admin panel of one room: the sign-in, then the shell with its pages. The big screen is ../host.tsx.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Desk, Market } from '../../shared/game.ts'
import { useI18n, type Key } from '../i18n.ts'
import { dissolve, setScene, Win } from '../kit.tsx'
import { travel } from '../motion.ts'
import { go as move, pin as held, usePath } from '../nav.ts'
import { api, useLive } from '../net.ts'
import { partner } from '../partners.ts'
import { useLight } from '../sky.tsx'
import { brandOf } from './brands.ts'
import Fans from './fans.tsx'
import Question from './question.tsx'
import Room from './room.tsx'
import { Guard, PLACES, Shell } from './shell.tsx'
import { SignIn } from './signin.tsx'
import Tests, { NewTest } from './tests.tsx'
import Today from './today.tsx'
import type { Ctx, Place, View } from './types.ts'

const VIEWS: View[] = ['result', 'why', 'who', 'own', 'next']
/** Where a model answers, the server gives it longer than ten seconds. */
const SLOW = /^(task|ask|brief)\b/

const busiest = (snap: Ctx['snap'] | null) => snap?.markets.filter(x => x.status === 'open').reduce<Market | undefined>((a, x) => (!a || x.history.length > a.history.length ? x : a), undefined)

export default function Admin({ arena }: { arena: string }) {
  const { t } = useI18n(), [pin, setPin] = useState(held.get), { snap, online, missing } = useLive(arena, 'stage')
  const enter = useCallback((v: string) => { held.set(v); dissolve(() => setPin(v)) }, [])
  useLayoutEffect(() => setScene('sealed'), [])
  useEffect(() => () => { document.title = 'SPOILER' }, [])
  if (missing) return <main className="notice"><Win title={t('unknown')} tone="paper" /></main>
  return pin ? <Panel arena={arena} pin={pin} snap={snap} online={online} onOut={() => enter('')} /> : <SignIn arena={arena} light={busiest(snap)} onIn={enter} />
}

function Panel({ arena, pin, snap, online, onOut }: { arena: string; pin: string; snap: Ctx['snap'] | null; online: boolean; onOut: () => void }) {
  const { t, lang } = useI18n(), brand = brandOf(arena), path = usePath().split('/').filter(Boolean), at = path.indexOf('admin')
  const base = `/${path.slice(0, at + 1).join('/')}`, [page = 'today', id = '', third = ''] = path.slice(at + 1)
  const place: Place = page === 't' ? 'tests' : PLACES.find(p => p === page) ?? 'today'
  const m = page === 't' ? snap?.markets.find(x => x.id === id) : undefined, view = VIEWS.find(v => v === third) ?? 'result'
  const [desk, setDesk] = useState<Desk | null>(null)
  const [open, setOpen] = useState(() => innerWidth >= 1600 && innerHeight > 560), [task, setTask] = useState<{ id?: string; market?: string; n: number } | null>(null)

  const admin = useCallback(<T,>(what: string, body: object = {}) => api<T>(`${arena}/admin/${what}`, body, { 'x-admin-pin': pin }, SLOW.test(what) ? 30_000 : undefined), [arena, pin])
  const out = useRef(onOut); out.current = onOut
  const reload = useCallback(async () => { try { setDesk(await admin<Desk>('desk')) } catch (e) { if ((e as Error).message === 'BAD_PIN') out.current(); throw e } }, [admin])
  // What fans ask for at the desk is not part of the live feed: it is read again on every page, and every ten seconds where it is shown.
  useEffect(() => {
    const read = () => { if (!document.hidden) void reload().catch(() => {}) }
    read()
    if (place !== 'fans' && place !== 'room') return
    const every = setInterval(read, 10_000)
    return () => clearInterval(every)
  }, [reload, place])

  const go = useCallback<Ctx['go']>(to => {
    const q = to.market ?? (!to.place && to.view && page === 't' ? decodeURIComponent(id) : null)
    const next = q ? `/t/${encodeURIComponent(q)}${to.view && to.view !== 'result' ? `/${to.view}` : ''}` : to.place === 'tests' && to.view ? `/tests/new${to.view === 'own' ? '/own' : ''}` : to.place && to.place !== 'today' ? `/${to.place}` : ''
    if (base + next === location.pathname) return
    // Between a list and a question, the picture of the question travels along.
    const pic = () => document.querySelector<HTMLElement>(`.sh-main [data-pic="${CSS.escape(to.market ?? decodeURIComponent(id))}"]`)
    travel((page === 't') === !to.market ? pic() : null, () => move(base + next), pic)
  }, [base, page, id])
  const ai = useCallback<Ctx['ai']>((id, market) => { setTask(x => ({ id, market, n: (x?.n ?? 0) + 1 })); setOpen(true) }, [])
  const ctx = useMemo<Ctx | null>(() => snap && { arena, snap, desk, admin, pin, online, reload, go, ai }, [arena, snap, desk, admin, pin, online, reload, go, ai])

  // The light behind the page is the question on screen, or the one the room talks about most.
  useLight(m ?? busiest(snap), true, 0.78)

  // A new page starts at its top, with its title read out.
  const key = `${page} ${id}`, ready = !!snap
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.sh-main')!, title = main.querySelector<HTMLElement>('h1')
    main.scrollTop = 0
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }) }
  }, [key, ready])
  const name = m ? m.question[lang] : page === 'tests' && id === 'new' ? t('t_new') : t(`nav_${place}` as Key)
  useEffect(() => { document.title = `${name} · ${partner(arena)?.name ?? 'SPOILER'}` }, [name, arena])

  return (
    <Shell ctx={ctx} brand={brand} base={base} place={place} task={task} open={open} setOpen={setOpen} onOut={onOut} onScreen={() => move(`${base}/screen${m ? `/${m.id}` : ''}`)}>
      {!online && <p className="sh-off" role="status">{t('reconnecting')}</p>}
      {ctx && <Guard at={location.pathname} says={<div className="sh-pg"><h1>{t('failed')}</h1><p className="pg-sub"><button type="button" className="sh-link" onClick={() => location.reload()}>{t('retry')}</button></p></div>}>{page === 't' ? m ? <Question key={m.id} ctx={ctx} m={m} view={view} /> : <Gone ctx={ctx} />
        : page === 'tests' ? id === 'new' ? <NewTest ctx={ctx} own={third === 'own'} /> : <Tests ctx={ctx} base={base} />
          : page === 'fans' ? <Fans ctx={ctx} /> : page === 'room' ? <Room ctx={ctx} base={base} onOut={onOut} /> : <Today ctx={ctx} brand={brand} base={base} />}</Guard>}
    </Shell>
  )
}

/** A question that went with a reset. */
function Gone({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n()
  return <div className="sh-pg"><h1>{t('t_gone')}</h1><p className="pg-sub"><button type="button" className="sh-link" onClick={() => ctx.go({ place: 'tests' })}>{t('t_all')}</button></p></div>
}
