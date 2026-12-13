// What every shot shares: colours, easings, the whip, the type, and the ground.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { continueRender, delayRender, Easing, interpolate, spring, useCurrentFrame } from 'remotion'
import jersey from '../../node_modules/@fontsource/jersey-25/files/jersey-25-latin-400-normal.woff2'
import jerseyExt from '../../node_modules/@fontsource/jersey-25/files/jersey-25-latin-ext-400-normal.woff2'
import archivo from '../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2'
import archivoExt from '../../node_modules/@fontsource-variable/archivo/files/archivo-latin-ext-wght-normal.woff2'
import sky from '../../src/sky.tsx?raw'
import { END, FPS, MATCH, SHOTS, WHIP, type Cut, type Hue, type Shot } from './film.ts'

export const INK = '#0a0a0b', BONE = '#f2efe8', DUST = '#a3a19a', MINT = '#2cf5a5', HUES = ['#ff5a1f', '#ffe23d', '#4fb3ff', MINT]
export const DISPLAY = '"Jersey 25"', TEXT = 'Archivo'
const HOLD = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
export const out = Easing.bezier(0.23, 1, 0.32, 1), inout = Easing.bezier(0.77, 0, 0.175, 1)
/** From 0 to 1 between two frames. */
export const ramp = (f: number, a: number, b: number, easing: (n: number) => number = n => n) => interpolate(f, [a, b], [0, 1], { ...HOLD, easing })
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const settle = (f: number) => spring({ frame: f, fps: FPS, config: { mass: 1, stiffness: 260, damping: 20 } })

// ------------------------------------------------------------- type
const LATIN = 'U+0000-00FF, U+2000-206F, U+20AC', EXT = 'U+0100-02BA, U+1E00-1E9F'
const faces = typeof document === 'undefined' ? [] : [['Jersey 25', jersey, LATIN, '400'], ['Jersey 25', jerseyExt, EXT, '400'], [TEXT, archivo, LATIN, '100 900'], [TEXT, archivoExt, EXT, '100 900']]
  .map(([family, url, unicodeRange, weight]) => { const f = new FontFace(family, `url(${url})`, { unicodeRange, weight }); document.fonts.add(f); return f.load() })
const ready = Promise.all(faces)
/** Nothing is measured or drawn before the type is there. */
export function Typed({ children }: { children: ReactNode }) {
  const [on, set] = useState(false), [wait] = useState(() => delayRender('type'))
  useLayoutEffect(() => { void ready.then(() => { set(true); continueRender(wait) }) }, [wait])
  return on ? children : null
}
let pen: CanvasRenderingContext2D | undefined
export const measure = (text: string, size: number, family = DISPLAY) => { pen ??= document.createElement('canvas').getContext('2d')!; pen.font = `${size}px ${family}`; return pen.measureText(text).width }

// ------------------------------------------------------------- the whip
const FAR = 2400, LATE = 4
/** Sideways blur only, in twelve strengths. Drawn once for the whole film. */
export const Blurs = () => <svg width="0" height="0" style={{ position: 'absolute' }}>{Array.from({ length: 12 }, (_, i) => <filter key={i} id={`sway${i + 1}`} x="-15%" width="130%" y="0" height="100%"><feGaussianBlur stdDeviation={`${i + 1} 0`} /></filter>)}</svg>
/** Where a thing stands while its shot comes in or goes out. nth of all from the left: each starts a little after the one before it, and all rest on the beat. */
export function whip(f: number, s: Shot, next: Shot | undefined, nth: number, all: number): CSSProperties {
  const late = all > 1 ? Math.round((LATE * nth) / (all - 1)) : 0, run = (end: number) => ramp(f, end - WHIP + late, end - LATE + late)
  const come = s.in.how === 'whip' ? run(s.from) : 1, go = next?.in.how === 'whip' ? run(next.from) : 0, t = come < 1 ? come : go
  const x = FAR * (1 - inout(come)) - FAR * inout(go), blur = Math.round(12 * Math.sin(Math.PI * t))
  return x || blur ? { transform: `translateX(${x}px)`, ...(blur > 0 && { filter: `url(#sway${blur})` }) } : {}
}
/** Text and pictures that change places without moving: out and in, in place, nine frames. */
export function dissolve(f: number, s: Shot, next: Shot | undefined): CSSProperties {
  const come = s.in.how === 'match' ? ramp(f, s.from - 9, s.from) : s.in.how === 'blur' ? ramp(f, s.from, s.from + 9) : 1
  const go = next?.in.how === 'match' ? ramp(f, next.from - MATCH, next.from - 9) : next?.in.how === 'blur' ? ramp(f, next.from, next.from + 9) : 0, k = come * (1 - go)
  return k < 1 ? { opacity: k, filter: `blur(${10 * (1 - k)}px)` } : {}
}

// ------------------------------------------------------------- the ground: the app's own light (../../src/sky.tsx), asked for one frame at a time
const FRAG = sky.match(/const FRAG = `([\s\S]*?)`/)![1], VERT = sky.match(/const VERT = '(.*)'/)![1], CELL = 8
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
const LOBES: Hue[] = ['A', 'B', 'C']
export function Ground({ cut }: { cut: Cut }) {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), gl = useRef<{ g: WebGLRenderingContext; at: (n: string) => WebGLUniformLocation | null } | null>(null)
  const last = SHOTS[cut].at(-1)!, t = Math.min(f, last.from + END.still) / FPS
  // It lies low, and lower still at the end: text stands there.
  // A colour that arrives stands higher and wider for a third of a second.
  const punch = SHOTS[cut].flatMap(s => s.punch?.map(([at, hue]) => [s.from + at, hue] as const) ?? []).concat([[last.from + END.hit, 'all']]).filter(([at]) => f >= at - 2 && f < at + 20).at(-1)
  const up = punch ? (f < punch[0] ? (f - punch[0] + 3) / 3 : 1 - out((f - punch[0]) / 20)) : 0
  const share = LOBES.map(l => 1 + (punch && punch[1] === l ? 0.9 * up : 0)), sum = share.reduce((a, v) => a + v)
  const line = 1.19 + 0.08 * ramp(f, last.from, last.from + END.hit, inout) + 0.4 * (cut === 'film' ? 1 - ramp(f, 0, 30, out) : 0) - 0.1 * up, light = 0.7 + 0.03 * Math.sin((2 * Math.PI * t) / 2) + 0.1 * up
  useLayoutEffect(() => {
    if (!gl.current) {
      const g = ref.current!.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true })
      if (!g) throw new Error('no WebGL: render with --gl=angle')
      const p = g.createProgram()!, part = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s) }
      part(g.VERTEX_SHADER, VERT); part(g.FRAGMENT_SHADER, FRAG); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); g.useProgram(p)
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
      const at = (n: string) => g.getUniformLocation(p, n)
      for (const [n, hex] of [['A', HUES[0]], ['B', HUES[1]], ['C', HUES[2]], ['bone', BONE], ['bg', INK]]) g.uniform3fv(at(n), rgb(hex))
      g.uniform2f(at('size'), 1920 / CELL, 1080 / CELL); g.uniform1f(at('open'), 1); g.uniform1f(at('hand'), -1); g.uniform1f(at('soft'), 0); g.uniform4fv(at('rings'), [0, 0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0])
      gl.current = { g, at }
    }
    const { g, at } = gl.current
    g.uniform1f(at('t'), 40 + t); g.uniform1f(at('line'), line); g.uniform1f(at('light'), light); g.uniform3fv(at('p'), share.map(v => v / sum)); g.drawArrays(g.TRIANGLES, 0, 3)
  })
  return <canvas ref={ref} width={1920 / CELL} height={1080 / CELL} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', imageRendering: 'pixelated' }} />
}
