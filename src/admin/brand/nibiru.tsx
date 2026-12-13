// Nibiru, electronic music by the sea, for friends and for families: an evening from sunset to sunrise, one name against the whole list, and what each age wants of the weekend.
import { useState } from 'react'
import { inText, people } from '../../../shared/brief.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { AGES } from '../../../shared/pulse.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { best, Blk, Let, Name, Pic, Quad, toneOf, top } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { Asks, css, enough, Fact, inside, open, plays, Quiet, Say, sec, Seconds, Switch, tests, useSome, Versus, Wants } from './bits.tsx'

/** Cells of a disc: the sun of the first and the last hour, the moon between them. */
const DISC = Array.from({ length: 100 }, (_, i) => [i % 10, Math.floor(i / 10)]).filter(([x, y]) => (x - 4.5) ** 2 + (y - 4.5) ** 2 < 24).map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')
const Disc = () => <svg viewBox="0 0 10 10" aria-hidden="true"><path d={DISC} /></svg>

/** A night as it builds up: the act fewest fans want opens, the strongest closes. Height: pulse.reach.acts, one cell for every 5%. */
function Evening({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!.reach!, plan = best(r.sets.map(s => s.reach)), [k, set] = useState(plan)
  const nights = [...m.outcomes.map((o, i) => ({ l: toneOf(m, i), name: o.name[lang], acts: o.acts!, ...r.sets[i] })), { l: null, name: t('ni_crowd'), acts: r.best.acts, reach: r.best.reach }]
  const now = nights[k], acts = [...now.acts].sort((a, b) => r.acts[a] - r.acts[b] || b - a), cells = (p: number) => Math.max(1, Math.round(p * 20)), tall = cells(Math.max(...r.acts)), name = (i: number) => m.acts![i].name[lang], ref = useIn<HTMLOListElement>(k)
  return (
    <Blk title={t('ni_evening')} className="n-evening">
      <ol ref={ref} className="n-sky m-cols" style={css({ '--tall': tall })}>
        {acts.map((x, i) => (
          <li key={i} className={`is-${i}`} style={css({ '--on': cells(r.acts[x]), '--i': i * 5, '--n': tall })}>
            <Disc />
            <span className="n-tower"><Pic m={m} act={x} ratio="1 / 1" /><i data-l={now.l ?? undefined} /></span>
          </li>
        ))}
      </ol>
      <ol className="n-acts">{acts.map((x, i) => <li key={x}><small>{t((['ni_open', 'ni_build', 'ni_close'] as const)[i])}</small><b className="display">{name(x)}</b><strong className="display">{pct(r.acts[x])}%</strong></li>)}</ol>
      <div className="n-nights" role="group" aria-label={t('ni_pick')}>{nights.map((x, i) => <button key={i} type="button" aria-pressed={i === k} onClick={() => set(i)}><span className="px-name">{x.l ? <Let l={x.l} /> : <i className="b-star" aria-hidden="true" />}<b>{x.name}</b></span><strong className="display">{pct(x.reach)}%</strong><small>{t('ni_each')}</small></button>)}</div>
      <Say k="ni_take" v={{ x: now.l ? inText(m.outcomes[k], lang) : t('ni_crowdIn'), p: pct(now.reach), a: name(acts[0]), b: name(acts[2]), q: pct(r.acts[acts[2]]) }} />
    </Blk>
  )
}

/** One age at a time, through every question: what it wants (pulse.seg.age) and where that is not what everybody wants (headsT). */
function Ages({ ctx, all }: { ctx: Ctx; all: Market[] }) {
  const i18n = useI18n(), { t, lang } = i18n, has = AGES.map((_, g) => g).filter(g => all.some(m => m.pulse!.seg.age.some(x => x.g === g)))
  // Parents first: the festival is theirs too, and they are the smaller voice.
  const [g, set] = useState(has.at(-1) ?? 0), age = has.includes(g) ? g : has.at(-1)!
  const list = all.flatMap(m => { const x = m.pulse!.seg.age.find(x => x.g === age); return x ? [{ m, x, i: best(x.heads), all: top(m) }] : [] }).sort((a, b) => +(a.i === a.all) - +(b.i === b.all)), [rows, more] = useSome(list), other = list.find(x => x.i !== x.all)
  if (!has.length) return null
  return (
    <Blk title={t('ni_ages')} aside={has.length > 1 && <Switch label={t('ni_ages')} of={has.map(x => [x, AGES[x][lang]])} on={age} set={set} />}>
      <ul className="n-ages">{rows.map(({ m, x, i, all }) => (
        <li key={m.id}><button type="button" onClick={open(ctx, m)}>
          <Pic m={m} i={i} ratio="16 / 9" /><span className="br-lead"><small>{m.question[lang]}</small><Name m={m} i={i} size={24} /></span><strong className="display">{pct(x.heads[i])}%</strong>
          <small className={i === all ? '' : 'is-other'}>{i === all ? t('ni_same') : t('ni_other', { x: inText(m.outcomes[all], lang), p: pct(m.pulse!.headsT[all]) })}</small>
        </button></li>
      ))}</ul>
      {more}
      {other ? <Say k="ni_agesTake" v={{ g: people('age', age, lang), x: inText(other.m.outcomes[other.i], lang), y: inText(other.m.outcomes[other.all], lang) }} /> : <Say k="ni_agesSame" v={{ g: people('age', age, lang) }} />}
    </Blk>
  )
}

function Overview({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n(), all = tests(ctx.snap), nights = all.filter(m => m.pulse!.reach && m.acts), duel = all.filter(m => m.kind === 'duel').sort((a, b) => b.pulse!.trusted - a.pulse!.trusted)[0]
  if (!all.length) return <Quiet ctx={ctx} title={t('ni_evening')}><ol className="n-sky" style={css({ '--tall': 5 })}>{[0, 1, 2].map(i => <li key={i} className={`is-${i}`}><Disc /></li>)}</ol></Quiet>
  return <div className="br is-nibiru">{nights.map(m => <Evening key={m.id} m={m} />)}<div className="br-pair">{duel && <Versus ctx={ctx} m={duel} />}<Ages ctx={ctx} all={all} /></div></div>
}

/** The three nights side by side, act by act. */
function Nights({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!.reach!
  return (
    <Blk title={t('ni_all')}>
      <ul className="n-all">{m.outcomes.map((o, i) => <li key={o.id}><Name m={m} i={i} />{[...o.acts!].sort((a, b) => r.acts[b] - r.acts[a]).map(x => <span key={x} className="n-act"><Pic m={m} act={x} ratio="1 / 1" /><span>{m.acts![x].name[lang]}</span><Quad value={r.acts[x]} l={toneOf(m, i)} /></span>)}<strong className="display">{pct(r.sets[i].reach)}%</strong></li>)}</ul>
      <p className="br-small">{t('ni_allSub')}</p>
    </Blk>
  )
}
function Own({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n
  if (!has(m)) return null
  const r = m.pulse!
  if (m.kind === 'lineup') return <div className="br is-nibiru"><Evening m={m} /><Nights m={m} /><Wants m={m} title={t('ni_who')} ratio="16 / 9" /></div>
  if (!plays(m)) return <div className="br is-nibiru">{m.kind === 'duel' && <Versus m={m} />}<Wants m={m} title={t('ni_choice')} /><Asks m={m} /></div>
  return (
    <div className="br is-nibiru">
      {m.kind === 'duel' && <Versus m={m} />}
      <Seconds ctx={ctx} m={m} title={t('ni_energy')} shape="sky" high={80} play={([a]) => t('x_play', { s: sec(i18n, a) })}
        read={(i, s, [a, b]) => <><Fact n={`${pct(inside(r.heat[i], m.outcomes[i].media!.dur, a, b))}%`}>{t('x_near', { s: sec(i18n, s) })}</Fact>{r.peak[i] !== null && <Say k="ni_energyTake" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, r.peak[i]!) }} />}</>} />
    </div>
  )
}
const has = (m: Market) => enough(m) && (m.kind !== 'lineup' || !!m.pulse!.reach && !!m.acts)
const brand: Brand = { slug: 'nibiru', accent: '#9b8cff', own: { en: 'Weekend', ro: 'Weekend' }, Overview, Own, has }
export default brand
