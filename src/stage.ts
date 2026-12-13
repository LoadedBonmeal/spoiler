import { crop, focusOf, type Focus } from '../shared/focus.ts'
import type { Lang } from '../shared/game.ts'
import { FILMS, POSTERS, SONGS } from '../shared/material.ts'

/**
 * Teasers, ads, posters, acts and covers. The stills in /art are grey photographs of people and places that do
 * not exist (made with GPT Image, see README). Here they become pixels: ink, the option's colour and bone in eight
 * tones, with the same fixed pixel pattern between two tones as the light behind the page. The camera, the light
 * and the cuts are code, so four stills make a moving shot of about 20 kB.
 */
export const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
  let v = 0
  for (let b = 0, x = i & 7, y = i >> 3; b < 3; b++) v = v * 4 + [0, 2, 3, 1][((x >> b) & 1) + 2 * ((y >> b) & 1)]
  return (v + 0.5) / 64
})
const TOP = 7, HUE = 8                     // cells: 0 ink, 1-7 up to bone, 8 the plain colour
let W = 0, H = 0, cells = new Uint8Array(0)
const size = (w: number, h: number) => { W = w; H = h; if (cells.length < w * h) cells = new Uint8Array(w * h) }

const hash = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
const box = (x: number, y: number, w: number, h: number, c: number) => { for (let j = Math.max(0, Math.round(y)); j < Math.min(H, Math.round(y + h)); j++) for (let i = Math.max(0, Math.round(x)); i < Math.min(W, Math.round(x + w)); i++) cells[j * W + i] = c }

// ------------------------------------------------------------- stills

/** A picture ready to be drawn: ours as it is, a real one turned grey with its full range from black to white. */
interface Still { src: HTMLImageElement | HTMLCanvasElement; w: number; h: number; real?: true; cut?: number[]; more?: () => void }      // cut: what is left without bars, in parts of the film's frame. more: fetches the larger file, once
const pics = new Map<string, Still | null>(), waiting = new Set<() => void>()
/**
 * Real pictures come in colour and in any light. This makes them as our own stills are: grey, over the full range from
 * black to white, a face neither in the dark nor burnt out, and each part a little stronger against what is around it,
 * or eight tones turn to mud. Done once for a picture. tall: YouTube shows an upright video between two dark panels,
 * which go, and so do black bars around a film. focus: where its subject is, which then sets the light.
 */
function grey(img: HTMLImageElement, tube: boolean, tall: boolean, focus?: Focus, cut?: number[]): Still {
  const k = Math.min(1, 1280 / img.naturalWidth), wide = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), w = tall ? Math.floor((h * 9) / 16) - 2 : wide
  const sheet = (w: number, h: number) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; return { c, g } }
  const { c: src, g } = sheet(w, h)
  g.drawImage(img, (w - wide) / 2, 0, wide, h)
  const all = g.getImageData(0, 0, w, h).data, lum = (i: number) => all[i * 4] * 0.3 + all[i * 4 + 1] * 0.59 + all[i * 4 + 2] * 0.11
  const dark = (from: number, step: number, count: number) => { for (let i = 0; i < count; i++) if (lum(from + i * step) > 28) return false; return true }
  let [x, y, r, b] = [0, 0, w, h]
  const bar = tube && !tall && w / h < 1.5 ? h / 8 : 0      // the small file is 4:3, with the film's frame in the middle
  if (cut) [x, y, r, b] = [cut[0] * w, cut[1] * h, cut[2] * w, cut[3] * h].map(Math.round)
  else if (tube) {
    while (y < h * 0.3 && dark(y * w, 1, w)) y++
    while (b > h * 0.7 && dark((b - 1) * w, 1, w)) b--
    while (x < w / 4 && dark(x, w, h)) x++
    while (r > w * 0.75 && dark(r - 1, w, h)) r--
    x += x && 2; y += y && 2; r -= r < w ? 2 : 0; b -= b < h ? 2 : 0      // the last line of a bar is half picture, and would stay as a dark edge
  }
  const pw = r - x, ph = b - y, small = sheet(Math.ceil(pw / 24), Math.ceil(ph / 24)), soft = sheet(pw, ph)
  small.g.drawImage(src, x, y, pw, ph, 0, 0, small.c.width, small.c.height)
  soft.g.drawImage(small.c, 0, 0, pw, ph)
  const d = soft.g.getImageData(0, 0, pw, ph), px = d.data, n = new Uint32Array(256), [l, t, q, u] = focus?.box[0] ?? [0, 0, 100, 100], rim = focus ? 0.11 : 0
  const [from, to, top, foot] = [[l, q, pw], [t, u, ph]].flatMap(([a, z, size]) => [((a + (z - a) * rim) * size) / 100, ((z - (z - a) * rim) * size) / 100])      // the corners of the box are what is behind a head
  let count = 0
  for (let i = 0, j = 0; j < ph; j++) for (let q = 0; q < pw; q++, i += 4) {
    const v = lum((j + y) * w + q + x), near = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11
    px[i] = v + LOCAL * (v - near)
    if (q >= from && q < to && j >= top && j < foot) { n[px[i]]++; count++ }
  }
  const at = (part: number) => { let sum = 0; for (let v = 0; v < 256; v++) if ((sum += n[v]) >= part * count) return v; return 255 }, lo = at(0.02), span = Math.max(24, at(0.98) - lo)
  const bend = Math.min(1.4, Math.max(0.75, Math.log(0.46) / Math.log(Math.min(0.9, Math.max(0.1, (at(0.5) - lo) / span))))), tone = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.max(0, (v - lo) / span) ** bend)
  for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = tone[px[i]]
  src.width = pw; src.height = ph
  g.putImageData(d, 0, 0)
  return { src, w: pw, h: ph, real: true, cut: [x / w, Math.max(0, y - bar) / (h - 2 * bar), r / w, Math.min(1, (b - bar) / (h - 2 * bar))] }
}
const LOCAL = 0.7, SHORT = 1      // LOCAL: how much a part is set off from what is around it. SHORT: with fewer pixels than this to a cell, the larger file comes
/** How large a cell is in CSS pixels, in a picture of w x h of them: always whole pixels of the screen. Small pictures get finer cells, or a face in them is not recognised. */
export const dot = (w: number, h: number) => { const k = Math.min(3, devicePixelRatio || 1); return Math.max(1, Math.round(Math.min(1.5, Math.max(1, Math.min(w, h) / 100)) * k)) / k }
/** Calls back every time a still has arrived, for whoever draws only once. Gives back the way to stop. */
export const onArt = (f: () => void) => { waiting.add(f); return () => { waiting.delete(f) } }
/** The files of a page come in the order they are looked at: one further down than a fifth of a screen is not fetched before it is nearer. */
let far = false
const near = new WeakSet<Element>(), sight = new IntersectionObserver(list => {
  const come = list.filter(e => e.isIntersecting)
  for (const { target } of come) { near.add(target); sight.unobserve(target) }
  if (come.length) waiting.forEach(f => f())
}, { rootMargin: '20%' })
const aim = ({ canvas }: CanvasRenderingContext2D) => { far = canvas.isConnected && !near.has(canvas) && !canvas.closest('.dossier'); if (far) sight.observe(canvas) }
/**
 * A sheet of stills or a real picture, or null as long as it is on its way. 'real/…' is a file of ours. 'yt:<video>' is
 * the picture YouTube shows for a video, 'yt:<video>:1' to 3 one of its frames, ':tall' and ':tall1' to 3 the same for
 * an upright video. A number after that ('yt:…:2:40', 'yt:…::70') says where the face is, in % from the left, for a
 * picture that is not in shared/focus.ts.
 */
function still(wish: string): Still | null {
  const { name, focus } = focusOf(wish), p = pics.get(name)
  if (p !== undefined || far) return p ?? null
  pics.set(name, null)
  const [kind, video, shape = ''] = name.split(':'), tube = kind === 'yt', tall = shape.startsWith('tall'), real = tube || name.startsWith('real/'), no = shape.replace('tall', '') || 'default'
  const load = (src: string, use: (img: HTMLImageElement) => Still | null, fail?: () => void) => {
    const img = new Image()
    if (tube) img.crossOrigin = 'anonymous'
    img.onload = () => { const p = use(img); if (p) { pics.set(name, p); waiting.forEach(f => f()) } }
    img.onerror = fail ?? null
    img.src = src
  }
  // 480 x 360 is the size every video has, about 12 kB; grey() takes the bars off. 1280 x 720 comes only for a picture so large that this one would be stretched, and where a video has none, a tiny grey one.
  if (!tube) load(`/art/${name}.webp`, img => (real ? grey(img, false, false, focus) : { src: img, w: img.naturalWidth, h: img.naturalHeight }), () => setTimeout(() => pics.delete(name), 3000))      // then it is asked for again
  else load(`https://i.ytimg.com/vi/${video}/hq${no}.jpg`, img => { const p = grey(img, true, tall, focus); return { ...p, more: () => load(`https://i.ytimg.com/vi/${video}/maxres${no}.jpg`, big => (big.naturalWidth > 480 ? grey(big, true, tall, focus, p.cut) : null)) } }, () => setTimeout(() => pics.delete(name), 3000))
  return null
}
/** The sheet as an image, for whoever cuts something out of it. */
export const pic = (name: string) => still(name)?.src ?? null
/** Fetches what a piece needs, before anybody asks for it. */
export const fetchArt = (id: string) => { for (const n of FILMS[id] ? FILMS[id].shots.map(([, s]) => s).filter(s => SHOT[s]) : [id]) still(n) }

/** What the player adds to a picture. w, h: its size in units. grow: how much of it has replaced the one before. kick: how fresh a mark is, 1 to 0. veil: units at the top that stay dark for a title. */
export interface Extra { w?: number; h?: number; grow?: number; kick?: number; veil?: number }
let kick = 0, veil = 0
let eye: CanvasRenderingContext2D | null = null
/** The brightness of one still in W x H cells. cols, rows: how the sheet is cut. zoom, x, y: where the camera looks, in parts of the still. A wide cut keeps the heads, which are high in every frame. foot: the crop goes round the subject of a real picture, and above these rows; without it the whole still is meant, as for a poster. */
function look(name: string, cols: number, rows: number, n: number, zoom = 1, x = 0, y = 0, foot = -1): Uint8ClampedArray | null {
  const p = still(name)
  if (!p) return null
  eye ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  if (eye.canvas.width !== W || eye.canvas.height !== H) { eye.canvas.width = W; eye.canvas.height = H }
  const fw = p.w / cols, fh = p.h / rows, lift = Math.round(veil * 0.7), near = Math.max(1, zoom) * (1 + 0.05 * kick), { focus } = focusOf(name)
  const put = (x: number, y: number, fit: number) => { if (fit < SHORT) { p.more?.(); p.more = undefined } eye!.drawImage(p.src, x, y, W * fit, (H - lift) * fit, 0, lift, W, H - lift) }
  eye.imageSmoothingQuality = 'high'; eye.clearRect(0, 0, W, H)
  if (focus && foot >= 0) {
    const { x, y, fit } = crop(focus, p.w, p.h, W, H - lift, foot, near)
    put(x, y, fit)
  } else {
    const fit = Math.min(fw / W, fh / (H - lift)) / near, at = Number(name.split(':')[3]) / 100, edge = (v: number, room: number, mid = 0.5) => Math.min(room, Math.max(0, room * mid + v))
    put((n % cols) * fw + edge(x * fw + (at ? at * fw - fw / 2 : 0), fw - W * fit), Math.floor(n / cols) * fh + edge(y * fh, fh - (H - lift) * fit, rows === 2 && cols === 2 && W > 1.7 * (H - lift) ? 0.15 : name.includes(':tall') ? 0.25 : 0.5), fit)
  }
  const v = eye.getImageData(0, 0, W, H).data
  // Each cell is set off from its neighbours, more in a small picture: eyes and mouths stay.
  const edge = Math.min(W, H) < 160 ? 0.5 : 0.3
  if (p.real) for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const q = v[i], up = y ? v[i - W * 4 + 1] : q; v[i + 1] = q; v[i] = q + edge * (2 * q - (x ? v[i - 3] : q) - up) }
  return v
}
/** Turns brightness into cells. light: how much of it arrives at a cell. part: only this share of the cells, as a fixed pattern. row: how far a line is pushed aside. */
function expose(v: Uint8ClampedArray | null, light: (x: number, y: number) => number, part = 1, row?: (y: number) => number) {
  for (let y = 0, i = 0; y < H; y++) for (let x = 0, push = row ? Math.round(row(y)) : 0, dim = (1 + 0.7 * kick) * (y < veil * 0.7 ? 0 : y < veil * 1.2 ? 0.25 + 1.5 * (y / veil - 0.7) : 1); x < W; x++, i++) {
    const b = BAYER[(y & 7) * 8 + (x & 7)]
    if (part < 1 && BAYER[(y & 7) * 8 + ((x + 3) & 7)] > part) continue
    cells[i] = v ? Math.max(0, Math.min(TOP, Math.floor((v[(y * W + Math.min(W - 1, Math.max(0, x + push))) * 4] / 255) * light(x, y) * dim * TOP + b))) : 0
  }
}

// ------------------------------------------------------------- words

interface Mask { w: number; h: number; on: Uint8Array }
const masks = new Map<string, Mask>()
/** Words in Jersey as a grid of cells, as large as they fit, on as many lines as that takes. Null until the font is there. */
function letters(text: string, w: number, h: number): Mask | null {
  const key = `${text}|${w}|${h}`, known = masks.get(key)
  if (known) return known
  if (!document.fonts.check('20px "Jersey 25"', text)) { void document.fonts.load('20px "Jersey 25"', text); return null }
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!, words = text.split(' '), gap = Math.max(2, Math.round(h / 20))
  let best: { size: number; lines: string[]; box: TextMetrics[] } | null = null
  for (let cut = 0; cut < 1 << (words.length - 1); cut++) {
    const lines = words.reduce<string[]>((a, x, i) => { if (i && !((cut >> (i - 1)) & 1)) a[a.length - 1] += ` ${x}`; else a.push(x); return a }, [])
    for (let size = 120; size > (best?.size ?? 8); size--) {
      g.font = `${size}px "Jersey 25"`
      const box = lines.map(l => g.measureText(l))
      if (Math.max(...box.map(b => b.width)) <= w && box.reduce((a, b) => a + b.actualBoundingBoxAscent + b.actualBoundingBoxDescent, 0) + gap * (lines.length - 1) <= h) { best = { size, lines, box }; break }
    }
  }
  if (!best) return null
  g.font = `${best.size}px "Jersey 25"`; g.fillStyle = '#fff'
  let y = 0
  best.lines.forEach((l, i) => { const b = best.box[i]; y += b.actualBoundingBoxAscent; g.fillText(l, Math.round((w - b.width) / 2), Math.round(y)); y += b.actualBoundingBoxDescent + gap })
  const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h)
  for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] > 120 ? 1 : 0
  const mask = { w, h: Math.round(y - gap), on }
  masks.set(key, mask)
  return mask
}
/** Sets words in the middle of a frame. k: how much has arrived, in blocks. */
function say(text: string, x: number, y: number, w: number, h: number, c: number, k = 1) {
  const m = letters(text, w, h), b = Math.max(1, Math.round(W / 24))
  if (!m) return
  const top = y + ((h - m.h) >> 1)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m.on[j * w + i] && (k >= 1 || hash(Math.floor(i / b) * 31 + Math.floor(j / b) * 7) < k)) cells[(top + j) * W + x + i] = c
}

// ------------------------------------------------------------- shots

/** s: seconds inside the shot, len: its length, beat: beats of the music so far. */
interface At { s: number; len: number; beat: number; words: string }
/** How fresh the last beat is: 1 on it, 0 before the next. */
const hit = (beat: number) => (1 - (beat % 1)) ** 2
const even = (g: number) => () => g
/** One still after the other, each growing out of the last in a pixel pattern. at: when each begins, in parts of the shot. */
function pass(name: string, k: number, at: number[], zoom: number, light: (x: number, y: number) => number, row?: (y: number) => number, slow = 0.08) {
  const n = at.findLastIndex(a => k >= a), part = n ? (k - at[n]) / slow : 1
  if (part < 1) expose(look(name, 2, 2, n - 1, zoom), light, 1, row)
  expose(look(name, 2, 2, n, zoom), light, part, row)
}
const SHOT: Record<string, (p: At) => void> = {
  // Somebody runs through a wet street at night. The lamps they pass light them up, one after the other.
  run({ s, len }) {
    const lamp = 1.35 - ((s / 0.62) % 1) * 1.7
    expose(look('run', 2, 2, Math.floor(s * 9) % 4, 1.02 + 0.1 * (s / len), 0.012 * Math.sin(s * 7), 0.01 * Math.sin(s * 11) - 0.03), x => 0.72 + 0.85 * Math.exp(-(((x / W - lamp) / 0.2) ** 2)))
  },
  // The door at the end of a hall opens, and somebody comes out.
  door({ s, len }) { const k = s / len; pass('door', k, [0, 0.16, 0.4, 0.72], 1 + 0.08 * k, even(1 + 0.25 * k), undefined, 0.07) },
  // She reads, looks up, blinks, and understands.
  face({ s, len }) { const k = s / len; pass('face', k, [0, 0.34, 0.66, 0.74], 1 + 0.12 * k, even(0.95 + 0.06 * Math.sin(s * 5)), undefined, 0.05) },
  // He holds it back for a moment, then every beat shakes him.
  laugh({ s, beat }) { expose(look('laugh', 2, 2, s < 0.45 ? 0 : 1 + Math.floor(beat * 2) % 3, 1.03 + 0.07 * hit(beat), 0, 0.02 * hit(beat)), even(0.95 + 0.25 * hit(beat))) },
  // The front rows from behind jump to the beat, and the stage answers with light.
  crowd({ s, len, beat }) { expose(look('crowd', 2, 2, Math.floor(beat * 4) % 4, 1.02 + 0.1 * (s / len) + 0.03 * hit(beat)), (_, y) => 0.75 + (0.65 * hit(beat)) * (1 - y / H)) },
  // The drop: a flash, every hand is up, paper falls from the roof.
  hands({ s, beat }) {
    const u = W / 96
    expose(look('hands', 2, 2, s < 0.25 ? 0 : 1 + Math.floor(beat * 2) % 3, 1.03 + 0.09 * hit(beat)), even(0.8 + 0.4 * hit(beat) + Math.max(0, 1.2 - s * 3)))
    for (let i = 0; i < 46; i++) { const y = (hash(i) * 60 + s * (12 + 16 * hash(i + 50))) % 60, w = Math.abs(Math.sin(s * 5 + i)) > 0.5 ? 2 : 1; box((hash(i + 9) * 98 + Math.sin(s * 2.4 + i) * 3) * u, (y - 3) * u, w * u, (3 - w) * u, hash(i + 4) > 0.4 ? TOP : HUE) }
  },
  // Two friends watch the sun come up. The water moves, the beach does not.
  sea({ s, len }) {
    const k = s / len
    pass('sea', k, [0, 0.22, 0.5, 0.76], 1 + 0.05 * k, even(0.82 + 0.3 * k), y => { const d = y / H - SEA; return d > 0 && d < 0.3 ? Math.sin(y * 1.1 - s * 5) * (1 + d * 14) * (W / 192) : 0 }, 0.16)
  },
  // A letter full of black bars, until a finger wipes one away.
  letter({ s, len }) { const k = s / len; pass('letter', k, [0, 0.2, 0.46, 0.74], 1 + 0.1 * k, even(1 + 0.05 * Math.sin(s * 9)), undefined, 0.06) },
  text({ s, words }) { const u = W / 96; expose(null, even(0)); box(0, veil, W, H, HUE); say(words, Math.round(6 * u), Math.round(veil + 4 * u), Math.round(84 * u), Math.round(H - veil - 8 * u), 0, s / 0.35) },
}
const SEA = 0.5      // where the water begins, in parts of the picture

/** Puts the buffer on the page in w x h units. grow: the share of cells that are new; the rest stays as it was. */
// Safari copies a sheet onto the page only at the end of a frame. Three acts in one canvas need three sheets, or all of them show the last one.
const sheets = new WeakMap<HTMLCanvasElement, { ring: CanvasRenderingContext2D[]; n: number; img: ImageData; px: Uint32Array }>()
function show(c: CanvasRenderingContext2D, w: number, h: number, color: string, grow = 1) {
  far = false
  let s = sheets.get(c.canvas)
  if (s?.img.width !== W || s.img.height !== H) { const ring = [0, 1, 2].map(() => Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d')!), img = ring[0].createImageData(W, H); sheets.set(c.canvas, s = { ring, n: 0, img, px: new Uint32Array(img.data.buffer) }) }
  const hex = (v: string) => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), ink = [10, 10, 11], hue = hex(color), bone = hex('#f2efe8'), plain = color === '#f2efe8' ? 1 : 0.62
  const tone = (q: number) => { const [a, b, k] = q < plain ? [ink, hue, q / plain] : [hue, bone, (q - plain) / (1 - plain || 1)], [x, y, z] = a.map((v, i) => Math.round(v + (b[i] - v) * k)); return (255 << 24 | z << 16 | y << 8 | x) >>> 0 }
  const pal = Array.from({ length: 8 }, (_, i) => tone(i / TOP)); pal.push(tone(plain))
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (grow >= 1 || BAYER[(y >> 1 & 7) * 8 + (x >> 1 & 7)] < grow) s.px[i] = pal[cells[i]]
  const g = s.ring[s.n = (s.n + 1) % 3]
  g.putImageData(s.img, 0, 0)
  c.imageSmoothingEnabled = false
  c.drawImage(g.canvas, 0, 0, w, h)
}
/** Cells to a unit: two where the canvas has the pixels for it, one on a small still. */
const fine = (c: CanvasRenderingContext2D, most = 2) => Math.min(most, Math.max(1, Math.round(c.getTransform().a)))

/** One frame of a demo film, 96 x 54 units of the context if nothing else is asked. still: one picture per shot, changing only at the cuts. */
export function drawFilm(c: CanvasRenderingContext2D, id: string, ms: number, color: string, lang: Lang, still = false, x: Extra = {}): void {
  const f = FILMS[id], bpm = SONGS[f.bed].bpm, k = fine(c), { w = 96, h = 54 } = x
  size(w * k, h * k); kick = x.kick ?? 0; veil = (x.veil ?? 0) * k
  const from = (i: number) => f.shots[i]?.[0] ?? f.dur / 1000
  const draw = (i: number, t: number) => {
    const [at, shot, words] = f.shots[i], len = from(i + 1) - at
    if (shot === 'cut') { draw(i - 1, at - 0.01); for (let j = Math.ceil(veil) * W; j < W * H; j++) cells[j] = Math.max(0, TOP - cells[j]) }
    else SHOT[shot]({ s: t - at, len, beat: (t * bpm) / 60, words: words?.[lang] ?? '' })
  }
  const t = Math.min(ms, f.dur - 1) / 1000, now = f.shots.findLastIndex(([at]) => at <= t)
  draw(now, still ? from(now) + (from(now + 1) - from(now)) * 0.65 : t)
  show(c, w, h, color, x.grow)
  kick = veil = 0
}

/** The cover of a demo song in 96 x 54 units: it breathes with the sound, and its foot is dark, where the wave stands. live: how loud it is now, 0 to 1. */
export function drawCover(c: CanvasRenderingContext2D, id: string, ms: number, dur: number, live: number, color: string, x: Extra = {}): void {
  const { w = 96, h = 54 } = x, k = fine(c), s = ms / 1000, beat = (s * SONGS[id].bpm) / 60, punch = live * hit(beat)
  aim(c); size(w * k, h * k); kick = x.kick ?? 0; veil = (x.veil ?? 0) * k
  // Where the song drops, the picture jumps aside in blocks for a moment.
  const torn = live > 0.75 && beat % 4 < 0.4
  expose(look(id, 1, 1, 0, 1.04 + 0.1 * (ms / dur) + 0.06 * punch, 0, 0, 0), (_, y) => (0.6 + 0.35 * live + 0.5 * punch) * Math.min(1, Math.max(0.1, 1.9 - (y / H) * 1.9)), 1, torn ? y => (hash(Math.floor(y / 6 / k) + Math.floor(beat)) - 0.5) * 26 * k : undefined)
  show(c, w, h, color, x.grow)
  kick = veil = 0
}
/** The wall a poster hangs on: the same picture, large and almost dark. */
export function drawWall(c: CanvasRenderingContext2D, id: string, color: string, x: Extra = {}): void {
  const { w = 96, h = 54 } = x
  size(w, h); veil = x.veil ?? 0
  expose(look(id, 1, 1, 0, 1.5), even(0.34))
  show(c, w, h, color, x.grow)
  veil = 0
}

/** Where a poster's words stand: y, height, and whether they sit at its foot. Above them the picture fades out. */
const WORDS: Record<string, [number, number, boolean?]> = { 'p-door': [66, 22, true], 'p-cast': [57, 31] }
/** A poster of our own, or the real one of a film: a file in public/art/real. */
export const isPoster = (id: string) => !!POSTERS[id] || id.startsWith('real/')
/** A poster in 60 x 90 units of the context. Its words use every pixel of a scaled context: at 60 wide an R reads as an A. */
export function drawPoster(c: CanvasRenderingContext2D, id: string, color: string, lang: Lang, x: Extra = {}): void {
  const k = Math.max(1, Math.round(c.getTransform().a)), f = fine(c), place = WORDS[id], words = POSTERS[id]?.words?.[lang].toUpperCase(), foot = place ? place[0] * f : H
  size(60 * f, 90 * f)
  kick = x.kick ?? 0
  expose(look(id, 1, 1, 0), place ? (_, y) => Math.min(1.1, Math.max(0, (foot - y) / 8 / f)) : even(1.1))
  kick = 0
  show(c, 60, 90, color, x.grow)
  if (!place || !words) return
  const [y, h, low] = place, m = letters(words, 56 * k, h * k)
  if (!m) return
  const top = y * k + (low ? h * k - m.h : (h * k - m.h) >> 1)
  c.fillStyle = '#f2efe8'
  for (let j = 0; j < m.h; j++) for (let i = 0, from = -1; i <= m.w; i++) {
    const on = i < m.w && m.on[j * m.w + i]
    if (on && from < 0) from = i
    else if (!on && from >= 0) { c.fillRect(2 + from / k, (top + j) / k, (i - from) / k, 1 / k); from = -1 }
  }
}

/** One of the three stills of a question that has nothing to play, or with n null a real picture, in w x h units. The camera goes slowly closer; lit is the light on it. */
export function drawStill(c: CanvasRenderingContext2D, name: string, n: number | null, w: number, h: number, ms: number, lit: number, color: string, grow = 1, punch = 0): void {
  aim(c); size(w, h); kick = punch; veil = 0
  expose(look(name, n === null ? 1 : 3, 1, n ?? 0, 1.06 + 0.06 * Math.sin(ms / 2600), 0, 0, 0), even(0.5 + 0.6 * lit))
  show(c, w, h, color, grow)
  kick = 0
}

/** A line-up's act in w x h units, one cell each. lit: how far the light is up, 0 to 1. On the way up a beam crosses the stage. foot: rows at the lower edge that stay dark under its name. */
export function drawAct(c: CanvasRenderingContext2D, act: number | string, w: number, h: number, lit: number, { foot = 0, veil: top = 0 }: { foot?: number; veil?: number } = {}): void {
  aim(c); size(w, h); veil = top; kick = 0
  const beam = lit * 1.6 - 0.3
  expose(typeof act === 'string' ? look(act, 1, 1, 0, 1 + 0.08 * lit, 0, -0.12, foot) : look(act > 7 ? 'acts2' : 'acts', 4, 2, act % 8, 1 + 0.08 * lit, 0, -0.12), (x, y) => ((typeof act === 'string' ? 0.55 + 0.6 * lit : 0.55 + 0.75 * lit) + (lit < 1 ? 1.2 * Math.exp(-(((x / w - beam) / 0.16) ** 2)) : 0)) * (foot ? 1 - 0.94 * Math.min(1, Math.max(0, (y - h + foot * 1.5) / (foot * 0.6))) : 1))
  show(c, w, h, '#f2efe8')
}
