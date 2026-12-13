// The sound of the film: our own song engine (../src/synth.ts) plays "4 A.M. Taxi" at the film's tempo, and small
// sounds made here from oscillators and noise sit on the cues of src/cues.ts. No recording, no library, no voice.
// node tools/sound.mjs  ->  public/film-ro.wav, film-en.wav, short-ro.wav, short-en.wav
import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const here = p => new URL(p, import.meta.url).pathname
const { outputFiles } = await build({
  stdin: { contents: `import { render } from ${JSON.stringify(here('../../src/synth.ts'))}; import { SONGS } from ${JSON.stringify(here('../../shared/material.ts'))}; import * as C from ${JSON.stringify(here('../src/cues.ts'))}; import * as T from ${JSON.stringify(here('../src/film.ts'))}; window.F = { render, SONGS, C, T }`, resolveDir: here('..'), loader: 'ts' },
  bundle: true, write: false, format: 'iife', target: 'es2022',
})
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage()
p.on('pageerror', e => { throw e }); p.on('console', m => console.log(m.text()))
await p.goto('about:blank'); await p.addScriptTag({ content: outputFiles[0].text })
for (const [cut, lang] of [['film', 'ro'], ['film', 'en'], ['short', 'ro'], ['short', 'en']]) {
const out = await p.evaluate(async ([cut, lang]) => {
  const { render, SONGS, C, T } = window.F, R = 48000, end = T.LENGTH[cut] / 60, CUES = C.cues(cut, lang), MUSIC = 0.75
  const x = new OfflineAudioContext(2, Math.ceil(end * R), R)
  const bus = new DynamicsCompressorNode(x, { threshold: -10, ratio: 3, attack: 0.004, release: 0.15 }), master = new GainNode(x, { gain: 1 }); bus.connect(master).connect(x.destination)
  // Music: one song whose arrangement is written in cues.ts.
  const taxi = SONGS['4am-taxi'], bed = await render({ ...taxi, ...C.song(cut) })
  const song = new AudioBufferSourceNode(x, { buffer: bed }), sg = new GainNode(x, { gain: 0 }); song.connect(sg).connect(bus); song.start()
  for (const [f, v] of C.duck(cut)) sg.gain.setTargetAtTime(MUSIC * v, f / 60, v ? 0.002 : 0.012)
  // A fixed seed: the same film every time.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const hiss = x.createBuffer(1, R, R), d = hiss.getChannelData(0); for (let i = 0; i < R; i++) d[i] = rnd() * 2 - 1
  const wallL = x.createBuffer(2, R, R); for (let c = 0; c < 2; c++) { const w = wallL.getChannelData(c); for (let i = 0; i < R; i++) w[i] = (rnd() * 2 - 1) * (1 - i / R) ** 4 }
  const room = new GainNode(x, { gain: 0.22 }), verb = new ConvolverNode(x, { buffer: wallL }); room.connect(verb).connect(bus)
  const way = (pan, wet) => { const g = new GainNode(x, { gain: 0 }), s = new StereoPannerNode(x, { pan }); g.connect(s).connect(bus); if (wet) { const w = new GainNode(x, { gain: wet }); s.connect(w).connect(room) } return g }
  const osc = (type, f0, f1, at, len, v, pan = 0, wet = 0.3) => { const o = new OscillatorNode(x, { type, frequency: f0 }), g = way(pan, wet); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len * 0.6); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, at + len); o.connect(g); o.start(at); o.stop(at + len) }
  const noise = (type, f0, f1, q, at, len, v, pan = 0, wet = 0.3, rise = 0.002) => { const n = new AudioBufferSourceNode(x, { buffer: hiss, loop: true, loopStart: 0, loopEnd: 1 }), f = new BiquadFilterNode(x, { type, frequency: f0, Q: q }), g = way(pan, wet); f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + rise); g.gain.exponentialRampToValueAtTime(0.0005, at + len); n.connect(f).connect(g); n.start(at, rnd()); n.stop(at + len) }
  const DORIAN = [0, 2, 3, 5, 7, 9, 10], tune = (d, oct) => 440 * 2 ** ((taxi.root + oct * 12 + DORIAN[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7) - 69) / 12)
  const SFX = {
    key: (t, v, pan) => { const k = 0.85 + rnd() * 0.3; noise('bandpass', 2600 * k, 1900 * k, 3, t, 0.035, 0.8 * v, pan, 0.15); osc('square', 320 * k, 180 * k, t, 0.02, 0.09 * v, pan, 0) },
    click: (t, v, pan) => { osc('square', 900, 500, t, 0.03, 0.12 * v, pan, 0.2); noise('highpass', 3000, 5000, 1, t, 0.02, 0.25 * v, pan, 0.1) },
    tick: (t, v, pan) => osc('square', 1320, 1320, t, 0.034, 0.2 * v, pan, 0.6),
    pop: (t, v, pan) => osc('square', 330, 660, t, 0.07, 0.13 * v, pan, 0.4),
    good: (t, v, pan) => [0, 0.07, 0.14].forEach((d, i) => osc('square', [554, 740, 1109][i], [554, 740, 1109][i], t + d, 0.22, 0.1 * v, pan, 0.7)),
    hit: (t, v, pan) => { osc('triangle', 180, 46, t, 0.75, 0.85 * v, pan, 0.25); noise('lowpass', 1600, 200, 1, t, 0.16, 0.4 * v, pan, 0.4) },
    soft: (t, v, pan) => { osc('triangle', 130, 60, t, 0.35, 0.6 * v, pan, 0.2); noise('bandpass', 900, 400, 1, t, 0.05, 0.16 * v, pan, 0.3) },
    whip: (t, v, pan) => { noise('bandpass', 500, 4200, 1.2, t, 0.42, 0.4 * v, -0.6, 0.5, 0.17); noise('bandpass', 3800, 700, 1.4, t + 0.08, 0.34, 0.26 * v, 0.6, 0.5, 0.09) },
    lift: (t, v, pan) => { for (let i = 0; i < 6; i++) osc('square', 440 * 2 ** (i * 2 / 12), 440 * 2 ** (i * 2 / 12), t + i * 0.028, 0.05, 0.05 * v, pan, 0.5) },
    // One note of the riff, as the song's own lead plays it. One kick, and the last hit: kick, bass note and riff note together.
    riff: (t, v, pan, d = 5) => [[2, 5, 0.2], [2, -7, 0.14], [1, 0, 0.12]].forEach(([oct, cents, vol]) => { const f = tune(d, oct) * 2 ** (cents / 1200); osc('square', f, f, t, 0.42, vol * v, pan, 0.9) }),
    kick: (t, v, pan) => { osc('sine', 190, 48, t, 0.32, 0.9 * v, pan, 0.15); noise('highpass', 2500, 2500, 1, t, 0.012, 0.3 * v, pan, 0) },
    final: (t, v) => { SFX.kick(t, 1.1 * v, 0); SFX.hit(t, 0.5 * v, 0); osc('sawtooth', tune(1, 0), tune(1, 0), t, 2.4, 0.3 * v, 0, 0.5); osc('square', tune(1, 1), tune(1, 1), t, 2, 0.07 * v, 0, 0.8); SFX.riff(t, v, 0, 5); osc('square', tune(5, 2), tune(5, 2), t, 2.2, 0.07 * v, 0, 1) },
    rise: (t, v, pan) => noise('bandpass', 300, 6500, 2, t, 1, 0.3 * v, pan, 0.6, 0.96),
  }
  for (const [f, name, v = 1, pan = 0, d] of CUES) { if (!SFX[name]) throw new Error('no sound ' + name); SFX[name](f / 60, v, pan, d) }
  const a = await x.startRendering(), L = a.getChannelData(0), Rr = a.getChannelData(1)
  let top = 0, sum = 0; for (let i = 0; i < L.length; i++) { top = Math.max(top, Math.abs(L[i]), Math.abs(Rr[i])); sum += L[i] * L[i] }
  const k = Math.min(0.89 / top, 2.5), pcm = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i] * k * 32767; pcm[i * 2 + 1] = Rr[i] * k * 32767 }
  console.log(`peak ${top.toFixed(2)} gain ${k.toFixed(2)} rms ${(10 * Math.log10(sum / L.length * k * k)).toFixed(1)} dB, ${CUES.length} cues, ${end}s`)
  let s = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768))
  return btoa(s)
}, [cut, lang])
const pcm = Buffer.from(out, 'base64'), h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
writeFileSync(here(`../public/${cut}-${lang}.wav`), Buffer.concat([h, pcm])); console.log(`public/${cut}-${lang}.wav`)
}
await b.close()
