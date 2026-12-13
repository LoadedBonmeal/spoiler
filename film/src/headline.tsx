// A headline: first a row of bone bars, one a word. Each bar lifts and its word stands there in a colour of the app, then the colour drains.
import type { CSSProperties } from 'react'
import { useCurrentFrame } from 'remotion'
import { beats, words, type Head, type Lang, type Shot, type Text } from './film.ts'
import { BONE, DISPLAY, HUES, measure, out, ramp, settle, whip } from './look.tsx'

const GRID = 8, HIGH = 120, MID = 540, PAD = 16
/** Bars on the 8 pixel grid, 8 apart, the words in their middle. Smaller type where a language runs long, never two lines. */
export function row(text: string) {
  for (const size of [150, 132, 116, 104]) {
    const bars = words(text).map(w => ({ w, wide: Math.ceil((measure(w, size) + PAD * 2) / GRID) * GRID })), all = bars.reduce((a, x) => a + x.wide, (bars.length - 1) * GRID)
    if (all > 1680 && size > 104) continue
    let x = Math.round((1920 - all) / 2 / GRID) * GRID
    return { size, bars: bars.map(v => { const at = x; x += v.wide + GRID; return { ...v, x: at } }) }
  }
  throw new Error('unreachable')
}
/** The bone bar and how it goes: up, its lower edge breaking into squares, out in three steps. */
export function Bar({ f, x, y = MID - HIGH / 2, w, h = HIGH, up = 96, run = 12, style }: { f: number; x: number; y?: number; w: number; h?: number; up?: number; run?: number; style?: CSSProperties }) {
  if (f >= run + 2) return null
  const rise = Math.round(up * ramp(f, 0, run, out)), o = f < run - 2 ? 1 : f < run ? 0.66 : 0.33, broken = f >= run - 6
  const edge = 'conic-gradient(#000 25%, transparent 0 50%, #000 0 75%, transparent 0) 0 100% / 16px 16px'
  return <div style={{ position: 'absolute', left: x, top: y - rise, width: w, height: h, background: BONE, opacity: o, ...(broken && { mask: `linear-gradient(#000 0 0) 0 0 / 100% calc(100% - 24px) no-repeat, ${edge}` }), ...style }} />
}
const Word = ({ f, text, x, wide, size, hue, drain }: { f: number; text: string; x: number; wide: number; size: number; hue: number; drain: number }) => {
  if (f < 1) return null              // on its first frame an accent would look out over the bar
  const k = ramp(f, 0, 9), color = f >= drain + 2 ? BONE : f >= drain ? `color-mix(in srgb, ${HUES[hue % 4]} 60%, ${BONE})` : HUES[hue % 4]
  return <div style={{ position: 'absolute', left: x, width: wide, top: MID - size, height: size * 2, display: 'grid', placeItems: 'center', font: `${size}px/1 ${DISPLAY}`, whiteSpace: 'nowrap', color, transform: `scale(${1.06 - 0.06 * settle(f)})`, filter: k < 1 ? `blur(${10 * (1 - k)}px)` : undefined }}>{text}</div>
}
/** The words as they stand when everything has been said: where the end of the film picks them up. An accent would look out over its bar, so a covered word is gone. */
export const Said = ({ text, hidden }: { text: string; hidden: (i: number) => boolean }) => { const r = row(text); return r.bars.map((b, i) => !hidden(i) && <Word key={i} f={99} text={b.w} x={b.x} wide={b.wide} size={r.size} hue={i} drain={0} />) }

export function Headline({ s, next, lang }: { s: Head; next?: Shot; lang: Lang }) {
  const now = useCurrentFrame(), f = now - s.from, { bars, size } = row(s.text[lang]), t = beats(s as { text: Text; lift: number }, lang)
  return bars.map((b, i) => {
    const drop = s.drop?.[i], fall = drop === undefined ? 0 : ramp(f, drop, drop + 10, out)
    return (
      <div key={i} style={{ position: 'absolute', inset: 0, ...whip(now, s, s.stay ? undefined : next, i, bars.length) }}>
        <Word f={f - t.lifts[i]} text={b.w} x={b.x} wide={b.wide} size={size} hue={i} drain={s.keep?.some(k => (k + bars.length) % bars.length === i) ? 1e9 : t.drain + i * 4 - t.lifts[i]} />
        {(drop === undefined || f >= drop) && <Bar f={f - t.lifts[i]} x={b.x} w={b.wide} style={drop === undefined || fall === 1 ? undefined : { translate: `0 ${-48 * (1 - fall)}px`, opacity: Math.ceil(fall * 3) / 3 }} />}
      </div>
    )
  })
}
