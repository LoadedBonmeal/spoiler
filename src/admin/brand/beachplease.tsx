// Beach, Please!, a rap and trap festival: the night is built like a bill. Acts go on and off the stage and the number says at once how many fans would find somebody they want.
import { useState } from 'react'
import { inText, people, reason, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { useRoll } from '../../parts.tsx'
import { best, Blk, Cells, Column, Let, Pic, toneOf } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { Asks, css, enough, Fact, front, Lead, listed, open, plays, Quiet, real, Say, sec, Seconds, tests, useSome, Wants } from './bits.tsx'
import { spanOf } from './reach.ts'

const bySize = (a: number[]) => (x: number, y: number) => a[y] - a[x] || x - y

function Overview({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), all = tests(ctx.snap), nights = all.filter(m => m.pulse!.reach && m.acts), rest = all.filter(m => !nights.includes(m)), shows = rest.filter(m => m.vertical === 'festival')
  // pulse.want of the option in front: who would really buy. What nobody has said it about yet comes last. Merch sells something else, so it stands here only when nothing else does.
  const sells = (shows.length ? shows : rest).map(m => ({ m, i: front(m), want: m.pulse!.want[front(m)] })).sort((a, b) => (b.want ?? -1) - (a.want ?? -1)), [rows, more] = useSome(sells), ref = useIn<HTMLUListElement>()
  if (!all.length) return <Quiet ctx={ctx} title={t('bp_build')}><ul className="b-bill">{[0, 1, 2].map(i => <li key={i}><span className="b-free" /></li>)}</ul></Quiet>
  return (
    <div className="br is-beach">
      {nights.map(m => <Builder key={m.id} m={m} />)}
      {rows.length > 0 && <Blk title={t('bp_sells')}>
        <ul ref={ref} className="b-sells m-rise">{rows.map(({ m, i, want }) => <li key={m.id}><button type="button" onClick={open(ctx, m)}>
          <Lead m={m} i={i} ratio="16 / 9" /><span className="b-bar"><Cells value={(want ?? 0) / 100} l={toneOf(m, i)} n={10} max={18} /><small>{want === null ? t('x_few') : wouldDo(m, lang)}</small></span><b className="display">{want === null ? '–' : `${want}%`}</b>
        </button></li>)}</ul>
        {more}
        {rows[0].want !== null && <Say k="bp_sellsTake" v={{ x: inText(rows[0].m.outcomes[rows[0].i], lang), p: rows[0].want, w: wouldDo(rows[0].m, lang) }} />}
      </Blk>}
    </div>
  )
}

/**
 * The bill: three places, every act of the question, and the share of fans the bill brings. pulse.reach knows each name alone,
 * the planned nights and the best three; for any other bill reach.ts gives the span those counts leave, and the bar shows it hatched.
 */
function Builder({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!.reach!, acts = m.acts!, sets = m.outcomes.map(o => o.acts!), v = m.pulse!.verdict
  const plan = best(r.sets.map(s => s.reach)), [bill, set] = useState<(number | null)[]>(() => [...sets[plan]].sort(bySize(r.acts)))
  const on = bill.filter(x => x !== null), span = spanOf(r, sets, on), [a, b] = span.map(pct), exact = a === b, top = pct(r.best.reach), low = useRoll(a), high = useRoll(b)
  const same = (x: number[]) => x.length === on.length && x.every(i => on.includes(i)), next = on.length === 3 ? on.reduce((x, y) => (r.acts[y] < r.acts[x] ? y : x)) : -1
  const tap = (i: number) => set(was => { const at = was.indexOf(i), free = was.indexOf(null); return was.map((x, k) => (k === at ? null : at < 0 && k === (free >= 0 ? free : was.indexOf(next)) ? i : x)) })
  // One swap is offered only where it leads to the best three, as the verdict says it.
  const swap = v.why === 'swap' && same(sets[v.o!]) && r.best.acts.filter(i => !sets[v.o!].includes(i)).length === 1 ? v.add! : -1
  const rows = [...m.outcomes.map((o, i) => ({ key: o.id, l: toneOf(m, i), name: o.name[lang], acts: o.acts!, reach: r.sets[i].reach })), { key: 'best', l: null, name: t('bp_best'), acts: r.best.acts, reach: r.best.reach }]
  // Two nights that bring almost the same stand above each other on the scale.
  const flags = [...rows].sort((x, y) => x.reach - y.reach), up = flags.map(() => false)
  flags.forEach((x, i) => { up[i] = i > 0 && x.reach - flags[i - 1].reach < 0.07 && !up[i - 1] })
  return (
    <Blk title={t('bp_build')} className="b-build">
      <div className="b-two">
        <div className="b-stage">
          <ul className="b-bill">{bill.map((x, k) => <li key={k}>{x === null ? <span className="b-free">{t('bp_free')}</span> : (
            <button type="button" onClick={() => tap(x)} aria-label={t('bp_off', { x: acts[x].name[lang] })}><Pic m={m} act={x} ratio="3 / 4" /><b className="display">{acts[x].name[lang]}</b><small>{x === next ? t('bp_next') : t('bp_alone', { p: pct(r.acts[x]) })}</small></button>
          )}</li>)}</ul>
          <div className="b-reach">
            <p aria-live="polite"><strong className="display">{exact ? `${Math.round(high)}%` : `${Math.round(low)}–${Math.round(high)}%`}</strong><span>{!on.length ? t('bp_none') : b >= top && exact ? t('bp_isBest') : exact ? t('bp_exact') : t('bp_span')}</span></p>
            <div className="b-scale" role="img" aria-label={rows.map(x => `${x.name} ${pct(x.reach)}%`).join(', ')}>
              <Cells value={span[0]} n={20} max={40} pace={0} /><i className="b-may" style={css({ '--a': Math.round(span[0] * 20), '--b': Math.round(span[1] * 20) })} />
              {flags.map((x, i) => <i key={x.key} className={`b-flag ${x.l ? '' : 'is-best'} ${up[i] ? 'is-up' : ''}`} style={css({ '--at': x.reach })}>{x.l ? <Let l={x.l} size={18} /> : <b className="display">{pct(x.reach)}%</b>}</i>)}
            </div>
          </div>
        </div>
        <ul className="b-acts">{acts.map((_, i) => i).sort(bySize(r.acts)).map(i => <li key={i}><button type="button" aria-pressed={on.includes(i)} className={i === swap ? 'is-swap' : ''} onClick={() => tap(i)}><Pic m={m} act={i} ratio="1 / 1" /><b>{acts[i].name[lang]}</b><small>{pct(r.acts[i])}%</small></button></li>)}</ul>
      </div>
      <ul className="b-nights">{rows.map(x => <li key={x.key}><button type="button" aria-pressed={same(x.acts)} onClick={() => set([...x.acts].sort(bySize(r.acts)))}>
        {x.l ? <Let l={x.l} /> : <i className="b-star" aria-hidden="true" />}<span><b className="display">{x.name}</b><small>{x.acts.map(i => acts[i].name[lang]).join(', ')}</small></span><Cells value={x.reach} l={x.l} n={10} max={14} /><strong className="display">{pct(x.reach)}%</strong>
      </button></li>)}</ul>
      <Say k="bp_take" v={{ a: acts[r.best.acts[0]].name[lang], b: acts[r.best.acts[1]].name[lang], c: acts[r.best.acts[2]].name[lang], p: top }}>{v.o !== null && reason(m, lang)}</Say>
    </Blk>
  )
}

/** reach.best.steps: what the second and the third name add to those already on the bill. */
function Steps({ m }: { m: Market }) {
  const { t, lang } = useI18n(), { acts, steps } = m.pulse!.reach!.best, name = (i: number) => m.acts![acts[i]].name[lang], plus = (i: number) => pct(steps[i]) - (i ? pct(steps[i - 1]) : 0)
  return (
    <Blk title={t('bp_steps')}>
      <ol className="b-steps">{acts.map((x, i) => <li key={x}><span className="b-head"><Pic m={m} act={x} ratio="1 / 1" />{i > 0 && <b className="display">+{plus(i)}</b>}</span><Column value={steps[i]} n={10} cell={14} /><strong className="display">{pct(steps[i])}%</strong><span>{name(i)}</span></li>)}</ol>
      <Say k="bp_stepsTake" v={{ c: name(2), p: plus(2), q: pct(steps[2]) }} />
    </Blk>
  )
}
function Own({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n
  if (!has(m)) return null
  const r = m.pulse!
  if (m.kind === 'lineup') return <div className="br is-beach"><Builder m={m} /><Steps m={m} /><Wants m={m} title={t('bp_who')} ratio="16 / 9" /></div>
  if (!plays(m)) return <div className="br is-beach"><Wants m={m} title={t('bp_choice')} /><Asks m={m} /></div>
  return (
    <div className="br is-beach">
      <Seconds ctx={ctx} m={m} title={t('bp_trailer')} shape="flat" high={44} play={([a]) => t('x_play', { s: sec(i18n, a) })}
        read={i => { const groups = [...listed(m, 'age', i18n), ...listed(m, 'type', i18n)].sort((a, b) => b.heads[i] - a.heads[i]); return <>
          {r.want[i] !== null && <Fact n={`${r.want[i]}%`}>{wouldDo(m, lang)}</Fact>}
          {r.peak[i] !== null && <Say k="bp_grab" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, r.peak[i]!) }}>{groups[0] && t('bp_first', { g: people(groups[0].by, groups[0].g, lang), p: pct(groups[0].heads[i]) })}</Say>}
        </> }} />
      {real(m).length > 0 && <Asks m={m} />}
    </div>
  )
}
const has = (m: Market) => enough(m) && (m.kind !== 'lineup' || !!m.pulse!.reach && !!m.acts)
const brand: Brand = { slug: 'beachplease', accent: '#c8ff2e', own: { en: 'Festival', ro: 'Festival' }, Overview, Own, has }
export default brand
