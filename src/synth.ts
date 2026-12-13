import { lengthOf, SONGS, type Film, type Song } from '../shared/material.ts'

/**
 * Plays the songs of shared/material.ts: a few lines of notes each, turned into sound by oscillators.
 * Everything here is our own and weighs nothing to download.
 */
const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] }
const RATE = 32_000
const seconds = (s: Song) => lengthOf(s) / 1000

/** Renders the whole song at once, faster than it plays, so it can be drawn before it is heard. */
export async function render(s: Song): Promise<AudioBuffer> {
  const bar = 240 / s.bpm, step = bar / 16, end = seconds(s), x = new OfflineAudioContext(1, Math.ceil((end + 0.4) * RATE), RATE)
  const out = new DynamicsCompressorNode(x, { threshold: -14, ratio: 5, attack: 0.003, release: 0.12 }), master = new GainNode(x)
  out.connect(master).connect(x.destination)
  master.gain.setValueAtTime(1, end - 0.05); master.gain.linearRampToValueAtTime(0, end + 0.3)
  const tune = new GainNode(x); tune.connect(out)                       // everything with a pitch: it holds its breath before a drop
  const note = (degree: number, octave: number) => {
    const d = degree - 1, i = ((d % 7) + 7) % 7
    return 440 * 2 ** ((s.root + octave * 12 + SCALE[s.scale][i] + 12 * Math.floor(d / 7) - 69) / 12)
  }
  const loud = (track: keyof Song['on'], b: number) => Number(s.on[track][b % s.on[track].length]) / 9
  const tone = (type: OscillatorType, f: number, at: number, len: number, vol: number, to: AudioNode, detune = 0, attack = 0.006) => {
    const o = new OscillatorNode(x, { type, frequency: f, detune }), g = new GainNode(x, { gain: 0 })
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack)
    if (attack < 0.05) g.gain.setTargetAtTime(vol * 0.55, at + 0.02, 0.09)
    g.gain.setTargetAtTime(0, at + (attack < 0.05 ? len * 0.92 : len), 0.025)
    o.connect(g).connect(to); o.start(at); o.stop(at + len + 0.25)
  }
  // A fixed seed, so the same song has the same waveform on every phone.
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
  const hiss = x.createBuffer(1, RATE / 2, RATE), d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = random()
  const noise = (at: number, len: number, vol: number, cut: number, type: BiquadFilterType = 'highpass') => {
    const n = new AudioBufferSourceNode(x, { buffer: hiss, loop: true }), f = new BiquadFilterNode(x, { type, frequency: cut }), g = new GainNode(x, { gain: vol })
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len)
    n.connect(f).connect(g).connect(out); g.connect(room); n.start(at); n.stop(at + len)
    return { f, g }
  }
  // One small room around everything but kick and bass: half a second of fading noise.
  const walls = x.createBuffer(1, RATE / 2, RATE), w = walls.getChannelData(0)
  for (let i = 0; i < w.length; i++) w[i] = random() * (1 - i / w.length) ** 3
  const room = new GainNode(x, { gain: 0.16 }), verb = new ConvolverNode(x, { buffer: walls }); room.connect(verb).connect(out)
  // A phone's speaker plays nothing under 300 Hz, so the bass is driven until it has overtones.
  const bassBus = new BiquadFilterNode(x, { type: 'lowpass', frequency: 1500, Q: 2 }), drive = new WaveShaperNode(x, { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3)) }), bassOut = new GainNode(x, { gain: 0.42 })
  bassBus.connect(drive).connect(bassOut).connect(tune)
  const pad = new BiquadFilterNode(x, { type: 'lowpass', frequency: 1800 }), duck = new GainNode(x); pad.connect(duck).connect(tune); duck.connect(room)
  const lead = new BiquadFilterNode(x, { type: 'lowpass', frequency: 5200 }), echo = new DelayNode(x, { delayTime: step * 3 }), back = new GainNode(x, { gain: 0.28 })
  lead.connect(tune); lead.connect(room); lead.connect(echo).connect(back).connect(echo); back.connect(tune)
  // The harmony. A bass that walks by itself (it touches the fourth) leads the chords; any other bass stands on the chord of its bar.
  const chords = s.chords.trim().split(/\s+/).map(Number), walks = s.bass.includes('4'), chord = (b: number) => chords[b % chords.length]
  // Reads "1--.3---" as notes with lengths.
  const line = (notes: string, play: (degree: number, at: number, len: number, b: number) => void) => {
    for (let i = 0; i < s.bars * 16; i++) {
      const c = notes[i % notes.length]
      if (c < '1' || c > '9') continue
      let n = 1
      while (i + n < s.bars * 16 && notes[(i + n) % notes.length] === '-') n++
      play(+c, i * step, n * step, Math.floor(i / 16))
    }
  }
  const snare = (at: number, v: number) => { noise(at, 0.17, v * 0.5, 1400); tone('triangle', 190, at, 0.07, v * 0.4, out) }
  const full = (b: number) => Object.keys(s.on).reduce((a, t) => a + loud(t as keyof Song['on'], b), 0)
  for (let b = 0; b < s.bars; b++) {
    for (let i = 0; i < 16; i++) {
      const at = b * bar + i * step, hit = (p: string, t: 'kick' | 'snare' | 'hat') => (p[(b * 16 + i) % p.length] === 'x' ? loud(t, b) : 0)
      const k = hit(s.kick, 'kick'), n = hit(s.snare, 'snare'), h = hit(s.hat, 'hat')
      if (k) {
        const o = new OscillatorNode(x, { frequency: 150 }), g = new GainNode(x, { gain: k })
        o.frequency.setValueAtTime(190, at); o.frequency.exponentialRampToValueAtTime(48, at + 0.09)
        g.gain.setValueAtTime(k, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.28)
        o.connect(g).connect(out); o.start(at); o.stop(at + 0.3)
        noise(at, 0.012, k * 0.35, 2500)                                // the click is what a phone plays of it
        duck.gain.setValueAtTime(0.25, at); duck.gain.linearRampToValueAtTime(1, at + 0.2)
      }
      if (n) snare(at, n)
      if (h) noise(at, i % 4 === 2 ? 0.09 : 0.035, h * 0.2, 7000)
    }
    // A drop: the song gets much fuller at this bar. Noise climbs towards it, a roll, a breath of nothing, then a crash.
    const at = b * bar, rise = Math.min(b, 2) * bar
    if (!b || full(b) - full(b - 1) < 1.8) continue
    const up = noise(at - rise, rise, 0.001, 400, 'bandpass')
    up.f.frequency.setValueAtTime(400, at - rise); up.f.frequency.exponentialRampToValueAtTime(5000, at - 2 * step)
    up.g.gain.cancelScheduledValues(0); up.g.gain.setValueAtTime(0.004, at - rise); up.g.gain.exponentialRampToValueAtTime(0.34, at - 2 * step); up.g.gain.linearRampToValueAtTime(0, at - step)
    if (full(b) - full(b - 1) > 3) for (let i = 8; i < 14; i++) snare(at - (16 - i) * step, 0.16 + (i - 8) * 0.07)
    tune.gain.setValueAtTime(1, at - 2 * step); tune.gain.linearRampToValueAtTime(0, at - 1.6 * step); tune.gain.setValueAtTime(0, at - 0.02); tune.gain.linearRampToValueAtTime(1, at)
    noise(at, 1.1, 0.3, 5000)
  }
  line(s.bass, (g, at, len, b) => { const v = loud('bass', b), n = walks ? g : g + chord(b) - 1; if (v) { tone('sawtooth', note(n > 7 && !walks ? n - 7 : n, 0), at, len, v * 0.5, bassBus); tone('square', note(n > 7 && !walks ? n - 7 : n, 1), at, len, v * 0.12, bassBus) } })
  line(s.lead, (g, at, len, b) => { const v = loud('lead', b); if (v) { tone(s.wave, note(g, 2), at, len, v * 0.2, lead, 5); tone(s.wave, note(g, 2), at, len, v * 0.14, lead, -7); tone(s.wave, note(g, 1), at, len, v * 0.08, lead) } })
  const strum = (c: number, at: number, len: number, b: number) => { const v = Math.sqrt(loud('chords', b)); if (v) for (const t of [0, 2, 4, 7]) tone('sawtooth', note(c + t, 1), at, len, v * 0.1, pad, t * 3 - 9, 0.08) }
  if (walks) { const roots = s.bass.replace(/(.)\1*(?:[-.]\1?)*/g, m => m[0] + '-'.repeat(m.length - 1)); line(roots, strum) }
  else for (let b = 0; b < s.bars; b++) strum(chord(b), b * bar, bar, b)
  return level(await x.startRendering(), end)
}

/** Every song equally loud to the ear, or the loudest would win the test. Peaks are rounded off, never cut. */
function level(a: AudioBuffer, end: number): AudioBuffer {
  const d = a.getChannelData(0), win = RATE / 4, all: number[] = []
  for (let i = 0, lo = 0, m = 0; i < end * RATE; i++) {
    lo += (d[i] - lo) * 0.055                                           // without what lies under 300 Hz
    m += (d[i] - lo) ** 2
    if (i % win === win - 1) { all.push(m / win); m = 0 }
  }
  const top = all.sort((x, y) => y - x).slice(0, all.length >> 1), k = 0.145 / Math.sqrt(top.reduce((x, y) => x + y, 0) / top.length)
  for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i] * k); if (v) d[i] = Math.sign(d[i]) * (v < 0.6 ? v : 0.6 + 0.3 * Math.tanh((v - 0.6) / 0.3)) }
  return a
}

/** The sound of a film: its song cut to length, silent in the cuts, with a low hit when the picture comes back and when the words land. */
export async function score(f: Film): Promise<AudioBuffer> {
  const bed = await render(SONGS[f.bed]), x = new OfflineAudioContext(1, Math.ceil((f.dur / 1000) * RATE), RATE), end = f.dur / 1000
  const song = new AudioBufferSourceNode(x, { buffer: bed }), g = new GainNode(x)
  song.connect(g).connect(x.destination); song.start()
  f.shots.forEach(([at, shot], i) => {
    if (shot === 'cut') { g.gain.setValueAtTime(1, at - 0.02); g.gain.linearRampToValueAtTime(0.06, at); g.gain.setValueAtTime(0.06, f.shots[i + 1][0] - 0.01); g.gain.linearRampToValueAtTime(1, f.shots[i + 1][0]) }
    if (shot !== 'text' && f.shots[i - 1]?.[1] !== 'cut') return
    const o = new OscillatorNode(x, { type: 'triangle', frequency: 180 }), v = new GainNode(x, { gain: 0.8 })
    o.frequency.setValueAtTime(180, at); o.frequency.exponentialRampToValueAtTime(55, at + 0.25)
    v.gain.setValueAtTime(0.8, at); v.gain.exponentialRampToValueAtTime(0.001, at + 0.8)
    o.connect(v).connect(x.destination); o.start(at); o.stop(at + 0.8)
  })
  g.gain.setValueAtTime(1, end - 0.5); g.gain.linearRampToValueAtTime(0, end - 0.02)
  return level(await x.startRendering(), end)
}

/** n heights from 0 to 1 for the pixel waveform, over the first `s` seconds. */
export function peaks(a: AudioBuffer, n: number, s = a.duration): number[] {
  const d = a.getChannelData(0), w = Math.floor(Math.min(d.length, s * a.sampleRate) / n)
  const all = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * w; j < (i + 1) * w; j += 4) m += d[j] * d[j]; return Math.sqrt(m / (w / 4)) })
  const top = Math.max(...all, 1e-6)
  return all.map(v => v / top)
}
