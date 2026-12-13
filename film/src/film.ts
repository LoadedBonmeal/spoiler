// The whole film as data: texts, shots, frames. 60 frames a second, 120 beats a minute: one beat is 30 frames.
// Frames inside a shot count from the shot's own start, so the short cut can use the same shots in other places.
export type Lang = 'ro' | 'en'
export type Cut = 'film' | 'short'
export type Text = Record<Lang, string>
/** In the shot where the assistant is asked: the first letter, and the key that sends. */
export const TYPE = { from: 96, send: 234 }
export const FPS = 60, b = (beats: number) => beats * 30
export const WHIP = 25, MATCH = 18, MOVE = 36

const x = (en: string, ro: string): Text => ({ en, ro })
export const TEXT = {
  honest: x('Demo. Invented songs and acts, simulated crowd.', 'Demo. Piese și artiști inventați, public simulat.'),
  line: x('The crowd test for songs, films, ads and line-ups.', 'Testul cu fani pentru piese, filme, reclame și line-up-uri.'),
  line30: x('For labels, festivals, film studios and talent agencies.', 'Pentru case de discuri, festivaluri, filme și agenții.'),
  url: x('dauspoiler.pages.dev', 'dauspoiler.pages.dev'),
}
/** Typed into the app's assistant. Its answer is written by the app's own rules (tools/answer.ts), without a model. */
export const QUESTION: Text = x('Why did it win?', 'De ce a câștigat?')

/** A place of the camera: the part `on` (a name the recorder measured, or several) fills at most w by h film pixels, its centre at `at`. It is reached on frame `f` after a move of `move` frames. */
export interface Take { f: number; on: string; w: number; h: number; at?: [number, number]; move?: number; show?: string }
/** A bone bar over a part of the recording, lifted on frame `f`. pad: how far it reaches over the part, in film pixels. */
export interface Cover { on: string; f: number; pad?: number }
/** A small sentence beside a recording. side: right of a phone, its lines broken by hand. band: one line under a panel. From f to `to` the picture waits; then it does what the sentence says, and the note leaves, or stays until `out`.
 *  on: the part it points at. hue: the bar in a company's colour, for the one big word of a panel. */
export interface Note { f: number; to: number; out?: number; text: Text; where: 'side' | 'band'; on?: string; hue?: string }
/** A finger on the glass: a dot comes down and a ring of cells runs out from it. at: the place inside the part, 0 to 1. sound: instead of the click. */
export interface Ping { f: number; on: string; at?: [number, number]; sound?: string }
/** A sound of the shot's own: name, volume, pan, degree (tools/sound.mjs). */
export type Sound = [f: number, name: string, volume?: number, pan?: number, degree?: number]
/** How a shot begins. match: the named parts of the shot before fly into parts of this one. */
export type In = { how: 'whip' } | { how: 'match'; parts: [string, string][] } | { how: 'blur' } | { how: 'cut' }
export type Hue = 'A' | 'B' | 'C' | 'all'
interface Base { id: string; from: number; to: number; in: In; punch?: [number, Hue][]; sounds?: Sound[] }
/** keep: the words that do not lose their colour. */
export interface Head extends Base { kind: 'head'; text: Text; lift: number; drop?: number[]; stay?: boolean; keep?: number[] }
/** A piece of the app. rec, at: the recording and its frame on the shot's first frame. still: stretches of the shot in which the recording stands still, so a sentence can be read at any length without filming again.
 *  cuts: parts whose left edge is a seam in a whip. phone: it is drawn in the hand, on a phone. jolt: the frame the whole picture is knocked by a stamp. */
export interface Piece extends Base { kind: 'piece'; rec: string; at: number; cam: Take[]; still?: [number, number][]; cover?: Cover[]; cuts?: string[]; phone?: boolean; note?: Note; ping?: Ping[]; jolt?: number }
/** front: the frame on which the turning name is seen straight from the front. turn: frames for once around. It stops there once it has been around. */
export interface End extends Base { kind: 'end'; text?: Text; line: Text; front: number; turn: number }
export type Shot = Head | Piece | End

const whip = { how: 'whip' } as const, blur = { how: 'blur' } as const
const head = (id: string, at: number, beats: number, text: Text, more: Partial<Head> = {}): Head => ({ kind: 'head', id, from: b(at), to: b(at + beats), in: whip, text, lift: 0, ...more })
const piece = (id: string, at: number, beats: number, rec: string, more: Omit<Partial<Piece>, 'cam'> & { cam: Take[] }): Piece => ({ kind: 'piece', id, from: b(at), to: b(at + beats), in: whip, rec, at: 0, ...more })
/** A note beside the phone or under the panel, and whether it stays to see its sentence come true. */
const side = (f: number, to: number, on: string, en: string, ro: string, out?: number): Note => ({ f, to, out, on, where: 'side', text: x(en, ro) })
const band = (f: number, to: number, on: string, en: string, ro: string, out?: number): Note => ({ f, to, out, on, where: 'band', text: x(en, ro) })
const PHONE: [number, number] = [560, 540]
const phone = (f: number, on: string, w: number, h: number, more: Partial<Take> = {}): Take => ({ f, on, w, h, at: PHONE, ...more })
/** The whole phone, larger than the frame: its top is seen, the rest is cut by the edge. */
const top = (f: number, w: number): Take => phone(f, 'all', w, 9999, { at: [560, 60 + (w * 844) / 780] })
/** The company's stage, as large as the frame. A little higher than its middle: under it stands the sentence. */
const stage = (f = 0): Take => ({ f, on: 'all', w: 1860, h: 1080, at: [960, 490] })
// ------------------------------------------------------------- the shots. go: the frame on which the sentence has been read and the picture does it.
const play = (at: number, beats: number, go: number): Piece => piece('F06', at, beats, 'play', {
  at: 200 - go, phone: true, punch: [[0, 'B'], [go, 'B']], cam: [phone(0, 'pic+hint', 780, 900), phone(go + 36, 'hint', 600, 900, { at: [560, 700] })],
  note: side(3, go, 'pic', 'Tap the second\nthat grabs you.', 'Apeși în secunda\ncare te prinde.', b(beats)), ping: [{ f: go, on: 'pic', at: [0.6, 0.45] }], sounds: [[go, 'riff', 1, 0, 8]],
})
const slip = (at: number, beats: number): Piece => piece('F09', at, beats, 'slip', {
  in: blur, phone: true, punch: [[150, 'B']], still: [[40, 80]], cam: [top(0, 560)],
  note: side(3, 91, 'pulse', 'You earn points:\nPulse.', 'Strângi puncte:\nPuls.', b(beats)), sounds: [[8, 'tick'], [16, 'tick'], [24, 'tick'], [150, 'good']],
})
const counted = (at: number, beats: number, go = 126): Piece => piece('F15', at, beats, 'counted', {
  still: [[0, go]], cam: [stage()], note: band(3, go, '', 'SPOILER counts only those who listened.', 'SPOILER numără doar cine a ascultat.', b(beats)),
  punch: [[go + 28, 'B']], sounds: [...[8, 18, 28, 38].map((f): Sound => [go + f, 'tick', 0.9, 0.3]), [go + 28, 'kick']],
})
const verdict = (at: number, beats: number, hit: number, read: [number, number]): Piece => piece('F18', at, beats, 'verdict', {
  still: [[0, hit]], jolt: hit + 2, cam: [stage(), { f: hit + 74, on: 'todo', w: 1300, h: 600, at: [960, 440], move: 44, show: 'todo' }], note: band(read[0], read[1], '', 'A fixed rule decides. Not the AI.', 'Decide o regulă fixă. Nu AI-ul.', b(beats)), punch: [[hit + 2, 'all']], sounds: [[hit + 2, 'hit']],
})
const task = (at: number, beats: number, go: number): Piece => piece('F21', at, beats, 'task', {
  still: [[0, go]], cam: [phone(0, 'all', 700, 900, { at: [560, 500] })], note: side(3, go, 'ok', 'It prepares the next\ntest. You confirm.', 'Pregătește testul\nurmător. Tu confirmi.', b(beats)), ping: [{ f: go, on: 'ok' }], punch: [[go + 12, 'all']], sounds: [[go + 12, 'good']],
})
/** A company's own scene. */
const own = (id: string, at: number, rec: string, word: Text, hue: string, degree: number): Piece => piece(id, at, 4, rec, {
  cam: [stage()], note: { f: 3, to: 120, where: 'band', text: word, hue }, punch: [[0, 'all']], sounds: [[0, 'kick'], [0, 'riff', 1, 0, degree]],
})
const KNOW = x('KNOW BEFORE YOU RELEASE.', 'AFLI ÎNAINTE SĂ LANSEZI.'), BEFORE = x('SPOILER ASKS THE FANS BEFORE.', 'SPOILER ÎNTREABĂ FANII ÎNAINTE.')
const end = (at: number, line: Text): End => ({ kind: 'end', id: 'F25', from: b(at), to: b(at + 10), in: { how: 'cut' }, text: KNOW, line, front: 90, turn: 180 })

export const SHOTS: Record<Cut, Shot[]> = {
  film: [
    head('F01', 0, 6, x('SONG OUT. MONEY SPENT.', 'PIESĂ LANSATĂ. BANI CHELTUIȚI.'), { in: { how: 'cut' }, lift: 24, drop: [4, 8, 12, 16], punch: [[0, 'A']], sounds: [[24 + 45, 'soft']] }),
    head('F02', 6, 8, x('ONLY NOW YOU SEE IF IT WORKS.', 'ABIA ACUM AFLI DACĂ PRINDE.')),
    head('F03', 14, 6, BEFORE, { keep: [-1], punch: [[0, 'all']], sounds: [[0, 'hit']] }),
    piece('F04', 20, 8, 'door', { cam: [{ f: 0, on: 'code', w: 690, h: 690, at: [960, 420] }], note: band(12, 222, 'code', 'Scan the code. No account, no app.', 'Scanezi codul. Fără cont sau aplicație.'), sounds: [[210, 'rise', 0.7]] }),
    piece('F05', 28, 6, 'card', { in: { how: 'match', parts: [['code', 'card']] }, phone: true, cam: [top(0, 640)], note: side(6, 150, 'go', 'Three new songs.\nYou listen.', 'Trei piese noi.\nLe asculți.', b(6)), ping: [{ f: 150, on: 'go' }], sounds: [[0, 'kick']] }),
    play(34, 8, 165),
    piece('F07', 42, 6, 'choose', { phone: true, punch: [[126, 'B']], still: [[0, 126]], cam: [phone(0, 'rows', 600, 900, { at: [560, 600] })], note: side(3, 126, 'rB', 'Pick your\nfavourite.', 'Alegi piesa\npreferată.', b(6)), ping: [{ f: 126, on: 'rB' }] }),
    piece('F08', 48, 6, 'guess', { in: blur, phone: true, punch: [[146, 'B']], still: [[0, 146]], cam: [phone(0, 'asks', 600, 900, { at: [560, 600] })], note: side(3, 146, 'most', 'Guess: will others\nchoose it too?', 'Ghicești: o aleg\nși ceilalți?', b(6)), ping: [{ f: 146, on: 'most' }], sounds: [[150, 'tick'], [154, 'tick']] }),
    slip(54, 6),
    piece('F10', 60, 6, 'mine', { in: { how: 'match', parts: [['pulse', 'pulse']] }, phone: true, still: [[0, 116]], cam: [phone(0, 'pulse+r1', 640, 900)], note: side(3, 116, 'get', 'Pulse gets you\nrewards.', 'Cu Puls iei\nrecompense.', b(6)), ping: [{ f: 116, on: 'get' }], sounds: [[124, 'good']] }),

    head('F11', 66, 6, x('THE COMPANY SEES IT AT ONCE.', 'COMPANIA VEDE TOTUL PE LOC.')),
    piece('F12', 72, 10, 'why', { still: [[60, 200]], cam: [stage(), { f: 206, on: 'row', w: 1500, h: 900, at: [960, 440], show: 'row' }], note: band(44, 210, '', 'This is the second they tapped.', 'Secunda în care au apăsat.', b(10)), ping: [{ f: 60, on: 'peak', sound: 'tick' }, { f: 210, on: 'peak' }], punch: [[20, 'B'], [210, 'B']], sounds: [[20, 'kick']] }),
    piece('F13', 82, 6, 'who', { cam: [stage()], note: band(12, 130, '', 'Who likes what, by age.', 'Cine ce preferă, pe vârste.', b(6)), ping: [{ f: 70, on: 'g1', sound: 'tick' }, { f: 100, on: 'g2', sound: 'tick' }], punch: [[0, 'A']] }),
    head('F14', 88, 6, x('A POLL COUNTS EVERY CLICK.', 'UN SONDAJ NUMĂRĂ ORICE CLIC.'), { punch: [[0, 'C']] }),
    counted(94, 8),
    piece('F16', 102, 10, 'stairs', { still: [[0, 150]], cam: [stage()], note: band(3, 150, '', 'Together, these three bring the most fans.', 'Împreună, acești trei aduc cei mai mulți fani.', b(10)), punch: [[150, 'A'], [180, 'B'], [210, 'C']], sounds: [150, 180, 210].flatMap((f, i): Sound[] => [[f, 'kick'], [f, 'riff', 1, 0, [3, 5, 7][i]]]) }),
    head('F17', 112, 6, x('INVEST. REWORK. OR DROP.', 'INVESTEȘTI. REFACI. SAU RENUNȚI.'), { keep: [0, 1, 3] }),
    verdict(118, 8, 16, [44, 240]),

    piece('F19', 126, 8, 'ask', { still: [[0, 35], [60, TYPE.from]], cam: [stage(), { f: 104, on: 'bar', w: 1250, h: 420, at: [960, 600], show: 'box', move: 40 }], note: band(3, 90, '', 'Ask the assistant.', 'Întreabă asistentul.', 116), ping: [{ f: 36, on: 'orb' }], sounds: [[TYPE.send, 'click']] }),
    piece('F20', 134, 7, 'answer', { in: blur, cam: [phone(0, 'all', 800, 900, { at: [540, 480] })], note: side(12, 210, 'chart', 'It explains.\nCode does the counting.', 'Explică. Cifrele\nle numără codul.'), punch: [[0, 'all']] }),
    task(141, 7, 140),

    head('F22', 148, 6, x('EVERY COMPANY GETS ITS OWN PANEL.', 'FIECARE COMPANIE ARE PANOUL EI.')),
    own('F23a', 154, 'b-label', x('LABEL', 'CASĂ DE DISCURI'), '#ff4fa3', 3), own('F23b', 158, 'b-fest', x('FESTIVAL', 'FESTIVAL'), '#9b8cff', 5),
    own('F23c', 162, 'b-film', x('FILM', 'FILM'), '#e8b464', 7), { ...own('F23d', 166, 'b-agency', x('AGENCY', 'AGENȚIE'), '#ff7a90', 8), sounds: [[0, 'kick'], [0, 'riff', 1, 0, 8], [60, 'rise']] },
    head('F24', 170, 6, KNOW, { stay: true }),
    end(176, TEXT.line),
  ],
  short: [
    head('F03', 0, 6, BEFORE, { in: { how: 'cut' }, lift: 15, keep: [-1], punch: [[0, 'all']] }),
    play(6, 6, 130), { ...slip(12, 6), in: whip },
    piece('F12', 18, 6, 'why', { at: 60, still: [[0, 120]], cam: [stage(), { f: 126, on: 'row', w: 1500, h: 900, at: [960, 440], show: 'row' }], note: band(3, 120, '', 'This is the second they tapped.', 'Secunda în care au apăsat.', b(6)), ping: [{ f: 130, on: 'peak' }], punch: [[0, 'B'], [130, 'B']] }),
    counted(24, 7), verdict(31, 7, 6, [12, 210]), task(38, 7, 156),
    head('F24', 45, 5, KNOW, { stay: true }), end(50, TEXT.line30),
  ],
}
export const LENGTH: Record<Cut, number> = { film: b(186), short: b(60) }
/** The line that says it is a demo stands from the first crowd number to the last. */
export const crowd = (cut: Cut): [number, number][] => { const at = (id: string) => SHOTS[cut].find(s => s.id === id), door = at('F04'); return [...(door ? [[door.from, door.to] as [number, number]] : []), [at('F12')!.from, SHOTS[cut].filter(s => s.kind === 'piece').at(-1)!.to]] }

// ------------------------------------------------------------- headlines
export const STEP = 15                       // one word every half beat
export const words = (t: string) => t.split(/\s+/)
/** Frames of a headline, from the shot's start: each word's lift, all words done, the colour begins to go, all of it gone. */
export const beats = (h: { text: Text; lift: number }, lang: Lang) => {
  const n = words(h.text[lang]).length, lifts = Array.from({ length: n }, (_, i) => h.lift + i * STEP), full = h.lift + n * STEP
  return { lifts, full, drain: full + 18, clean: full + 18 + n * 4 }
}

// ------------------------------------------------------------- the question, as it is typed
/** When each letter is typed, from the first one on: 5 to 8 frames apart, uneven, a breath after the second word, the last one in time for `send`. Always the same. */
export const typing = (q: string) => {
  let seed = 11, at = 0
  const raw = [...q].map((_, i) => { const now = at; seed = (seed * 16807) % 2147483647; at += q.slice(0, i + 1).split(' ').length === 3 && q[i] === ' ' ? 10 : 5 + (seed % 4); return now }), fit = Math.min(1, (TYPE.send - TYPE.from - 54) / raw.at(-1)!)
  return raw.map(f => Math.round(f * fit))
}

// ------------------------------------------------------------- the end, in frames from the shot's start (dead stop at 0, the hit at 60)
export const END = { fall: 0, fly: 15, land: 36, stubs: [36, 38, 40, 42], mint: 45, hit: 60, line: 60, url: 78, still: 120 }

// ------------------------------------------------------------- the two rules nobody may break by accident: time to read, and the words that do not belong to this product
// A sentence stands for as long as it takes to read. The picture may do what it says once two thirds of it are read, never before.
const NEVER = /\b(bets?|wager\w*|odds|stakes?|all in|pariu\w*|miz[ăae]\w*|cot[ăae])\b/iu
for (const cut of ['film', 'short'] as const) for (const [i, s] of SHOTS[cut].entries()) for (const lang of ['en', 'ro'] as const) {
  if (s.from !== (SHOTS[cut][i - 1]?.to ?? 0)) throw new Error(`${cut} ${s.id}: a gap before it`)
  const [text, given] = s.kind === 'head' ? [s.text[lang], s.to - s.from - s.lift] : s.kind === 'end' ? [s.line[lang], s.to - s.from - END.line] : [s.note?.text[lang] ?? '', s.note ? Math.min((s.note.out ?? s.note.to) - s.note.f, (s.note.to - s.note.f) * 1.5) : 1e9], need = words(text).length * 0.35 + 0.8
  if (given / FPS < need - 0.001) throw new Error(`${cut} ${s.id} ${lang}: "${text}" needs ${need.toFixed(2)} s, it has ${(given / FPS).toFixed(2)}`)
  if (NEVER.test(text)) throw new Error(`${cut} ${s.id} ${lang}: a word that is not ours in "${text}"`)
}
