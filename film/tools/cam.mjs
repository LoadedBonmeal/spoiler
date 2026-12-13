// Films the real app frame by frame into public/rec/<name>/0000.png… with a clock we control (tools/clock.js).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
export const BASE = process.env.BASE ?? 'http://localhost:5240', PIN = process.env.ADMIN_PIN ?? '2468'
const OUT = new URL('../public/rec/', import.meta.url).pathname
// The ground (canvas and colour) is taken away: the film has its own.
const CLEAR = 'html,body,#root{background:transparent!important}::-webkit-scrollbar{display:none}'
/** Runs in the page instead of YouTube's script: a player without a picture. */
const tube = () => {
  window.YT = { Player: class {
    at = 0; state = -1; since = 0
    constructor(box, o) { this.on = o.events; setTimeout(() => this.on.onReady()) }
    go(state) { this.at = this.getCurrentTime(); this.since = performance.now(); this.state = state; clearTimeout(this.end); if (state === 1) this.end = setTimeout(() => this.go(0), 1000 * (this.stop - this.at)); setTimeout(() => this.on.onStateChange({ data: state })) }
    getCurrentTime() { return this.at + (this.state === 1 ? (performance.now() - this.since) / 1000 : 0) }
    cueVideoById(v) { this.state = -1; this.at = v.startSeconds; this.stop = v.endSeconds; this.go(5) }
    loadVideoById(v) { this.state = -1; this.at = v.startSeconds; this.stop = v.endSeconds; this.go(1) }
    playVideo() { this.go(1) } pauseVideo() { if (this.state === 1) this.go(2) } getDuration() { return 600 } destroy() { clearTimeout(this.end); this.on = { onStateChange() {}, onReady() {} } }
  } }
  onYouTubeIframeAPIReady()
}
export const open = async ({ w = 1920, h = 1080, dpr = 2, lang = 'ro', css = '', ground = false, touch = false } = {}) => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch })
  await ctx.addInitScript({ path: new URL('clock.js', import.meta.url).pathname })
  await ctx.addInitScript(([pin, lang]) => { sessionStorage.setItem('app:pin', pin); localStorage.setItem('app:lang', lang) }, [PIN, lang])
  // Nothing comes in from outside the copy. YouTube's stand-in only says what time it is.
  await ctx.route(u => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && u.protocol.startsWith('http'), r => r.request().url().includes('/iframe_api') ? r.fulfill({ contentType: 'text/javascript', body: `(${tube})()` }) : r.abort())
  // The assistant's model is never asked: its own rules write the draft at once (the same the app falls back to).
  await ctx.route(/\/admin\/(task|brief)$/, r => r.abort())
  const p = await ctx.newPage(); p.setDefaultTimeout(15000)
  p.on('pageerror', e => console.log('page error', e.message))
  p.look = async () => { await p.addStyleTag({ content: (ground ? '' : CLEAR) + css }) }
  p.wait = ms => new Promise(r => setTimeout(r, ms))
  // act: { frame: async () => … } runs before that frame is taken. box: selector or {x,y,width,height}; pad in px.
  p.film = async (name, frames, { box, pad = 0, act = {}, fps = 60 } = {}) => {
    const dir = OUT + name; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
    await p.evaluate(() => __freeze())
    let clip = typeof box === 'string' ? await p.locator(box).first().boundingBox() : box
    clip = clip ? { x: Math.max(0, Math.floor(clip.x - pad)), y: Math.max(0, Math.floor(clip.y - pad)), width: Math.ceil(clip.width + pad * 2), height: Math.ceil(clip.height + pad * 2) } : { x: 0, y: 0, width: w, height: h }
    const t = Date.now()
    for (let i = 0; i < frames; i++) {
      if (act[i]) await act[i]()
      writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, await p.screenshot({ clip, omitBackground: !ground, animations: 'allow', caret: 'initial' }))
      await p.evaluate(ms => __tick(ms), 1000 / fps)
    }
    writeFileSync(`${dir}/meta.json`, JSON.stringify({ frames, fps, width: clip.width, height: clip.height, dpr, x: clip.x, y: clip.y }))
    console.log(name, frames, 'frames', clip.width + 'x' + clip.height, ((Date.now() - t) / 1000).toFixed(1) + 's')
  }
  return { b, p }
}
/** The room on stage lets nobody in without the code from its own screen. */
export const inside = async room => `${BASE}/${room}?k=${(await (await fetch(`${BASE}/api/${room}/code`, { headers: { 'x-admin-pin': PIN } })).json()).code}`
