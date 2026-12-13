// Why they chose it, in the words they could pick from.
import { WHY } from '../../../shared/tags.ts'
import type { Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import type { ChartBase } from '../types.ts'
import { Cells, Empty, Name, Pic, toneOf, top } from './pix.tsx'

/** The reasons for one option, the strongest first. */
function Why({ m, i, pace }: { m: Market; i: number; pace: number }) {
  const { t, lang } = useI18n(), all = m.pulse?.why[i] ?? []
  return all.length ? (
    <ol className="rs-why">{all.map(([k, p]) => <li key={k}><span>{WHY[m.kind][k][lang]}</span><b>{p}%</b><Cells value={p / 100} l={toneOf(m, i)} n={10} max={24} pace={pace} /></li>)}</ol>
  ) : <p className="rs-none">{t('c_noWhy')}</p>
}
/** Every option with its picture and its own reasons, side by side. */
export function Reasons({ m, pace = 1 }: ChartBase) {
  const lead = top(m), all = m.outcomes.map((_, i) => i).filter(i => i === lead || m.pulse?.why[i]?.length)
  if (!m.pulse?.why.some(x => x.length)) return <Empty><Cells value={0} /><Cells value={0} /><Cells value={0} /></Empty>
  return (
    <div className="rs-all">{all.map(i => <section key={i} className="rs-one"><header><Pic m={m} i={i} ratio="4 / 3" /><Name m={m} i={i} /></header><Why m={m} i={i} pace={pace} /></section>)}</div>
  )
}
