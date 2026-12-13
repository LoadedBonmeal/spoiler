// Beach, Please!, a rap and trap festival: the night is built like a bill. Acts go on and off the stage and the number says at once how many fans would find somebody they want.
import { useState } from 'react'
import { inText, people, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market, type Snapshot } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { useRoll } from '../../parts.tsx'
import { best, Cells, Pic } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { act, Board, css, enough, front, keen, listed, Nights, nightsOf, of, open, plays, Quiet, Row, Rows, Say, sec, Seconds, tests, type BoardScene } from './bits.tsx'
import { spanOf } from './reach.ts'

const bySize = (a: number[]) => (x: number, y: number) => a[y] - a[x] || x - y
const isBill = (m: Market) => !!m.pulse?.reach && !!m.acts
const bill = (s: Snapshot) => tests(s).find(isBill)

/**
 * The bill: three places, every act of the question, and the share of fans the bill brings. pulse.reach knows each name alone,
 * the planned nights and the best three; for any other bill reach.ts gives the span those counts leave, and the bar shows it hatched.
 */
function Build({ ctx, m: one }: { ctx: Ctx; m: Market | null }) { const m = one ?? bill(ctx.snap); return m ? <Builder key={m.id} m={m} /> : null }
function Builder({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!.reach!, acts = m.acts!, sets = m.outcomes.map(o => o.acts!), v = m.pulse!.verdict, all = nightsOf(m, lang, t('bp_best'))
  const [bill, set] = useState<(number | null)[]>(() => [...sets[best(r.sets.map(s => s.reach))]].sort(bySize(r.acts)))
  const on = bill.filter(x => x !== null), span = spanOf(r, sets, on), [a, b] = span.map(pct), exact = a === b, most = pct(r.best.reach), low = useRoll(a), high = useRoll(b)
  const same = (x: number[]) => x.length === on.length && x.every(i => on.includes(i)), next = on.length === 3 ? on.reduce((x, y) => (r.acts[y] < r.acts[x] ? y : x)) : -1
  const tap = (i: number) => set(was => { const at = was.indexOf(i), free = was.indexOf(null); return was.map((x, k) => (k === at ? null : at < 0 && k === (free >= 0 ? free : was.indexOf(next)) ? i : x)) })
  // One swap is offered only where it leads to the best three, as the verdict says it.
  const swap = v.why === 'swap' && same(sets[v.o!]) && r.best.acts.filter(i => !sets[v.o!].includes(i)).length === 1 ? v.add! : -1
  return (
    <Board kind="is-night" say={<Say k="bp_take" v={{ a: acts[r.best.acts[0]].name[lang], b: acts[r.best.acts[1]].name[lang], c: acts[r.best.acts[2]].name[lang], p: most }} />}>
      <div className="b-night">
        <ul className="b-bill">{bill.map((x, k) => <li key={k}>{x === null ? <span className="b-free">{t('bp_free')}</span> : (
          <button type="button" onClick={() => tap(x)} aria-label={t('bp_off', { x: acts[x].name[lang] })}><Pic m={m} act={x} /><b className="display">{acts[x].name[lang]}</b></button>
        )}</li>)}</ul>
        <div className="b-reach">
          <p aria-live="polite"><strong className="display">{exact ? `${Math.round(high)}%` : `${Math.round(low)}–${Math.round(high)}%`}</strong><span>{!on.length ? t('bp_none') : b >= most && exact ? t('bp_isBest') : exact ? t('bp_exact') : t('bp_span')}</span></p>
          <div className="b-scale"><Cells value={span[0]} n={20} max={99} pace={0} /><i className="b-may" style={css({ '--a': Math.round(span[0] * 20), '--b': Math.round(span[1] * 20) })} /></div>
          <Nights label={t('ni_pick')} all={all} on={all.findIndex(x => same(x.acts))} set={k => set([...all[k].acts].sort(bySize(r.acts)))} />
        </div>
        <ul className="b-acts">{acts.map((_, i) => i).sort(bySize(r.acts)).map(i => <li key={i}><button type="button" aria-pressed={on.includes(i)} aria-label={`${acts[i].name[lang]}, ${pct(r.acts[i])}%`} className={i === swap ? 'is-swap' : ''} onClick={() => tap(i)}><Pic m={m} act={i} /><span>{acts[i].name[lang]}</span><b className="display">{pct(r.acts[i])}%</b></button></li>)}</ul>
      </div>
    </Board>
  )
}

/** reach.best.steps as a staircase: what the second and the third name add to those already on the bill. */
function Steps({ ctx, m: one }: { ctx: Ctx; m: Market | null }) {
  const { t, lang } = useI18n(), m = one ?? bill(ctx.snap), ref = useIn<HTMLOListElement>()
  if (!m) return null
  const { acts, steps } = m.pulse!.reach!.best, name = (i: number) => m.acts![acts[i]].name[lang], plus = (i: number) => pct(steps[i]) - (i ? pct(steps[i - 1]) : 0), cells = (p: number) => Math.round(p * 20)
  return (
    <Board say={<Say k="bp_stepsTake" v={{ c: name(2), p: plus(2), q: pct(steps[2]) }} />}>
      <ol ref={ref} className="b-steps m-cols" style={css({ '--tall': cells(steps[2]) })}>{acts.map((x, i) => (
        <li key={x} style={css({ '--on': cells(steps[i]), '--was': i ? cells(steps[i - 1]) : 0, '--i': i * 8, '--n': 20 })}><span><Pic m={m} act={x} /><strong className="display">{i > 0 && '+'}{plus(i)}%</strong></span><i className="bs-tower" /><b className="display">{name(i)}</b><small>{i > 0 ? t('bp_total', { p: pct(steps[i]) }) : t('bp_first1')}</small></li>
      ))}</ol>
    </Board>
  )
}

/** pulse.want of the option in front: who would really come. What nobody has said it about yet comes last. Merch sells something else, so it stands here only when nothing else does. */
const sells = (s: Snapshot) => { const all = tests(s).filter(m => !isBill(m)), shows = all.filter(m => m.vertical === 'festival'); return (shows.length ? shows : all).map(m => ({ m, i: front(m), want: m.pulse!.want[front(m)] })).sort((a, b) => (b.want ?? -1) - (a.want ?? -1)).slice(0, 5) }
function Ticket({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), rows = sells(ctx.snap), one = rows[0]
  if (!one) return null
  return (
    <Board say={one.want === null ? <Say k="x_fewSec" /> : <Say k="bp_sellsTake" v={{ x: inText(one.m.outcomes[one.i], lang), p: one.want, w: wouldDo(one.m, lang) }} />}>
      <Rows n={rows.length}>{rows.map(({ m, i, want }, n) => <Row key={m.id} m={m} i={i} lead={!n} sub={m.question[lang]} value={(want ?? 0) / 100} shape="ticket" n={want === null ? '–' : `${want}%`} note={want === null ? t('x_few') : !n && wouldDo(m, lang)} go={open(ctx, m)} />)}</Rows>
    </Board>
  )
}
function Trailer({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n, r = m.pulse!
  return <Seconds ctx={ctx} m={m} kind="is-flat" play={([a]) => t('x_play', { s: sec(i18n, a) })} say={i => {
    const g = [...listed(m, 'age', i18n), ...listed(m, 'type', i18n)].sort((a, b) => b.heads[i] - a.heads[i])[0]
    return r.peak[i] === null ? <Say k="x_fewSec" /> : <Say k="bp_grab" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, r.peak[i]!) }}>{g && t('bp_first', { g: people(g.by, g.g, lang), p: pct(g.heads[i]) })}</Say>
  }} />
}

const night: BoardScene = { id: 'night', label: { en: 'The night', ro: 'Seara' }, title: { en: 'Which three fill the beach?', ro: 'Ce trio umple plaja?' }, View: Build }
const names: BoardScene = { id: 'names', label: { en: 'Each name', ro: 'Fiecare nume' }, title: { en: 'What does each name add?', ro: 'Ce aduce fiecare nume?' }, View: Steps }
const ticket: BoardScene = { id: 'ticket', label: { en: 'The ticket', ro: 'Biletul' }, title: { en: 'What sells the ticket?', ro: 'Ce vinde biletul?' }, View: Ticket }
const trailer = of('second', { en: 'The second', ro: 'Secunda' }, { en: 'Which second sells the ticket?', ro: 'Ce secundă vinde biletul?' }, Trailer)
const tickets = { en: 'Tickets', ro: 'Bilete' }

const brand: Brand = {
  slug: 'beachplease', accent: '#c8ff2e', word: { en: 'Line-up', ro: 'Line-up' },
  scenes: (snap, m) => {
    if (m) return !enough(m) ? [] : isBill(m) ? [night, names] : m.kind === 'lineup' ? [] : plays(m) ? [trailer, ...act(m, tickets)] : [...act(m, tickets), ...keen(m, { en: 'For whom', ro: 'Pentru cine' }, { en: 'Who would really come?', ro: 'Cine ar veni sigur?' })]
    const all = [...(bill(snap) ? [night, names] : []), ...(sells(snap).length ? [ticket] : [])]
    return all.length ? all : [{ ...night, View: Quiet }]
  },
}
export default brand
