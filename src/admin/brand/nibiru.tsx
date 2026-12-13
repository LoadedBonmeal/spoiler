// Nibiru, electronic music by the sea, for friends and for families: an evening from sunset to sunrise, one name against the whole list, and what each age wants of the weekend.
import { useState } from 'react'
import { inText, people } from '../../../shared/brief.ts'
import { pct, type Market, type Snapshot } from '../../../shared/game.ts'
import { AGES } from '../../../shared/pulse.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { best, Pic, top } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { act, Board, css, enough, keen, Nights, nightsOf, of, open, plays, Quiet, Row, Rows, Say, sec, Seconds, Switch, tests, Versus, type BoardScene } from './bits.tsx'

/** Cells of a disc: the sun of the first and the last hour, the moon between them. */
const DISC = Array.from({ length: 100 }, (_, i) => [i % 10, Math.floor(i / 10)]).filter(([x, y]) => (x - 4.5) ** 2 + (y - 4.5) ** 2 < 24).map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')
const isBill = (m: Market) => !!m.pulse?.reach && !!m.acts
const bill = (s: Snapshot) => tests(s).find(isBill)
const duel = (s: Snapshot) => tests(s).filter(m => m.kind === 'duel').sort((a, b) => b.pulse!.trusted - a.pulse!.trusted)[0]
const agesOf = (s: Snapshot) => AGES.map((_, g) => g).filter(g => tests(s).some(m => m.pulse!.seg.age.some(x => x.g === g)))

/** A night as it builds up: the act fewest fans want opens, the strongest closes. Height: pulse.reach.acts, one cell for every 5%. */
function Sky({ ctx, m: one }: { ctx: Ctx; m: Market | null }) { const m = one ?? bill(ctx.snap); return m ? <Evening key={m.id} m={m} /> : null }
function Evening({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!.reach!, [k, set] = useState(best(r.sets.map(s => s.reach))), nights = nightsOf(m, lang, t('ni_crowd')), now = nights[k]
  const acts = [...now.acts].sort((a, b) => r.acts[a] - r.acts[b] || b - a), cells = (p: number) => Math.max(1, Math.round(p * 20)), tall = cells(Math.max(...r.acts)), name = (i: number) => m.acts![i].name[lang], ref = useIn<HTMLOListElement>(k)
  return (
    <Board kind="is-evening" above={<Nights label={t('ni_pick')} all={nights} on={k} set={set} />} say={<Say k="ni_take" v={{ x: now.l ? inText(m.outcomes[k], lang) : t('ni_crowdIn'), p: pct(now.reach), a: name(acts[0]), b: name(acts[2]) }} />}>
      <ol ref={ref} className="n-sky m-cols" style={css({ '--tall': tall })}>
        {acts.map((x, i) => (
          <li key={i} className={`is-${i}`} style={css({ '--on': cells(r.acts[x]), '--i': i * 5, '--n': tall })}>
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d={DISC} /></svg>
            <span className="n-act"><Pic m={m} act={x} /><i className="bs-tower" data-l={now.l ?? undefined} /></span>
            <p><small>{t((['ni_open', 'ni_build', 'ni_close'] as const)[i])}</small><b className="display">{name(x)}</b><strong className="display">{pct(r.acts[x])}%</strong></p>
          </li>
        ))}
      </ol>
    </Board>
  )
}

const Against = ({ ctx, m: one }: { ctx: Ctx; m: Market | null }) => { const m = one ?? duel(ctx.snap); return m ? <Versus m={m} /> : null }

/** One age at a time, through every question: what it wants (pulse.seg.age), and as a mark on the bar what everybody gives the same option (headsT). What differs stands first. */
function Ages({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), has = agesOf(ctx.snap)
  // Parents first: the festival is theirs too, and they are the smaller voice.
  const [g, set] = useState(has.at(-1) ?? 0), age = has.includes(g) ? g : has.at(-1)!
  const list = tests(ctx.snap).flatMap(m => { const x = m.pulse!.seg.age.find(x => x.g === age); return x ? [{ m, x, i: best(x.heads), all: top(m) }] : [] }).sort((a, b) => +(a.i === a.all) - +(b.i === b.all)).slice(0, 5), other = list.find(x => x.i !== x.all), who = { g: people('age', age, lang) }
  if (!list.length) return null
  return (
    <Board above={has.length > 1 && <Switch label={t('ni_ages')} of={has.map(x => [x, AGES[x][lang]])} on={age} set={set} />}
      say={other ? <Say k="ni_agesTake" v={{ ...who, x: inText(other.m.outcomes[other.i], lang), y: inText(other.m.outcomes[other.all], lang) }} /> : <Say k="ni_agesSame" v={who} />}>
      <Rows n={list.length} again={age}>{list.map(({ m, x, i, all }, n) => <Row key={m.id} m={m} i={i} lead={!n} sub={m.question[lang]} value={x.heads[i]} tick={m.pulse!.headsT[i]} n={`${pct(x.heads[i])}%`} note={i === all ? t('ni_same', { p: pct(m.pulse!.headsT[all]) }) : t('ni_other', { x: inText(m.outcomes[all], lang) })} go={open(ctx, m)} />)}</Rows>
    </Board>
  )
}
function Energy({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n, { peak } = m.pulse!
  return <Seconds ctx={ctx} m={m} kind="is-energy" shape="sky" play={([a]) => t('x_play', { s: sec(i18n, a) })} say={i => peak[i] === null ? <Say k="x_fewSec" /> : <Say k="ni_energyTake" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, peak[i]!) }} />} />
}

const evening: BoardScene = { id: 'evening', label: { en: 'The evening', ro: 'Seara' }, title: { en: 'How does the evening build up?', ro: 'Cum crește seara?' }, View: Sky }
const against: BoardScene = { id: 'against', label: { en: 'One or all', ro: 'Unul sau toți' }, title: { en: 'One name or the whole list?', ro: 'Un nume sau toată lista?' }, View: Against }
const ages: BoardScene = { id: 'ages', label: { en: 'Ages', ro: 'Vârste' }, title: { en: 'What does each age want?', ro: 'Ce vrea fiecare vârstă?' }, View: Ages }
const energy = of('energy', { en: 'Energy', ro: 'Energia' }, { en: 'Where does the energy rise?', ro: 'Unde crește energia?' }, Energy)
const come = { en: 'Who comes', ro: 'Cine vine' }

const brand: Brand = {
  slug: 'nibiru', accent: '#9b8cff', word: { en: 'The evening', ro: 'Seara' },
  scenes: (snap, m) => {
    if (m) return !enough(m) ? [] : isBill(m) ? [evening] : m.kind === 'lineup' ? [] : m.kind === 'duel' ? [{ ...against, title: m.question }, ...(plays(m) ? [energy] : act(m, come))] : plays(m) ? [energy, ...act(m, come)] : [...act(m, come), ...keen(m, { en: 'For whom', ro: 'Pentru cine' }, { en: 'Who would really come?', ro: 'Cine ar veni sigur?' })]
    const one = duel(snap), all = [...(bill(snap) ? [evening] : []), ...(one ? [{ ...against, title: one.question }] : []), ...(agesOf(snap).length ? [ages] : [])]
    return all.length ? all : [{ ...evening, View: Quiet }]
  },
}
export default brand
