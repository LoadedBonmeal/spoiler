import { pct, type Letter, type Market, type MyTake, type Outcome } from '../shared/game.ts'
import { FILMS, SONGS } from '../shared/material.ts'
import type { Kind } from '../shared/pulse.ts'

/**
 * A slip's own picture, made of the fan's own call. Same slip, same picture, on every screen and every day.
 * values: what the test is made of, 0 to 1 each (hook: 32 loudness columns, teaser and ad: share of each shot,
 * line-up: 1 for each act picked; poster and plain: none). marks: the column, shot or zone (0 to 11) the fan marked.
 * fill: the crowd's share at the call. seed: the slip's number, it decides everything that is left to chance.
 */
export interface Spec { kind: Kind; seed: number; letter: Letter; values: number[]; marks: number[]; fill: number; state: 'open' | 'right' | 'wrong' }
/** A call that fewer than one fan in five shared. Its slip is the negative of the others. */
export const lone = (s: Spec) => pct(s.fill) < 20

export const COLS = 45, FIELD = 30            // the field of a slip, in cells; the card with the text follows below it
/** Where the percentage and the letter stand on the field, in cells: left, top, size of the type. The same numbers are in room.css. */
export const TYPE = { pct: [3, 1, 20], letter: [38, 2, 7] } as const
export const HUE = { A: '#ff5a1f', B: '#ffe23d', C: '#4fb3ff' }, INK = '#0a0a0b', BONE = '#efede6'
export const GROUND = 0, SHAPE = 1, MARK = 2, CUT = 3
const NEVER = -9
/** ms: one step of the slow drift, one new call crossing the field, the shape coming up out of the card. */
export const DRIFT = 600, RIPPLE = 400, RISE = 500

/** Number k of the slip's own dice, 0 to 1. */
const die = (seed: number, k: number) => { let v = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d); v = Math.imul(v ^ (v >>> 12), 0x297a2d39); return ((v ^ (v >>> 15)) >>> 0) / 2 ** 32 }
/** The fixed pixel pattern of the light behind the page, 0 to 1. */
const bayer = (x: number, y: number) => { let v = 0; for (let b = 0; b < 3; b++) v = v * 4 + [0, 2, 3, 1][((x >> b) & 1) + 2 * ((y >> b) & 1)]; return (v + 0.5) / 64 }
/** Five ways in which a shape falls apart at its edge, -0.5 to 0.5: pixels, large pixels, lines, slanted lines, a comb. */
const edge = (look: number, x: number, y: number) =>
  (look < 1 ? bayer(x, y) : look < 2 ? bayer(x >> 1, y >> 1) : [0.06, 0.56, 0.31, 0.81][(look < 3 ? y : look < 4 ? x + y : x) & 3]) - 0.5

/** The picture of one call. columns: the loudness of the song; an uploaded file has no score or shots to read, so its own name throws the dice. */
export function specOf(m: Market, o: Outcome, no: number, fill: number, take?: Pick<MyTake, 'taps' | 'acts'>, columns?: number[]): Spec {
  const i = m.outcomes.findIndex(x => x.id === o.id), media = o.media, id = media?.id ?? '', dur = media?.dur || 1
  const taps = (take?.taps ?? []).flatMap(([x, v]) => (x === i ? [v] : [])), own = [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)
  const base: Spec = { kind: 'plain', seed: no, letter: o.letter, values: [], marks: [], fill, state: m.status === 'open' ? 'open' : m.winner === o.id ? 'right' : 'wrong' }
  if (m.acts) return { ...base, kind: 'lineup', values: m.acts.map((_, a) => Number((take?.acts ?? o.acts ?? []).includes(a))) }
  if (!media || m.kind === 'plain') return base
  if (SONGS[id] || media.type?.startsWith('audio')) return { ...base, kind: 'hook', values: columns?.length ? columns : Array.from({ length: 32 }, (_, k) => 0.2 + 0.8 * die(own, k)), marks: taps.map(v => Math.min(31, Math.floor((v * 32) / dur))) }
  if (FILMS[id] || media.type?.startsWith('video')) {
    const cuts = FILMS[id]?.shots.map(([at]) => (at * 1000) / dur) ?? [0, 0.2 + die(own, 0) * 0.15, 0.45 + die(own, 1) * 0.2, 0.75 + die(own, 2) * 0.15]
    return { ...base, kind: 'teaser', values: cuts.map((at, k) => (cuts[k + 1] ?? 1) - at), marks: taps.map(v => cuts.findLastIndex(at => at <= v / dur)) }
  }
  return { ...base, kind: 'poster', marks: taps }
}

/**
 * How early a cell belongs to the shape (higher is earlier), and which value it stands for.
 * x, up: cells from the left and from the bottom of the field; high: rows of the field; n: steps the slip has drifted.
 */
function shape(s: Spec, x: number, up: number, high: number, n: number): [number, number] {
  const len = s.values.length, u = (x + 0.5) / COLS, v = (up + 0.5) / high, dice = (k: number) => die(s.seed, k)
  const d = edge(Math.floor(dice(0) * 5), x + Math.floor(dice(1) * 8) + n, up + Math.floor(dice(2) * 8) + n)
  if (s.kind === 'hook') {
    const i = Math.floor(u * len), hit = s.marks.find(m => i === m || Math.floor(((x - 0.5) / COLS) * len) === m)      // a mark is two or three cells wide
    return hit === undefined ? [s.values[i] * 0.9 - v + d * 0.35, i] : [Math.max(0.5, s.values[hit] * 0.9) + 0.1 - v, hit]
  }
  if (s.kind === 'teaser' || s.kind === 'duel') {         // a band for every shot: slanted lines that run, flat lines, pixels, a hill
    let i = 0, from = 0
    while (i < len - 1 && u >= from + s.values[i]) from += s.values[i++]
    const look = Math.floor(dice(10 + i) * 5), line = look < 1 ? up % 4 < 2 : (look < 2 ? x + up + n : x - up + n + 120) % 6 < 3
    return [(s.marks.includes(i) ? 0.9 : 0.5 + dice(30 + i) * 0.5) - v + (look < 3 ? (line ? 0.3 : -0.3) : look < 4 ? d * 0.8 : 0.1 - Math.abs((u - from) / s.values[i] - 0.5) * 0.4), i]
  }
  if (s.kind === 'poster') {                              // the poster's 12 zones, 3 by 3 cells each, pasted along a wall, every second one mirrored
    const a = x % 18 < 9 ? x % 9 : 8 - (x % 9), z = Math.floor(a / 3) + 3 * (3 - Math.floor((up % 12) / 3)), p = a % 3, q = up % 3, look = Math.floor(dice(10 + z) * 6)
    const on = look < 1 || (look < 2 ? p + q < 3 : look < 3 ? p >= q : look < 4 ? p === 1 || q === 1 : look < 5 && q > 0)
    return [on || s.marks.includes(z) ? 1 - v : NEVER, z]
  }
  if (s.kind === 'lineup') {                              // the stage: a tower for every act, the picked ones tall, with windows that go on and off
    const i = Math.floor(u * len), left = x - Math.ceil((i * COLS) / len), window = up % (3 + Math.floor(dice(30 + i) * 3)) === 1 && left % 3 === 1 && die(s.seed + n, x * 97 + up) < 0.7
    return s.values[i] ? [window ? NEVER : 0.75 + dice(10 + i) * 0.25 - v, i] : [0.3 + dice(10 + i) * 0.15 - v + d * 0.6, i]
  }
  const step = Math.floor((dice(3) < 0.5 ? x : COLS - 1 - x) / (COLS / 11))            // 33 steps: 11 wide ones of three rungs each
  return [(step + 1) / 11 - v + ((Math.floor(v * 33) + n) % 3 ? 0.12 : -0.12) + d * 0.1, step]
}

/**
 * The slip as cells, row by row. clear: the cells the type stands on, they stay free.
 * The shape is the card's own colour growing into the field, so rows below the field are all shape.
 */
export function grid(rows: number, s: Spec, clear?: Uint8Array, field = FIELD, n = 0): Uint8Array {
  const out = new Uint8Array(COLS * rows).fill(SHAPE), early = new Float32Array(COLS * field), of = new Uint8Array(COLS * field)
  for (let at = 0; at < early.length; at++) [early[at], of[at]] = shape(s, at % COLS, field - 1 - Math.floor(at / COLS), field, n)
  // A lone slip lights few cells of a dark field. On the others the light of the crowd leaves less and less of the dark shape,
  // and a slip that was right is all light.
  const free = early.filter((_, at) => !clear?.[at]).sort(), share = s.state === 'right' ? 0.14 : lone(s) ? 0.15 + s.fill * 1.5 : Math.max(0.14, 0.7 - (s.fill - 0.2) * 1.3)
  const from = Math.max(NEVER + 1, free[Math.floor(free.length * (1 - share))])
  for (let at = 0; at < early.length; at++) out[at] = clear?.[at] || early[at] < from ? GROUND : s.marks.includes(of[at]) ? MARK : SHAPE
  if (rows > field) for (let b = 0; b < 12; b++) {       // the slip's number in binary along the lower edge: a one is cut deeper than a zero
    for (let y = rows - ((s.seed >> (11 - b)) & 1 ? 3 : 1); y < rows; y++) out.fill(CUT, y * COLS + 3 + Math.floor((b * 40) / 12), y * COLS + 5 + Math.floor((b * 40) / 12))
  }
  return out
}

/** The cells around the type: nothing is drawn beside the letter and the percentage, only below and to the right of them. */
export function typeMask(s: Spec, field = FIELD, top = 0): Uint8Array {
  const g = Object.assign(document.createElement('canvas'), { width: COLS, height: field }).getContext('2d', { willReadFrequently: true })!, out = new Uint8Array(COLS * field)
  const [x0, , size] = TYPE.pct, y0 = TYPE.pct[1] + top
  g.font = `${size}px "Jersey 25"`
  const m = g.measureText(`${pct(s.fill)}%`), up = m.fontBoundingBoxAscent
  g.fillText(`${pct(s.fill)}%`, x0, y0 + (size - up - m.fontBoundingBoxDescent) / 2 + up)
  const d = g.getImageData(0, 0, COLS, field).data, last = top + TYPE.letter[1] + TYPE.letter[2] + 1
  for (let y = 0; y < field; y++) {
    let end = y < last ? COLS : 0
    for (let x = 0; x < COLS && y < y0 + size; x++) if ([-1, 0, 1].some(j => d[((y + j) * COLS + x) * 4 + 3] > 60)) end = Math.max(end, x + 3)
    out.fill(1, y * COLS, y * COLS + Math.min(COLS, end))
  }
  return out
}

const painted = new WeakMap<CanvasRenderingContext2D, string[]>()
/** Paints a bitmap of 45 by `rows` cells, only where it changed. t: ms, 0 for the still picture. calls: when a new call came in, on the same clock. */
export function paint(ctx: CanvasRenderingContext2D, rows: number, s: Spec, { clear, field = FIELD, t = 0, calls = [] }: { clear?: Uint8Array; field?: number; t?: number; calls?: number[] } = {}): void {
  const hue = HUE[s.letter], cells = grid(rows, s, clear, field, Math.floor(t / DRIFT)), waves = calls.map(c => ((t - c) / RIPPLE) * COLS)
  const low = t && t < RISE ? Math.ceil((1 - t / RISE) * 14) * COLS : 0
  const [ground, body, mark] = s.state === 'right' ? [hue, BONE, INK] : s.state === 'wrong' ? [BONE, INK, BONE] : lone(s) ? [INK, hue, BONE] : [hue, INK, BONE]
  const was = painted.get(ctx), now = Array.from(cells, (cell, at) => {
    const x = at % COLS, y = Math.floor(at / COLS), c = !low || y >= field ? cell : at < low || clear?.[at] ? GROUND : cells[at - low]
    if (c === CUT) return ''
    if (c === GROUND) return s.state === 'wrong' && (x + y) % 4 === 0 && !clear?.[at] ? INK : ground      // a wrong slip has lost its colour
    return c === MARK || (y < field && waves.some(w => x <= w && x > w - 9)) ? mark : body
  })
  painted.set(ctx, now)
  now.forEach((c, at) => {
    if (was?.length === now.length && was[at] === c) return
    ctx.fillStyle = c
    ctx[c ? 'fillRect' : 'clearRect'](at % COLS, Math.floor(at / COLS), 1, 1)
  })
}

const W = 1080, H = 1920, CELL = W / COLS, TOP = 8
/**
 * The slip as a picture for a story: 45 by 80 cells, and the type on top at full size. Only what the fan sees anyway:
 * no code (it dies after 15 seconds, the link travels with the picture), no share of another option.
 * The top and the bottom of the picture stay empty, the apps put their own buttons there.
 */
export async function picture(s: Spec, text: { name: string; words: string[]; who: string; called?: string; foot: string; url: string }): Promise<Blob> {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d')!
  const jersey = (px: number) => `${px}px "Jersey 25"`, small = '600 36px "Archivo Variable"'
  await Promise.all([document.fonts.load(jersey(20), Object.values(text).join()), document.fonts.load(small, text.url)])
  const up = (x: string) => x.toLocaleUpperCase('ro'), wide = (x: string) => g.measureText(x).width, left = 3 * CELL, room = W - 2 * left
  const neg = lone(s) && s.state === 'open', hue = HUE[s.letter], ink = neg || s.state === 'right' ? INK : BONE

  // The name on as many lines as it needs, smaller only if one word is too long.
  let size = 120
  for (g.font = jersey(size); Math.max(...up(text.name).split(' ').map(wide)) > room; g.font = jersey(size)) size -= 4
  const lines = up(text.name).split(' ').reduce<string[]>((a, w) => (a.length && wide(`${a.at(-1)} ${w}`) <= room ? [...a.slice(0, -1), `${a.at(-1)} ${w}`] : [...a, w]), [])
  // Then the plates and the fan's name, side by side where they fit.
  const plates = [...(text.called ? [text.called] : []), ...text.words, text.who].map(up), rows: [string, number, boolean][][] = [[]]
  g.font = jersey(64)
  for (const x of plates) {
    const plate = x !== plates.at(-1), w = wide(x) + (plate ? 40 : 0), row = rows.at(-1)!
    if (row.length && row.reduce((a, [, b]) => a + b + 28, 0) + w > room) rows.push([[x, w, plate]]); else row.push([x, w, plate])
  }
  const high = 40 + lines.length * size * 1.02 + 24 + rows.length * 96 + 130, field = Math.min(54, Math.floor((H - high) / CELL) - 5)

  const cells = document.createElement('canvas')
  cells.width = COLS; cells.height = H / CELL
  paint(cells.getContext('2d')!, H / CELL, s, { clear: typeMask(s, field, TOP), field })
  g.fillStyle = s.state === 'wrong' ? BONE : neg ? INK : hue          // what shows through the notches
  g.fillRect(0, 0, W, H)
  g.imageSmoothingEnabled = false
  g.drawImage(cells, 0, 0, W, H)

  const type = (x: string, px: number, at: readonly number[], color: string) => {
    g.font = jersey(px); g.fillStyle = color
    const m = g.measureText(x), a = m.fontBoundingBoxAscent
    g.fillText(x, at[0] * CELL, (at[1] + TOP) * CELL + (px - a - m.fontBoundingBoxDescent) / 2 + a)
  }
  type(`${pct(s.fill)}%`, TYPE.pct[2] * CELL, TYPE.pct, neg ? hue : INK)
  type(s.letter, TYPE.letter[2] * CELL, TYPE.letter, neg ? hue : INK)
  g.textBaseline = 'alphabetic'
  let y = field * CELL + 40
  g.font = jersey(size); g.fillStyle = ink
  for (const l of lines) g.fillText(l, left, (y += size * 1.02) - size * 0.14)
  y += 24
  for (const row of rows) {
    let x = left
    g.font = jersey(64)
    for (const [t, w, plate] of row) {
      const dark = neg || s.state === 'right'
      if (plate) { g.fillStyle = dark ? INK : hue; g.fillRect(x, y, w, 80) }
      g.fillStyle = plate ? (neg ? hue : dark ? BONE : INK) : ink
      g.fillText(t, x + (plate ? 20 : 0), y + 60)
      x += w + 28
    }
    y += 96
  }
  g.fillStyle = ink
  g.font = jersey(48); g.fillText(up(text.foot), left, y + 56)
  g.font = small; g.fillText(text.url, left, y + 112)
  return new Promise((done, no) => c.toBlob(b => (b ? done(b) : no(new Error('no picture'))), 'image/png'))
}
