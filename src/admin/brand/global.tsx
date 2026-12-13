// Global Records, a label: what to release first, which seconds to cut, where to send it. Tracks on the table, channels like the meters of a mixing desk.
import { useState } from 'react'
import { inText, reason, wouldDo } from '../../../shared/brief.ts'
import { pct, type Market, type Snapshot } from '../../../shared/game.ts'
import { useI18n, type I18n } from '../../i18n.ts'
import { best, Column, HeatRow, Name, Pic, Stamp, toneOf, verdictOf } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { act, Board, css, enough, front, inside, listed, loud, of, open, plays, Quiet, Row, Rows, Say, sec, Seconds, Switch, tests, type BoardScene } from './bits.tsx'

/** What can go out first stands first: INVEST by how solid it is (verdict.hold), then the largest lead, what is too early last. */
const RANK = { invest: 0, rework: 1, wait: 2, drop: 3 }
const ordered = (s: Snapshot) => tests(s).filter(m => m.kind !== 'lineup').sort((a, b) => { const x = a.pulse!.verdict, y = b.pulse!.verdict; return RANK[x.v] - RANK[y.v] || (y.hold ?? 0) - (x.hold ?? 0) || y.lead - x.lead })
const isTrack = (m: Market) => m.kind !== 'plain' && m.kind !== 'poster'
const tracks = (s: Snapshot) => ordered(s).filter(isTrack)
const around = (s: Snapshot) => ordered(s).filter(m => !isTrack(m))

function Order({ ctx }: { ctx: Ctx }) {
  const i18n = useI18n(), { t, lang } = i18n, rows = tracks(ctx.snap).slice(0, 5), one = rows[0]
  if (!one) return null
  return (
    <Board say={<Say k={verdictOf(one) === 'won' ? 'gl_takeWon' : one.pulse!.verdict.v === 'invest' ? 'gl_take' : 'gl_takeNo'} v={{ x: inText(one.outcomes[front(one)], lang) }}>{verdictOf(one) !== 'won' && reason(one, lang)}</Say>}>
      <Rows n={rows.length} kind="is-order">{rows.map((m, n) => { const i = front(m), r = m.pulse!, s = plays(m) ? r.peak[i] : null; return (
        <Row key={m.id} no={n + 1} m={m} i={i} lead={!n} sub={s === null ? t('x_chose', { p: pct(r.headsT[i]) }) : t('gl_hook', { s: sec(i18n, s) })} value={r.headsT[i]} go={open(ctx, m)}
          bar={s === null ? undefined : <HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={m.outcomes[i].media!.dur} peak={s} wave={loud(r.heat[i])} />}
          n={r.want[i] === null ? '–' : `${r.want[i]}%`} note={r.want[i] === null ? t('x_few') : !n && wouldDo(m, lang)} end={<Stamp v={verdictOf(m)} />} />
      ) })}</Rows>
    </Board>
  )
}

// ------------------------------------------------------------- channels

interface Lane { name: string; m: Market; i: number; heads: number[] }
/** Where a song is at home. Every channel shows the one it lifts highest (pulse.seg.type), with the two others of that question beside it. */
function lanesOf(all: Market[], i18n: I18n): Lane[] {
  const lanes = new Map<string, Lane>()
  for (const m of all) for (const g of listed(m, 'type', i18n)) {
    const i = best(g.heads), was = lanes.get(g.name)
    if (toneOf(m, i) !== 'N' && g.g >= 0 && (!was || g.heads[i] > Math.max(...was.heads))) lanes.set(g.name, { name: g.name, m, i, heads: g.heads })
  }
  return [...lanes.values()].slice(0, 3)
}
function Channels({ ctx, m: one }: { ctx: Ctx; m: Market | null }) {
  const i18n = useI18n(), { lang } = i18n, lanes = lanesOf(one ? [one] : tracks(ctx.snap), i18n), [a, b] = lanes, x = (l: Lane) => inText(l.m.outcomes[l.i], lang)
  if (!a) return null
  return (
    <Board say={lanes.every(l => l.m === a.m && l.i === a.i) ? <Say k="gl_same" v={{ x: x(a) }} /> : <Say k="gl_apart" v={{ a: a.name, b: b.name, x: x(a), y: x(b) }} />}>
      <ul className="g-lanes" style={css({ '--k': lanes.length })}>{lanes.map(({ name, m, i, heads }) => (
        <li key={name}><h2>{name}</h2>
          <span className="g-meters">{heads.map((p, k) => toneOf(m, k) !== 'N' && <span key={k} className={k === i ? 'is-lead' : ''}><b className="display">{pct(p)}%</b><Column value={p} l={toneOf(m, k)} n={10} /><Pic m={m} i={k} /></span>)}</span>
          <p><Name m={m} i={i} size={0} />{!one && <small>{m.question[lang]}</small>}</p>
        </li>
      ))}</ul>
    </Board>
  )
}

/** The choices that go with a release: the guest, the cover, where it is heard first. */
function Around({ ctx }: { ctx: Ctx }) {
  const { lang } = useI18n(), rows = around(ctx.snap).map(m => ({ m, i: front(m), p: m.pulse!.headsT[front(m)] })).sort((a, b) => b.p - a.p).slice(0, 5), one = rows[0]
  if (!one) return null
  return (
    <Board say={<Say k="gl_aroundTake" v={{ x: inText(one.m.outcomes[one.i], lang), p: pct(one.p) }} />}>
      <Rows n={rows.length}>{rows.map(({ m, i, p }, n) => <Row key={m.id} m={m} i={i} lead={!n} sub={m.question[lang]} value={p} n={`${pct(p)}%`} go={open(ctx, m)} />)}</Rows>
    </Board>
  )
}

/** The cut starts two seconds before the one that is pointed at, so the ear is ready for it. */
function Cut({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t } = i18n, [len, setLen] = useState(7), r = m.pulse!, most = Math.max(...m.outcomes.map(o => o.media?.dur ?? 0))
  return (
    <Seconds ctx={ctx} m={m} kind="is-wave" shape="wave" leave range={(s, dur) => { const n = Math.min(len, dur), a = Math.round(Math.min(Math.max(0, s - 2), dur - n) * 10) / 10; return [a, a + n] }}
      play={([a, b]) => t('gl_play', { a: sec(i18n, a), b: sec(i18n, b) })} tools={<Switch label={t('gl_len')} of={[5, 7, 10].filter(n => n * 1000 <= most).map(n => [n, `${n} s`])} on={len} set={setLen} />}
      say={(i, _, [a, b]) => <Say k="gl_cutTake" v={{ a: sec(i18n, a), b: sec(i18n, b), p: pct(inside(r.heat[i], m.outcomes[i].media!.dur, a, b)) }} />} />
  )
}

const order: BoardScene = { id: 'order', label: { en: 'Order', ro: 'Ordine' }, title: { en: 'What goes out first?', ro: 'Ce lansăm prima dată?' }, View: Order }
const channels: BoardScene = { id: 'channels', label: { en: 'Channels', ro: 'Canale' }, title: { en: 'Where do we send it?', ro: 'Unde o trimitem?' }, View: Channels }
const beside: BoardScene = { id: 'around', label: { en: 'Around it', ro: 'Pe lângă' }, title: { en: 'What goes with the release?', ro: 'Ce pregătim pe lângă piesă?' }, View: Around }
const cut = of('cut', { en: 'Cut', ro: 'Fragment' }, { en: 'Which seconds do we post?', ro: 'Ce secunde postăm?' }, Cut)
/** Two channels or more: with one there is nothing to choose. */
const split = (all: Market[]) => new Set(all.flatMap(m => m.pulse!.seg.type.map(g => g.g).filter(g => g >= 0))).size > 1

const brand: Brand = {
  slug: 'global', accent: '#ff4fa3', word: { en: 'Release', ro: 'Lansare' },
  scenes: (snap, m) => {
    if (m) return !enough(m) || m.kind === 'lineup' ? [] : [...(plays(m) ? [cut] : []), ...(plays(m) && split([m]) ? [channels] : act(m, { en: 'Plays', ro: 'Ascultări' }))]
    const songs = tracks(snap), rest = around(snap)
    return songs.length + rest.length ? [...(songs.length ? [order] : []), ...(split(songs) ? [channels] : []), ...(rest.length ? [beside] : [])] : [{ ...order, View: Quiet }]
  },
}
export default brand
