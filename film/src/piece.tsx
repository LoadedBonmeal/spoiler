// A piece of the real app, recorded frame by frame (tools/record.mjs), flown by the film's camera. Everything that moves inside it is the app's own motion.
import type { CSSProperties } from 'react'
import { Img, staticFile, useCurrentFrame } from 'remotion'
import { MATCH, MOVE, type Lang, type Piece, type Shot } from './film.ts'
import { Bar } from './headline.tsx'
import { BONE, DISPLAY, dissolve, inout, INK, mix, out, ramp, whip } from './look.tsx'
import { NoteView, PingView } from './note.tsx'

export interface Box { x: number; y: number; width: number; height: number }
export interface Rec { frames: number; width: number; height: number; dpr: number; parts: Record<string, Box> }
export type Recs = Record<string, Rec>
/** Stands in for a recording that is not there yet, so the film can be watched before it is. */
const EMPTY: Rec = { frames: 0, width: 1200, height: 640, dpr: 1, parts: {} }
const recOf = (recs: Recs, s: Piece) => recs[s.rec] ?? (s.phone ? { ...EMPTY, width: 390, height: 844 } : EMPTY)
/** The frame of the recording on a frame of the shot: it waits while a sentence is read. */
const frameOf = (s: Piece, f: number) => s.at + f - (s.still ?? []).reduce((a, [from, to]) => a + Math.max(0, Math.min(f, to) - from), 0)

/** A part by its name, several with a plus, the whole recording as "all". */
export function part(r: Rec, on: string): Box {
  const all = on.split('+').map(n => r.parts[n] ?? { x: 0, y: 0, width: r.width, height: r.height }), x = Math.min(...all.map(p => p.x)), y = Math.min(...all.map(p => p.y))
  return { x, y, width: Math.max(...all.map(p => p.x + p.width)) - x, height: Math.max(...all.map(p => p.y + p.height)) - y }
}
interface View { s: number; x: number; y: number; show: Box }
/** Where the camera is: scale in film pixels for one pixel of the app, and where the recording's corner lies. It creeps in by 4% in three seconds and never stands still. */
export function view(s: Piece, r: Rec, f: number): View {
  const still = (i: number, at: number) => { const t = s.cam[i], p = part(r, t.on), k = Math.min(t.w / p.width, t.h / p.height) * (1 + (0.04 * (at - t.f)) / 180), [ax, ay] = t.at ?? [960, 540]; return { s: k, cx: p.x + p.width / 2, cy: p.y + p.height / 2, ax, ay, show: part(r, t.show ?? 'all') } }
  const n = Math.max(0, s.cam.findLastIndex(t => f >= t.f)), next = s.cam[n + 1], a = still(n, f)
  const k = next ? ramp(f, next.f - (next.move ?? MOVE), next.f, inout) : 0, z = k > 0 ? still(n + 1, next.f) : a, to = (p: number, q: number) => mix(p, q, k)
  const scale = a.s * (z.s / a.s) ** k, show = { x: to(a.show.x, z.show.x), y: to(a.show.y, z.show.y), width: to(a.show.width, z.show.width), height: to(a.show.height, z.show.height) }
  return { s: scale, x: to(a.ax, z.ax) - to(a.cx, z.cx) * scale, y: to(a.ay, z.ay) - to(a.cy, z.cy) * scale, show }
}
const onFilm = (v: View, p: Box): Box => ({ x: v.x + p.x * v.s, y: v.y + p.y * v.s, width: p.width * v.s, height: p.height * v.s })

/** One frame of a recording in its own pixels, or a plain tile that says which one is missing. */
function Shown({ rec, r, n, lang, style }: { rec: string; r: Rec; n: number; lang: Lang; style: CSSProperties }) {
  const at = Math.max(0, Math.min(r.frames - 1, n)), size = { position: 'absolute' as const, left: 0, top: 0, width: r.width * r.dpr, height: r.height * r.dpr, transformOrigin: '0 0' }
  if (!r.frames) return <div style={{ ...size, ...style, background: '#222226', color: BONE, display: 'grid', placeItems: 'center', font: `120px/1 ${DISPLAY}` }}>{rec}</div>
  return <Img src={staticFile(`rec/${lang}/${rec}/${String(at).padStart(4, '0')}.png`)} style={{ ...size, ...style, maxWidth: 'none' }} />
}
/** The fan's side is always seen on a phone: a dark body with stepped corners, the app on its glass. In the app's own pixels, so the camera flies it too. */
function Phone({ r, v }: { r: Rec; v: View }) {
  const e = 14, c = 8, w = r.width + e * 2, h = r.height + e * 2, body = `polygon(${[[0, 2 * c], [c, 2 * c], [c, c], [2 * c, c], [2 * c, 0], [w - 2 * c, 0], [w - 2 * c, c], [w - c, c], [w - c, 2 * c], [w, 2 * c], [w, h - 2 * c], [w - c, h - 2 * c], [w - c, h - c], [w - 2 * c, h - c], [w - 2 * c, h], [2 * c, h], [2 * c, h - c], [c, h - c], [c, h - 2 * c], [0, h - 2 * c]].map(([x, y]) => `${x}px ${y}px`).join(',')})`
  return <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: `translate(${v.x - e * v.s}px, ${v.y - e * v.s}px) scale(${v.s})`, background: '#34343b', clipPath: body }}><div style={{ position: 'absolute', inset: e, background: INK }} /></div>
}
const rect = (b: Box) => `M${b.x} ${b.y}h${b.width}v${b.height}h${-b.width}z`

export function PieceView({ s, next, lang, recs }: { s: Piece; next?: Shot; lang: Lang; recs: Recs }) {
  const now = useCurrentFrame(), f = now - s.from, r = recOf(recs, s), v = view(s, r, f)
  // In a whip the columns of a piece come apart a little: each is a slice of the same picture.
  const cuts = [0, ...(s.cuts ?? []).filter(c => r.parts[c]).map(c => r.parts[c].x - 6), r.width], slices = cuts.slice(1).map((to, i) => ({ from: cuts[i], to }))
  // What flies on to the next shot is no longer here.
  const gone = next?.in.how === 'match' && now >= next.from - MATCH ? next.in.parts.filter(([a]) => r.parts[a]).map(([a]) => r.parts[a]) : []
  const jolt = s.jolt === undefined || f < s.jolt ? 0 : Math.round(10 * (1 - ramp(f, s.jolt, s.jolt + 10, out))), spot = (on: string) => onFilm(v, part(r, on))
  const moving = whip(now, s, next, 0, 1).transform !== undefined || whip(now, s, next, 1, 2).transform !== undefined
  return (
    <div style={{ position: 'absolute', inset: 0, ...dissolve(now, s, next), ...(jolt > 0 && { translate: `0 ${jolt}px` }) }}>
      {(moving ? slices : [{ from: 0, to: r.width }]).map(({ from, to }, i, all) => {
        const x0 = Math.max(from, v.show.x), x1 = Math.min(to, v.show.x + v.show.width), win = { x: x0 * r.dpr, y: v.show.y * r.dpr, width: Math.max(0, x1 - x0) * r.dpr, height: v.show.height * r.dpr }
        if (x1 <= x0) return null
        // What the film lays over the recording keeps to its slice and window too, so a bar comes apart with the text under it. Upwards it is free: there the bars go.
        const pane = onFilm(v, { ...v.show, x: x0, width: x1 - x0 }), l = pane.x - (i ? 0 : 8), o = pane.x + pane.width + (i < all.length - 1 ? 0 : 8), over = `path("M${l} -2000H${o}V${pane.y + pane.height + 8}H${l}z")`
        return (
          <div key={i} style={{ position: 'absolute', inset: 0, ...whip(now, s, next, i, all.length) }}>
            {s.phone && <Phone r={r} v={v} />}
            <Shown rec={s.rec} r={r} n={frameOf(s, f)} lang={lang} style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s / r.dpr})`, clipPath: `path(evenodd, "${rect(win)}${gone.map(g => rect({ x: g.x * r.dpr, y: g.y * r.dpr, width: g.width * r.dpr, height: g.height * r.dpr })).join('')}")` }} />
            <div style={{ position: 'absolute', inset: 0, clipPath: over }}>
            {s.cover?.filter(c => r.parts[c.on]).map(c => { const b = onFilm(v, r.parts[c.on]), pad = c.pad ?? 8, h = b.height + pad * 2; return <Bar key={c.on} f={f - c.f} x={b.x - pad} y={b.y - pad} w={b.width + pad * 2} h={h} up={Math.max(48, 0.8 * h)} run={10} /> })}
            </div>
          </div>
        )
      })}
      <div style={{ position: 'absolute', inset: 0, ...whip(now, s, next, 1, 2) }}>
        {s.note && <NoteView n={s.note} f={f} lang={lang} at={s.note.on && (s.note.on === 'all' || r.parts[s.note.on]) ? spot(s.note.on) : undefined} />}
        {s.ping?.filter(p => r.parts[p.on]).map(p => <PingView key={`${p.f}${p.on}`} p={p} f={f} at={spot(p.on)} />)}
      </div>
    </div>
  )
}

/** The pictures that fly from one shot into the next and change into its own on the way. */
export function Flight({ a, z, lang, recs }: { a: Piece; z: Piece; lang: Lang; recs: Recs }) {
  const now = useCurrentFrame(), ra = recOf(recs, a), rz = recOf(recs, z), t = ramp(now, z.from - MATCH, z.from), k = inout(t)
  if (z.in.how !== 'match') return null
  return z.in.parts.filter(([p, q]) => ra.parts[p] && rz.parts[q]).map(([p, q]) => {
    const A = onFilm(view(a, ra, now - a.from), ra.parts[p]), Z = onFilm(view(z, rz, 0), rz.parts[q]), b = { x: mix(A.x, Z.x, k), y: mix(A.y, Z.y, k), width: mix(A.width, Z.width, k), height: mix(A.height, Z.height, k) }
    // Both pictures fill the same frame, whatever its shape.
    const fill = (r: Rec, c: Box) => { const s = Math.max(b.width / c.width, b.height / c.height); return { transform: `translate(${b.width / 2 - (c.x + c.width / 2) * s}px, ${b.height / 2 - (c.y + c.height / 2) * s}px) scale(${s / r.dpr})` } }
    return (
      <div key={p} style={{ position: 'absolute', left: b.x, top: b.y, width: b.width, height: b.height, overflow: 'hidden', filter: `blur(${4 * Math.sin(Math.PI * t)}px)` }}>
        <Shown rec={a.rec} r={ra} n={frameOf(a, now - a.from)} lang={lang} style={fill(ra, ra.parts[p])} />
        <Shown rec={z.rec} r={rz} n={frameOf(z, now - z.from)} lang={lang} style={{ ...fill(rz, rz.parts[q]), opacity: ramp(k, 0.35, 0.75) }} />
      </div>
    )
  })
}
