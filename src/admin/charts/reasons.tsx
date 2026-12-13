// Why they chose it, in the words they could pick from, and what they would change.
import { CHANGE, WHY } from '../../../shared/tags.ts'
import type { Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import type { ChartBase } from '../types.ts'
import { Cells, Empty, Name, Pic, Take, toneOf, top } from './pix.tsx'

/** The reasons for one option, the strongest first. */
function Why({ m, i, pace }: { m: Market; i: number; pace: number }) {
  const { t, lang } = useI18n(), all = m.pulse?.why[i] ?? []
  return all.length ? (
    <ol className="rs-why">{all.map(([k, p]) => <li key={k}><span>{WHY[m.kind][k][lang]}</span><b>{p}%</b><Cells value={p / 100} l={toneOf(m, i)} n={10} max={24} pace={pace} /></li>)}</ol>
  ) : <p className="rs-none">{t('c_noWhy')}</p>
}
/** Every option has its own reasons. A choice without anything to play shows them side by side with their pictures; otherwise the one in front, and the others on demand. */
export function Reasons({ m, pace = 1 }: ChartBase) {
  const { t } = useI18n(), lead = top(m), all = m.outcomes.map((_, i) => i).filter(i => i === lead || m.pulse?.why[i]?.length), rest = all.filter(i => i !== lead)
  if (!m.pulse?.why.some(x => x.length)) return <Empty><Cells value={0} /><Cells value={0} /><Cells value={0} /></Empty>
  const one = (i: number, pic: boolean) => <section key={i} className="rs-one"><header>{pic && <Pic m={m} i={i} ratio="4 / 3" />}<Name m={m} i={i} /></header><Why m={m} i={i} pace={pace} /></section>
  if (m.kind === 'plain' || m.kind === 'lineup') return <div className="rs-all">{all.map(i => one(i, true))}</div>
  return <div className="rs">{one(lead, false)}{rest.length > 0 && <details><summary>{t('c_showRest', { x: rest.map(i => (toneOf(m, i) === 'N' ? t('c_neitherWord') : m.outcomes[i].letter)).join(t('c_and')) })}</summary><div className="rs-all">{rest.map(i => one(i, false))}</div></details>}</div>
}
/** What the fans of the option in front would change, as chips with their share. */
export function Change({ m }: { m: Market }) {
  const { lang } = useI18n(), all = m.pulse?.change ?? []
  return all.length ? <ul className="rs-change">{all.map(([k, p]) => <li key={k}><b>{p}%</b>{CHANGE[m.kind][k][lang]}</li>)}</ul> : null
}
export function ReasonsTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), w = m.pulse?.why[top(m)]?.[0], c = m.pulse?.change.find(([k]) => k > 0)
  return w ? <Take b={t('c_mostSay', { x: WHY[m.kind][w[0]][lang] })}>{c && t('c_wouldChange', { x: CHANGE[m.kind][c[0]][lang] })}</Take> : null
}
