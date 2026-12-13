import { useEffect, useRef, useState } from 'react'
import type { Letter, Market } from '../shared/game.ts'
import { beat, onSize, still } from './kit.tsx'

/**
 * The light behind every page, drawn in big pixels by the graphics chip. It is the live forecast: the three
 * colours share the sky the way the crowd's confidence is shared, and every call sends a ring through it.
 * While the board is sealed the light has no colour, so it gives nothing away.
 */
const FRAG = `
precision highp float;
uniform vec2 size; uniform float t, open, light, line, hand, soft;
uniform vec3 p, bg, A, B, C, bone;
uniform vec4 rings[4];           // x, y, age in seconds, colour index

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer(vec2 a) { return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 q) { return noise(q) * .6 + noise(q * 2.1 + 7.) * .28 + noise(q * 4.3 + 19.) * .12; }
vec3 pick(float i) { return i < .5 ? A : i < 1.5 ? B : C; }

void main() {
  vec2 px = floor(vec2(gl_FragCoord.x, size.y - gl_FragCoord.y)), uv = px / size.y;
  float wide = size.x / size.y, d = bayer(px) - .5, x = uv.x / wide;

  // The horizon is the forecast: each colour holds as much of the width as the crowd gives it.
  // The borders lean and drift, and dissolve into each other pixel by pixel.
  float up = max(0., line - uv.y), sway = (fbm(vec2(uv.x * 1.1 + 3., up * 1.6 - t * .05)) - .5) * (.1 + up * .75);
  float at = x + sway / max(wide, .6) + d * .05;
  vec3 own = at < p.x ? A : at < p.x + p.y ? B : C;

  // Light rises from it in rays, like a stage seen from behind the crowd.
  float lean = uv.x + sway * .5;
  float ray = fbm(vec2(lean * 5.5 + t * .05, up * .5 - t * .03)), thin = noise(vec2(lean * 21. - t * .12, up * .8 + t * .05));
  float tall = .1 + .62 * pow(fbm(vec2(uv.x * 1.5 - t * .04, t * .06 + 4.)), 1.5) + .1 + .2 * exp(-pow((uv.x - hand) * 4., 2.));
  float v = exp(-up / tall * 1.7) * (.42 + .85 * ray * ray + .3 * thin * ray) * smoothstep(1.05, .35, up);
  v *= 1. - .9 * smoothstep(0., .3, uv.y - line);

  // Embers: single pixels that come loose and climb.
  for (float k = 0.; k < 2.; k++) {
    float id = floor(px.x / 11.) + k * 400., h = hash(vec2(id, 3.)), run = fract(h * 9. + t * (.035 + .05 * hash(vec2(id, 8.))));
    vec2 e = vec2(floor(px.x / 11.) * 11. + floor(h * 10.), floor((line - run * (.35 + h * .4)) * size.y));
    if (px.x == e.x && px.y == e.y && hash(vec2(id, floor(h * 9. + t * .035))) > .45) v = max(v, (1. - run) * (1. - run) * 1.05);
  }

  // A ring: somebody just made a call. The light jumps as it passes.
  for (int i = 0; i < 4; i++) {
    vec4 r = rings[i]; if (r.z < 0. || r.z > 2.2) continue;
    float e = distance(uv, r.xy * vec2(wide, 1.)) - r.z * .8, fade = 1. - r.z / 2.2;
    v += (smoothstep(-.4, .0, e) * step(e, 0.) * .3 + smoothstep(.06, .0, abs(e)) * .1) * fade * step(.02, v);   // the light jumps behind it
    float w = smoothstep(.03, .0, abs(e)) * fade * .9;
    if (w > v) { own = pick(r.w); v = w; }
  }

  // Phones show plain ground under their toolbar, and the light cannot go there: it dissolves before that edge.
  v *= 1. - soft * smoothstep(.8, .98, uv.y);
  v = max(0., v * light - .07);          // nothing at all in the dark part: text stands there
  // Four tones of one pure colour. Between two tones the pixels alternate in a fixed pattern.
  float n = clamp(floor(v * 4. + .5 + d), 0., 4.);
  vec3 c = mix(bone, own, open);
  gl_FragColor = vec4(n < .5 ? bg : mix(bg, c, n < 1.5 ? .2 : n < 2.5 ? .42 : n < 3.5 ? .7 : 1.), 1.);
}`
const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'

export const COLOR: Record<Letter, string> = { A: '#ff5a1f', B: '#ffe23d', C: '#4fb3ff' }
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
const INDEX: Record<Letter, number> = { A: 0, B: 1, C: 2 }

/** What the light shows. Pages change it, the canvas glides there. line: height of the horizon, 1 is the lower edge. */
interface Mood { p: number[]; open: boolean; light: number; line: number }
const REST: Mood = { p: [1 / 3, 1 / 3, 1 / 3], open: false, light: 0.8, line: 1.02 }
let mood = REST
const rings: { x: number; y: number; at: number; c: number }[] = []
const clock = () => performance.now() / 1000
/** Gives back the mood before, so a page on top can restore it when it closes. */
export const setMood = (m: Partial<Mood> | null): Mood => { const was = mood; mood = m ? { ...mood, ...m } : REST; return was }
/** The colour of the light at a place between 0 and 1. */
export const lightAt = (x: number) => rgb(x < mood.p[0] ? COLOR.A : x < mood.p[0] + mood.p[1] ? COLOR.B : COLOR.C).map(v => v * 255)
/** A call came in. x and y in page pixels. */
export const ring = (letter: Letter, x: number, y: number) => { rings.unshift({ x: x / innerWidth, y: y / innerHeight, at: clock(), c: INDEX[letter] }); rings.length = Math.min(rings.length, 4) }

/** Null if the browser has no WebGL: the page then keeps its plain colour. */
function program(g: WebGLRenderingContext) {
  const part = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); return s }
  const prog = g.createProgram()!
  g.attachShader(prog, part(g.VERTEX_SHADER, VERT)); g.attachShader(prog, part(g.FRAGMENT_SHADER, FRAG))
  g.bindAttribLocation(prog, 0, 'a'); g.linkProgram(prog)
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return null
  g.useProgram(prog)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
  const at = (n: string) => g.getUniformLocation(prog, n)
  for (const [n, hex] of [['A', COLOR.A], ['B', COLOR.B], ['C', COLOR.C], ['bone', '#f2efe8']]) g.uniform3fv(at(n), rgb(hex))
  return Object.fromEntries(['size', 't', 'open', 'light', 'line', 'hand', 'soft', 'p', 'bg', 'rings'].map(n => [n, at(n)]))
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null), [life, again] = useState(0)
  useEffect(() => {
    const c = ref.current!, g = c.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
    const u = g && program(g)
    if (!g || !u) return
    let now = { p: mood.p, open: 0, light: 0, line: mood.line, hand: -1 }, last = 0, hand = -1, bg = [0, 0, 0]
    const draw = () => {
      const s = clock(), k = still() ? 1 : 1 - Math.exp(-(s - last) / 0.6), go = (a: number, b: number) => a + (b - a) * k
      last = s
      now = { p: now.p.map((v, i) => go(v, mood.p[i])), open: go(now.open, +mood.open), light: go(now.light, mood.light), line: go(now.line, mood.line), hand: hand < 0 ? hand : now.hand < 0 ? hand : go(now.hand, hand) }
      g.uniform1f(u.t, still() ? 20 : s + 40); g.uniform3fv(u.p, now.p); g.uniform3fv(u.bg, bg)
      for (const n of ['open', 'light', 'line', 'hand'] as const) g.uniform1f(u[n], now[n])
      g.uniform4fv(u.rings, [0, 1, 2, 3].flatMap(i => (rings[i] && !still() ? [rings[i].x, rings[i].y, s - rings[i].at, rings[i].c] : [0, 0, -1, 0])))
      g.drawArrays(g.TRIANGLES, 0, 3)
    }
    // The height only grows, so the light does not jump when the bar folds.
    g.uniform1f(u.soft, +matchMedia('(pointer: coarse)').matches)
    let wide = 0, tall = 0
    const size = () => {
      tall = Math.max(wide === innerWidth ? tall : 0, innerHeight); wide = innerWidth
      const cell = Math.min(innerWidth, innerHeight) < 700 ? 4 : innerWidth > 1700 ? 6 : 5, w = Math.ceil(innerWidth / cell), h = Math.ceil(tall / cell)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; c.style.width = `${w * cell}px`; c.style.height = `${h * cell}px`; g.viewport(0, 0, w, h); g.uniform2f(u.size, w, h) }
      draw()
    }
    const scene = () => { bg = rgb(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()); draw() }
    scene(); size()
    const unsize = onSize(size), seen = new MutationObserver(scene)
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-scene'] })
    // With reduced motion the picture stands still and is only redrawn when the forecast changes.
    const stop = beat(still() ? 1 : 30, () => { if (!document.hidden) draw() })
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') hand = e.clientX / innerHeight }
    // Phones take the graphics chip away from pages in the background.
    const lost = (e: Event) => e.preventDefault(), back = () => again(n => n + 1)
    c.addEventListener('webglcontextlost', lost); c.addEventListener('webglcontextrestored', back)
    addEventListener('pointermove', move)
    return () => { c.removeEventListener('webglcontextlost', lost); c.removeEventListener('webglcontextrestored', back); stop(); unsize(); seen.disconnect(); removeEventListener('pointermove', move) }
  }, [life])
  return <canvas ref={ref} className="sky" aria-hidden="true" />
}

/** The light shows one question. Sealed: no colour and equal shares, so nothing can be read from it. Every call in it sends a ring. */
export function useLight(m: Market | undefined, open: boolean, light: number) {
  const key = m && `${m.id} ${m.outcomes.map(o => (m.winner ? +(o.id === m.winner) : o.p).toFixed(3)).join(' ')}`, was = useRef('')
  useEffect(() => {
    const [id, ...p] = (key ?? '').split(' '), [before, ...q] = was.current.split(' ')
    was.current = key ?? ''
    setMood({ ...REST, light, ...(key && open && { open: true, p: p.map(Number) }) })
    if (!key || id !== before) return
    const rise = p.map((v, i) => +v - +q[i]), i = rise.indexOf(Math.max(...rise))
    if (rise[i] > 0) ring((['A', 'B', 'C'] as Letter[])[i], innerWidth * (p.slice(0, i).reduce((a, v) => a + +v, 0) + +p[i] / 2), innerHeight)
  }, [key, open, light])
  useEffect(() => () => void setMood(null), [])
}
