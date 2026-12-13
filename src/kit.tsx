import { Fragment, useEffect, useLayoutEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import './motion.ts'
import { spinFrame } from './spin.ts'

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Black while answers are sealed, paper once the truth is out. The background grid follows. */
export const setScene = (s: 'sealed' | 'spoiled') => {
  document.documentElement.dataset.scene = s
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', s === 'sealed' ? '#0a0a0b' : '#efede6')      // the bar above an installed app
}

/** Runs f about `fps` times a second while the page is visible. Returns the stop function. */
export function beat(fps: number, f: (now: number) => void | boolean): () => void {
  let raf = 0, last = -1e9
  const step = (now: number) => {
    raf = requestAnimationFrame(step)
    if (now - last < 1000 / fps - 4) return
    last = now
    if (f(now) === false) cancelAnimationFrame(raf)
  }
  raf = requestAnimationFrame(step)
  return () => cancelAnimationFrame(raf)
}

// ------------------------------------------------------------- text

const ABC = 'ABCDEFGHJKLMNPRSTUVXZ0123456789#/%'
const junk = (n: number) => Array.from({ length: n }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('')
const words = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.w')]
const put = (w: HTMLElement, live: string, bar: number, from: 'left' | 'right') => {
  w.classList.add('run')
  w.lastElementChild!.textContent = live
  w.style.setProperty('--bar-w', String(bar))
  w.style.setProperty('--bar-o', from)
}
const clear = (w: HTMLElement) => w.classList.remove('run', 'bug')

/** A bar wipes over each word, then letters settle left to right while the bar backs away. */
function reveal(el: HTMLElement, delay: number, ms = 0, then?: () => void): () => void {
  const ws = words(el)
  const all = ws.reduce((a, w) => a + w.dataset.w!.length, 0)
  const each = (ms || Math.min(480, Math.max(240, all * 10))) / all
  ws.forEach(w => put(w, '', 0, 'left'))
  const t0 = performance.now() + delay
  const end = () => { stop(); clearTimeout(late); ws.forEach(clear); then?.() }
  const stop = beat(20, now => {
    const t = now - t0
    if (t < 0) return
    if (t < 120) { ws.forEach(w => put(w, '', Math.ceil(t / 20) / 6, 'left')); return }
    const edge = (t - 120) / each
    let i = 0
    for (const w of ws) {
      const word = w.dataset.w!, done = Math.max(0, Math.min(word.length, Math.floor(edge - i)))
      const wild = Math.min(ms ? 99 : 3, word.length - done)      // long reveals show the whole word encrypted
      put(w, word.slice(0, done) + junk(wild), 1 - (done + wild) / word.length, 'right')
      i += word.length
    }
    if (edge >= all) { end(); return false }
  })
  const late = setTimeout(end, delay + ms + 2500)      // a hidden page gets no frames, and text must never stay covered
  return () => { stop(); clearTimeout(late); ws.forEach(clear) }
}

/** A few letters go wrong for a moment; now and then a whole word is covered again. */
function glitch(el: HTMLElement): () => void {
  let t: ReturnType<typeof setTimeout>, stop = () => {}
  const again = () => { t = setTimeout(hit, 900 + Math.random() * 1500) }
  const hit = () => {
    const ws = words(el), w = ws[Math.floor(Math.random() * ws.length)]
    if (!w || document.hidden) return again()
    const word = w.dataset.w!, kind = Math.random()
    let n = 0
    el.classList.add('hit')
    stop = beat(20, () => {
      if (n++ > 4) { clear(w); el.classList.remove('hit'); again(); return false }
      if (kind < 0.3) put(w, '', 1, 'left')
      else {
        const a = [...word]
        for (let k = 0; k < Math.min(3, word.length); k++) a[Math.floor(Math.random() * a.length)] = junk(1)
        put(w, a.join(''), 0, 'left')
        w.classList.toggle('bug', kind > 0.65 && n % 2 === 0)
      }
    })
  }
  again()
  return () => { clearTimeout(t); stop(); el.classList.remove('hit'); words(el).forEach(clear) }
}

/**
 * Text that decrypts. in: once, on arrival. idle: the same, then it keeps glitching. hover: only
 * when a mouse enters it or the button around it. glitch: idle without the arrival. Screen readers always get the plain words.
 */
export function Decrypt({ text, as: As = 'span', mode = 'in', delay = 0, ms, className }: { text: string; ms?: number; as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'b'; mode?: 'in' | 'idle' | 'glitch' | 'hover'; delay?: number; className?: string }) {
  const box = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    if (still()) return
    if (mode === 'hover') {
      const zone = el.closest<HTMLElement>('button, a') ?? el
      let stop = () => {}
      const enter = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        stop()
        let n = 0
        stop = beat(20, () => {
          if (n++ > 5) { words(el).forEach(clear); return false }
          for (const w of words(el)) { const s = w.dataset.w!, k = Math.floor((s.length * n) / 6); put(w, s.slice(0, k) + junk(s.length - k), 0, 'left') }
        })
      }
      zone.addEventListener('pointerenter', enter)
      return () => { zone.removeEventListener('pointerenter', enter); stop(); words(el).forEach(clear) }
    }
    if (mode === 'glitch') return glitch(el)
    let off = () => {}
    const stop = reveal(el, delay, ms, mode === 'idle' ? () => { off = glitch(el) } : undefined)
    return () => { stop(); off() }
  }, [text, mode, delay, ms])
  return (
    <As ref={box as never} className={className} data-text={mode === 'idle' || mode === 'glitch' ? text : undefined}>
      {text.split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className="w" data-w={w}><span>{w}</span><i aria-hidden="true" /></span></Fragment>)}
    </As>
  )
}

/** A number that counts up from zero once, then rolls to each new value. */
export function Count({ value, format = String, width }: { value: number; format?: (n: number) => string; width?: number }) {
  const el = useRef<HTMLSpanElement>(null), at = useRef<number | null>(null)
  useLayoutEffect(() => {
    const first = at.current === null, a = at.current ?? 0
    // Writes into React's own text node, so the next render still finds it.
    const show = (v: number) => { at.current = v; (el.current!.firstChild as Text).data = format(Math.round(v)) }
    if (still() || document.hidden || a === value) { show(value); return }
    show(a)
    const t0 = performance.now(), ms = first ? 700 : 400
    return beat(60, now => {
      const k = Math.max(0, Math.min(1, (now - t0) / ms))
      show(k === 1 ? value : a + (value - a) * (1 - (1 - k) ** 3))
      return k < 1
    })
  }, [value])
  return <span ref={el} className="count" style={width ? { minWidth: `${width}ch` } : undefined}>{format(Math.round(value))}</span>
}

// ------------------------------------------------------------- windows and buttons

const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(all => {
  for (const e of all) if (e.isIntersecting) { e.target.classList.add('on'); seen!.unobserve(e.target) }
}, { threshold: 0.05 })

/** A flat surface with a heading. Unrolls the first time it is on screen. */
export function Win({ title, tone = 'glass', tag, delay = 0, className = '', onClose, closeLabel, children }: { title: ReactNode; tone?: 'glass' | 'paper'; tag?: ReactNode; delay?: number; className?: string; onClose?: () => void; closeLabel?: string; children?: ReactNode }) {
  const box = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    if (!seen || el.getBoundingClientRect().top < innerHeight) { el.classList.add('on'); return }
    seen.observe(el)
    return () => seen.unobserve(el)
  }, [])
  return (
    <section ref={box} className={`win win-${tone} ${className}`} data-scene={tone === 'paper' ? 'spoiled' : undefined} style={{ '--at': `${delay}ms` } as CSSProperties}>
      <header className="win-bar">
        <h2 className="win-title">{title}</h2>
        {tag && <span className="win-tag">{tag}</span>}
        {onClose && <button type="button" className="win-x" aria-label={closeLabel} onClick={onClose}>×</button>}
      </header>
      <div className="win-body">{children}</div>
    </section>
  )
}

export function Slab({ kind = 'ink', busy, arrow = true, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'go' | 'ink' | 'ghost'; busy?: boolean; arrow?: boolean }) {
  return (
    <button type="button" {...rest} aria-busy={busy || undefined} className={`slab slab-${kind} ${className}`}>
      <span>{typeof children === 'string' ? <Decrypt text={children} mode="hover" /> : children}</span>
      {(arrow || busy) && <i aria-hidden="true">→</i>}
    </button>
  )
}

// ------------------------------------------------------------- pixels

export const rgb = (name: string): [number, number, number] => {
  const c = document.createElement('canvas').getContext('2d')!
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#000'
  const n = parseInt(c.fillStyle.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export const overlay = () => document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'overlay' }))
const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** A sheet of big pixels over the page. cover() fills it in random order, uncover() clears it and removes it. */
export function sheet(color: string, full = false) {
  const c = overlay()
  const cols = innerWidth < 700 ? 24 : 40
  c.width = cols; c.height = Math.ceil((cols * innerHeight) / innerWidth)
  const g = c.getContext('2d')!
  g.fillStyle = color
  if (full) g.fillRect(0, 0, c.width, c.height)
  const order = shuffled(c.width * c.height)
  const run = (ms: number, draw: (x: number, y: number) => void) => new Promise<void>(done => {
    let n = 0
    const upto = (k: number) => { for (; n < Math.ceil(order.length * k); n++) draw(order[n] % c.width, Math.floor(order[n] / c.width)) }
    const t0 = performance.now()
    const finish = () => { clearTimeout(late); upto(1); done() }
    const stop = beat(30, now => { const k = Math.max(0, (now - t0) / ms); if (k >= 1) { finish(); return false } upto(k) })
    const late = setTimeout(() => { stop(); finish() }, ms + 400)
  })
  return {
    cover: (ms = 280) => run(ms, (x, y) => g.fillRect(x, y, 1, 1)),
    uncover: (ms = 280) => run(ms, (x, y) => g.clearRect(x, y, 1, 1)).then(() => c.remove()),
  }
}

/** Pixel dissolve between two screens. mid() swaps them while the page is covered. */
export async function wipe(mid: () => void, color = getComputedStyle(document.documentElement).getPropertyValue('--fg')): Promise<void> {
  if (still() || document.hidden) { mid(); return }
  const s = sheet(color)
  await s.cover()
  mid()
  await new Promise(r => setTimeout(r, 60))
  await s.uncover()
}

let frames: string[] | undefined
/** The pattern between two tones, eight steps from full to empty, in cells of 12 px. */
const pattern = () => frames ??= Array.from({ length: 9 }, (_, k) => {
  const c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), g = c.getContext('2d')!
  for (let i = 0; i < 64; i++) {
    let v = 0
    for (let b = 0, x = i & 7, y = i >> 3; b < 3; b++) v = v * 4 + [0, 2, 3, 1][((x >> b) & 1) + 2 * ((y >> b) & 1)]
    if (v >= k * 8) g.fillRect((i & 7) * 12, (i >> 3) * 12, 12, 12)
  }
  return `url(${c.toDataURL()})`
})
/** The old screen falls apart in the pixel pattern over the new one. What has a view-transition-name in both travels from its old place to the new one. */
export function dissolve(apply: () => void): void {
  if (still() || document.hidden || !document.startViewTransition) { apply(); return }
  document.startViewTransition(() => flushSync(apply)).ready.then(() => {
    document.documentElement.animate({ maskImage: pattern() }, { duration: 240, fill: 'both', pseudoElement: '::view-transition-old(root)' })
  }, () => {})                                                    // another change came first: it shows the newest state
}

/** Runs when the page has a new size. When an iPhone Duo unfolds, innerWidth is right only in the last visualViewport event. */
export function onSize(fn: () => void): () => void {
  const at = [window, window.visualViewport].filter(x => !!x)
  at.forEach(x => x.addEventListener('resize', fn))
  return () => at.forEach(x => x.removeEventListener('resize', fn))
}

const pictures = new Map<string, Promise<HTMLImageElement>>()
export const picture = (src: string) => {
  let p = pictures.get(src)
  if (!p) pictures.set(src, p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src }))
  return p
}

interface Mask { w: number; h: number; on: Uint8Array }
let name: Promise<Mask> | undefined
/** Our name as a small grid of on and off cells. */
const mask = () => name ??= (async () => {
  const big = document.createElement('canvas'), g = big.getContext('2d', { willReadFrequently: true })!
  await document.fonts.load('200px "Jersey 25"', 'SPOILER')
  g.font = '200px "Jersey 25"'
  const box = g.measureText('SPOILER')
  big.width = Math.ceil(box.width); big.height = Math.ceil(box.actualBoundingBoxAscent + box.actualBoundingBoxDescent)
  g.font = '200px "Jersey 25"'
  g.fillStyle = '#fff'
  g.fillText('SPOILER', 0, box.actualBoundingBoxAscent)
  const w = 72, cell = big.width / w, h = Math.ceil(big.height / cell)
  const d = g.getImageData(0, 0, big.width, big.height).data
  const on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0, n = 0
    for (let py = Math.floor(y * cell); py < Math.min(big.height, (y + 1) * cell); py++) for (let px = Math.floor(x * cell); px < Math.min(big.width, (x + 1) * cell); px++) { sum += d[(py * big.width + px) * 4 + 3] / 255; n++ }
    on[y * w + x] = n && sum / n > 0.43 ? 1 : 0
  }
  return { w, h, on }
})()

const DEEP = 9
/** Our name as a block of pixels, turning once in eight seconds. */
export function Spin({ width }: { width: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let off = () => {}, gone = false
    void mask().then(m => {
      const c = ref.current
      if (!c || gone) return
      const ow = m.w + DEEP + 2, out = new Uint8Array(ow * m.h), g = c.getContext('2d')!
      c.width = ow; c.height = m.h
      const img = g.createImageData(ow, m.h)
      const draw = (angle: number) => {
        spinFrame(m.on, m.w, m.h, angle, DEEP, out, ow)
        const s = getComputedStyle(c)
        const read = (v: string) => { const n = parseInt(s.getPropertyValue(v).trim().slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
        const ink = [[0, 0, 0], read('--fg'), read('--a')]
        for (let i = 0; i < out.length; i++) { const k = ink[out[i]]; img.data[i * 4] = k[0]; img.data[i * 4 + 1] = k[1]; img.data[i * 4 + 2] = k[2]; img.data[i * 4 + 3] = out[i] ? 255 : 0 }
        g.putImageData(img, 0, 0)
      }
      draw(0.35)
      if (still()) return
      let stop: (() => void) | null = null
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) stop ??= beat(12, now => draw((2 * Math.PI * now) / 8000))
        else { stop?.(); stop = null }
      })
      io.observe(c)
      off = () => { io.disconnect(); stop?.() }
    }, () => {})
    return () => { gone = true; off() }
  }, [])
  return <canvas ref={ref} className="spin" style={{ width }} aria-hidden="true" />
}
