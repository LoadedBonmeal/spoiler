// Vidra Productions, film comedies: the reels of the scenes with what the room does under them, where the eye lands on a poster, and tickets for who would come.
import { useState } from 'react'
import { inText } from '../../../shared/brief.ts'
import { zoneName } from '../../../shared/figures.ts'
import { pct, type Market, type Snapshot } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { HeatRow, Name, Pic, toneOf, top } from '../charts/pix.tsx'
import type { Brand, Ctx } from '../types.ts'
import { act, Board, css, enough, front, keen, of, open, plays, Quiet, Row, Rows, Say, sec, Seconds, tests, type BoardScene } from './bits.tsx'

/** Four stills of the video between two rows of sprocket holes. They are YouTube's own pictures of the whole video, not of the seconds below them. */
function Film({ m, i }: { m: Market; i: number }) {
  const { media } = m.outcomes[i], tall = media?.tall ? 'tall' : ''
  return <span className="v-film" aria-hidden="true">{media?.src === 'yt' ? ['', '1', '2', '3'].map(n => <Pic key={n} src={`yt:${media.id}${tall || n ? `:${tall}${n}` : ''}`} l={toneOf(m, i)} />) : <Pic m={m} i={i} />}</span>
}
/** "Made me laugh" among the reasons for an option (tag 4 of films in shared/tags.ts). It is told only when it is one of the three reasons given most. */
const laughs = (m: Market, i: number) => (m.kind === 'teaser' || m.kind === 'duel' ? m.pulse!.why[i]?.find(([tag]) => tag === 4)?.[1] : undefined)
const byFans = (a: Market, b: Market) => b.pulse!.trusted - a.pulse!.trusted
const reels = (s: Snapshot) => tests(s).filter(plays).sort(byFans).slice(0, 3)
const poster = (s: Snapshot) => tests(s).find(m => m.kind === 'poster')
/** The question that says most about who would come: the one with the most groups that answered it. */
const seats = (s: Snapshot) => tests(s).filter(m => m.kind !== 'lineup' && keen(m, SEATS.label, SEATS.title).length).sort(byFans)[0]

function Reels({ ctx }: { ctx: Ctx }) {
  const i18n = useI18n(), { t, lang } = i18n, rows = reels(ctx.snap), one = rows[0], x = one && front(one)
  if (!one) return null
  return (
    <Board say={one.pulse!.peak[x] !== null && <Say k="vi_take" v={{ x: inText(one.outcomes[x], lang), s: sec(i18n, one.pulse!.peak[x]!) }} />}>
      <Rows n={rows.length} kind="is-reels">{rows.map((m, n) => { const i = front(m), r = m.pulse!, ha = laughs(m, i); return (
        <Row key={m.id} lead={!n} go={open(ctx, m)} name={<Name m={m} i={i} size={0} />} sub={ha === undefined ? m.question[lang] : t('vi_laugh', { p: ha })}
          bar={<span className="v-reel"><Film m={m} i={i} /><HeatRow heat={r.heat[i]} l={toneOf(m, i)} dur={m.outcomes[i].media!.dur} peak={r.peak[i]} /></span>}
          n={r.peak[i] === null ? '–' : <>{sec(i18n, r.peak[i]!)}<small> s</small></>} note={!n && t('vi_sec')} />
      ) })}</Rows>
    </Board>
  )
}

/** Where the first tap fell: pulse.heat of a poster is 12 zones, 3 across and 4 down. What nobody looked at stands in the dark; a press shows the whole poster. */
function Eye({ ctx, m: one }: { ctx: Ctx; m: Market | null }) {
  const { t, lang } = useI18n(), [bare, set] = useState<number | null>(null), m = one ?? poster(ctx.snap)
  if (!m) return null
  const r = m.pulse!, x = top(m), z = r.peak[x]
  return (
    <Board say={z === null ? <Say k="x_fewSec" /> : <Say k="vi_posterTake" v={{ x: inText(m.outcomes[x], lang), z: zoneName(z, lang) }} />}>
      <ul className="v-posters">{m.outcomes.map((o, i) => <li key={o.id} className={i === x ? 'is-lead' : ''}>
        <button type="button" aria-pressed={bare !== i} aria-label={t('vi_eye', { x: o.name[lang] })} onClick={() => set(bare === i ? null : i)}>
          <Pic m={m} i={i} />
          <span className={`v-zones ${bare === i ? 'is-bare' : ''}`}>{r.heat[i].slice(0, 12).map((v, k) => <i key={k} className={k === r.peak[i] ? 'is-peak' : ''} style={css({ '--dark': (0.5 * (1 - v)).toFixed(2) })} />)}</span>
        </button>
        <Name m={m} i={i} size={0} /><strong className="display">{pct(r.headsT[i])}%</strong>
      </li>)}</ul>
    </Board>
  )
}

const SEATS = { label: { en: 'Tickets', ro: 'Bilete' }, title: { en: 'Who would see it?', ro: 'Cine ar merge la film?' } }
function Seats({ ctx }: { ctx: Ctx }) { const m = seats(ctx.snap), [x] = m ? keen(m, SEATS.label, SEATS.title) : []; return x ? <x.View ctx={ctx} m={m} /> : null }

function Reel({ ctx, m }: { ctx: Ctx; m: Market }) {
  const i18n = useI18n(), { t, lang } = i18n, { peak } = m.pulse!
  return <Seconds ctx={ctx} m={m} kind="is-film" above={i => <Film m={m} i={i} />} play={([a]) => t('x_play', { s: sec(i18n, a) })} say={i => peak[i] === null ? <Say k="x_fewSec" /> : <Say k="vi_take" v={{ x: inText(m.outcomes[i], lang), s: sec(i18n, peak[i]!) }} />} />
}

const room: BoardScene = { id: 'room', label: { en: 'Scenes', ro: 'Scene' }, title: { en: 'Which scene lands?', ro: 'Ce scenă prinde?' }, View: Reels }
const eye: BoardScene = { id: 'eye', label: { en: 'Posters', ro: 'Afișe' }, title: { en: 'Where does the eye go first?', ro: 'Unde merge întâi privirea?' }, View: Eye }
const film = of('film', { en: 'The film', ro: 'Filmul' }, { en: 'Which second do they react to?', ro: 'La ce secundă reacționează?' }, Reel)

const brand: Brand = {
  slug: 'vidra', accent: '#e8b464', word: { en: 'The film', ro: 'Filmul' },
  scenes: (snap, m) => {
    if (m) return !enough(m) || m.kind === 'lineup' ? [] : m.kind === 'poster' ? [eye, ...act(m, SEATS.label)] : plays(m) ? [film, ...keen(m, SEATS.label, SEATS.title)] : [...act(m, SEATS.label), ...keen(m, { en: 'For whom', ro: 'Pentru cine' }, SEATS.title)]
    const all = [...(reels(snap).length ? [room] : []), ...(poster(snap) ? [eye] : []), ...(seats(snap) ? [{ id: 'seats', ...SEATS, View: Seats }] : [])]
    return all.length ? all : [{ ...room, View: Quiet }]
  },
}
export default brand
