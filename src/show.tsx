// The code page as a show: a field of big pixels around the code. Every new code brings another scene in the
// colours of the live forecast, and whoever comes in docks at the code as a block. The code itself is never touched:
// four modules of paper around it, then two of plain ground, and only then the first cell that moves.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Market, Snapshot } from '../shared/game.ts'
import { person } from './crowd.tsx'
import { useI18n } from './i18n.ts'
import { beat, Decrypt, onSize, still } from './kit.tsx'
import type { Shown } from './net.ts'
import { Num } from './parts.tsx'
import { hash } from './qrlogo.ts'
import { isReal } from './scenes.tsx'
import { COLOR } from './sky.tsx'
import { pic } from './stage.ts'
import './show.css'

/** The field in cells, and the square in it that stays empty for the code. who: the option that owns a number from 0 to 1, each as much as the crowd gives it. */
interface Stage { W: number; H: number; x0: number; y0: number; x1: number; y1: number; seed: number; who: (v: number) => number }
/** Lights one cell. tone 0 to 2: a fifth, a third or two fifths of the colour, never more this close to a code. */
type Dot = (x: number, y: number, o: number, tone: number) => void
const ALPHA = [0.18, 0.3, 0.42].map(a => Math.round(a * 255))
const RGB = Object.values(COLOR).map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))
const mod = (a: number, n: number) => ((a % n) + n) % n
/** The place v cells along a square path, clockwise from its upper left corner. */
const along = (v: number, x: number, y: number, w: number, h: number) =>
  v < w ? [x + v, y] : v < w + h ? [x + w, y + v - w] : v < 2 * w + h ? [x + 2 * w + h - v, y + h] : [x, y + 2 * (w + h) - v]

const SCENES: Record<string, (s: Stage, t: number, dot: Dot) => void> = {
  /** Cells fall toward the code from all four sides. */
  rain({ W, H, x0, y0, x1, y1, seed, who }, t, dot) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = Math.max(x0 - x, x - x1 + 1, 0), dy = Math.max(y0 - y, y - y1 + 1, 0)
      const lane = dx >= dy ? y * 2 + +(x < x0) : 999 + x * 2 + +(y < y0), h = hash(lane, 1, seed)
      if (h > 0.62) continue
      const gap = 16 + Math.floor(hash(lane, 2, seed) * 26), d = mod(Math.floor(Math.max(dx, dy) + t * (9 + hash(lane, 3, seed) * 20) + h * 99), gap)
      if (d < 9) dot(x, y, who(hash(lane, 4, seed)), d < 2 ? 2 : d < 5 ? 1 : 0)
    }
  },
  /** Rings of blocks circle it, one step every 250 ms, through three fields of colour: the forecast as a chart, read clockwise from the upper left. */
  orbit({ W, H, x0, y0, x1, y1, seed, who }, t, dot) {
    const k = t / 0.25, step = Math.floor(k) + Math.min(1, (k % 1) * 3)
    for (let r = 0, d = 4; d < Math.max(x0, y0) + 4; r++, d += 5) {
      const w = x1 - x0 + 2 * d - 3, h = y1 - y0 + 2 * d - 3, n = Math.floor((w + h) / 2)
      for (let i = 0; i < n; i++) {
        if (hash(i, r, seed) > 0.72) continue
        const v = mod(i + (r % 2 ? -step : step), n), [x, y] = along(v * ((2 * (w + h)) / n), x0 - d, y0 - d, w, h)
        if (x < -3 || y < -3 || x > W || y > H) continue
        const o = who((v + 0.5) / n), tone = hash(i, r + 50, seed) < 0.5 ? 2 : 1
        for (let c = 0; c < 9; c++) dot(Math.round(x) + (c % 3), Math.round(y) + Math.floor(c / 3), o, tone)
      }
    }
  },
  /** Columns rise from the lower edge. Each colour holds as much of the width as the crowd gives it. */
  tide({ W, H, seed, who }, t, dot) {
    const a = seed * 40
    for (let c = 0; c * 4 < W; c++) {
      const wave = 0.5 + 0.25 * Math.sin(c * 0.31 + t * 1.7 + a) + 0.17 * Math.sin(c * 0.83 - t * 2.6 + a) + 0.08 * Math.sin(c * 2.1 + t * 4.1)
      const top = Math.round((H / 3) * (0.1 + 0.8 * wave)), o = who((c * 4 + 2) / W)
      for (let r = 0; r < top; r++) for (let i = 0; i < 6; i++) dot(c * 4 + (i % 3), H - 1 - r * 3 - Math.floor(i / 3), o, r > top - 3 ? 2 : r > top / 2 ? 1 : 0)
    }
  },
  /** Squares grow outward from the three corners a camera looks for. */
  rings({ W, H, x0, y0, x1, y1, seed, who }, t, dot) {
    const in_ = Math.round((x1 - x0) * 0.16), eyes = [[x0 + in_, y0 + in_], [x1 - in_, y0 + in_], [x0 + in_, y1 - in_]], go = t * 11, far = Math.max(W, H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let e = 0; e < 3; e++) {
      const d = Math.max(Math.abs(x - eyes[e][0]), Math.abs(y - eyes[e][1])) - Math.floor(go + e * 6), n = Math.floor(d / 18)
      if (mod(d, 18) < 2 + (n & 1)) { dot(x, y, who(hash(n, e, seed)), d + go < far * 0.35 ? 2 : d + go < far * 0.5 ? 1 : 0); break }
    }
  },
  /** People look up at it, under the light of the forecast. They are drawn by `people`, on top of this. */
  crowd({ W, H, who }, t, dot) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ray = 0.62 + 0.22 * Math.sin(x * 0.17 + t * 0.6) + 0.16 * Math.sin(x * 0.41 - t * 0.9)
      const v = (y / H) ** 1.2 * 3.6 * ray + (hash(x & 3, y & 3, 7) - 0.5) * 1.3
      if (v > 0.9) dot(x, y, who((x + 0.5) / W), v > 2.2 ? 2 : v > 1.5 ? 1 : 0)
    }
  },
}
const NAMES = Object.keys(SCENES)
function people(g: CanvasRenderingContext2D, { W, H, seed, who }: Stage, t: number) {
  for (let row = 0; row < 4; row++) {
    const s = Math.round(H * (0.045 + row * 0.016)), base = H * (0.7 + row * 0.07)
    for (let i = 0, x = -s * hash(row, 9, seed); x < W + s; i++, x += s * (2.3 + hash(i, row, seed) * 0.9)) {
      const h = hash(i, row + 20, seed), beat = (t * 0.35 + h * 7) % 5, lift = row < 3 ? Math.max(0, Math.min(1, beat * 6, (1.6 - beat) * 6)) : 0, side = h < 0.5 ? -1 : 1
      const y = Math.round(base + (h - 0.5) * s * 0.5 - Math.abs(Math.sin(t * 2.3 + h * 7)) * s * 0.12), dark = 34 - row * 9
      const held = person(g, { x, s, side, lift, look: Math.floor(h * 8) }, y, `rgb(${dark} ${dark} ${dark + 4})`, `rgb(${RGB[who(x / W)].map(v => Math.round(dark + 26 + v * 0.22)).join(' ')})`, H)
      if (held || (lift && !pic('people'))) { g.fillStyle = `rgb(${RGB[who(hash(i, row + 40, seed))].map(c => Math.round(c * 0.42)).join(' ')})`; g.fillRect(...(held ?? [Math.round(x + side * s * 0.95 - s * 0.25), Math.round(y + s * 0.4 - lift * s * 1.6), Math.max(2, Math.round(s * 0.5)), Math.max(3, Math.round(s * 0.8))] as const)) }
    }
  }
}

interface Block { slot: number; at: number; edge: number; fall: number }
const DOCK = 400, WIPE = 300, STEP = 10, FINE = 4            // the people are photographs, so they get four pixels a cell

/**
 * One canvas behind everything in its parent. It finds the code there by itself, and the words, which keep plain ground too.
 * code: a new one brings the next scene. joins: how many have come in so far.
 */
export function Field({ code, p, joins }: { code: string; p: number[]; joins: number }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef({ code, p, joins }), on = useRef<{ code(): void; join(n: number): void } | null>(null)
  now.current = { code, p, joins }
  useEffect(() => {
    const c = ref.current!, box = c.parentElement!, g = c.getContext('2d')!, off = document.createElement('canvas'), o = off.getContext('2d')!
    const calm = still()
    let img: ImageData, holes: number[][] = [], s: Stage, share = now.current.p
    let turn = { name: '', seed: 0, at: -1e9 }, before = turn, blocks: Block[] = [], stop = () => {}

    const measure = () => {
      const svg = box.querySelector<SVGSVGElement>('.qr-face svg'), face = box.querySelector('.qr-face')
      if (svg) box.style.setProperty('--n', String(svg.viewBox.baseVal.width))      // modules, with the three of paper each side that it brings along
      const cell = innerWidth < 1100 ? 8 : 12, all = c.getBoundingClientRect(), W = Math.round(c.offsetWidth / cell), H = Math.round(c.offsetHeight / cell), k = W / all.width, q = H / all.height
      if (off.width !== W || off.height !== H || !img) { off.width = W; off.height = H; c.width = W * FINE; c.height = H * FINE; g.setTransform(FINE, 0, 0, FINE, 0, 0); g.imageSmoothingEnabled = false; img = o.createImageData(W, H) }
      const cut = (el: Element | Range, more: number) => { const r = el.getBoundingClientRect(); return [Math.floor((r.left - more - all.left) * k), Math.floor((r.top - more - all.top) * q), Math.ceil((r.right + more - all.left) * k), Math.ceil((r.bottom + more - all.top) * q)] }
      const f = face!.getBoundingClientRect(), module = f.width / ((svg?.viewBox.baseVal.width ?? 35) + 2), [x0, y0, x1, y1] = cut(face!, module * 2)
      holes = [[x0, y0, x1, y1], ...[...box.querySelectorAll('.w, .qr-time, .url, .cs-count')].map(el => { const r = document.createRange(); r.selectNodeContents(el); return cut(r, 2) })]
      s = { W, H, x0, y0, x1, y1, seed: 0, who: v => (v < share[0] ? 0 : v < share[0] + share[1] ? 1 : 2) }
    }
    const scene = (x: typeof turn, t: number) => {
      if (!x.name) return
      const at = { ...s, seed: x.seed }
      img.data.fill(0)
      SCENES[x.name](at, t, (x, y, o, tone) => {
        if (x < 0 || y < 0 || x >= s.W || y >= s.H) return
        const i = (y * s.W + x) * 4
        img.data[i] = RGB[o][0]; img.data[i + 1] = RGB[o][1]; img.data[i + 2] = RGB[o][2]; img.data[i + 3] = ALPHA[tone]
      })
      o.putImageData(img, 0, 0)
      g.clearRect(0, 0, s.W, s.H); g.drawImage(off, 0, 0)
      if (x.name === 'crowd') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); people(g, { ...at, W: s.W * FINE, H: s.H * FINE }, t); g.restore() }
    }
    const draw = (ms: number) => {
      share = share.map((v, i) => v + (now.current.p[i] - v) * (calm ? 1 : 0.06))
      const t = calm ? 0 : ms / 1000, k = (ms - turn.at) / WIPE
      if (k < 1) {                                        // the next scene steps in over the old one, block by block, like the code itself
        scene(before, calm ? 0 : t)
        if (!before.name) g.clearRect(0, 0, s.W, s.H)
        const rows = Math.ceil(s.H / STEP), cols = Math.ceil(s.W / STEP), front = Math.floor(k * (rows + cols))
        g.save(); g.beginPath()
        for (let r = 0; r < rows; r++) g.rect(0, r * STEP, Math.max(0, Math.min(cols, front - r)) * STEP, STEP)
        g.clip(); scene(turn, t); g.restore()
      } else scene(turn, t)
      for (const [x0, y0, x1, y1] of holes) g.clearRect(x0, y0, x1 - x0, y1 - y0)
      const w = s.x1 - s.x0 + 2, h = s.y1 - s.y0 + 2, n = Math.floor((2 * (w + h)) / 3)
      blocks = blocks.filter(b => {
        if (b.slot >= n) return false                      // the code is surrounded: the counter still counts
        const [x, y] = along(b.slot * 3, s.x0 - 2, s.y0 - 2, w, h), e = Math.min(1, Math.max(0, (ms - b.at) / DOCK)), down = Math.max(0, ms - b.fall) / 1000
        const left = x < s.W / 2, from = left ? -2 : s.W, fy = b.edge * s.H
        if (ms < b.at) return true
        for (let q = e < 1 ? 3 : 0; q >= 0; q--) {          // three paler copies trail a flying block
          const z = 1 - (1 - Math.max(0, e - q * 0.05)) ** 4
          g.fillStyle = '#f2efe8'; g.globalAlpha = q ? 0.12 * (4 - q) : 1
          g.fillRect(Math.round(from + (x - from) * z), Math.round(fy + (y - fy) * z + down * down * s.H * 4), 2, 2)
        }
        g.globalAlpha = 1
        return y + down * down * s.H * 4 < s.H
      })
      g.clearRect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0)          // a block on its way never crosses the code
      return !calm || k < 1
    }
    const start = () => {
      const code = now.current.code, seed = [...code].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7)
      let name = NAMES[seed % 5]
      if (name === turn.name) name = NAMES[(seed % 5 + 1 + seed % 4) % 5]        // never the same one twice in a row
      const at = performance.now()
      before = turn; turn = { name, seed: seed / 97, at: still() ? -1e9 : at }
      for (const b of blocks) b.fall = Math.min(b.fall, at + (b.slot * 37) % 180)
      c.dataset.show = name
      measure(); stop(); stop = beat(60, draw)
    }
    on.current = {
      code: start,
      join(n) {
        if (calm) return
        const at = performance.now(), used = blocks.filter(b => b.fall === Infinity).length
        for (let i = 0; i < Math.min(n, 120); i++) blocks.push({ slot: used + i, at: at + i * 70, edge: hash(used + i, 5, turn.seed), fall: Infinity })
      },
    }
    const again = () => { measure(); if (calm) draw(1e9) }
    const unsize = onSize(again), words = new MutationObserver(again)                    // a name that comes or goes changes the plain ground
    box.querySelectorAll('[data-words]').forEach(el => words.observe(el, { childList: true, subtree: true }))
    void document.fonts.ready.then(() => ref.current && again())
    return () => { stop(); unsize(); words.disconnect(); on.current = null }
  }, [])
  useEffect(() => { if (code) on.current?.code() }, [code])
  const had = useRef(joins)
  useEffect(() => { const n = joins - had.current; had.current = joins; if (n > 0) on.current?.join(n) }, [joins])
  return <canvas ref={ref} className="field" aria-hidden="true" />
}

/** Who has come in since this was mounted: how many, and the newest name for a moment. */
function useJoins(snap: Snapshot) {
  const was = useRef({ round: snap.round, fans: snap.kpi.fans }), [all, setAll] = useState(0), [name, setName] = useState('')
  useEffect(() => {
    const { round, fans } = was.current, n = snap.round === round ? snap.kpi.fans - fans : 0
    was.current = { round: snap.round, fans: snap.kpi.fans }
    if (n > 0) { setAll(a => a + n); setName(snap.tree.at(-1)!.h) }
  }, [snap])
  useEffect(() => { if (name) { const id = setTimeout(() => setName(''), 1500); return () => clearTimeout(id) } }, [name, all])
  return { all, name }
}
/** "+3" since the code changed. Keyed by the code. */
function Plus({ all }: { all: number }) { const [from] = useState(all); return all > from ? <sup className="display">+{all - from}</sup> : null }

/** auto: the wall put it up by itself, so no key is needed to get rid of it. */
export function CodeShow({ qr, code, snap, m, address, auto, onClose }: { qr: ReactNode; code: Shown; snap: Snapshot; m: Market; address: ReactNode; auto: boolean; onClose: () => void }) {
  const { t } = useI18n(), { all, name } = useJoins(snap), live = code && code !== 'locked' ? code.code : '', real = isReal(snap), none = real && !snap.kpi.fans
  const [first, ...rest] = t(real ? 'y_scan' : 'scan').split(' ')
  return (
    <button type="button" className="codeshow" data-scene="sealed" aria-label={t('close')} onClick={onClose}>
      {!auto && <i className="bigqr" style={{ display: 'none' }} />}{/* the chat looks for this and then leaves the keys alone */}
      <span className="made" role="img" aria-label={t('p_ai')}>AI</span>
      <Field code={live} p={m.outcomes.map(o => o.p)} joins={all} />
      <span className={`cs-t display ${real ? 'is-real' : ''}`}><Decrypt text={first} /><Decrypt text={rest.join(' ')} />{address}</span>
      {qr}
      <span className="cs-n" data-words>
        {!none && <b className="display cs-count"><Num n={snap.kpi.fans} /><Plus key={live} all={all} /></b>}
        <Decrypt key={name} className="display" text={name ? t('l_isIn', { x: name }) : t(none ? 'y_empty' : 'k_fans')} />
      </span>
    </button>
  )
}
