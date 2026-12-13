import { Audio } from '@remotion/media'
import { AbsoluteFill, Composition, registerRoot, staticFile, useCurrentFrame } from 'remotion'
import { Finale } from './end.tsx'
import { crowd, FPS, LENGTH, MATCH, SHOTS, TEXT as T, WHIP, type Cut, type Lang, type Piece, type Shot } from './film.ts'
import { Headline } from './headline.tsx'
import { Blurs, BONE, Ground, INK, ramp, TEXT, Typed } from './look.tsx'
import { Flight, PieceView, type Recs } from './piece.tsx'

type Props = { cut: Cut; lang: Lang; recs: Recs }
const lead = (s?: Shot) => (s?.in.how === 'whip' ? WHIP : s?.in.how === 'match' ? MATCH : 0), tail = (s?: Shot) => (s?.in.how === 'blur' ? 9 : 0)

function Shots({ cut, lang, recs }: Props) {
  const f = useCurrentFrame(), all = SHOTS[cut]
  return all.map((s, i) => {
    const next = all[i + 1], before = all[i - 1]
    if (f < s.from - lead(s) || f >= s.to + tail(next)) return null
    return (
      <div key={s.id} style={{ position: 'absolute', inset: 0 }}>
        {s.kind === 'head' ? <Headline s={s} next={next} lang={lang} /> : s.kind === 'end' ? <Finale s={s} lang={lang} /> : <PieceView s={s} next={next} lang={lang} recs={recs} />}
        {s.kind === 'piece' && s.in.how === 'match' && f < s.from && <Flight a={before as Piece} z={s} lang={lang} recs={recs} />}
      </div>
    )
  })
}
/** Stands there from the first number of the crowd to the last, so none is ever without it. It does not move. */
function Honest({ cut, lang }: { cut: Cut; lang: Lang }) {
  const f = useCurrentFrame(), k = Math.max(...crowd(cut).map(([from, to]) => Math.min(ramp(f, from, from + 9), 1 - ramp(f, to - 9, to))))
  return k > 0 ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1004, display: 'grid', placeItems: 'center', opacity: k, filter: k < 1 ? `blur(${10 * (1 - k)}px)` : undefined }}><span style={{ height: 52, padding: '0 24px', background: INK, color: BONE, font: `500 32px/52px ${TEXT}` }}>{T.honest[lang]}</span></div> : null
}
const Film = (p: Props) => (
  <AbsoluteFill style={{ background: INK, overflow: 'hidden' }}>
    <Ground cut={p.cut} /><Blurs />
    <Typed><Shots {...p} /><Honest {...p} /></Typed>
    <Audio src={staticFile(`${p.cut}-${p.lang}.wav`)} />
  </AbsoluteFill>
)
/** The recorder leaves the size and the parts of every piece beside its frames. */
const load = async ({ props }: { props: Props }) => {
  const names = [...new Set(SHOTS[props.cut].flatMap(s => (s.kind === 'piece' ? [s.rec] : [])))]
  const got = await Promise.all(names.map(async n => { const r = await fetch(staticFile(`rec/${props.lang}/${n}/meta.json`)); return r.ok && r.headers.get('content-type')?.includes('json') ? [[n, await r.json()]] : [] }))
  return { props: { ...props, recs: Object.fromEntries(got.flat()) as Recs } }
}
registerRoot(() => (
  <>
    {(['film', 'short'] as const).flatMap(cut => (['ro', 'en'] as const).map(lang => (
      <Composition key={`${cut}-${lang}`} id={`${cut}-${lang}`} component={Film} width={1920} height={1080} fps={FPS} durationInFrames={LENGTH[cut]} defaultProps={{ cut, lang, recs: {} } as Props} calculateMetadata={load} />
    )))}
  </>
))
