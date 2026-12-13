import type { Text } from './game.ts'
import type { Media } from './pulse.ts'

/**
 * Everything the demo rooms play or show: songs as notes, films as shots, posters as names of a picture.
 * No recording, no footage, no voice. The browser plays and draws it; the server only needs the lengths
 * and, for "what happens at this second", which tracks come in where.
 */
export interface Song {
  name: Text
  bpm: number; root: number; scale: 'minor' | 'major' | 'phrygian' | 'dorian'; bars: number
  kick: string; snare: string; hat: string        // 16 steps a bar: x hit, . rest
  bass: string; lead: string                      // scale degrees 1 to 9, - holds, . rest
  wave: OscillatorType; chords: string            // one degree a bar
  on: Record<'kick' | 'snare' | 'hat' | 'bass' | 'lead' | 'chords', string>   // loudness 0 to 9 of each track, one digit a bar
}
type OscillatorType = 'sawtooth' | 'square' | 'triangle' | 'sine'
export const SHOTS = ['run', 'door', 'face', 'laugh', 'crowd', 'hands', 'sea', 'letter', 'cut', 'text'] as const
export type Shot = [second: number, shot: (typeof SHOTS)[number], words?: Text]
export interface Film { name: Text; dur: number; bed: string; shots: Shot[] }      // bed: the song under it
const x = (en: string, ro = en): Text => ({ en, ro })

export const SONGS: Record<string, Song> = {
  // Paper Thunder: four bars of rising pad and hats, everything drops in bar 5.
  'paper-thunder': { name: x('Paper Thunder'), bpm: 140, root: 38, scale: 'minor', bars: 8, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1-..1-..3-..1-..', lead: '5.8.5.4.3.4.5.8.7.5.4.5.3.4.5-..', wave: 'sawtooth', chords: '1 1 6 7 1 6 3 7', on: { kick: '00009999', snare: '00009999', hat: '01359999', bass: '00009999', lead: '00009999', chords: '34680000' } },
  // 4 A.M. Taxi: slow, dry and level; the riff is there from the first bar.
  '4am-taxi': { name: x('4 A.M. Taxi'), bpm: 84, root: 37, scale: 'dorian', bars: 4, kick: 'x.........x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: '1-----..1-..3---', lead: '5.5.7.5...3.5...5.5.7.8...7.5...', wave: 'square', chords: '1 1 6 5', on: { kick: '7777', snare: '5555', hat: '3333', bass: '9999', lead: '6666', chords: '2222' } },
  // Say It in Neon: two bars of verse, the sing-along chorus enters in bar 3.
  'say-it-in-neon': { name: x('Say It in Neon'), bpm: 120, root: 36, scale: 'major', bars: 6, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1.1.1.1.5.5.5.5.', lead: '5-5-3-1-2-2-..3.5-5-3-1-2-3-1---', wave: 'sawtooth', chords: '1 5 6 4 1 5', on: { kick: '669999', snare: '009999', hat: '369999', bass: '669999', lead: '009999', chords: '666666' } },
  // Sped Up / Accelerat: the same chorus faster and brighter, from bar 3.
  'neon-fast': { name: x('Neon, sped up', 'Neon, accelerat'), bpm: 150, root: 38, scale: 'major', bars: 8, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '1.1.1.1.5.5.5.5.', lead: '5-5-3-1-2-2-..3.5-5-3-1-2-3-1---', wave: 'square', chords: '1 5 6 4 1 5 6 4', on: { kick: '99999999', snare: '99999999', hat: '99999999', bass: '99999999', lead: '00999999', chords: '44444444' } },
  // Stripped / Acustic: no drums, pad and bass only, the tune enters alone in bar 3.
  'neon-bare': { name: x('Neon, stripped', 'Neon, acustic'), bpm: 96, root: 36, scale: 'major', bars: 4, kick: '................', snare: '................', hat: '................', bass: '1-------5-------', lead: '5-5-3-1-2-2-..3.5-5-3-1-2-3-1---', wave: 'triangle', chords: '1 5 6 4', on: { kick: '0000', snare: '0000', hat: '0000', bass: '5555', lead: '0099', chords: '7777' } },
  // Slow Burn / Foc mocnit: grows a little every bar, fullest in bar 4.
  'slow-burn': { name: x('Slow Burn', 'Foc mocnit'), bpm: 90, root: 38, scale: 'minor', bars: 4, kick: 'x.......x.......', snare: '................', hat: '....x.......x...', bass: '1-------6-------', lead: '..5---3---1-2---..5---3---5-8---', wave: 'triangle', chords: '1 6 3 7', on: { kick: '3579', snare: '0000', hat: '0357', bass: '3579', lead: '0579', chords: '5679' } },
  // Last Rave / Ultimul rave: one bar of kick, then flat out to the end.
  'last-rave': { name: x('Last Rave', 'Ultimul rave'), bpm: 140, root: 33, scale: 'phrygian', bars: 6, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1.1.1.1.1.1.2.2.', lead: '8.5.8.5.7.5.3.5.8.5.8.5.9.8.7.5.', wave: 'sawtooth', chords: '1 1 2 1 1 2', on: { kick: '599999', snare: '099999', hat: '599999', bass: '599999', lead: '099999', chords: '000000' } },
  // The Singalong / Cântăm toți: marching verse, the tune everybody knows from bar 3.
  'singalong': { name: x('The Singalong', 'Cântăm toți'), bpm: 110, root: 43, scale: 'major', bars: 6, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '................', bass: '1-1-4-4-5-5-1-1-', lead: '3-3-4-5-5-4-3-2-1-1-2-3-3--22---', wave: 'square', chords: '1 4 5 1 4 5', on: { kick: '777777', snare: '007777', hat: '000000', bass: '777777', lead: '009999', chords: '666666' } },
  // The Ballad / Balada: no drums, slow, the high note lands in bar 3.
  'ballad': { name: x('The Ballad', 'Balada'), bpm: 72, root: 45, scale: 'major', bars: 4, kick: '................', snare: '................', hat: '................', bass: '1---------------', lead: '3---5---8---7-5-6---5---3-------', wave: 'triangle', chords: '1 4 6 5', on: { kick: '0000', snare: '0000', hat: '0000', bass: '4444', lead: '5799', chords: '6789' } },
  // The Clapback / Replica: loud from the first beat, hook in bar 1, thinner at the end.
  'clapback': { name: x('The Clapback', 'Replica'), bpm: 96, root: 40, scale: 'phrygian', bars: 4, kick: 'x..x..x.....x...', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.', bass: '1..1..3.1..1..7.', lead: '5.5.5.3.5.5.7.5.', wave: 'square', chords: '1 1 2 1', on: { kick: '9999', snare: '9999', hat: '6666', bass: '9999', lead: '9966', chords: '0000' } },
  // The Summer One / Cea de vară: light intro, dance chorus from bar 3.
  'summer-one': { name: x('The Summer One', 'Cea de vară'), bpm: 118, root: 47, scale: 'major', bars: 6, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1.1.6.6.4.4.5.5.', lead: '5-6-5-3-2-3-5---5-6-5-8-7-5-3---', wave: 'sawtooth', chords: '1 6 4 5 1 6', on: { kick: '779999', snare: '009999', hat: '579999', bass: '779999', lead: '009999', chords: '666666' } },
}
export const FILMS: Record<string, Film> = {
  't-chase': { name: x('The Chase', 'Urmărirea'), dur: 8000, bed: 'last-rave', shots: [[0, 'run'], [5, 'cut'], [5.2, 'door'], [7, 'text', x('RUN', 'FUGI')]] },
  't-letter': { name: x('The Letter', 'Scrisoarea'), dur: 8000, bed: 'slow-burn', shots: [[0, 'letter'], [4.5, 'face'], [7, 'text', x('READ IT', 'CITEȘTE')]] },
  't-laugh': { name: x('The Laugh', 'Râsul'), dur: 8000, bed: 'clapback', shots: [[0, 'face'], [2, 'laugh'], [5, 'crowd'], [7, 'text', x('HA')]] },
  't-crowd': { name: x('The Crowd', 'Mulțimea'), dur: 8000, bed: 'clapback', shots: [[0, 'crowd'], [4, 'face'], [6, 'crowd'], [7.2, 'text', x('US', 'NOI')]] },
  't-drop': { name: x('The Drop', 'Drop-ul'), dur: 8000, bed: 'last-rave', shots: [[0, 'crowd'], [3, 'cut'], [3.1, 'hands'], [7, 'text', x('DROP')]] },
  't-morning': { name: x('The Morning After', 'A doua zi'), dur: 8000, bed: 'slow-burn', shots: [[0, 'sea'], [6, 'text', x('SEE YOU', 'PE CURÂND')]] },
  'ad-dare': { name: x('The Dare', 'Provocarea'), dur: 6000, bed: 'clapback', shots: [[0, 'run'], [2.5, 'cut'], [3, 'hands'], [5, 'text', x('DARE YOU', 'AI CURAJ?')]] },
  'ad-dayoff': { name: x('The Day Off', 'Ziua liberă'), dur: 6000, bed: 'ballad', shots: [[0, 'sea'], [3, 'face'], [5, 'text', x('TAKE IT', 'IA-ȚI LIBER')]] },
}
export const POSTERS: Record<string, { name: Text; words?: Text }> = {
  'p-face': { name: x('The Face', 'Chipul') },
  'p-door': { name: x('The Door', 'Ușa'), words: x("Don't open it.", 'Nu deschide.') },
  'p-cast': { name: x('The Whole Cast', 'Toată distribuția'), words: x('The Last Good Summer', 'Ultima vară bună') },
}

export const lengthOf = (s: Song) => Math.round((s.bars * 240_000) / s.bpm)
/** The material as a question refers to it. */
export function code(id: string): Media {
  const dur = SONGS[id] ? lengthOf(SONGS[id]) : FILMS[id]?.dur ?? (POSTERS[id] ? 3000 : 0)
  if (!dur) throw new Error(`no such material: ${id}`)
  return { src: 'code', id, dur }
}
/** Everything the host can pick for a kind of test. */
export const demos = (kind: string): { id: string; name: Text }[] =>
  Object.entries(kind === 'hook' ? SONGS : kind === 'poster' ? POSTERS : kind === 'teaser' || kind === 'duel' ? FILMS : {}).filter(([id]) => kind !== 'teaser' || id.startsWith('t-')).map(([id, m]) => ({ id, name: m.name }))

/** What starts or gets clearly louder in the bar that holds this second, or the shot that runs there. */
export function eventAt(id: string, ms: number): { bar: number; tracks: (keyof Song['on'])[] } | { shot: Shot[1]; since: number } | null {
  const s = SONGS[id], f = FILMS[id]
  if (f) { const at = f.shots.filter(([t]) => t * 1000 <= ms).at(-1)!; return { shot: at[1], since: at[0] } }
  if (!s) return null
  const b = Math.min(s.bars - 1, Math.floor((ms * s.bpm) / 240_000)), loud = (t: keyof Song['on'], i: number) => (i < 0 ? 0 : Number(s.on[t][i % s.on[t].length]))
  return { bar: b + 1, tracks: (Object.keys(s.on) as (keyof Song['on'])[]).filter(t => (t === 'bass' || t === 'lead' || t === 'chords' || s[t].includes('x')) && loud(t, b) >= loud(t, b - 1) + 3) }
}
