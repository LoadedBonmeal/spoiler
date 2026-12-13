// WBT, an agency for creators: which ad gets the money, for whom, and where people stop watching. The board is a media plan; whoever it is for is chosen first.
import { useState } from 'react'
import { inText, people, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { AGES, TYPES } from '../../../shared/pulse.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { best, Blk, Cells, HeatRow, Pic, Stamp, toneOf, verdictOf } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { Asks, css, enough, Fact, front, inside, Keen, open, plays, Quiet, real, Say, sec, Seconds, Switch, tests, useSome, Versus, Wants } from './bits.tsx'

type Who = 'all' | `${'age' | 'type'} ${number}`

/** One row for every test: its best ad for the chosen audience, its seconds, and how many would act on it. For everybody: headsT and want. For a group: its own heads and want (pulse.seg). */
function Plan({ ctx, all }: { ctx: Ctx; all: Market[] }) {
  const i18n = useI18n(), { t, lang } = i18n, groups = (['age', 'type'] as const).flatMap(by => (by === 'age' ? AGES : TYPES).map((x, g) => ({ k: `${by} ${g}` as Who, by, g, name: x[lang] }))).filter(x => all.some(m => m.pulse!.seg[x.by].some(g => g.g === x.g)))
  const [who, set] = useState<Who>('all'), aim = groups.find(x => x.k === who), ref = useIn<HTMLOListElement>()
  const list = all.map(m => { const r = m.pulse!, g = aim && r.seg[aim.by].find(x => x.g === aim.g), i = g ? best(g.heads) : front(m); return { m, i, none: !!aim && !g, share: (g ? g.heads : r.headsT)[i], want: aim ? g?.want ?? null : r.want[i] } }).sort((a, b) => +a.none - +b.none || (b.want ?? -1) - (a.want ?? -1) || b.share - a.share)
  const [rows, more] = useSome(list), one = list[0]
  return (
    <Blk title={t('ad_plan')}>
      {groups.length > 1 && <Switch label={t('ad_for')} of={[['all', t('x_every')], ...groups.map((x): [Who, string] => [x.k, x.name])] as [Who, string][]} on={aim ? who : 'all'} set={set} />}
      <ol ref={ref} className="w-plan m-rise">{rows.map(({ m, i, none, share, want }) => { const r = m.pulse!, media = m.outcomes[i].media, seen = plays(m) && r.peak[i] !== null && media; return (
        <li key={m.id} className={none ? 'is-none' : ''}><button type="button" onClick={open(ctx, m)}>
          <span className="w-phone"><Pic m={m} i={i} ratio="3 / 4" letter /><Stamp v={verdictOf(m)} size={24} /></span>
          <span className="w-want">{none ? <small>{t('ad_none')}</small> : want === null ? <small>{t('x_few')}</small> : <><b className="display">{want}%</b><small>{wouldDo(m, lang)}</small></>}</span>
          <span className="br-lead"><b className="display">{m.outcomes[i].name[lang]}</b><small>{m.question[lang]}</small></span>
          <span className="w-line">{seen ? <><Line m={m} i={i} /><small>{t('ad_marks', { a: r.first[i] === null ? '–' : sec(i18n, r.first[i]!), b: r.heard[i] ?? 0 })}</small></> : <><Cells value={share} l={toneOf(m, i)} n={10} /><small>{t('x_chose', { p: pct(share) })}</small></>}</span>
        </button></li>
      ) })}</ol>
      {more}
      {one && !one.none && one.want !== null && <Say k={aim ? 'ad_takeFor' : 'ad_take'} v={{ x: inText(one.m.outcomes[one.i], lang), g: aim ? people(aim.by, aim.g, lang).replace(/^./, c => c.toLowerCase()) : '', p: one.want, w: wouldDo(one.m, lang) }} />}
    </Blk>
  )
}
/** heat with the first tap (first) and hatched from where the average fan has stopped (heard). */
function Line({ m, i }: { m: Market; i: number }) {
  const r = m.pulse!, end = Math.round(((r.heard[i] ?? 100) / 100) * 32)
  return <span className="br-strip" style={css({ '--n': 32, '--max': '99px', '--high': '24px' })}><HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={m.outcomes[i].media!.dur} peak={r.peak[i]} first={r.first[i]} high={24} />{end < 32 && <span className="br-over"><i className="br-left" style={css({ '--a': end, '--b': 32 })} /></span>}</span>
}

/** Any two ads of the room against each other, also from different tests: only what is measured the same way everywhere. */
function Against({ all }: { all: Market[] }) {
  const i18n = useI18n(), { t, lang } = i18n, ads = all.filter(plays).flatMap(m => real(m).filter(i => m.pulse!.peak[i] !== null).map(i => ({ m, i, k: `${m.id} ${i}`, want: m.pulse!.want[i] }))).sort((a, b) => (b.want ?? -1) - (a.want ?? -1))
  const [pick, set] = useState<[string, string]>(['', '']), a = ads.find(x => x.k === pick[0]) ?? ads[0], b = ads.find(x => x.k === pick[1]) ?? ads.find(x => x !== a)
  if (!a || !b) return null
  const side = (n: 0 | 1, x: typeof a) => (
    <label className="w-ad"><Pic m={x.m} i={x.i} letter ratio="16 / 9" />
      <b className="display">{x.m.outcomes[x.i].name[lang]}<svg viewBox="0 0 7 4" shapeRendering="crispEdges" aria-hidden="true"><path d="M0 0h2v1h1v1h1V1h1V0h2v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" /></svg></b>
      <select aria-label={t(n ? 'ad_second' : 'ad_one')} value={x.k} onChange={e => { const v = e.target.value; set(n ? [a.k, v] : [v, b.k]) }}>{ads.map(y => <option key={y.k} value={y.k} disabled={y.k === (n ? a : b).k}>{y.m.outcomes[y.i].name[lang]}</option>)}</select>
    </label>
  )
  // less: the smaller number is the better one
  const of = (x: typeof a) => { const r = x.m.pulse!, d = x.m.outcomes[x.i].media!.dur / 1000; return [r.first[x.i], r.heard[x.i], r.want[x.i], pct(r.headsT[x.i])].map((v, n) => ({ v, share: (v ?? 0) / (n ? 100 : d) })) }
  const p = of(a), q = of(b), says = (['ad_first', 'ad_heard', 'ad_would', 'ad_chosen'] as const).map(k => t(k)), show = (x: { v: number | null }, n: number) => (x.v === null ? '–' : n ? `${x.v}%` : `${sec(i18n, x.v)} s`), wins = (n: number) => { const x = p[n].v, y = q[n].v; return x === null || y === null || x === y ? 0 : (x > y) === (n > 0) ? 1 : -1 }
  const score = [0, 1, 2].map<number>(wins), lead = score.reduce((x, y) => x + y, 0)
  return (
    <Blk title={t('ad_against')}>
      <div className="w-vs">{side(0, a)}<b className="w-score display" aria-hidden="true">{score.filter(x => x > 0).length}:{score.filter(x => x < 0).length}</b>{side(1, b)}</div>
      <table className="w-table"><caption className="sr">{t('ad_against')}</caption><tbody>{says.map((s, n) => <tr key={n}>
        <td className={wins(n) > 0 ? 'is-top' : ''}><b className="display">{show(p[n], n)}</b><Cells value={p[n].share} l={toneOf(a.m, a.i)} n={10} max={60} /></td><th scope="row">{s}</th>
        <td className={wins(n) < 0 ? 'is-top' : ''}><b className="display">{show(q[n], n)}</b><Cells value={q[n].share} l={toneOf(b.m, b.i)} n={10} max={60} /></td>
      </tr>)}</tbody></table>
      {lead === 0 ? <Say k="ad_even" /> : <Say k="ad_better" v={{ x: inText((lead > 0 ? a.m.outcomes[a.i] : b.m.outcomes[b.i]), lang), n: score.filter(x => x === Math.sign(lead)).length }} />}
    </Blk>
  )
}

function Overview({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n(), all = tests(ctx.snap).filter(m => m.kind !== 'lineup')
  return all.length === 0 ? <Quiet ctx={ctx} title={t('ad_plan')}><ul className="w-plan">{[0, 1, 2, 3, 4].map(i => <li key={i} className="w-blank" />)}</ul></Quiet> : <div className="br is-wbt"><Plan ctx={ctx} all={all} /><Against all={all} /></div>
}

function Own({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n
  if (!has(m)) return null
  const r = m.pulse!, keen = <Keen m={m} title={t('ad_who')} by={['age', 'type']} />
  if (!plays(m)) return <div className="br is-wbt">{m.kind === 'duel' && <Versus m={m} />}<Wants m={m} title={t('ad_choice')} />{keen}<Asks m={m} /></div>
  return (
    <div className="br is-wbt">
      {m.kind === 'duel' && <Versus m={m} />}
      {/* Everything up to the second that is pointed at would stay: six seconds at first, the length of a short ad. */}
      <Seconds ctx={ctx} m={m} title={t('ad_ad')} shape="flat" high={36} leave start={(_, dur) => Math.min(5.9, dur)} range={s => [0, Math.round(s * 10) / 10]} play={([, b]) => t('ad_play', { s: sec(i18n, b) })}
        read={(i, _, [, b]) => { const dur = m.outcomes[i].media!.dur, stay = r.heard[i], p = pct(inside(r.heat[i], dur, 0, b)); return <>
          <Fact n={`${p}%`}>{t('ad_keeps', { s: sec(i18n, b) })}</Fact>
          {stay !== null && <Fact n={`${sec(i18n, (stay * dur) / 1e5)} s`}>{t('ad_leave', { d: sec(i18n, dur / 1000) })}</Fact>}
          {r.first[i] !== null && <Say k="ad_stops" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, r.first[i]!) }}>{r.want[i] !== null && `${r.want[i]}% ${wouldDo(m, lang)}.`}</Say>}
        </> }} />
      {keen}
    </div>
  )
}
const has = (m: Market) => enough(m) && m.kind !== 'lineup'
const brand: Brand = { slug: 'wbt', accent: '#ff7a90', own: { en: 'Campaign', ro: 'Campanie' }, Overview, Own, has }
export default brand
