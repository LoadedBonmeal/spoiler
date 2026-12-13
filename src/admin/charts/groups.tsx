// Who likes what: the same question, asked of each group of fans on its own.
import { useState, type ReactNode } from 'react'
import { group, inText, people, wouldDo } from '../../../shared/brief.ts'
import { count, pct, type Market } from '../../../shared/game.ts'
import type { Group } from '../../../shared/pulse.ts'
import { useI18n } from '../../i18n.ts'
import type { ChartBase } from '../types.ts'
import { best, Cells, Empty, Let, Name, Pic, Quad, shares, Take, toneOf } from './pix.tsx'

export type By = 'age' | 'type'
/** The groups one can compare, and the switch between the two ways to cut the room. Age first, unless only the other one has enough fans. */
export function useBy(m: Market): { by: By; all: Group[]; pick: ReactNode } {
  const { t } = useI18n(), [want, set] = useState<By>('age'), seg = m.pulse?.seg, has = (b: By) => !!seg?.[b].length, by = has(want) ? want : has('age') ? 'age' : 'type'
  return { by, all: seg?.[by] ?? [], pick: has('age') && has('type') && <div className="gr-pick" role="group" aria-label={t('c_by')}>{(['age', 'type'] as const).map(b => <button key={b} type="button" aria-pressed={b === by} onClick={() => set(b)}>{t(b === 'age' ? 'c_byAge' : 'c_byType')}</button>)}</div> }
}
const None = ({ m }: { m: Market }) => { const { t } = useI18n(), n = m.pulse?.seg.hidden ?? 0; return <Empty says={t(n > 1 ? 'c_noGroupsN' : 'c_noGroups', { n })}><div className="gr">{[0, 1, 2].map(k => <span key={k}><Cells value={0} n={10} /><Cells value={0} n={10} /><Cells value={0} n={10} /></span>)}</div></Empty> }

/** One small result per group. by, all: from useBy(). */
export function Groups({ m, by, all, pace = 1 }: ChartBase & { by: By; all: Group[] }) {
  const { t, lang } = useI18n()
  if (!all.length) return <None m={m} />
  return (
    <ol className="gr">
      {all.map(g => { const w = best(g.heads); return (
        <li key={g.g}>
          <h3>{group(by, g.g, lang)}</h3><small>{count(lang, g.fans, String(g.fans), t('c_fan1'), t('c_fans'))}</small>
          <ul>{g.heads.map((p, i) => <li key={i} className={i === w ? 'is-top' : undefined} aria-label={`${m.outcomes[i].name[lang]} ${pct(p)}%`}><Let l={toneOf(m, i)} size={20} /><Cells value={p} l={toneOf(m, i)} n={10} max={20} pace={pace} /><b>{pct(p)}%</b></li>)}</ul>
        </li>
      ) })}
    </ol>
  )
}
/** Which group wants something else than the room? The one that is surest of it is named. */
export function GroupsTake({ m, by, all }: { m: Market; by: By; all: Group[] }) {
  const { t, lang } = useI18n(), name = (i: number) => (toneOf(m, i) === 'N' ? t('c_neitherWord') : inText(m.outcomes[i], lang)), room = best(shares(m))
  if (!all.length) return null
  const other = all.filter(g => best(g.heads) !== room).sort((a, b) => Math.max(...b.heads) - Math.max(...a.heads))
  if (!other.length) return <Take b={t('c_everyGroup', { x: name(room) })} />
  const g = other[0]
  return <Take b={t('c_groupPrefers', { g: people(by, g.g, lang), x: name(best(g.heads)) })}>{t(other.length === 1 ? 'c_restPrefers' : 'c_roomPrefers', { x: name(room) })}</Take>
}

/** Who wants what: the options against the groups, the strongest of every group lit, and at the right how many would really do it. */
export function Wants({ m, by, all }: { m: Market; by: By; all: Group[] }) {
  const { t, lang } = useI18n(), want = m.pulse?.want ?? [], rows = m.outcomes.map((_, i) => i).filter(i => toneOf(m, i) !== 'N')
  if (!all.length) return <None m={m} />
  return (
    <table className="wn">
      <thead><tr><th scope="col"><span className="sr">{t('c_option')}</span></th>{all.map(g => <th key={g.g} scope="col">{group(by, g.g, lang)}</th>)}{want.some(w => w != null) && <th scope="col" className="wn-w">{wouldDo(m, lang)}</th>}</tr></thead>
      <tbody>{rows.map(i => (
        <tr key={i}>
          <th scope="row"><Pic m={m} i={i} ratio="4 / 3" /><Name m={m} i={i} /></th>
          {all.map(g => <td key={g.g}><Quad value={g.heads[i]} l={toneOf(m, i)} lit={i === best(g.heads)} /></td>)}
          {want.some(w => w != null) && <td className="wn-w">{want[i] == null ? <span className="dust">–</span> : <><b>{want[i]}%</b><Cells value={want[i]! / 100} l={toneOf(m, i)} n={10} max={12} /></>}</td>}
        </tr>
      ))}</tbody>
    </table>
  )
}
