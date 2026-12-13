import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Letter } from '../shared/game.ts'
import { beat, onSize, still } from './kit.tsx'
import { COLOR, lightAt, ring, setMood } from './sky.tsx'
import { BAYER, pic } from './stage.ts'

/**
 * The night crowd behind the start page. One fan knows; the light goes from phone to phone; sparks fly up
 * to the logo of the room where it happened. That is what the game measures: who knew first and how it spread.
 */
const BONE = '#f2efe8'

export interface CrowdApi {
  /** Somebody made a call: light one fan, let it spread, send sparks to the point given in page pixels. */
  call(letter: Letter, to?: { x: number; y: number; done: () => void }, from?: { x: number; y: number }): void
}
interface Fan { x: number; y: number; s: number; row: number; look: number; side: number; beatAt: number; on: number; until: number; color: string; lift: number }
interface Spark { x0: number; y0: number; x1: number; y1: number; bend: number; t0: number; ms: number; color: string; done?: () => void }

const blend = (a: number[], b: number[], k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k))
const mix = (a: number[], b: number[], k: number) => `rgb(${blend(a, b, k).join(' ')})`

// The sheet public/art/people.webp: eight invented people from behind, cut out. Upper row: they stand. Lower row: the same camera, one arm up with a phone.
const CW = 128, CH = 208, HEAD = 40, AIR = 88            // one cell of it, the width of a head in it, and what is above the head
const PHONE: [number, number, number, number][] = [[89, 51, 11, 23], [88, 45, 11, 23], [90, 54, 11, 23], [89, 53, 11, 23], [91, 51, 11, 23], [90, 49, 11, 23], [92, 46, 11, 23], [93, 49, 11, 23]]      // where each one's phone is
const cuts = new Map<string, HTMLCanvasElement>()
/** One of them in pixels, s cells wide at the head, between two colours. Null while the sheet is on its way. */
function photo(look: number, up: boolean, s: number, tone: string, rim: string): HTMLCanvasElement | null {
  const p = pic('people'), key = `${look}|${up}|${s}|${tone}|${rim}`, had = cuts.get(key)
  if (had || !p) return had ?? null
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, rgb = (v: string) => v.startsWith('#') ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)) : v.match(/\d+/g)!.map(Number)
  const w = c.width = Math.round((CW * s) / HEAD), h = c.height = Math.round((CH * s) / HEAD), a = rgb(tone), b = rgb(rim)
  g.imageSmoothingQuality = 'high'; g.drawImage(p, look * CW, up ? CH : 0, CW, CH, 0, 0, w, h)
  const img = g.getImageData(0, 0, w, h), d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = i / 4, v = Math.min(4, Math.floor((d[i] / 255) * 4 + BAYER[(Math.floor(n / w) & 7) * 8 + ((n % w) & 7)])) / 4
    for (let q = 0; q < 3; q++) d[i + q] = a[q] + (b[q] - a[q]) * v
    d[i + 3] = d[i + 3] > 127 ? 255 : 0
  }
  g.putImageData(img, 0, 0)
  if (cuts.size > 1200) cuts.clear()                    // ponytail: no ageing, a page never needs half as many
  cuts.set(key, c)
  return c
}

/** One person from behind, s cells wide at the head. Until the photographs are there, blocks: the rim one cell higher, then the body. Gives back where the phone is, if a photograph holds one. */
export function person(g: CanvasRenderingContext2D, f: Pick<Fan, 'x' | 's' | 'look' | 'side' | 'lift'>, y: number, tone: string, rim: string, H: number): [number, number, number, number] | null {
  const up = f.lift > 0.5, cut = photo(f.look, up, f.s, tone, rim)
  if (cut) {
    const k = f.s / HEAD, left = Math.round(f.x - cut.width / 2), top = Math.round(y - AIR * k), flip = f.side < 0, [px, py, pw, ph] = PHONE[f.look] ?? PHONE[0]
    if (flip) { g.save(); g.translate(left * 2 + cut.width, 0); g.scale(-1, 1) }
    g.drawImage(cut, left, top); g.drawImage(cut, 0, cut.height - 1, cut.width, 1, left, top + cut.height, cut.width, H)
    if (flip) g.restore()
    return up ? [Math.round(left + (flip ? CW - px - pw : px) * k), Math.round(top + py * k), Math.max(2, Math.round(pw * k)), Math.max(3, Math.round(ph * k))] : null
  }
  const { s, look } = f, x = Math.round(f.x), hh = Math.round(s * 1.15), c = Math.max(1, Math.round(s * 0.2))
  for (const [dy, color] of [[-1, rim], [0, tone]] as const) {
    const box = (l: number, t: number, w: number, h: number) => g.fillRect(Math.round(x + l), Math.round(y + t + dy), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
    g.fillStyle = color
    if (f.lift > 0) box(f.side * s * 0.95 - s * 0.2, hh + s * 0.3 - f.lift * s * 1.5, s * 0.4, s * 0.6 + f.lift * s * 1.5)
    const top = hh + s * 0.16                              // shoulders: three steps, then straight down
    box(-s * 0.65, top, s * 1.3, H); box(-s * 0.95, top + s * 0.2, s * 1.9, H); box(-s * 1.1, top + s * 0.45, s * 2.2, H)
    box(-s * 0.24, hh - 1, s * 0.48, s * 0.4)
    box(-s / 2 + c, 0, s - 2 * c, hh); box(-s / 2, c, s, hh - 2 * c)
    if (look === 1) box(-s * 0.22, -s * 0.3, s * 0.44, s * 0.4)                          // bun
    else if (look === 2) box(-s * 0.62, c, s * 1.24, hh + s * 0.1)                        // long hair
    else if (look === 3) { box(-s * 0.85, s * 0.42, s * 1.7, s * 0.18) }                  // bucket hat
    else if (look === 4) { box(-s * 0.5, -s * 0.22, s * 0.26, s * 0.4); box(s * 0.24, -s * 0.22, s * 0.26, s * 0.4) }   // ears
    else if (look === 5) { box(-s * 0.62, s * 0.1, s * 1.24, s * 0.7); box(-s * 0.4, -s * 0.12, s * 0.8, s * 0.3) }     // curls
  }
  return null
}

/** wait: ms before the crowd rises into view. */
export function Crowd({ api, wait }: { api: Ref<CrowdApi>; wait: number }) {
  const ref = useRef<HTMLCanvasElement>(null), call = useRef<CrowdApi['call']>(() => {})
  const [late] = useState(wait)
  useImperativeHandle(api, () => ({ call: (...a) => call.current(...a) }), [])
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!
    let W = 0, H = 0, under = 0, cell = 4, rows = 6, fans: Fan[] = [], sparks: Spark[] = [], hover: { x: number; y: number } | null = null
    const t0 = performance.now()
    const size = () => {
      cell = innerWidth < 2200 ? 2 : 3
      const w = Math.ceil(innerWidth / cell), h = Math.ceil(innerHeight / cell)
      const logos = (document.querySelector('.gates')?.getBoundingClientRect().bottom ?? 0) / innerHeight
      if (w === W && h === H && Math.abs(logos - under) < 0.01) return
      under = logos
      W = c.width = w; H = c.height = h
      c.style.width = `${W * cell}px`; c.style.height = `${H * cell}px`
      rows = innerWidth < 700 ? 5 : 6
      fans = []
      // The heads of the last row end just under the logos.
      const top = Math.min(0.84, Math.max(0.7, logos + 0.015))
      const big = Math.min(W * 0.16, H * 0.13, H * (1 - logos) * 0.6)
      setMood({ open: true, light: 1, line: top + 0.05 })
      for (let r = 0; r < rows; r++) {
        const k = r / (rows - 1), s = Math.max(4, Math.round(big * (0.22 + 0.78 * k ** 1.5))), gap = s * 2
        for (let x = -gap * Math.random(); x < W + gap; x += gap * (0.9 + Math.random() * 0.35))
          fans.push({ x, y: Math.max(H * (top + (0.92 - top) * k ** 1.25) + (Math.random() - 0.5) * s * 0.6, r < rows - 1 ? H * logos + s * 1.6 : 0),   // a raised phone stays below the logos too
            s, row: r, look: Math.floor(Math.random() * 8), side: Math.random() < 0.5 ? -1 : 1, beatAt: Math.random() * 7, on: 0, until: 0, color: BONE, lift: 0 })
      }
    }
    const draw = (now: number) => {
      g.clearRect(0, 0, W, H)
      const rise = still() ? 0 : Math.round(H * 0.34 * (1 - Math.min(1, Math.max(0, (now - t0 - late) / 900))) ** 3)
      for (const f of fans) {
        const k = f.row / (rows - 1), lit = now > f.on && now < f.until
        const near = !lit && hover && f.row < rows - 1 && Math.hypot(f.x - hover.x, f.y - hover.y) < f.s * 2.2
        const want = lit || near ? 1 : 0
        f.lift += Math.sign(want - f.lift) * Math.min(0.25, Math.abs(want - f.lift))
        const bob = still() ? 0 : Math.round(Math.abs(Math.sin(now / 430 + f.beatAt + f.x * 0.02)) * f.s * 0.14)
        const y = Math.round(f.y - bob) + rise * (1 + (rows - f.row) * 0.1)
        const color = near ? BONE : f.color
        const held = person(g, f, y, mix([30, 30, 36], [5, 5, 7], k), f.lift > 0.5 ? color : mix(blend([150, 150, 160], lightAt(f.x / W), 0.6), [44, 44, 52], Math.sqrt(k)), H)
        if (held || (f.lift > 0 && !pic('people'))) {
          const w = Math.max(2, Math.round(f.s * 0.46)), [px, py, pw, ph] = held ?? [Math.round(f.x + f.side * f.s * 0.95 - w / 2), Math.round(y + f.s * 0.6 - f.lift * f.s * 1.5 - f.s * 0.38), w, Math.max(3, Math.round(f.s * 0.76))]
          g.fillStyle = color
          const h = Math.max(1, ph >> 1)
          g.globalAlpha = 0.09; for (const q of [h >> 1, h, h * 1.5 | 0]) { g.fillRect(px - q, py - (q >> 1), pw + 2 * q, ph + 2 * (q >> 1)); g.fillRect(px - (q >> 1), py - q, pw + 2 * (q >> 1), ph + 2 * q) }
          g.globalAlpha = 1; g.fillRect(px, py, pw, ph)
        }
      }
      sparks = sparks.filter(p => {
        const k = (now - p.t0) / p.ms
        if (k < 0) return true
        if (k >= 1) { p.done?.(); return false }
        g.fillStyle = p.color
        for (let n = 0; n < 5; n++) {
          const q = Math.max(0, k - n * 0.018), e = 1 - (1 - q) ** 2
          g.globalAlpha = 1 - n * 0.19
          g.fillRect(Math.round(p.x0 + (p.x1 - p.x0) * e + Math.sin(q * Math.PI) * p.bend), Math.round(p.y0 + (p.y1 - p.y0) * e), n ? 2 : 4, n ? 2 : 4)
        }
        g.globalAlpha = 1
        return true
      })
    }
    call.current = (letter, to, from) => {
      const now = performance.now(), color = COLOR[letter]
      const at = from && { x: from.x / cell, y: from.y / cell }
      const pool = fans.filter(f => f.row > 0 && f.row < rows - 1 && f.x > 0 && f.x < W)
      const first = at ? pool.reduce((a, f) => (Math.hypot(f.x - at.x, f.y - at.y) < Math.hypot(a.x - at.x, a.y - at.y) ? f : a), pool[0]) : pool[Math.floor(Math.random() * pool.length)]
      if (!first) return
      ring(letter, first.x * cell, first.y * cell)
      const reach = W * (innerWidth < 700 ? 0.4 : 0.24)
      for (const f of fans) {
        const d = Math.hypot(f.x - first.x, (f.y - first.y) * 2.4)
        if (f.row === rows - 1) continue                      // the front row stays dark, so the picture has an edge
        if (f !== first && (d > reach || Math.random() < 0.25 + 0.5 * (d / reach))) continue
        f.on = now + (f === first ? 0 : 260 + d * 5.5 + Math.random() * 180); f.until = f.on + 1500 + Math.random() * 1100; f.color = color
        if (to && (f === first || Math.random() < 0.3)) {
          const up = f.y - f.s * 1.4
          sparks.push({ x0: f.x + f.side * f.s, y0: up, x1: to.x / cell + (Math.random() - 0.5) * 36, y1: to.y / cell, bend: (Math.random() - 0.5) * W * 0.12, t0: f.on + 200, ms: 800 + Math.random() * 350, color, done: f === first ? to.done : undefined })
        }
      }
    }
    size()
    void document.fonts.ready.then(size)       // the headline's own letters move the logos
    if (still()) return onSize(() => { size(); draw(t0 + 1e5) })
    const unsize = onSize(size)
    const move = (e: PointerEvent) => { hover = e.pointerType === 'mouse' ? { x: e.clientX / cell, y: e.clientY / cell } : null }
    addEventListener('pointermove', move)
    const stop = beat(24, draw)
    return () => { stop(); unsize(); removeEventListener('pointermove', move) }
  }, [late])
  return <canvas ref={ref} className="crowd" aria-hidden="true" />
}
