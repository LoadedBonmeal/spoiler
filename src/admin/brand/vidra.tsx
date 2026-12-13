// Vidra Productions, film comedies: the reels of the scenes with what the room does under them, where the eye lands on a poster, and tickets for everything that is a date or a plain choice.
import { useState } from 'react'
import { inText, wouldDo } from '../../../shared/brief.ts'
import { zoneName } from '../../../shared/figures.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import { Blk, HeatRow, Let, Name, Pic, toneOf, top } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { Asks, css, enough, Fact, front, inside, Keen, listed, open, plays, Quiet, Say, sec, Seconds, tests, useSome, Versus, Wants } from './bits.tsx'

/** Four stills of the video between two rows of sprocket holes. They are YouTube's own pictures of the whole video, not of the seconds below them. */
function Film({ m, i }: { m: Market; i: number }) {
  const { media } = m.outcomes[i], tall = media?.tall ? 'tall' : ''
  return <span className="v-film" aria-hidden="true">{media?.src === 'yt' ? ['', '1', '2', '3'].map(n => <Pic key={n} src={`yt:${media.id}${tall || n ? `:${tall}${n}` : ''}`} l={toneOf(m, i)} ratio="16 / 9" />) : <Pic m={m} i={i} ratio="64 / 9" />}</span>
}
/** "Made me laugh" among the reasons for an option (tag 4 of films in shared/tags.ts). It is told only when it is one of the three reasons given most. */
const laughs = (m: Market, i: number) => (m.kind === 'teaser' || m.kind === 'duel' ? m.pulse!.why[i]?.find(([tag]) => tag === 4)?.[1] : undefined)

function Overview({ ctx }: { ctx: Ctx }) {
  const i18n = useI18n(), { t, lang } = i18n, all = tests(ctx.snap), reels = all.filter(plays).sort((a, b) => b.pulse!.trusted - a.pulse!.trusted), posters = all.filter(m => m.kind === 'poster'), rest = all.filter(m => !plays(m) && m.kind !== 'poster' && m.kind !== 'lineup')
  const [shown, more] = useSome(reels, 3), [dates, moreDates] = useSome(rest, 4), ages = [...all].filter(m => listed(m, 'age', i18n).filter(g => g.want !== null).length > 1).sort((a, b) => b.pulse!.trusted - a.pulse!.trusted)[0], ref = useIn<HTMLUListElement>()
  if (!all.length) return <Quiet ctx={ctx} title={t('vi_room')}><span className="v-film">{[0, 1, 2, 3].map(i => <i key={i} />)}</span><HeatRow heat={Array(32).fill(0)} dur={1} high={24} pace={0} /></Quiet>
  const one = shown[0], x = one && front(one), seat = ages && <Keen m={ages} title={t('vi_tickets')} by={['age']} shape="ticket" />
  return (
    <div className="br is-vidra">
      {one && <Blk title={t('vi_room')}>
        <ul ref={ref} className="v-reels m-rise">{shown.map(m => { const i = front(m), r = m.pulse!, ha = laughs(m, i); return (
          <li key={m.id}><button type="button" onClick={open(ctx, m)}>
            <span className="br-lead"><small>{m.question[lang]}</small><Name m={m} i={i} size={24} />{ha !== undefined && <small>{t('vi_laugh', { p: ha })}</small>}</span>
            <span className="v-strip"><Film m={m} i={i} /><HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={m.outcomes[i].media!.dur} peak={r.peak[i]} high={24} ruler /></span>
            <span className="v-sec"><b className="display">{r.peak[i] === null ? '–' : sec(i18n, r.peak[i]!)}</b><small>{t('vi_sec')}</small></span>
          </button></li>
        ) })}</ul>
        {more}
        {one.pulse!.peak[x] !== null && <Say k="vi_take" v={{ x: inText(one.outcomes[x], lang), s: sec(i18n, one.pulse!.peak[x]!) }} />}
      </Blk>}
      {posters.map(m => <Posters key={m.id} m={m} />)}
      {dates.length > 0 && <Blk title={t('vi_when')}><ul className="v-dates">{dates.map(m => <li key={m.id}><button type="button" className="v-ask" onClick={open(ctx, m)}>{m.question[lang]}</button><Stubs m={m} /></li>)}</ul>{moreDates}</Blk>}
      {seat}
    </div>
  )
}

/** The options of a plain choice as tickets: headsT as the number, want below it. */
function Stubs({ m, big }: { m: Market; big?: boolean }) {
  const { t, lang } = useI18n(), r = m.pulse!, x = top(m)
  return <ul className={`v-stubs ${big ? 'is-big' : ''}`}>{m.outcomes.map((o, i) => <li key={o.id} className={i === x ? 'is-top' : ''} data-l={toneOf(m, i) ?? undefined}>{big ? <Pic m={m} i={i} ratio="4 / 3" letter /> : null}<span>{!big && <Let l={toneOf(m, i)} size={20} />}<b className="display">{o.name[lang]}</b></span><strong className="display">{pct(r.headsT[i])}%</strong>{big && <small>{r.want[i] === null ? t('x_few') : `${r.want[i]}% ${wouldDo(m, lang)}`}</small>}</li>)}</ul>
}

/** Where the first tap fell: pulse.heat of a poster is 12 zones, 3 across and 4 down. What nobody looked at stands in the dark; a press shows the whole poster. */
function Posters({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!, [bare, set] = useState<number | null>(null), x = top(m), z = r.peak[x]
  return (
    <Blk title={m.question[lang]}>
      <ul className="v-posters">{m.outcomes.map((o, i) => <li key={o.id}>
        <button type="button" aria-pressed={bare !== i} aria-label={t('vi_eye', { x: o.name[lang] })} onClick={() => set(bare === i ? null : i)}>
          <Pic m={m} i={i} ratio="2 / 3" />
          <span className={`v-zones ${bare === i ? 'is-bare' : ''}`}>{r.heat[i].slice(0, 12).map((v, k) => <i key={k} className={k === r.peak[i] ? 'is-peak' : ''} style={css({ '--dark': (0.86 * (1 - v)).toFixed(2) })} />)}</span>
        </button>
        <Name m={m} i={i} size={22} /><strong className="display">{pct(r.headsT[i])}%</strong><small>{r.peak[i] === null ? t('x_few') : t('vi_zone', { z: zoneName(r.peak[i]!, lang) })}</small>
      </li>)}</ul>
      {z === null ? null : <Say k="vi_posterTake" v={{ x: inText(m.outcomes[x], lang), z: zoneName(z, lang) }} />}
    </Blk>
  )
}

function Own({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n
  if (!has(m)) return null
  const r = m.pulse!, tickets = <Keen m={m} title={t('vi_tickets')} by={['age', 'type']} shape="ticket" />
  if (m.kind === 'poster') return <div className="br is-vidra"><Posters m={m} /><Wants m={m} title={t('vi_who')} ratio="2 / 3" /><Asks m={m} /></div>
  if (!plays(m)) return <div className="br is-vidra">{m.kind === 'duel' ? <Versus m={m} /> : <Blk title={t('vi_choice')}><Stubs m={m} big /></Blk>}<Wants m={m} title={t('vi_who')} ratio="16 / 9" />{tickets}</div>
  return (
    <div className="br is-vidra">
      {m.kind === 'duel' && <Versus m={m} />}
      <Seconds ctx={ctx} m={m} title={t('vi_film')} shape="flat" high={28} above={i => <Film m={m} i={i} />} play={([a]) => t('x_play', { s: sec(i18n, a) })}
        read={(i, s, [a, b]) => { const ha = laughs(m, i); return <><Fact n={`${pct(inside(r.heat[i], m.outcomes[i].media!.dur, a, b))}%`}>{t('x_near', { s: sec(i18n, s) })}</Fact>{ha !== undefined && <Fact n={`${ha}%`}>{t('vi_laughs')}</Fact>}{r.peak[i] !== null && <Say k="vi_take" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, r.peak[i]!) }} />}</> }} />
      {tickets}
    </div>
  )
}
const has = (m: Market) => enough(m) && m.kind !== 'lineup'
const brand: Brand = { slug: 'vidra', accent: '#e8b464', own: { en: 'The film', ro: 'Filmul' }, Overview, Own, has }
export default brand
