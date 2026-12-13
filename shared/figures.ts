// The charts an answer can carry. The model may ask for one by name; our code checks it, and the screen draws it from live numbers.
import { inText, people, planOf } from './brief.ts'
import { backing, count, kFactor, pct, points, SURE, type Lang, type Market, type Snapshot } from './game.ts'
import { eventAt, SONGS } from './material.ts'

export const FIGURES = ['line', 'heads', 'trusted', 'moments', 'groups', 'reach', 'tree', 'ears', 'zero', 'makers', 'pair', 'plan'] as const
export type FigureKind = (typeof FIGURES)[number]
export interface Figure { kind: FigureKind; market: string | null; arg?: 'age' | 'type'; other?: string }
/** A point the host touched. i: step of the line, column or zone of the moments, act of the reach. o: option. g: group. fan: code. Without any of them: the whole chart. */
export interface About extends Figure { i?: number; o?: number; g?: number; fan?: string }

const calls = (m: Market) => m.outcomes.reduce((a, o) => a + o.backers, 0)
/** Is there something to draw? */
export function drawable(f: Figure, s: Snapshot): boolean {
  const m = s.markets.find(x => x.id === f.market), r = m?.pulse
  switch (f.kind) {
    case 'tree': return s.kpi.invited > 0
    case 'ears': return s.ears.length > 0
    case 'zero': return s.spreaders.length > 0
    case 'makers': return s.makers.length > 0
    case 'plan': return planOf(s).length > 1
    case 'line': case 'heads': return !!m && calls(m) > 0
    case 'trusted': return !!r && r.trusted > 0
    case 'moments': return !!r && m!.kind !== 'plain' && m!.kind !== 'lineup' && r.peak.some(p => p !== null)
    case 'groups': return !!r && r.seg[f.arg ?? 'age'].length > 1
    case 'reach': return !!r?.reach
    case 'pair': { const b = s.markets.find(x => x.id === f.other); return !!m && !!b && m !== b && calls(m) > 0 && calls(b) > 0 }
  }
}

const MARK = new RegExp(`\\[\\[\\s*(${FIGURES.join('|')})(?:\\s+q(1[0-2]|[1-9]))?(?:\\s+(?:q(1[0-2]|[1-9])|(age|type)))?\\s*\\]\\]`, 'i')
/** Takes the markers out of a piece of text. Unknown ones go too: nobody should read "[[". */
export function cut(text: string, s: Snapshot, onScreen: string | null): { text: string; figures: Figure[] } {
  const figures: Figure[] = []
  const left = text.replace(/\[\[[^\]\n]*\]\]\s*/g, all => {
    const m = all.match(MARK)
    if (m) {
      const f: Figure = { kind: m[1].toLowerCase() as FigureKind, market: m[2] ? s.markets[Number(m[2]) - 1]?.id ?? null : onScreen }
      if (m[4]) f.arg = m[4].toLowerCase() as 'age' | 'type'
      if (m[3]) f.other = s.markets[Number(m[3]) - 1]?.id
      if (drawable(f, s)) figures.push(f)
    }
    return ''
  })
  return { text: left, figures }
}

const TRACK: Record<string, [string, string]> = { kick: ['the kick', 'toba mare'], snare: ['the snare', 'toba mică'], hat: ['the hi-hat', 'cinelul'], bass: ['the bass', 'basul'], lead: ['the tune', 'melodia'], chords: ['the chords', 'acordurile'] }
const SHOT: Record<string, [string, string]> = { run: ['the chase', 'urmărirea'], door: ['the door opens', 'se deschide ușa'], face: ['a close-up of a face', 'un prim-plan'], laugh: ['the laugh', 'râsul'], crowd: ['the crowd', 'mulțimea'], hands: ['the hands go up', 'se ridică mâinile'], sea: ['the sea', 'marea'], letter: ['the letter', 'scrisoarea'], cut: ['the hard cut', 'tăietura'], text: ['the title', 'titlul'] }
const ZONE: [string, string][] = [['top left', 'stânga sus'], ['top centre', 'sus, la mijloc'], ['top right', 'dreapta sus'], ['upper left', 'stânga, deasupra mijlocului'], ['just above the middle', 'chiar deasupra mijlocului'], ['upper right', 'dreapta, deasupra mijlocului'], ['lower left', 'stânga, sub mijloc'], ['just below the middle', 'chiar sub mijloc'], ['lower right', 'dreapta, sub mijloc'], ['bottom left', 'stânga jos'], ['bottom centre', 'jos, la mijloc'], ['bottom right', 'dreapta jos']]
export const zoneName = (z: number, lang: Lang) => ZONE[z]?.[lang === 'ro' ? 1 : 0] ?? ''
const list = (a: string[], lang: Lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${lang === 'ro' ? 'și' : 'and'} ${a.at(-1)}`)
/** What the piece does at this second, if it is one of ours: an uploaded file is never looked into. */
export function atSecond(m: Market, o: number, sec: number, lang: Lang): string | null {
  const x = m.outcomes[o]?.media, l = lang === 'ro' ? 1 : 0
  if (x?.src !== 'code') return null
  const e = eventAt(x.id, sec * 1000)
  if (!e) return null
  if ('shot' in e) return l ? `pe ecran: ${SHOT[e.shot][1]}` : `on screen: ${SHOT[e.shot][0]}`
  const t = e.tracks.map(k => TRACK[k][l]), bars = SONGS[x.id].bars
  if (e.bar === 1 && t.length) return l ? `începe cu ${list(t, lang)}` : `it opens with ${list(t, lang)}`
  return t.length ? (l ? `în măsura ${e.bar} din ${bars} intră ${list(t, lang)}` : `in bar ${e.bar} of ${bars}, ${list(t, lang)} come${t.length > 1 ? '' : 's'} in`) : (l ? `în măsura ${e.bar} din ${bars} nu intră nimic nou` : `nothing new comes in during bar ${e.bar} of ${bars}`)
}

const second = (n: number, lang: Lang) => (lang === 'ro' ? String(n).replace('.', ',') : String(n))
/** What a fan answered to "Will the other fans choose it too?", in the order of SURE. */
const OTHERS: [string, string][] = [['only a few of the others', 'doar câțiva dintre ceilalți'], ['about half of the others', 'cam jumătate dintre ceilalți'], ['almost all the others', 'aproape toți ceilalți']]
/** The point the host touched, in plain sentences worked out here. Null if it is not there any more. */
export function pointOf(a: About, s: Snapshot, lang: Lang): string | null {
  const m = s.markets.find(x => x.id === a.market), r = m?.pulse, ro = lang === 'ro', T = (en: string, rom: string) => (ro ? rom : en), name = (o: number) => inText(m!.outcomes[o], lang)
  const o = a.o !== undefined && m?.outcomes[a.o] ? a.o : null, i = a.i
  if (a.fan !== undefined) {
    const f = s.tree.find(x => x.c === a.fan), host = f?.p && s.tree.find(x => x.c === f.p), kids = s.tree.filter(x => x.p === a.fan).length
    if (!f) return null
    const x = s.spreaders.find(y => y.code === a.fan), e = s.ears.find(y => y.code === a.fan), k = s.makers.find(y => y.code === a.fan)
    return [
      host ? T(`${f.h} came in through ${host.h}.`, `${f.h} a venit prin ${host.h}.`) : T(`${f.h} came alone.`, `${f.h} a venit fără invitație.`),
      x ? T(`They brought ${x.direct} friends directly and ${x.reach} people along the whole chain.`, `A adus direct ${x.direct}, iar cu tot cu prietenii lor ${x.reach}.`) : kids ? T(`They brought ${count('en', kids, String(kids), 'friend', 'friends')}.`, `A adus ${count('ro', kids, String(kids), 'prieten', 'prieteni')}.`) : T('They have brought nobody yet.', 'Încă n-a adus pe nimeni.'),
      e ? T(`Closed questions where they chose the real winner: ${e.hits} of ${e.n}. They chose ${e.best.name.en} while the fans' guess was at ${pct(e.best.p)}%.`, `Întrebări închise la care a ales câștigătorul adevărat: ${e.hits} din ${e.n}. A ales ${inText(e.best, 'ro')} când fanii îi dădeau ${pct(e.best.p)}%.`) : '',
      k ? T(`They earned ${k.pulse} Pulse by listening and giving feedback.`, `A câștigat ${k.pulse} Puls ascultând și dând feedback.`) : '',
    ].filter(Boolean).join(' ')
  }
  if (!m) return null
  if (a.kind === 'line' && i !== undefined && m.history[i]) {
    const now = m.history[i], was = m.history[i - 1] ?? [now[0], 1 / 3, 1 / 3, 1 / 3], up = [1, 2, 3].sort((x, y) => now[y] - was[y] - (now[x] - was[x]))[0]
    const sure = -m.b * Math.log((1 - now[up]) / (1 - was[up])), k = SURE.reduce((a, x, j) => (Math.abs(x - sure) < Math.abs(SURE[a] - sure) ? j : a), 0), near = m.history.filter(h => Math.abs(h[0] - now[0]) <= 30_000).length
    const first = (h: readonly number[]) => [1, 2, 3].reduce((x, y) => (h[y] > h[x] ? y : x)), time = new Date(now[0]).toLocaleTimeString('ro-RO', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' })
    const flat = pct(now[up]) === pct(was[up])
    return [
      flat ? T(`At ${time} one fan chose ${name(up - 1)}, and the fans' guess stayed at ${pct(now[up])}%.`, `La ${time}, un fan a ales ${name(up - 1)}, iar „Ce cred fanii” a rămas la ${pct(now[up])}%.`)
        : T(`At ${time} one fan chose ${name(up - 1)} and expected ${OTHERS[k][0]} to choose it too. The fans' guess went from ${pct(was[up])}% to ${pct(now[up])}%.`, `La ${time}, un fan a ales ${name(up - 1)} și a zis că așa vor alege ${OTHERS[k][1]}. „Ce cred fanii” a urcat de la ${pct(was[up])}% la ${pct(now[up])}%.`),
      near > 1 ? T(`${near} answers came within half a minute of it.`, `La cel mult jumătate de minut distanță au venit ${count('ro', near, String(near), 'răspuns', 'răspunsuri')}.`) : T('It stood alone: no other answer within half a minute.', 'A fost singurul răspuns din acea jumătate de minut.'),
      first(now) !== first(was) ? T(`It changed the leader: ${name(first(now) - 1)} passed ${name(first(was) - 1)}.`, `A schimbat liderul: ${name(first(now) - 1)} a trecut peste ${name(first(was) - 1)}.`) : T(`The leader stayed ${name(first(now) - 1)}.`, `Liderul a rămas ${name(first(now) - 1)}.`),
    ].join(' ')
  }
  if (a.kind === 'heads' && o !== null) {
    const x = m.outcomes[o], h = pct(backing(m, x)), p = pct(x.p)
    return `${T(`${h}% of fans chose ${name(o)}, and the fans' guess is ${p}%.`, `${h}% dintre fani au ales ${name(o)}, iar „Ce cred fanii” e la ${p}%.`)} ${h > p ? T(`That is ${points('en', h - p)} more than fans expected: many chose it, but they were less sure that the others would too.`, `Adică au ales așa mai mulți decât credeau fanii, cu ${points('ro', h - p)}: n-au fost însă la fel de siguri că o fac și ceilalți.`) : h < p ? T(`That is ${points('en', p - h)} less than fans expected: those who chose it were surer than the rest that the others would too.`, `Adică au ales așa mai puțini decât credeau fanii, cu ${points('ro', p - h)}: ei au fost însă mai siguri decât restul că o fac și ceilalți.`) : T('Fans chose it exactly as often as they expected.', 'Au ales așa exact câți credeau fanii.')}`
  }
  if (a.kind === 'trusted' && o !== null && r) {
    const x = pct(r.heads[o]), y = pct(r.headsT[o]), out = Object.values(r.left).reduce((p, q) => p + q, 0)
    return T(`${name(o)} has ${x}% of all fans and ${y}% of trusted fans. ${out} of ${r.n} fans were left out, mostly because they answered too fast.`, `${name(o)} are ${x}% dintre toți fanii și ${y}% dintre fanii de încredere. Scoși: ${out} din ${count('ro', r.n, String(r.n), 'fan', 'fani')}, mai ales pentru că au răspuns prea repede.`)
  }
  if (a.kind === 'moments' && r && o !== null && i !== undefined && r.heat[o]?.[i] !== undefined) {
    const h = pct(r.heat[o][i]), top = h === 100
    if (m.kind === 'poster') return T(`${h}% of the strongest spot's marks on ${name(o)} are here, ${zoneName(i, lang)}.${top ? ' It is what most fans see first.' : ` Most fans look ${zoneName(r.heat[o].indexOf(1), lang)} first.`}`, `Zona asta, ${zoneName(i, lang)}, a primit ${h}% din atingerile celei mai puternice zone de pe ${name(o)}.${top ? ' Asta văd întâi cei mai mulți fani.' : ` Cei mai mulți se uită întâi ${zoneName(r.heat[o].indexOf(1), lang)}.`}`)
    if (!m.outcomes[o].media) return T(`${name(o)} has nothing to play.`, `La ${name(o)} nu e nimic de ascultat sau de văzut.`)
    const at = Math.round((((i + 0.5) * m.outcomes[o].media!.dur) / r.heat[o].length) / 100) / 10, what = atSecond(m, o, at, lang)
    return `${T(`Second ${at} of ${name(o)}${what ? `: ${what}` : ''}.`, `Secunda ${second(at, lang)} din ${name(o)}${what ? `: ${what}` : ''}.`)} ${top ? T('It is the strongest moment: more fans marked it than any other.', 'E cel mai puternic moment: l-au marcat mai mulți fani decât pe oricare altul.') : h ? T(`It drew ${h}% of the marks of the strongest moment, which is second ${r.peak[o]}.`, `A primit ${h}% din marcajele celui mai puternic moment, care e secunda ${second(r.peak[o] ?? 0, lang)}.`) : T(`Nobody marked it. The strongest moment is second ${r.peak[o]}.`, `Nu l-a marcat nimeni. Cel mai puternic moment e secunda ${second(r.peak[o] ?? 0, lang)}.`)}`
  }
  if (a.kind === 'groups' && r && a.g !== undefined) {
    const by = a.arg ?? 'age', g = r.seg[by].find(x => x.g === a.g)
    if (!g) return null
    const best = (h: number[]) => h.indexOf(Math.max(...h)), mine = best(g.heads), all = best(r.headsT), who = people(by, g.g, lang)
    return T(`${who}: ${g.fans} trusted fans. They pick ${name(mine)} most, with ${pct(g.heads[mine])}%; among all trusted fans it has ${pct(r.headsT[mine])}%.${mine === all ? ' Same first place as the room.' : ` The room as a whole prefers ${name(all)}.`}`, `${who}: ${count('ro', g.fans, String(g.fans), 'fan', 'fani')} de încredere. Cel mai des aleg ${name(mine)}, cu ${pct(g.heads[mine])}%; între toți fanii de încredere are ${pct(r.headsT[mine])}%.${mine === all ? ' Același loc întâi ca în toată camera.' : ` Camera întreagă preferă ${name(all)}.`}`)
  }
  if (a.kind === 'reach' && r?.reach && i !== undefined && m.acts?.[i]) {
    const x = r.reach, place = x.acts.filter(y => y > x.acts[i]).length + 1, at = x.best.acts.indexOf(i), act = m.acts[i].name[lang], sets = m.outcomes.filter(y => y.acts?.includes(i)).map(y => y.name[lang])
    return `${T(`${act} would bring ${pct(x.acts[i])}% of trusted fans on their own, place ${place} of ${m.acts.length}.`, `Doar ${act} ar aduce ${pct(x.acts[i])}% dintre fanii de încredere, locul ${place} din ${m.acts.length}.`)} ${at > 0 ? T(`In the crowd's best three they lift the reach from ${pct(x.best.steps[at - 1])}% to ${pct(x.best.steps[at])}%.`, `În trioul ales de public, ridică procentul de fani de la ${pct(x.best.steps[at - 1])}% la ${pct(x.best.steps[at])}%.`) : at === 0 ? T("They are the base of the crowd's best three.", 'E baza celor mai buni trei ai publicului.') : T("They are not in the crowd's best three: their fans already find somebody there.", 'Nu e printre cei mai buni trei ai publicului: fanii acestui artist găsesc deja pe altcineva acolo.')}${sets.length ? T(` Booked in ${list(sets, lang)}.`, ` Apare în ${list(sets, lang)}.`) : ''}`
  }
  if (a.kind === 'reach' && r?.reach && o !== null) {
    const x = r.reach, all = x.sets[o]
    return T(`${name(o)} gives ${pct(all.reach)}% of trusted fans at least one act they want. The crowd's own three reach ${pct(x.best.reach)}%.`, `La ${name(o)}, ${pct(all.reach)}% dintre fanii de încredere găsesc măcar un artist dorit. Cu cei trei aleși de public ar fi ${pct(x.best.reach)}%.`)
  }
  return null
}

/** How to read a chart, for the one who has never seen it. */
export function howTo(f: Figure, s: Snapshot, lang: Lang): string {
  const ro = lang === 'ro', m = s.markets.find(x => x.id === f.market)
  return ({
    line: ro ? 'Fiecare linie e o variantă: urcă atunci când un fan o alege și crede că o aleg și ceilalți, iar toate trei pornesc de la 33%.' : 'Each line is one option: it climbs when a fan chooses it and expects the others to do the same, and all three start at 33%.',
    heads: ro ? 'Rândul de sus arată câți fani au ales varianta, cel de jos ce cred fanii că aleg ceilalți.' : 'The upper row is how many fans chose it, the lower one is what fans expect the others to choose.',
    trusted: ro ? 'Sus sunt toți fanii, jos doar cei care nu s-au grăbit înainte să aleagă.' : 'The upper row is everybody, the lower one only fans who took their time before they chose.',
    moments: m?.kind === 'poster' ? (ro ? 'Fiecare pătrat e o zonă din afiș: cu cât e mai aprins, cu atât mai mulți fani au atins-o întâi.' : 'Each square is a part of the poster: the brighter it is, the more fans touched it first.') : (ro ? 'De la stânga la dreapta e timpul: coloanele înalte sunt secundele în care fanii au atins ecranul pentru că i-a prins.' : 'Left to right is time: tall columns are the seconds when fans tapped because it grabbed them.'),
    groups: ro ? 'Fiecare coloană e un grup de cel puțin 10 fani, împărțit după ce au ales.' : 'Each column is a group of at least 10 fans, split by what they picked.',
    reach: ro ? 'Procentul arată câți fani găsesc cel puțin un artist dorit într-un line-up.' : 'The percentage says how many fans find at least one act they want in a line-up.',
    tree: ro ? 'Fiecare punct e un fan, legat de prietenul care l-a adus.' : 'Each dot is a fan, tied to the friend who brought them.',
    ears: ro ? 'Sus sunt fanii care au ales câștigătorul adevărat când puțini se așteptau la el.' : 'On top are the fans who chose the real winner while only few expected it.',
    zero: ro ? 'Sus sunt fanii care au adus cei mai mulți oameni, direct sau prin prieteni.' : 'On top are the fans who brought the most people, directly or through friends.',
    makers: ro ? 'Sus sunt fanii cu cel mai mult Puls, câștigat ascultând și dând feedback.' : 'On top are the fans with the most Pulse, earned by listening and giving feedback.',
    plan: ro ? 'Fiecare rând e o întrebare deschisă: verdictul, varianta de care ține și cât de mare e sprijinul ei.' : 'Each row is an open question: its verdict, the option it is about and how strong its support is.',
    pair: ro ? 'Două întrebări una lângă alta, fiecare cu „Ce cred fanii”, răspuns cu răspuns.' : "Two questions side by side, each with the fans' guess, answer by answer.",
  })[f.kind]
}
/** The room in one more sentence, for figures without a question. */
export const boardLine = (f: Figure, s: Snapshot, lang: Lang): string => {
  const ro = lang === 'ro', z = s.spreaders[0], k = s.makers[0], e = s.ears[0]
  if (f.kind === 'ears' && e) return ro ? `Pe primul loc e ${e.handle}: a ales ${inText(e.best, 'ro')} când fanii îi dădeau ${pct(e.best.p)}%.` : `First is ${e.handle}: they chose ${e.best.name.en} while the fans' guess was at ${pct(e.best.p)}%.`
  if (f.kind === 'makers' && k) return ro ? `Pe primul loc e ${k.handle}, cu ${k.pulse} Puls.` : `First is ${k.handle}, with ${k.pulse} Pulse.`
  return (ro ? `${s.kpi.invited} din ${s.kpi.fans} fani au venit printr-un prieten. Prieteni aduși de un fan: ${kFactor(s.kpi).toFixed(1).replace('.', ',')}.` : `${s.kpi.invited} of ${s.kpi.fans} fans came through a friend. Friends each fan brings: ${kFactor(s.kpi).toFixed(1)}.`) + (z ? (ro ? ` ${z.handle} a adus ${z.reach}, cu tot cu prietenii lor.` : ` ${z.handle} brought ${z.reach} along the whole chain.`) : '')
}
