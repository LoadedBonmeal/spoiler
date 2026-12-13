// The sound as data, read from the same timeline as the picture. tools/sound.mjs plays it.
import { beats, END, LENGTH, QUESTION, SHOTS, TYPE, typing, type Cut, type Lang, type Shot } from './film.ts'
export type Cue = [frame: number, name: string, volume?: number, pan?: number, degree?: number]

const RIFF = [5, 5, 7, 5, 3, 5, 5, 5, 7, 8, 7, 5]
/** "4 A.M. Taxi", its own notes. The engine is run at 240 with every step doubled: so one of its bars is two beats, and any part can come in on any second beat. */
const PART = { kick: 'x.........x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: '1-----..1-..3---', lead: '5.5.7.5...3.5...5.5.7.8...7.5...' }, CHORDS = [1, 1, 1, 1, 6, 6, 5, 5]
const double = (s: string) => s.replace(/./g, c => (c === '-' ? '--' : c === '.' ? '..' : c + '.'))
const held = (s: string) => double(s).replace(/(\d)\./g, '$1-')
const STEPS = 8                            // of the doubled pattern in one beat

/** A section starts all its patterns anew on its first beat. A part that is named plays until the section ends. */
interface Section { at: number; parts: string; chords?: number }
const SECTIONS: Record<Cut, Section[]> = {
  film: [
    { at: 14, parts: 'kick hat bass' }, { at: 28, parts: 'kick hat bass snare' }, { at: 34, parts: 'kick hat bass snare lead' }, { at: 66, parts: 'kick hat bass snare lead', chords: 3 },
    { at: 88, parts: 'kick bass' }, { at: 94, parts: 'kick hat bass snare lead', chords: 3 }, { at: 112, parts: 'kick' }, { at: 118, parts: 'kick hat bass snare lead', chords: 3 },
    { at: 126, parts: 'fast' }, { at: 140, parts: 'kick hat bass snare lead', chords: 3 }, { at: 176, parts: '' },
  ],
  short: [{ at: 6, parts: 'kick hat bass snare lead' }, { at: 24, parts: 'kick hat bass snare lead', chords: 3 }, { at: 50, parts: '' }],
}
/** Notes for ../src/synth.ts, as long as the film. */
export function song(cut: Cut) {
  const n = LENGTH[cut] / 30, line = (name: keyof typeof PART) => {
    const p = name === 'bass' || name === 'lead' ? held(PART[name]) : double(PART[name]); let out = ''
    for (let i = 0; i < n * STEPS; i++) {
      const s = SECTIONS[cut].findLast(s => i >= s.at * STEPS), k = s ? i - s.at * STEPS : 0
      out += name === 'hat' && s?.parts === 'fast' ? (k % 2 ? '.' : 'x') : s?.parts.split(' ').includes(name) ? p[k % p.length] : '.'
    }
    return out
  }
  const bars = Array.from({ length: n / 2 }, (_, i) => { const s = SECTIONS[cut].findLast(s => i * 2 >= s.at), first = SECTIONS[cut].findLast(s => i * 2 >= s.at && s.parts.includes('kick')); return { vol: s?.chords ?? 0, hat: s?.parts === 'fast' ? 2 : 3, deg: CHORDS[(first ? i - first.at / 2 : 0) % 8] } })
  return {
    bpm: 240, bars: bars.length, kick: line('kick'), snare: line('snare'), hat: line('hat'), bass: line('bass'), lead: line('lead'), chords: bars.map(x => x.deg).join(' '),
    on: { kick: '7', snare: '5', hat: bars.map(x => x.hat).join(''), bass: '9', lead: '6', chords: bars.map(x => x.vol).join('') },
  }
}
/** Volume of the song from a frame on. It steps back while the second that grabs them is played, and the last one is the dead stop. */
export const duck = (cut: Cut): [number, number][] => { const at = (id: string) => SHOTS[cut].find(s => s.id === id)!, why = at('F12'), tap = why.from + (why.kind === 'piece' ? why.ping![0].f : 0); return [[0, 1], [tap, 0.3], [tap + 40, 1], [at('F25').from - 1, 0]] }

export function cues(cut: Cut, lang: Lang): Cue[] {
  const out: Cue[] = []; let n = 0
  const note = (f: number, v = 1) => out.push([f, 'riff', v, 0, RIFF[n++ % RIFF.length]])
  SHOTS[cut].forEach((s: Shot, i) => {
    if (s.in.how === 'whip') out.push([s.from - 25, 'whip', 0.16])
    if (s.kind === 'head') {
      if (i === 0) n = 0
      const count = s.text[lang].split(' ').length
      s.drop?.slice(0, count).forEach((f, k) => out.push([s.from + f, 'tick', 0.9, (k - (count - 1) / 2) * 0.2]))
      beats(s, lang).lifts.forEach(f => note(s.from + f))
    }
    if (s.kind === 'piece') {
      s.cover?.forEach(c => note(s.from + c.f, 0.9))
      if (s.note && !s.note.hue) out.push([s.from + s.note.f, 'pop', 0.9, s.note.where === 'side' ? 0.25 : 0])
      s.ping?.forEach((p, k, all) => out.push([s.from + p.f, p.sound ?? 'click', 1, p.sound ? (k - (all.length - 1) / 2) * 0.4 : 0]))
      if (s.rec === 'ask') typing(QUESTION[lang]).forEach((f, k, all) => out.push([s.from + TYPE.from + f, 'key', QUESTION[lang][k] === ' ' ? 0.7 : 1, (k / all.length - 0.5) * 0.3]))
    }
    s.sounds?.forEach(([f, ...rest]) => out.push([s.from + f, ...rest]))
    if (s.kind === 'end') {
      if (s.text) [0, 3, 6, 9].forEach(f => out.push([s.from + f, 'tick', 0.7]))
      out.push([s.from + END.mint, 'tick', 0.7], [s.from + END.hit, 'final', 0.8])
    }
  })
  return out
}
