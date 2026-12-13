// The menu of the panel, and the pages behind it. Each fills the content row of the stage: the frame draws the title above it.
import { useState, type CSSProperties, type ReactElement } from 'react'
import { template } from '../../shared/brief.ts'
import { Dossier } from '../dossier.tsx'
import { useI18n, type Key } from '../i18n.ts'
import { go } from '../native.tsx'
import { inviters } from '../scenes.tsx'
import { Pick } from '../views.tsx'
import { Go } from './bits.tsx'
import { Answers, Best, First, Friends } from './fans.tsx'
import { Code, Hand, Real, Shelf, Today } from './room.tsx'
import { NewTest, Tests } from './tests.tsx'
import type { Ctx } from './types.ts'
import './pages.css'

/** to: the address behind /<room>/admin. tab: the name among its neighbours, where one line of the menu leads to several pages. */
const ALL = {
  menu: { to: '/menu', title: 'm_menu' },
  tests: { to: '/tests', title: 'nav_tests' },
  new: { to: '/tests/new', title: 't_new', tab: 't_full' },
  own: { to: '/tests/new/own', title: 't_new', tab: 't_own' },
  fans: { to: '/fans', title: 'fa_h1', tab: 'fa_t1' },
  friends: { to: '/fans/friends', title: 'w_spreadQ', tab: 'fa_t2' },
  first: { to: '/fans/first', title: 'w_earsQ', tab: 'fa_t3' },
  best: { to: '/fans/best', title: 'fa_best', tab: 'fa_t4' },
  rewards: { to: '/rewards', title: 'm_hand', tab: 'm_handTab' },
  shelf: { to: '/rewards/list', title: 'm_shelf', tab: 'r_rewards' },
  daily: { to: '/rewards/daily', title: 'r_daily', tab: 'r_daily' },
  code: { to: '/code', title: 'r_code' },
  real: { to: '/real', title: 'm_real' },
} satisfies Record<string, { to: string; title: Key; tab?: Key }>
export type PageId = keyof typeof ALL
export const PAGES: Record<PageId, { to: string; title: Key; tab?: Key }> = ALL
const IDS = Object.keys(ALL) as PageId[]
/** '/fans/friends' is 'friends'. null: the address belongs to the stage. */
export const pageOf = (rest: string): PageId | null => IDS.find(id => ALL[id].to === rest.replace(/\/$/, '')) ?? null
export const addressOf = (arena: string, id: PageId) => `/${arena}/admin${PAGES[id].to}`

const TABS: PageId[][] = [['new', 'own'], ['fans', 'friends', 'first', 'best'], ['rewards', 'shelf', 'daily']]
const VIEW: Record<Exclude<PageId, 'menu'>, (p: { ctx: Ctx }) => ReactElement | null> = {
  tests: Tests, new: NewTest, own: p => <NewTest {...p} own />, fans: Answers, friends: Friends, first: First, best: Best, rewards: Hand, shelf: Shelf, daily: Today, code: Code, real: Real,
}

export function Page({ id, ctx }: { id: PageId; ctx: Ctx }) {
  const { t } = useI18n(), tabs = TABS.find(x => x.includes(id))
  if (id === 'menu') return <Menu ctx={ctx} />
  const View = VIEW[id]
  return (
    <div className={`pg pg-${id}`}>
      {tabs && <Pick label={t(PAGES[tabs[0]].title)} all={tabs.map(x => [x, t(PAGES[x].tab!)])} now={id} onPick={x => go(addressOf(ctx.arena, x), 'tab')} />}
      <View key={id} ctx={ctx} />
    </div>
  )
}

export function Menu({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), { snap, arena, admin } = ctx, [report, setReport] = useState(false), m = snap.markets[0]
  const page = (id: PageId, name: Key = PAGES[id].title) => ({ name, to: addressOf(arena, id) })
  const lines: { name: Key; to?: string; run?: () => void }[] = [
    page('tests'), page('new'), page('fans', 'nav_fans'), page('rewards', 'm_rewards'), page('code'), { name: 'nav_screen', to: `/${arena}/admin/screen` },
    ...(m ? [{ name: 'r_report' as Key, run: () => setReport(true) }] : []), ...(snap.kpi.sim ? [page('real')] : []), { name: 'nav_out', run: ctx.out },
  ]
  return (
    <>
    <nav className="mn" aria-label={t('m_menu')}>
      {lines.map(({ name, to, run }, i) => {
        const inside = <><span>{t(name)}</span><i aria-hidden="true" /></>, style = { '--n': i } as CSSProperties
        return to ? <Go key={name} to={to} style={style} go={() => go(to)}>{inside}</Go>
          : <button key={name} type="button" style={style} onClick={run}>{inside}</button>
      })}
    </nav>
    {report && m && <Dossier snap={snap} arena={arena} admin={admin} m={m} bullets={template({ ...snap, spreaders: inviters(snap) }, m.id, lang)} onClose={() => setReport(false)} />}
    </>
  )
}
