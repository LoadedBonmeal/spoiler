// Why: the second of a film or a song that grabs them, the spot of a poster they look at first, the acts they come for.
import type { CSSProperties } from 'react'
import { inText } from '../../../shared/brief.ts'
import { atSecond, zoneName } from '../../../shared/figures.ts'
import { pct, type Lang, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import type { ChartBase } from '../types.ts'
import { best, Cells, Empty, HeatRow, Name, Pic, Take, toneOf, top } from './pix.tsx'
import { Screen, type Play } from './play.tsx'

/** The option whose second counts: the one in front, or the best of those that have one, as Neither has no seconds. -1: none yet. */
export function grabs(m: Market): number {
  const r = m.pulse, seen = [0, 1, 2].filter(k => r && r.peak[k] != null), i = r?.verdict.o ?? top(m)
  return seen.includes(i) ? i : seen.reduce((a, k) => (a < 0 || r!.headsT[k] > r!.headsT[a] ? k : a), -1)
}
const up = (w: string) => w && w[0].toUpperCase() + w.slice(1)
const list = (a: string[], lang: Lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${lang === 'ro' ? 'și' : 'and'} ${a.at(-1)}`)

/** play: from usePlay(), one per page. Without it nothing here can be pressed. */
export function Moments({ m, pace = 1, play, room = location.pathname.split('/')[1] }: ChartBase & { play?: Play; room?: string }) {
  const { t, lang, num2 } = useI18n(), r = m.pulse, lead = grabs(m)
  if (m.kind === 'lineup') return <Acts m={m} pace={pace} />
  if (m.kind === 'poster') return r && lead >= 0 ? (
    <ol className="mn-posters">
      {m.outcomes.map((o, i) => { const z = best(r.heat[i]), w = o.media?.src === 'code' ? '2 / 3' : '3 / 4'; return (
        <li key={o.id}>
          <div className="mn-poster"><Pic m={m} i={i} ratio={w} /><span className="mn-zones" role="img" aria-label={r.peak[i] == null ? t('c_empty0') : `${o.name[lang]}: ${zoneName(z, lang)}`}>{r.heat[i].slice(0, 12).map((v, k) => <i key={k} className={k === z && r.peak[i] != null ? 'is-hot' : undefined} style={{ '--o': 0.78 * (1 - v) } as CSSProperties} />)}</span></div>
          <Name m={m} i={i} /><p>{r.peak[i] != null && up(zoneName(z, lang))}</p>
        </li>
      ) })}
    </ol>
  ) : <Empty><HeatRow heat={Array(32).fill(0)} dur={1000} pace={0} /></Empty>
  const all = m.outcomes.map((_, i) => i).filter(i => m.outcomes[i].media)
  if (!r || lead < 0) return <Empty><HeatRow heat={Array(32).fill(0)} dur={1000} pace={0} /><HeatRow heat={Array(32).fill(0)} dur={1000} pace={0} /></Empty>
  return (
    <div className="mn">
      {play?.tube && <Screen m={m} i={play.show ?? lead} room={room} play={play} />}
      <ol className="mn-rows">
        {all.map(i => { const o = m.outcomes[i], p = r.peak[i], f = p != null && r.first[i] != null && p - r.first[i]! >= 1 ? r.first[i] : null, now = play?.now?.i === i ? play.now : null, says = play?.label(i), pic = <Pic m={m} i={i} ratio="16 / 9" live={!!now || i === lead && !play?.tube} />; return (
          <li key={o.id} className={now ? 'is-on' : undefined}>
            {says ? <button type="button" className="mn-play" aria-label={`${o.name[lang]}. ${now ? t('askStop') : says}`} aria-pressed={!!now} onClick={() => play!.play(i)}>{pic}<svg viewBox="0 0 8 8" aria-hidden="true"><path d={now ? 'M1 1h6v6H1z' : 'M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z'} /></svg></button> : <span className="mn-play">{pic}</span>}
            <div className="mn-name"><Name m={m} i={i} /><small>{[r.heard[i] != null && t(m.kind === 'hook' ? 'c_heard' : 'c_watched', { p: r.heard[i]! }), f != null && t('c_firstTap', { s: num2(f, 1) })].filter(Boolean).join(', ')}</small></div>
            <strong>{p == null ? '–' : <>{num2(p, 1)}<small> s</small></>}</strong>
            <HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={o.media!.dur} peak={p} first={f} ruler pace={pace} on={now && [now.from / 1000, now.to / 1000]} at={now?.at} onPick={says ? ms => play!.play(i, Math.max(0, ms - 500), ms + 1500) : undefined} />
          </li>
        ) })}
      </ol>
    </div>
  )
}
export function MomentsTake({ m }: { m: Market }) {
  const { t, lang, num2 } = useI18n(), i = grabs(m), r = m.pulse
  if (m.kind === 'lineup') { const b = r?.reach?.best; return b ? <Take b={t('c_together', { x: list(b.acts.map(a => m.acts![a].name[lang]), lang), p: pct(b.reach) })} /> : null }
  if (i < 0) return null
  const o = m.outcomes[i], p = r!.peak[i]!
  if (m.kind === 'poster') { const z = zoneName(best(r!.heat[i]), lang); return <Take b={t('c_look', { x: inText(o, lang), z: lang === 'en' && !z.startsWith('just') ? `to the ${z}` : z })}>{t('c_lookHow')}</Take> }
  const here = o.media ? atSecond(m, i, p, lang) : null
  return <Take b={t('c_grabs', { x: inText(o, lang), s: num2(p, 1) })}>{here ? `${up(here)}.` : t(m.kind === 'hook' ? 'c_cutHook' : 'c_cutFilm')}</Take>
}

/** The acts of a line-up as a chart made of their own pictures: the more fans want one, the higher it stands. The three that go best together are lit. */
export function Acts({ m, pace = 1 }: ChartBase) {
  const { t, lang } = useI18n(), r = m.pulse?.reach
  if (!r) return <Empty><Cells value={0} /></Empty>
  const order = m.acts!.map((_, i) => i).sort((a, b) => r.acts[b] - r.acts[a] || a - b)
  return (
    <ol className="mn-acts">
      {order.map(i => { const on = r.best.acts.includes(i); return (
        <li key={i} className={on ? 'is-on' : undefined}><Pic m={m} act={i} ratio="1" /><span><b>{m.acts![i].name[lang]}</b><Cells value={r.acts[i]} pace={pace} max={14} /></span><strong>{pct(r.acts[i])}%</strong>{on && <span className="sr">{t('c_bestThree')}</span>}</li>
      ) })}
    </ol>
  )
}
