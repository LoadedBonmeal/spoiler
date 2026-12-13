// The end: the bars fall back over the last headline, fly together and are the S with the mint bar, the icon of the site. On the hit it turns into the site's own logo.
import { useLayoutEffect, useRef } from 'react'
import { useCurrentFrame } from 'remotion'
import { spinFrame } from '../../src/spin.ts'
import { END, TEXT as T, type End, type Lang } from './film.ts'
import { Bar, row, Said } from './headline.tsx'
import { BONE, DISPLAY, inout, MINT, mix, out, ramp, TEXT, whip } from './look.tsx'

/** The name as a grid of on and off cells, made as the app makes it (mask() in ../../src/kit.tsx, which keeps it to itself). */
let grid: { w: number; h: number; on: Uint8Array } | undefined
const mask = () => grid ??= (() => {
  const big = document.createElement('canvas'), g = big.getContext('2d', { willReadFrequently: true })!, font = `200px ${DISPLAY}`
  g.font = font
  const box = g.measureText('SPOILER'), up = box.actualBoundingBoxAscent, w = 72, cell = Math.ceil(box.width) / w
  big.width = Math.ceil(box.width); big.height = Math.ceil(up + box.actualBoundingBoxDescent)
  g.font = font; g.fillText('SPOILER', 0, up)
  const h = Math.ceil(big.height / cell), d = g.getImageData(0, 0, big.width, big.height).data
  return { w, h, on: Uint8Array.from({ length: w * h }, (_, i) => {
    let sum = 0, n = 0
    for (let y = Math.floor(Math.floor(i / w) * cell); y < Math.min(big.height, (Math.floor(i / w) + 1) * cell); y++) for (let x = Math.floor((i % w) * cell); x < Math.min(big.width, ((i % w) + 1) * cell); x++) { sum += d[(y * big.width + x) * 4 + 3] / 255; n++ }
    return +(sum / n > 0.43)
  }) }
})()
const DEEP = 9, PX = 16, INKS = ['', BONE, MINT]
/** The logo of the site: the name as a block, twelve steps a second. On the hit it is edge on, a mint slab, and swings open. */
function Turning({ f, front, turn }: { f: number; front: number; turn: number }) {
  const ref = useRef<HTMLCanvasElement>(null), m = mask(), ow = m.w + DEEP + 2, open = ramp(f, END.hit, END.hit + 24, out)
  const site = (2 * Math.PI * (Math.min(front + turn, open < 1 ? f : Math.floor(f / 5) * 5) - front)) / turn, angle = mix(-Math.PI / 2, site, open)
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!, cells = new Uint8Array(ow * m.h)
    spinFrame(m.on, m.w, m.h, angle, DEEP, cells, ow)
    g.clearRect(0, 0, ow, m.h)
    cells.forEach((k, i) => { if (k) { g.fillStyle = INKS[k]; g.fillRect(i % ow, Math.floor(i / ow), 1, 1) } })
  })
  return <canvas ref={ref} width={ow} height={m.h} style={{ position: 'absolute', left: 960 - (ow * PX) / 2, top: Y - (m.h * PX) / 2, width: ow * PX, height: m.h * PX, imageRendering: 'pixelated' }} />
}
// The mark in its own cells, 6 wide and 7 high: three strokes, and the four stubs between them.
const STROKES = [[0, 0, 6, 1], [0, 3, 6, 1], [0, 6, 6, 1]], STUBS = [[0, 1, 1, 2, -1, 0], [5, 1, 1, 1, 1, 0], [5, 4, 1, 2, 1, 0], [0, 5, 1, 1, -1, 0]]
const Y = 420, CELL = 32

export function Finale({ s, lang }: { s: End; lang: Lang }) {
  const now = useCurrentFrame(), f = now - s.from
  const cell = CELL, left = 960 - 3 * cell, top = Y - 3.5 * cell
  const spot = ([x, y, w, h]: number[]) => ({ x: left + x * cell, y: top + y * cell, w: w * cell, h: h * cell })
  const bars = s.text ? row(s.text[lang]).bars.map(b => ({ x: b.x, y: 480, w: b.wide, h: 120 })) : [0, 1, 2, 3].map(i => ({ x: 504 + i * 232, y: 480, w: 216, h: 120 }))
  const fly = ramp(f, END.fly, END.land, inout), mark = f >= END.fly && f < END.hit
  const go = (a: { x: number; y: number; w: number; h: number }, z: typeof a) => ({ position: 'absolute' as const, left: mix(a.x, z.x, fly), top: mix(a.y, z.y, fly), width: mix(a.w, z.w, fly), height: mix(a.h, z.h, fly), background: BONE })
  const fallen = bars.map((b, i) => (s.text ? ramp(f, i * 3, i * 3 + 8, out) : 1))
  const words = (at: number, n: number, style: object, text: string) => <div style={{ position: 'absolute', left: 0, right: 0, top: at - n / 2, font: `${n}px/1 ${TEXT}`, textAlign: 'center', ...style }}>{text}</div>
  const show = (at: number) => { const k = ramp(f, at, at + 12); return { opacity: k, filter: k < 1 ? `blur(${10 * (1 - k)}px)` : undefined } }
  return (
    <>
      {s.text && f < END.fly && <Said text={s.text[lang]} hidden={i => fallen[i] > 0.8} />}
      {f < END.fly && bars.map((b, i) => (s.text && f < i * 3 ? null : <div key={i} style={{ position: 'absolute', inset: 0, ...whip(now, s, undefined, i, 4) }}><Bar f={-1} x={b.x} w={b.w} style={{ translate: `0 ${-96 * (1 - fallen[i])}px`, opacity: Math.ceil(fallen[i] * 3) / 3 }} /></div>))}
      {mark && STROKES.map((r, i) => { const z = go(bars[i], spot(r)); return <div key={i} style={{ ...z, ...(i === 1 && f >= END.mint && { background: MINT }) }} /> })}
      {mark && STUBS.map((r, i) => {       // the fourth bar is in four pieces, and each steps in at the side
        const b = bars[3], a = { x: b.x + (i * b.w) / 4, y: b.y, w: b.w / 4, h: b.h }, z = spot(r), away = f < END.stubs[i] ? cell : 0
        return <div key={i} style={go(a, { ...z, x: z.x + r[4] * away })} />
      })}
      {f >= END.hit && <Turning f={f} front={s.front} turn={s.turn} />}
      {f >= END.line && words(600, 40, { color: BONE, fontWeight: 600, ...show(END.line) }, s.line[lang])}
      {f >= END.url && words(700, 64, { color: MINT, fontFamily: DISPLAY, ...show(END.url) }, T.url[lang])}
    </>
  )
}
