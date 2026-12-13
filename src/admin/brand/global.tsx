// Global Records, a label: what to release first, which seconds to cut, where to send it. The board looks like the tracks of a song on the table, the channels like the meters of a mixing desk.
import { useState } from 'react'
import { inText, reason, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { useI18n, type I18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { best, Blk, Cells, Column, HeatRow, Let, Name, Pic, Stamp, toneOf, verdictOf } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { Asks, enough, Fact, front, inside, Lead, listed, open, plays, Quiet, Say, sec, Seconds, Switch, tests, useSome, Wants } from './bits.tsx'

/** What can go out first stands first: INVEST by how solid it is (verdict.hold), then the largest lead, what is too early last. */
const RANK = { invest: 0, rework: 1, wait: 2, drop: 3 }
const order = (all: Market[]) => all.filter(m => m.kind !== 'lineup').sort((a, b) => { const x = a.pulse!.verdict, y = b.pulse!.verdict; return RANK[x.v] - RANK[y.v] || (y.hold ?? 0) - (x.hold ?? 0) || y.lead - x.lead })

function Overview({ ctx }: { ctx: Ctx }) {
  const i18n = useI18n(), { t, lang } = i18n, all = order(tests(ctx.snap)), list = all.filter(m => m.kind !== 'plain' && m.kind !== 'poster'), around = all.filter(m => !list.includes(m)), [rows, more] = useSome(list), ref = useIn<HTMLOListElement>()
  if (!all.length) return <Quiet ctx={ctx} title={t('gl_order')}>{[0, 1, 2].map(i => <HeatRow key={i} heat={Array(32).fill(0)} dur={1} wave={Array(32).fill(0.13)} high={40} pace={0} />)}</Quiet>
  const one = list[0], x = one && inText(one.outcomes[front(one)], lang)
  return (
    <div className="br is-global">
      {one && <Blk title={t('gl_order')}>
        <ol ref={ref} className="g-list m-rise">
          {rows.map((m, n) => { const i = front(m), r = m.pulse!, s = plays(m) ? r.peak[i] : null; return (
            <li key={m.id}><button type="button" className="g-row" onClick={open(ctx, m)}>
              <b className="g-no display">{n + 1}</b><Lead m={m} i={i} />
              <span className="g-wave">{s !== null ? <HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={m.outcomes[i].media!.dur} peak={s} wave={r.heat[i].map(v => Math.max(0.13, v))} high={40} /> : <Cells value={r.headsT[i]} l={toneOf(m, i)} n={20} />}
                <small>{s !== null ? t('gl_hook', { s: sec(i18n, s) }) : t('x_chose', { p: pct(r.headsT[i]) })}</small></span>
              <span className="g-want">{r.want[i] === null ? <small>{t('x_few')}</small> : <><b className="display">{r.want[i]}%</b><small>{wouldDo(m, lang)}</small></>}</span>
              <Stamp v={verdictOf(m)} size={24} />
            </button></li>
          ) })}
        </ol>
        {more}
        <Say k={verdictOf(one) === 'won' ? 'gl_takeWon' : one.pulse!.verdict.v === 'invest' ? 'gl_take' : 'gl_takeNo'} v={{ x }}>{verdictOf(one) !== 'won' && reason(one, lang)}</Say>
      </Blk>}
      <Channels of={list} title={t('gl_where')} />
      {around.length > 0 && <Blk title={t('gl_around')}>
        <ul className="g-crate">{around.map(m => { const i = front(m), p = m.pulse!.headsT[i]; return (
          <li key={m.id}><button type="button" onClick={open(ctx, m)}><Pic m={m} i={i} ratio="4 / 3" /><small>{m.question[lang]}</small><Name m={m} i={i} size={24} /><span className="g-share"><Cells value={p} l={toneOf(m, i)} n={10} /><b className="display">{pct(p)}%</b></span></button></li>
        ) })}</ul>
      </Blk>}
    </div>
  )
}

/** Where a song is at home. Every channel shows the one it lifts highest (pulse.seg.type), with the two others of that question beside it. */
function Channels({ of, title }: { of: Market[]; title: string }) {
  const i18n = useI18n(), { t, lang } = i18n, lanes = new Map<string, { m: Market; i: number; heads: number[] }>()
  for (const m of of) for (const g of listed(m, 'type', i18n)) {
    const i = best(g.heads), was = lanes.get(g.name)
    if (toneOf(m, i) !== 'N' && g.name !== t('x_rest') && (!was || g.heads[i] > Math.max(...was.heads))) lanes.set(g.name, { m, i, heads: g.heads })
  }
  const all = [...lanes], [a, b] = all
  return all.length < 2 ? null : (
    <Blk title={title}>
      <ul className="g-lanes">{all.map(([name, { m, i, heads }]) => <Lane key={name} name={name} m={m} i={i} heads={heads} i18n={i18n} asks />)}</ul>
      {a[1].m === b[1].m && a[1].i === b[1].i ? <Say k="gl_same" v={{ x: inText(a[1].m.outcomes[a[1].i], lang) }} /> : <Say k="gl_apart" v={{ a: a[0], b: b[0], x: inText(a[1].m.outcomes[a[1].i], lang), y: inText(b[1].m.outcomes[b[1].i], lang) }} />}
    </Blk>
  )
}
/** One channel: the songs of a question as the meters of a desk, each over its own picture. */
const Lane = ({ name, m, i, heads, asks, i18n: { t, lang } }: { name: string; m: Market; i: number; heads: number[]; asks?: boolean; i18n: I18n }) => (
  <li><div className="g-lane"><h3>{name}</h3>
    <span className="g-meters">{heads.map((p, k) => toneOf(m, k) !== 'N' && <span key={k}><Column value={p} l={toneOf(m, k)} n={10} cell={10} label={`${m.outcomes[k].name[lang]} ${pct(p)}%`} /><Pic m={m} i={k} ratio="1 / 1" /></span>)}</span>
    <p className="br-lead"><span className="px-name"><Let l={toneOf(m, i)} /><b>{m.outcomes[i].name[lang]}</b></span><small>{t('x_chose', { p: pct(heads[i]) })}</small>{asks && <small>{m.question[lang]}</small>}</p>
  </div></li>
)

function Own({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t } = i18n, [len, setLen] = useState(7)
  if (!has(m)) return null
  if (!plays(m)) return <div className="br is-global"><Wants m={m} title={t('gl_choice')} ratio="1 / 1" /><Asks m={m} /></div>
  const lanes = listed(m, 'type', i18n), r = m.pulse!
  return (
    <div className="br is-global">
      {/* The cut starts two seconds before the one that is pointed at, so the ear is ready for it. */}
      <Seconds ctx={ctx} m={m} title={t('gl_hooks')} shape="wave" high={56} leave range={(s, dur) => { const n = Math.min(len, dur), a = Math.round(Math.min(Math.max(0, s - 2), dur - n) * 10) / 10; return [a, a + n] }}
        play={([a, b]) => t('gl_play', { a: sec(i18n, a), b: sec(i18n, b) })}
        read={(i, _, [a, b]) => { const dur = m.outcomes[i].media!.dur, stay = r.heard[i]; return <>
          <Fact n={`${sec(i18n, a)}–${sec(i18n, b)} s`}>{t('gl_cut')}</Fact>
          <Switch label={t('gl_len')} of={[5, 7, 10].filter(n => n * 1000 <= dur).map(n => [n, `${n} s`])} on={len} set={setLen} />
          <Say k="gl_cutTake" v={{ p: pct(inside(r.heat[i], dur, a, b)) }}>{stay !== null && t('gl_skip', { s: sec(i18n, (stay * dur) / 1e5), d: sec(i18n, dur / 1000) })}</Say>
        </> }} />
      {lanes.length > 1 && <Blk title={t('gl_channels')}>
        <ul className="g-lanes">{lanes.map(g => <Lane key={g.name} name={g.name} m={m} i={best(g.heads)} heads={g.heads} i18n={i18n} />)}</ul>
      </Blk>}
    </div>
  )
}
const has = (m: Market) => enough(m) && m.kind !== 'lineup'
const brand: Brand = { slug: 'global', accent: '#ff4fa3', own: { en: 'Release', ro: 'Lansare' }, Overview, Own, has }
export default brand
