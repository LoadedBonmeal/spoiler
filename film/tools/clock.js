// Runs in the page before the app. The page keeps normal time until __freeze(); after that time moves only
// when __tick(ms) is called, for timers, animation frames, CSS animations, dates and the audio clock alike.
(() => {
  const rSet = setTimeout.bind(window), rInt = setInterval.bind(window), rPerf = performance.now.bind(performance), RDate = Date
  const epoch = RDate.now() - rPerf()
  let now = rPerf(), id = 1, frozen = false, q = new Map(), frames = new Map(), seen = new Map()
  const run = (f, ...a) => { try { typeof f === 'function' ? f(...a) : null } catch (e) { console.error(e) } }
  window.setTimeout = (f, ms = 0, ...a) => { q.set(id, { f, a, at: now + Math.max(0, +ms || 0) }); return id++ }
  window.setInterval = (f, ms = 0, ...a) => { const e = Math.max(4, +ms || 0); q.set(id, { f, a, at: now + e, every: e }); return id++ }
  window.clearTimeout = window.clearInterval = i => { q.delete(i) }
  window.requestAnimationFrame = f => { frames.set(id, f); return id++ }
  window.cancelAnimationFrame = i => { frames.delete(i) }
  performance.now = () => now
  window.Date = class extends RDate { constructor(...a) { a.length ? super(...a) : super(epoch + now) } static now() { return Math.round(epoch + now) } }
  const actx = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')
  const base = new WeakMap()
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { if (!base.has(this)) base.set(this, { v: now, t: actx.get.call(this) }); const b = base.get(this); return frozen ? b.t + (now - b.v) / 1000 : actx.get.call(this) } })
  const step = to => {
    for (let guard = 0; guard < 5000; guard++) {
      let best = null; for (const [i, t] of q) if (t.at <= to && (!best || t.at < best[1].at)) best = [i, t]
      if (!best) break
      const [i, t] = best; now = Math.max(now, t.at); if (t.every) t.at += t.every; else q.delete(i); run(t.f, ...t.a)
    }
    now = to; const f = [...frames.values()]; frames.clear(); for (const g of f) run(g, now)
  }
  const css = () => {
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished' || a.playState === 'idle') continue
      if (!seen.has(a)) { seen.set(a, { at: now, from: +a.currentTime || 0, rate: a.playbackRate, held: a.playState === 'paused' }); if (!seen.get(a).held) a.pause() }
      const s = seen.get(a); if (s.held) continue
      const t = s.from + (now - s.at) * s.rate, end = a.effect?.getComputedTiming().endTime ?? Infinity
      if (t >= end) { try { a.finish() } catch {} seen.delete(a) } else a.currentTime = t
    }
  }
  const settle = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => rSet(r, 0); c.port2.postMessage(0) })
  rInt(() => { if (!frozen) step(rPerf()) }, 4)
  window.__freeze = () => { frozen = true; css() }
  window.__tick = async ms => { step(now + ms); await settle(); css(); await settle() }
  window.__now = () => now
})()
