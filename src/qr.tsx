import { useEffect, useRef } from 'react'
import { beat, overlay, picture, rgb, sheet, still, wipe } from './kit.tsx'
import { go } from './nav.ts'
import { partner, type Look } from './partners.ts'
import { cut, hash, out, type Cells } from './qrlogo.ts'

const PAD = 4                                              // cells of air around the logo, for slices that slip
interface Tile extends Cells { full: HTMLCanvasElement; holes: HTMLCanvasElement; red: HTMLCanvasElement; blue: HTMLCanvasElement }
const built = new Map<string, Promise<Tile>>()
const shown = new Map<string, { canvas: HTMLCanvasElement; tile: Tile; ready: boolean }>()
const blank = (w: number, h: number) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')!] as const }

const rowsOf = (l: Look) => Math.ceil((l.size[1] / l.size[0]) * l.cols)

/** Everything a frame needs is drawn once: the logo with joints, the same with its cells blinked out, and two colour ghosts. */
function build(slug: string, width: number): Promise<Tile> {
  const look = partner(slug)!, px = Math.max(3, Math.round(width / look.cols)), key = `${slug} ${px}`
  let t = built.get(key)
  if (!t) built.set(key, t = picture(look.logo).then(img => {
    const C = look.cols, R = rowsOf(look), w = C * px, h = R * px
    const [full, g] = blank(w, h)
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, 0, 0, w, (img.height / img.width) * w)
    const cells = cut(g.getImageData(0, 0, w, h).data, C, R, px)
    const ghost = (color: string) => { const [c, q] = blank(w, h); q.drawImage(full, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, w, h); return c }
    const red = ghost('#ff5a1f'), blue = ghost('#4fb3ff'), line = Math.max(1, Math.round(px * 0.12))
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = '#0006'
    const each = (f: (x: number, y: number) => void) => cells.solid.forEach((s, i) => { if (s) f((i % C) * px, Math.floor(i / C) * px) })
    each((x, y) => { g.fillRect(x, y, px, line); g.fillRect(x, y + line, line, px - line) })
    const [holes, q] = blank(w, h)
    q.drawImage(full, 0, 0)
    q.globalCompositeOperation = 'destination-out'
    q.fillStyle = '#000a'
    each((x, y) => q.fillRect(x, y, px, px))
    return { ...cells, full, holes, red, blue }
  }))
  return t
}

/**
 * A partner's logo in its own colours, made of QR modules that blink. start: when it decrypts, in ms after
 * mounting, or null for at once. hot: mouse or focus is on it. pulse: goes up when its room got a call.
 */
export function QrLogo({ slug, start, hot, pulse }: { slug: string; start: number | null; hot: boolean; pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const wish = useRef({ hot, glitch: 0 })
  useEffect(() => { if (hot !== wish.current.hot) { wish.current.hot = hot; if (hot) wish.current.glitch = 7 } }, [hot])
  useEffect(() => { if (pulse) wish.current.glitch = 6 }, [pulse])
  useEffect(() => {
    let off = () => {}, gone = false
    const c = ref.current!, born = performance.now()
    const wide = c.clientWidth * (partner(slug)!.cols / (partner(slug)!.cols + 2 * PAD))
    void build(slug, Math.min(1100, wide * Math.min(2, devicePixelRatio))).then(tile => {
      if (gone) return
      const { C, R, px, w, h, solid, any, full, holes, red, blue } = tile, pad = PAD * px
      c.width = w + 2 * pad; c.height = h + 2 * pad
      const it = { canvas: c, tile, ready: false }
      shown.set(slug, it)
      const g = c.getContext('2d')!
      g.translate(pad, pad)
      let tick = 0
      const rest = () => {
        g.clearRect(-pad, -pad, c.width, c.height)
        g.drawImage(full, 0, 0)
        for (let i = 0; i < solid.length; i++) if (solid[i]) {
          const x = i % C, y = Math.floor(i / C)
          if (!out(x, y, tick)) continue
          g.clearRect(x * px, y * px, px, px)
          g.drawImage(holes, x * px, y * px, px, px, x * px, y * px, px, px)
        }
      }
      /** One wrong frame: colour ghosts on both sides, a few slices slip, some modules jump out. */
      const wrong = () => {
        rest()
        const d = px * (0.5 + Math.random())
        g.globalCompositeOperation = 'destination-over'
        g.drawImage(red, -d, 0); g.drawImage(blue, d, 0)
        g.globalCompositeOperation = 'source-over'
        for (let n = 0; n < 3; n++) {
          const y = Math.floor(Math.random() * R), tall = 1 + Math.floor(Math.random() * Math.max(2, R / 7)), by = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * (PAD - 1))) * px
          const hh = Math.min(tall, R - y) * px
          g.clearRect(-pad, y * px, c.width, hh)
          g.drawImage(full, 0, y * px, w, hh, by, y * px, w, hh)
        }
        g.fillStyle = '#f2efe8'
        for (let n = 0; n < 8; n++) g.fillRect(Math.floor(Math.random() * (C + 4) - 2) * px, Math.floor(Math.random() * (R + 2) - 1) * px, px - 1, px - 1)
      }
      const live = () => {
        it.ready = true
        void large(slug)
        rest()
        if (still()) return
        let stop: (() => void) | null = null, n = 0, next = 60 + Math.random() * 120
        const io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) { stop?.(); stop = null; return }
          stop ??= beat(24, () => {
            n++
            if (--next < 0) { next = 70 + Math.random() * 130; wish.current.glitch = 5 }
            if (wish.current.glitch > 0) { wish.current.glitch--; if (wish.current.glitch) wrong(); else rest(); return }
            if (n % (wish.current.hot ? 1 : 3) === 0) { tick++; rest() }
          })
        })
        io.observe(c)
        off = () => { io.disconnect(); stop?.() }
      }
      if (start === null || still() || document.hidden) { live(); return }
      // Arrives as a burst of random modules; each cell settles into the logo in its own time.
      off = beat(24, now => {
        const k = (now - born - start) / 800
        if (k < 0) return
        g.clearRect(-pad, -pad, c.width, c.height)
        g.fillStyle = '#f2efe8'
        for (let i = 0; i < any.length; i++) {
          const x = i % C, y = Math.floor(i / C), when = 0.3 + hash(x, y, 5) * 0.7
          if (k >= when) g.drawImage(full, x * px, y * px, px, px, x * px, y * px, px, px)
          else if (k > when - 0.5 && Math.random() < (any[i] ? 0.5 : 0.12)) g.fillRect(x * px, y * px, px - 1, px - 1)
        }
        if (k >= 1) { live(); return false }
      })
    }, () => {})
    return () => { gone = true; off(); if (shown.get(slug)?.canvas === c) shown.delete(slug) }
  }, [slug, start])
  const look = partner(slug)!
  return <canvas ref={ref} className="qrlogo" style={{ aspectRatio: (look.cols + 2 * PAD) / (rowsOf(look) + 2 * PAD) }} aria-hidden="true" />
}

// ------------------------------------------------------------- flying through a module

/** One camera position: k 0 is the page as it is, k 1 is inside one module of the logo, which fills the screen. */
function camera(g: CanvasRenderingContext2D, from: DOMRect, t: Tile, art: HTMLCanvasElement, k: number) {
  const W = g.canvas.width, H = g.canvas.height, cell = from.width / (t.C + 2 * PAD)
  const zoom = Math.exp(k * Math.log((1.3 * Math.max(W, H)) / cell)), ease = 1 - (1 - k) ** 3
  const ax = (PAD + t.eye[0] + 0.5) * cell, ay = (PAD + t.eye[1] + 0.5) * cell, ex = from.x + ax, ey = from.y + ay
  const x = ex + (W / 2 - ex) * ease - ax * zoom, y = ey + (H / 2 - ey) * ease - ay * zoom
  const w = from.width * zoom, h = from.height * zoom
  g.clearRect(0, 0, W, H)
  // Only the part on screen: browsers dislike pictures drawn forty thousand pixels wide.
  const l = Math.max(0, x), u = Math.max(0, y), r = Math.min(W, x + w), b = Math.min(H, y + h)
  if (r <= l || b <= u) return
  g.imageSmoothingEnabled = zoom < 4
  const s = art.width / w
  g.drawImage(art, (l - x) * s, (u - y) * s, (r - l) * s, (b - u) * s, l, u, r - l, b - u)
}

/** The flight gets a larger drawing than the page, or its joints would turn into thick bars up close. */
const large = (slug: string) => build(slug, partner(slug)!.cols * 16)

function fly(slug: string, tile: Tile, ms: number, way: (t: number) => number) {
  const { canvas } = shown.get(slug)!, from = canvas.getBoundingClientRect(), px = tile.px
  const c = overlay()
  c.width = innerWidth; c.height = innerHeight; c.style.imageRendering = 'auto'
  const [art, a] = blank(tile.w + 2 * PAD * px, tile.h + 2 * PAD * px)
  a.drawImage(tile.full, PAD * px, PAD * px)
  a.fillStyle = tile.tint                                  // no joints in the module we enter
  a.fillRect((PAD + tile.eye[0]) * px, (PAD + tile.eye[1]) * px, px, px)
  const g = c.getContext('2d')!
  camera(g, from, tile, art, way(0))
  return {
    remove: () => c.remove(),
    run: () => new Promise<void>(done => {
      const t0 = performance.now(), late = setTimeout(() => { stop(); done() }, ms + 600)
      const stop = beat(60, now => {
        const t = Math.min(1, Math.max(0, (now - t0) / ms))
        camera(g, from, tile, art, way(t))
        if (t === 1) { clearTimeout(late); done(); return false }
      })
    }),
  }
}

let busy = false
/** Into a partner's logo until one module fills the screen, then the room appears behind it. */
export async function dive(slug: string, path = `/${slug}`) {
  if (busy) return
  const it = shown.get(slug)
  if (still() || document.hidden || !it) { await wipe(() => go(path)); return }
  busy = true
  try {
    const tile = await large(slug), f = fly(slug, tile, 700, t => t ** 1.6)
    it.canvas.style.visibility = 'hidden'
    await f.run()
    const s = sheet(tile.tint, true)
    f.remove()
    go(path)
    await new Promise(r => setTimeout(r, 60))
    await s.uncover(280)
  } finally { busy = false }
}

/** The same flight backwards, for coming home from a room. Call before the first paint. */
export function surface(slug: string): () => void {
  if (still() || document.hidden) return () => {}
  const s = sheet(`rgb(${rgb('--ink')})`, true)
  let gone = false, tile: Tile | undefined
  void large(slug).then(t => { tile = t })
  const t0 = performance.now()
  const wait = setInterval(() => {
    const it = shown.get(slug)
    if (it?.ready && tile) {
      clearInterval(wait)
      const f = fly(slug, tile, 520, t => (1 - t) ** 2)
      it.canvas.style.visibility = 'hidden'
      void s.uncover(1)
      void f.run().then(() => { it.canvas.style.visibility = ''; f.remove() })
    } else if (gone || performance.now() - t0 > 900) { clearInterval(wait); void s.uncover(200) }
  }, 16)
  return () => { gone = true }
}
