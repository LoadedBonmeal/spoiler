const $ = s => document.querySelector(s), root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches
const pages = () => [...document.querySelectorAll(`main[lang=${root.lang}] .page`)]
let at = 0

// ------------------------------------------------------------- language: English, until somebody asks for Romanian in this tab
const keep = v => { try { return v === undefined ? sessionStorage.getItem('deck:lang') : sessionStorage.setItem('deck:lang', v) } catch { return null } }
function say(l) { root.lang = l; keep(l); show(at) }

// ------------------------------------------------------------- pages
function show(i) {
  const all = pages(); at = Math.min(all.length - 1, Math.max(0, i))
  document.querySelectorAll('.page.on').forEach(p => p.classList.remove('on')); all[at].classList.add('on')
  if (location.hash !== `#${at + 1}`) history.replaceState(null, '', `#${at + 1}`)
}
const fromHash = () => show((parseInt(location.hash.slice(1)) || 1) - 1)
/** A typed number jumps to that page: 5, or 1 and 2 for page 12. After a 1 or a 2 it waits a moment for the second digit. */
let typed = '', later
const jump = () => { const n = Number(typed); typed = ''; if (n) show(n - 1) }
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target.closest?.('button, a') && /^( |Enter)$/.test(e.key))) return
  clearTimeout(later)
  if (/^\d$/.test(e.key)) { typed += e.key; if (typed.length > 1 || typed > 2) jump(); else later = setTimeout(jump, 700); return }
  typed = ''
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) show(at + 1)
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) show(at - 1)
  else if (e.key === 'Home') show(0)
  else if (e.key === 'End') show(Infinity)
  else if (e.code === 'KeyL') say(root.lang === 'en' ? 'ro' : 'en')
  else if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.()
  else return
  e.preventDefault()
})
addEventListener('click', e => { if (!e.target.closest('a, button') && !String(getSelection())) show(at + (e.clientX < innerWidth / 3 ? -1 : 1)) })
document.querySelectorAll('#lang button').forEach(b => b.addEventListener('click', () => { say(b.dataset.l); b.blur() }))
addEventListener('hashchange', fromHash)
const fit = () => root.style.setProperty('--s', Math.min(innerWidth / 1920, innerHeight / 1080))
addEventListener('resize', fit); fit()

// ------------------------------------------------------------- the light of the app (src/sky.tsx), one still picture behind every page. A company's page is lit in its own colour.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
{
  const c = document.createElement('canvas'), g = c.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); c.width = 320; c.height = 180
  const big = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }), d = big.getContext('2d'); d.imageSmoothingEnabled = false     // in full size: a PDF reader would blur the small one
  if (g) {
    const prog = g.createProgram(), part = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s) }
    part(g.VERTEX_SHADER, VERT); part(g.FRAGMENT_SHADER, FRAG); g.bindAttribLocation(prog, 0, 'a'); g.linkProgram(prog); g.useProgram(prog); g.viewport(0, 0, 320, 180)
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    const u = n => g.getUniformLocation(prog, n)
    for (const [n, v] of [['open', 1], ['line', 1.02], ['hand', -1], ['soft', 0]]) g.uniform1f(u(n), v)
    g.uniform3fv(u('bone'), rgb('#efede6')); g.uniform3fv(u('bg'), rgb('#0a0a0b')); g.uniform4fv(u('rings'), [0, 1, 2, 3].flatMap(() => [0, 0, -1, 0])); g.uniform2f(u('size'), 320, 180); g.uniform3fv(u('p'), [1 / 3, 1 / 3, 1 / 3])
    document.querySelectorAll('.page:not(.paper)').forEach((p, i) => {
      const own = p.dataset.sky; ['#ff5a1f', '#ffe23d', '#4fb3ff'].forEach((h, k) => g.uniform3fv(u('ABC'[k]), rgb(own || h)))
      if (own) p.style.setProperty('--hue', own)
      g.uniform1f(u('light'), Number(p.dataset.light)); g.uniform1f(u('t'), 40 + (i % 18) * 7); g.drawArrays(g.TRIANGLES, 0, 3)
      d.drawImage(c, 0, 0, 1920, 1080); p.style.setProperty('--sky', `url(${big.toDataURL()})`)
    })
  }
}

// ------------------------------------------------------------- our name, one turn in eight seconds, twelve steps a second (src/kit.tsx, src/spin.ts). Paper gets one frame from the front.
const named = mask().then(m => {
  const ow = m.w + DEEP + 2, out = new Uint8Array(ow * m.h), ink = ['', '#efede6', '#ff5a1f'], X = 12, faces = [...document.querySelectorAll('.spin')].map(c => { c.width = ow * X; c.height = m.h * X; return c.getContext('2d') })
  const turn = angle => { spinFrame(m.on, m.w, m.h, angle, DEEP, out, ow); for (const g of faces) { g.clearRect(0, 0, ow * X, m.h * X); out.forEach((v, i) => { if (v) { g.fillStyle = ink[v]; g.fillRect(i % ow * X, Math.floor(i / ow) * X, X, X) } }) } }
  turn(.35); addEventListener('beforeprint', () => turn(.35))
  if (still) return
  const since = performance.now(); let last = 0
  requestAnimationFrame(function step(t) { requestAnimationFrame(step); if (t - last < 1000 / 12 - 4 || at) return; last = t; turn(.35 + 2 * Math.PI * Math.max(0, t - since) / 8000) })
})

const l0 = keep(); root.lang = l0 === 'ro' ? 'ro' : 'en'
fromHash()
const ready = Promise.all([named, document.fonts.ready])
