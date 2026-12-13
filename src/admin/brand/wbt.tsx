// WBT, an agency for creators: which ad gets the money, for whom, and where people stop watching. The board is a media plan; whoever it is for is chosen first.
import { useState } from 'react'
import { inText, people, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market, type Snapshot } from '../../../shared/game.ts'
import { AGES, TYPES } from '../../../shared/pulse.ts'
import { useI18n } from '../../i18n.ts'
import { best, Cells, Pic, toneOf } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { act, Board, enough, front, inside, keen, low, of, open, plays, Quiet, real, Row, Rows, Say, sec, Seconds, Switch, tests, type BoardScene } from './bits.tsx'

type Who = 'all' | `${'age' | 'type'} ${number}`
const plans = (s: Snapshot) => tests(s).filter(m => m.kind !== 'lineup')

/** One column for every test: its best ad for the chosen audience and how many would act on it. For everybody: headsT and want. For a group: its own heads and want (pulse.seg). */
function Plan({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), all = plans(ctx.snap), groups = (['age', 'type'] as const).flatMap(by => (by === 'age' ? AGES : TYPES).map((x, g) => ({ k: `${by} ${g}` as Who, by, g, name: x[lang] }))).filter(x => all.some(m => m.pulse!.seg[x.by].some(g => g.g === x.g)))
  const [who, set] = useState<Who>('all'), aim = groups.find(x => x.k === who)
  const rows = all.map(m => { const r = m.pulse!, g = aim && r.seg[aim.by].find(x => x.g === aim.g), i = g ? best(g.heads) : front(m); return { m, i, none: !!aim && !g, share: (g ? g.heads : r.headsT)[i], want: aim ? g?.want ?? null : r.want[i] } }).sort((a, b) => +a.none - +b.none || (b.want ?? -1) - (a.want ?? -1) || b.share - a.share).slice(0, 5), one = rows[0]
  if (!one) return null
  return (
    <Board kind="is-plan" above={groups.length > 1 && <Switch label={t('ad_for')} of={[['all', t('x_every')], ...groups.map((x): [Who, string] => [x.k, x.name])] as [Who, string][]} on={aim ? who : 'all'} set={set} />}
      say={one.none || one.want === null ? <Say k="x_fewSec" /> : <Say k={aim ? 'ad_takeFor' : 'ad_take'} v={{ x: inText(one.m.outcomes[one.i], lang), g: aim ? low(people(aim.by, aim.g, lang)) : '', p: one.want, w: wouldDo(one.m, lang) }} />}>
      <Rows n={rows.length} kind="is-feed" again={who}>{rows.map(({ m, i, none, want }, n) => <Row key={m.id} m={m} i={i} lead={!n} off={none} sub={m.question[lang]} value={(want ?? 0) / 100} n={none || want === null ? '–' : `${want}%`} note={none ? t('ad_none') : want === null ? t('x_few') : wouldDo(m, lang)} go={open(ctx, m)} />)}</Rows>
    </Board>
  )
}

/** Every ad of the room somebody has watched. */
const ads = (s: Snapshot) => plans(s).filter(plays).flatMap(m => real(m).filter(i => m.pulse!.peak[i] !== null).map(i => ({ m, i, k: `${m.id} ${i}`, want: m.pulse!.want[i] }))).sort((a, b) => (b.want ?? -1) - (a.want ?? -1))
/** Any two of them against each other, also from different tests: only what is measured the same way everywhere. */
function Against({ ctx }: { ctx: Ctx }) {
  const i18n = useI18n(), { t, lang } = i18n, all = ads(ctx.snap), [pick, set] = useState<[string, string]>(['', '']), a = all.find(x => x.k === pick[0]) ?? all[0], b = all.find(x => x.k === pick[1] && x !== a) ?? all.find(x => x !== a)
  if (!a || !b) return null
  const side = (n: 0 | 1, x: typeof a) => (
    <label className="w-ad"><Pic m={x.m} i={x.i} letter />
      <b className="display">{x.m.outcomes[x.i].name[lang]}<svg viewBox="0 0 7 4" shapeRendering="crispEdges" aria-hidden="true"><path d="M0 0h2v1h1v1h1V1h1V0h2v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" /></svg></b>
      <select aria-label={t(n ? 'ad_second' : 'ad_one')} value={x.k} onChange={e => { const v = e.target.value; set(n ? [a.k, v] : [v, b.k]) }}>{all.map(y => <option key={y.k} value={y.k} disabled={y.k === (n ? a : b).k}>{y.m.outcomes[y.i].name[lang]}</option>)}</select>
    </label>
  )
  // The first tap is better the earlier it comes, the two others the larger they are.
  const of = (x: typeof a) => { const r = x.m.pulse!, d = x.m.outcomes[x.i].media!.dur / 1000; return [r.first[x.i], r.heard[x.i], r.want[x.i]].map((v, n) => ({ v, share: (v ?? 0) / (n ? 100 : d) })) }
  const p = of(a), q = of(b), show = (x: { v: number | null }, n: number) => (x.v === null ? '–' : n ? `${x.v}%` : `${sec(i18n, x.v)} s`), wins = (n: number) => { const x = p[n].v, y = q[n].v; return x === null || y === null || x === y ? 0 : (x > y) === (n > 0) ? 1 : -1 }
  const score = [0, 1, 2].map<number>(wins), lead = score.reduce((x, y) => x + y, 0)
  return (
    <Board say={lead === 0 ? <Say k="ad_even" /> : <Say k="ad_better" v={{ x: inText((lead > 0 ? a.m.outcomes[a.i] : b.m.outcomes[b.i]), lang), n: score.filter(x => x === Math.sign(lead)).length }} />}>
      <div className="w-vs">{side(0, a)}
        <table><caption className="sr">{t('ad_vs')}</caption><tbody>{(['ad_first', 'ad_heard', 'ad_would'] as const).map((k, n) => <tr key={k}>
          <td className={wins(n) > 0 ? 'is-lead' : ''}><b className="display">{show(p[n], n)}</b><Cells value={p[n].share} l={toneOf(a.m, a.i)} n={10} max={99} /></td><th scope="row">{t(k)}</th>
          <td className={wins(n) < 0 ? 'is-lead' : ''}><b className="display">{show(q[n], n)}</b><Cells value={q[n].share} l={toneOf(b.m, b.i)} n={10} max={99} /></td>
        </tr>)}</tbody></table>
      {side(1, b)}</div>
    </Board>
  )
}

/** Everything up to the second that is pointed at would stay: six seconds at first, the length of a short ad. */
function Short({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t } = i18n, r = m.pulse!
  return <Seconds ctx={ctx} m={m} kind="is-ad" leave start={(_, dur) => Math.min(5.9, dur)} range={s => [0, Math.round(s * 10) / 10]} play={([, b]) => t('ad_play', { s: sec(i18n, b) })}
    say={(i, _, [, b]) => { const dur = m.outcomes[i].media!.dur, stay = r.heard[i]; return <Say k="ad_keeps" v={{ s: sec(i18n, b), p: pct(inside(r.heat[i], dur, 0, b)) }}>{stay !== null && t('ad_leave', { s: sec(i18n, (stay * dur) / 1e5), d: sec(i18n, dur / 1000) })}</Say> }} />
}

const plan: BoardScene = { id: 'plan', label: { en: 'Media plan', ro: 'Plan media' }, title: { en: 'Which ad gets the budget?', ro: 'Ce reclamă primește bugetul?' }, View: Plan }
const against: BoardScene = { id: 'against', label: { en: 'Ad against ad', ro: 'Față în față' }, title: { en: 'Which ad does better?', ro: 'Ce reclamă merge mai bine?' }, View: Against }
const short = of('ad', { en: 'The cut', ro: 'Tăietura' }, { en: 'Where do we cut the ad?', ro: 'Unde tăiem reclama?' }, Short)
const who = (m: Market) => keen(m, { en: 'For whom', ro: 'Pentru cine' }, { en: 'Who is the ad for?', ro: 'Pentru cine e reclama?' })

const brand: Brand = {
  slug: 'wbt', accent: '#ff7a90', word: { en: 'Campaign', ro: 'Campania' },
  scenes: (snap, m) => {
    if (m) return !enough(m) || m.kind === 'lineup' ? [] : plays(m) ? [short, ...who(m)] : [...act(m, { en: 'Appeal', ro: 'Interes' }), ...who(m)]
    return plans(snap).length ? [plan, ...(ads(snap).length > 1 ? [against] : [])] : [{ ...plan, View: Quiet }]
  },
}
export default brand
