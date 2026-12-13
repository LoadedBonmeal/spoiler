// The sentences below the result and below the fans' guess over time.
import { inText } from '../../../shared/brief.ts'
import { backing, pct, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { best, de, Take, toneOf, top } from './pix.tsx'
import { turn } from './sums.ts'

/** The sentence below the result. */
export function VotesTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), p = m.outcomes.map(o => pct(backing(m, o))), lead = best(p), next = Math.max(...p.filter((_, i) => i !== lead)), x = inText(m.outcomes[lead], lang), won = m.outcomes.find(o => o.id === m.winner)
  if (m.history.length < 5) return null      // a lead of one vote says nothing
  if (toneOf(m, lead) === 'N') return <Take b={t('c_noneLeads', { p: p[lead] })} />
  // The votes that count may say something else: that is the news then.
  const real = m.pulse?.trusted ? top(m) : lead, y = toneOf(m, real) === 'N' ? t('c_neitherWord') : inText(m.outcomes[real], lang)
  if (won) return <Take b={t(won === m.outcomes[real] ? 'c_wonTop' : 'c_wonOther', { x: inText(won, lang), y })} />
  return <Take b={real !== lead && p[lead] !== next ? t('c_twist', { x, y }) : p[lead] === next ? t('c_level') : t(p[lead] - next === 1 ? 'c_leads1' : 'c_leads', { x, n: p[lead] - next, de: de(p[lead] - next) })} />
}

/** The sentence below the line of the fans' guess. A long history loses its oldest answers, so there it only says who leads. */
export function LeanTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), n = m.history.length, flip = turn(m.history)
  if (n < 5) return null
  const last = best(m.history[n - 1].slice(1)), x = toneOf(m, last) === 'N' ? t('c_neitherWord') : inText(m.outcomes[last], lang)
  return <Take b={n >= 300 ? t('c_leadsNow', { x }) : flip ? t(flip === 1 ? 'c_flipped1' : 'c_flipped', { x, n: flip, de: de(flip) }) : t('c_noflip', { x })} />
}
