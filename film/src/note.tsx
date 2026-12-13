// What stands beside a recording: the small sentence with its line to the part it speaks of, and the finger on the glass.
import type { CSSProperties } from 'react'
import { SHOTS, type Lang, type Note, type Ping } from './film.ts'
import { BONE, DISPLAY, INK, measure, out, ramp } from './look.tsx'
import type { Box } from './piece.tsx'

const GRID = 8, PAD = 24, GAP = 8, LEFT = 1000, RIGHT = 1824, MIDDLE = { side: 500, band: 880 }, SIZES = [88, 84, 80, 76, 72, 68, 64]
const snap = (n: number) => Math.round(n / GRID) * GRID
/** All notes of one place are written in one size: the largest in which the longest of them fits. */
const size = (where: Note['where'], lang: Lang) => {
  const lines = Object.values(SHOTS).flat().flatMap(s => (s.kind === 'piece' && s.note?.where === where && !s.note.hue ? s.note.text[lang].split('\n') : [])), most = (where === 'side' ? RIGHT - LEFT : 1680) - PAD * 2
  const fits = SIZES.find(n => lines.every(l => measure(l, n) <= most)); if (!fits) throw new Error(`a note beside the ${where} is too long in ${lang}`)
  return fits
}
/** The bars of a note: one a line, left beside a phone, in the middle under a panel. */
function bars(n: Note, lang: Lang) {
  const px = n.hue ? 112 : size(n.where, lang), high = snap(px * 1.35), lines = n.text[lang].split('\n'), all = lines.length * high + (lines.length - 1) * GAP
  return { px, high, rows: lines.map((text, i) => { const w = snap(measure(text, px) + PAD * 2); return { text, w, x: n.where === 'side' ? LEFT : snap(960 - w / 2), y: MIDDLE[n.where] - all / 2 + i * (high + GAP) } }) }
}
/** In steps, as everything here comes and goes. */
const steps = (k: number) => Math.ceil(k * 3) / 3

export function NoteView({ n, f, lang, at }: { n: Note; f: number; lang: Lang; at?: Box }) {
  const end = n.out ?? n.to, gone = ramp(f, end, end + 8)
  if (f < n.f || gone === 1) return null
  const { px, high, rows } = bars(n, lang), o = 1 - Math.floor(gone * 3) / 3
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o }}>
      {at && <Line n={n} f={f} at={at} rows={rows} high={high} />}
      {rows.map((r, i) => { const k = ramp(f, n.f + i * 4, n.f + i * 4 + 12, out); return k > 0 && (
        <div key={i} style={{ position: 'absolute', left: r.x, top: r.y + Math.round(48 * (1 - k)), width: r.w, height: high, background: n.hue ?? BONE, color: INK, font: `${px}px/${high}px ${DISPLAY}`, textAlign: 'center', whiteSpace: 'nowrap', opacity: steps(k) }}>{r.text}</div>
      ) })}
    </div>
  )
}
/** From the bar to the edge of the part, square at its end. It is drawn after the sentence stands and goes when the picture moves. */
function Line({ n, f, at, rows, high }: { n: Note; f: number; at: Box; rows: { x: number; y: number; w: number }[]; high: number }) {
  const k = ramp(f, n.f + 14, n.f + 26, out) * (1 - ramp(f, n.to - 6, n.to, out)), W = 4, END = 16, mid = (a: number, b: number, v: number) => Math.min(b, Math.max(a, v))
  if (k <= 0) return null
  const bar = (s: CSSProperties) => <div style={{ position: 'absolute', background: BONE, ...s }} />
  if (n.where === 'side') {
    // Level with the first bar's middle where the part reaches that far, or down or up to it on the way.
    const y0 = rows[0].y + high / 2, x0 = LEFT, x1 = at.x + at.width, y1 = mid(at.y + 12, at.y + at.height - 12, y0), turn = x0 - 24, a = Math.abs(y1 - y0), all = 24 + a + (turn - x1), run = all * k
    const one = Math.min(24, run), two = mid(0, a, run - 24), three = Math.max(0, run - 24 - a)
    return <>{bar({ left: x0 - one, top: y0 - W / 2, width: one, height: W })}{two > 0 && bar({ left: turn, top: y1 > y0 ? y0 - W / 2 : y0 - two - W / 2, width: W, height: two + W })}{three > 0 && bar({ left: turn - three, top: y1 - W / 2, width: three, height: W })}{k === 1 && bar({ left: x1 - END / 2, top: y1 - END / 2, width: END, height: END })}</>
  }
  const bottom = rows[0].y, x = mid(rows[0].x + 40, rows[0].x + rows[0].w - 40, at.x + at.width / 2), x1 = mid(at.x, at.x + at.width, x), y1 = at.y + at.height, turn = bottom - 28, a = Math.abs(x1 - x), all = 28 + a + (turn - y1), run = all * k
  const one = Math.min(28, run), two = mid(0, a, run - 28), three = Math.max(0, run - 28 - a)
  return <>{bar({ left: x - W / 2, top: bottom - one, width: W, height: one })}{two > 0 && bar({ left: x1 > x ? x - W / 2 : x - two - W / 2, top: turn, width: two + W, height: W })}{three > 0 && bar({ left: x1 - W / 2, top: turn - three, width: W, height: three })}{k === 1 && bar({ left: x1 - END / 2, top: y1 - END / 2, width: END, height: END })}</>
}

const CELL = 10
/** The cells of a ring: those whose middle lies on the circle. */
const ring = (r: number) => { const n = Math.ceil(r / CELL), out: [number, number][] = []; for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (Math.abs(Math.hypot(x, y) * CELL - r) < CELL * 0.6) out.push([x, y]); return out }
const disc = (r: number) => { const n = Math.ceil(r / CELL), out: [number, number][] = []; for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (Math.hypot(x, y) * CELL <= r) out.push([x, y]); return out }
/** A dot comes down on the part, and where it lands a ring runs out. */
export function PingView({ p, f, at }: { p: Ping; f: number; at: Box }) {
  const t = f - p.f
  if (t < (p.sound ? 0 : -16) || t > 20) return null
  const x = at.x + at.width * (p.at?.[0] ?? 0.5), y = at.y + at.height * (p.at?.[1] ?? 0.5), k = ramp(t, 0, 18, out), from = ramp(t, -16, -2, out)
  const cells = t < 0 ? disc(26 + 30 * (1 - from)) : [...(t < 9 && !p.sound ? disc(20) : []), ...ring(30 + 78 * k)], o = t < 0 ? steps(from) * 0.9 : steps(1 - ramp(t, 8, 20))
  return <div style={{ position: 'absolute', left: x, top: y, opacity: o, filter: 'drop-shadow(0 0 0 #0a0a0b) drop-shadow(0 2px 6px #0a0a0bcc)' }}>{cells.map(([a, c]) => <i key={`${a} ${c}`} style={{ position: 'absolute', left: (a - 0.5) * CELL, top: (c - 0.5) * CELL, width: CELL, height: CELL, background: BONE }} />)}</div>
}
