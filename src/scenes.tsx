// The wall, one question at a time: a title, one picture, one sentence. An option stands in the same row in every scene,
// so when a scene changes it travels there (the names for that are in scenes.css).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { inText, lowFirst, people, took, wouldDo } from '../shared/brief.ts'
import { atSecond, zoneName, type About } from '../shared/figures.ts'
import { backing, count, leader, pct, type Lang, type Letter, type Market, type Snapshot } from '../shared/game.ts'
import { eventAt, FILMS, SONGS } from '../shared/material.ts'
import { left } from './admin/charts/counted.tsx'
import { LeanTake } from './admin/charts/lean.tsx'
import { Let, shares, toneOf, VotesLine } from './admin/charts/pix.tsx'
import { Screen, usePlay, type Now } from './admin/charts/play.tsx'
import { Reasons } from './admin/charts/reasons.tsx'
import type { Scene } from './ask.tsx'
import { useI18n, type I18n } from './i18n.ts'
import { beat, Slab, still } from './kit.tsx'
import { Block, faceOf, isReal as real, Piece as Live, useRoll } from './parts.tsx'
import { COLOR } from './sky.tsx'
import { drawAct, drawCover, drawFilm, drawPoster, drawStill, onArt } from './stage.ts'
import { Chains, Chart } from './stats.tsx'
import { AGES, misled, pictureOf, TYPES } from '../shared/pulse.ts'
import { WHY } from '../shared/tags.ts'
import { Cells, Moments, Pick } from './views.tsx'
import './scenes.css'

export { left }

const SCENES: Scene[] = ['result', 'why', 'who', 'trust', 'spread', 'ears', 'next']
/** A question without anything to hear or see shows why they chose, once somebody has said it. */
export const scenesOf = (m: Market, s: Snapshot) => SCENES.filter(x => x === 'why' ? m.kind !== 'plain' || !!m.pulse?.why.some(w => w.length) : x !== 'ears' || s.ears.length > 0)
/** Real names in the room. */
export const isReal = (s: Snapshot) => s.markets.some(real)
/** How many of its fans are simulated. Only the old night replay still asks. */
export const demoOf = (s: Snapshot) => (isReal(s) ? s.kpi.sim : 0)
/** What the chat explains when it is asked about a scene. other: its second reading. */
export const aboutOf = (s: Scene, m: Market, other: boolean): About | null => {
  const [kind, own = true] = ({ result: ['line'], why: [m.kind === 'lineup' ? 'reach' : 'moments'], who: ['groups'], trust: ['trusted'], spread: ['tree', false], ears: ['ears', false], next: ['plan', false] } as const)[s]
  return { kind, market: own ? m.id : null, ...(s === 'who' && { arg: other ? 'type' : 'age' }) } as About
}

const best = (h: number[]) => h.indexOf(Math.max(...h))
const up = (w: string) => w && w[0].toUpperCase() + w.slice(1)
const list = (a: string[], lang: Lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${lang === 'ro' ? 'și' : 'and'} ${a.at(-1)}`)

// ------------------------------------------------------------- what it means, in one sentence

/** In the order of the number that stands next to them. */
export const inviters = (s: Snapshot) => [...s.spreaders].sort((a, b) => b.reach - a.reach)

/** What a fan did whose answer counts: a hook is heard, a film is watched, for the rest it is enough not to rush. */

/** The verdict as a host would say it: what to do, and the one reason. The dossier and the chat have the long form.
 *  No share of an option: they stand on screen. apart: the verdict is about another option than the one most fans expect to win. Then the reason says so by itself, in whole sentences. */
export function advice(m: Market, lang: Lang): { does: string; why: string; apart?: boolean } {
  const ro = lang === 'ro', top = leader(m), say = (en: string, r: string): string => (ro ? r : en), fans = (n: number) => count(lang, n, String(n), 'fan', ro ? 'fani' : 'fans'), did = took(m, lang)
  const left = (n: number, en: string, one: string, more: string) => (n ? `${fans(n)} ${say(en, n === 1 ? one : more)}` : say('Nobody saw it coming', 'Nimeni nu se aștepta la asta'))
  if (m.status === 'resolved') {
    const n = top.backers, hope = m.outcomes.reduce((a, o) => (o.p > a.p ? o : a))
    return { does: say(`${top.name.en} won`, `A câștigat ${inText(top, 'ro')}`), why: hope !== top
      ? `${say(`the crowd expected ${hope.name.en}.`, `publicul credea în ${inText(hope, 'ro')}.`)} ${left(n, 'knew better', 'a știut mai bine', 'au știut mai bine')}.`
      : `${top.p < 0.5 ? say('it was close until the end.', 'a fost strâns până la final.') : say('the crowd saw it coming.', 'publicul a ghicit.')} ${left(n, 'chose it', 'a ales așa', 'au ales așa')}.` }
  }
  if (!m.history.length) return { does: say('Nobody has called it yet', 'Încă nu a ales nimeni'), why: say('scan the code and start.', 'scanează codul și începe.') }
  const r = m.pulse, v = r?.n ? r.verdict : null, x = v && v.o !== null ? inText(m.outcomes[v.o], lang) : ''
  if (!r || !v) {
    const most = backing(m, top)
    return { does: say(`Lead with ${top.name.en}`, `Mergi pe ${inText(top, 'ro')}`), why: most > 0.5 ? say('more than half of the fans chose it.', 'mai mult de jumătate dintre fani au ales așa.')
      : m.outcomes.every(o => o === top || backing(m, o) < most) ? say('more fans chose it than any other.', 'e varianta aleasă de cei mai mulți fani.') : say('not the most fans chose it, but the surest ones did.', 'n-au ales-o cei mai mulți fani, ci cei mai siguri pe ei.') }
  }
  const does = { invest: say(`Invest in ${x}`, `Investește în ${x}`), rework: say(`Rework ${x}`, `Refă ${x}`), drop: say(m.kind === 'duel' ? 'Drop both' : 'Drop all three', m.kind === 'duel' ? 'Renunță la amândouă' : 'Renunță la toate trei'), wait: say('Too early to say', 'Prea devreme') }[v.v]
  const near = inText(m.outcomes[[0, 1, 2].filter(i => i !== v.o).reduce((a, i) => (r.headsT[i] > r.headsT[a] ? i : a), v.o === 0 ? 1 : 0)], lang)      // the option right behind v.o
  const reach = r.reach, set = reach && v.o !== null ? pct(reach.sets[v.o].reach) : 0, act = (i?: number) => m.acts![i!].name[lang]
  if (v.o !== null && m.outcomes[v.o] !== top) {
    const also = reach && pct(reach.sets[m.outcomes.indexOf(top)].reach) === set
    return { does, apart: true, why: say(`Fans expect ${top.name.en} to win, but `, `Publicul crede în ${inText(top, 'ro')}, dar `) + (
      reach ? say(`${x} reaches ${also ? 'just as many' : 'more'} fans: ${set}% of them`, `${x} ajunge la ${also ? 'tot atâția' : 'mai mulți'} fani: ${set}% dintre ei`) + (v.why === 'swap' ? say(`, ${pct(reach.best.reach)}% with other acts.`, `, ${pct(reach.best.reach)}% cu alți artiști.`) : '.')
        : v.why === 'close' ? say(`the test is too close to call between ${x} and ${near}.`, `testul e prea strâns între ${x} și ${near}.`)
          : say(`the fans who ${did} chose ${x}.`, `fanii care ${did} au ales ${x}.`)) }
  }
  return { does, why: {
    demo: () => say('fans are split. A few more will settle it.', 'fanii sunt împărțiți. Mai e nevoie de câteva voturi.'),
    few: () => say(`it takes 20 fans who ${did}. So far: ${r.trusted}.`, `e nevoie de 20 de fani care ${did}. Până acum: ${r.trusted}.`),
    neither: () => say(`too many fans who ${did} would pick neither.`, `prea mulți dintre fanii care ${did} nu aleg niciuna.`),
    lead: () => say(`the fans who ${did} chose it.`, `fanii care ${did} au ales așa.`),
    split: () => say(`the fans who ${did} chose it.`, `fanii care ${did} au ales așa.`),
    close: () => say(`${near} is close behind, and ${r.trusted} fans are too few to be sure.`, `${near} vine imediat după, iar ${fans(r.trusted)} sunt prea puțini ca să fim siguri.`),
    cold: () => (v.o !== null ? say(`fans like it, but too few ${wouldDo(m, 'en')}.`, `fanilor le place, dar prea puțini ${wouldDo(m, 'ro')}.`)
      : reach ? say('even the best three acts reach less than half of the fans.', 'nici cei mai buni trei artiști nu ajung la jumătate dintre fani.') : say(`too few fans ${wouldDo(m, 'en')}.`, `prea puțini fani ${wouldDo(m, 'ro')}.`)),
    reach: () => say(`its three acts reach ${set}% of the fans.`, `cei trei artiști ajung la ${set}% dintre fani.`),
    swap: () => (reach!.best.acts.filter(i => !m.outcomes[v.o!].acts!.includes(i)).length === 1
      ? say(`with ${act(v.add)} in place of ${act(v.cut)} it reaches ${pct(reach!.best.reach)}% of the fans, not ${set}%.`, `cu ${act(v.add)} în loc de ${act(v.cut)} ajunge la ${pct(reach!.best.reach)}% dintre fani, nu la ${set}%.`)
      : say(`its three acts reach ${set}% of the fans, others would reach ${pct(reach!.best.reach)}%.`, `cei trei artiști ajung la ${set}% dintre fani, alții ar ajunge la ${pct(reach!.best.reach)}%.`)),
  }[v.why]() }
}
/** What the advice is about: its option, all of them if none is good enough, or the one in front. */
const about = (m: Market): number[] => { const v = m.status === 'open' && m.pulse?.n ? m.pulse.verdict : null; return v?.o != null ? [v.o] : v?.v === 'drop' ? (m.kind === 'duel' ? [0, 1] : [0, 1, 2]) : [m.outcomes.indexOf(leader(m))] }

/** Keeps "s-au" and "Drop-ul" on one line. */
export const glue = (s: string) => s.replace(/-(?=\p{L})/gu, '-\u2060')
/** The advice in full. brief: without the decision where the reason has its own sentences, and they say enough. */
const says = (m: Market, lang: Lang, brief?: boolean) => {
  const { apart, ...a } = advice(m, lang), does = glue(a.does), why = glue(a.why)
  return apart ? brief ? why : <><b>{does}.</b> {why}</> : <><b>{does}:</b> {why}</>
}

/** The option the fans who listened like best, or the one the verdict is about. */
const fav = (m: Market) => m.pulse?.verdict.o ?? best(m.pulse?.headsT ?? m.outcomes.map(o => o.p))

/** The option whose second the scene is about: the favourite, or the best of those that have one, as Neither has no seconds of its own. -1: none yet. */
function grabs(m: Market): number {
  const r = m.pulse, seen = [0, 1, 2].filter(k => r && r.peak[k] !== null), i = fav(m)
  return seen.includes(i) ? i : seen.reduce((a, k) => (a < 0 || r!.headsT[k] > r!.headsT[a] ? k : a), -1)
}

/** The three largest groups, in their usual order. The rest only where there would be nothing to compare. */
const groups = (m: Market, by: 'age' | 'type') => {
  const all = m.pulse?.seg[by] ?? [], known = all.filter(g => g.g >= 0)
  return known.length > 1 ? known.sort((a, b) => b.fans - a.fans).slice(0, 3).sort((a, b) => a.g - b.g) : all
}

/** o: the option whose second the wall plays, otherwise the one it is about. */
function sentence(s: Scene, snap: Snapshot, m: Market, by: 'age' | 'type', { t, lang, num2 }: I18n, o = grabs(m)): ReactNode {
  const ro = lang === 'ro', r = m.pulse
  if (s === 'result') return says(m, lang, true)
  if (s === 'why') {
    if (m.kind === 'plain') { const i = best(shares(m)), w = r?.why[i]?.[0]; return w ? t('c_saysOf', { x: inText(m.outcomes[i], lang), y: WHY.plain[w[0]][lang] }) : '' }
    if (m.kind === 'lineup') { const b = r?.reach?.best; return b ? (ro ? `${list(b.acts.map(a => m.acts![a].name.ro), lang)} ajung împreună la ${pct(b.reach)}% dintre fani.` : `${list(b.acts.map(a => m.acts![a].name.en), lang)} together reach ${pct(b.reach)}% of the fans.`) : '' }
    if (o < 0) return ''
    const p = r!.peak[o]!, x = inText(m.outcomes[o], lang)
    if (m.kind === 'poster') { const z = zoneName(p, lang); return ro ? `La ${x} privirea merge întâi ${z}.` : `On ${x} the first look goes ${z.startsWith('just') ? '' : 'to the '}${z}.` }
    const media = m.outcomes[o].media, e = media?.src === 'code' ? eventAt(media.id, p * 1000) : null
    const here = e && ('shot' in e || e.tracks.length) ? atSecond(m, o, p, lang) : null        // a bar in which nothing new comes in explains nothing
    return `${ro ? `${x} prinde cel mai tare la secunda ${num2(p, 1)}.` : `${x} grabs them at second ${num2(p, 1)}.`}${here ? ` ${up(here)}.` : ''}`
  }
  if (s === 'who') {
    const shown = groups(m, by), duel = m.kind === 'duel', first = (g: typeof shown[number], k: number) => [0, 1, 2].every(j => j === k || pct(g.heads[k]) > pct(g.heads[j]))
    if (!r || !shown.length) return ''
    const name = (g: number) => (g < 0 ? (ro ? 'Dintre ceilalți' : 'Of the others') : by === 'type' ? (ro ? `Dintre ${lowFirst(people(by, g, lang))}` : `Of the ${lowFirst(people(by, g, lang))}`) : ro ? (g === 0 ? 'Sub 18 ani' : g === 3 ? 'Peste 35 de ani' : `La ${AGES[g].ro} de ani`) : g === 0 ? 'Under 18' : `At ${AGES[g].en.toLowerCase()}`)
    const no = duel ? shown.reduce((a, g) => (g.heads[2] > a.heads[2] ? g : a)) : null, w = [0, 1, 2].find(k => shown.every(g => first(g, k)))
    if (no && no.heads[2] >= 0.25) return ro ? `${name(no.g)}, ${pct(no.heads[2])}% nu ar alege niciuna.` : `${name(no.g)}, ${pct(no.heads[2])}% would pick neither.`
    if (w !== undefined) { const y = inText(m.outcomes[w], lang); if (m.status !== 'open') return ro ? `${y} a fost pe primul loc în fiecare grup.` : `${y} came first in every group.`; return by === 'age' ? (ro ? `${y} câștigă la toate vârstele.` : `${y} wins in every age group.`) : ro ? `${y} câștigă în toate grupurile.` : `${y} wins with all of them, however they follow.` }
    // They disagree: the group with the clearest favourite, and what it picks.
    const clear = shown.filter(g => g.g >= 0 && [0, 1, 2].some(k => first(g, k)))
    if (!clear.length) return ro ? 'E strâns în fiecare grup.' : 'It is close in every group.'
    const g = clear.reduce((a, g) => (Math.max(...g.heads) > Math.max(...a.heads) ? g : a)), k = best(g.heads)
    return ro ? `Nu toți aleg la fel: ${inText(m.outcomes[k], 'ro')} câștigă la ${lowFirst(people(by, g.g, 'ro'))} (${pct(g.heads[k])}%).` : `They do not agree: ${lowFirst(people(by, g.g, 'en'))} pick ${m.outcomes[k].name.en} (${pct(g.heads[k])}%).`
  }
  if (s === 'trust') {
    const [plain, good] = (r?.n && misled(r)) || [], no = (k: number) => m.kind === 'duel' && k === 2, x = (k: number) => inText(m.outcomes[k], lang), did = took(m, lang)
    if (plain === undefined || good === undefined) return r?.n ? glue(left(m, lang)) : ''
    const [a, b] = ro ? [`La vot simplu ${no(plain) ? 'nu câștigă niciuna' : `câștigă ${x(plain)}`}.`, `Fanii care ${did} ${no(good) ? 'nu aleg niciuna' : `aleg ${x(good)}`}.`]
      : [`A plain vote picks ${no(plain) ? 'neither' : x(plain)}.`, `Fans who ${did} pick ${no(good) ? 'neither' : x(good)}.`]
    return <>{glue(a)} <span>{glue(b)}</span></>
  }
  if (s === 'spread') {
    const { fans, invited } = snap.kpi
    return !invited ? '' : ro ? `${invited} din ${count('ro', fans, String(fans), 'fan', 'fani')} au venit printr-un prieten.` : `${invited} of ${fans} fans came through a friend.`
  }
  if (s !== 'ears') return ''
  // The calls may belong to another question than the one on the wall, so it is named.
  const of = snap.markets.filter(q => q.status === 'resolved' && snap.ears.slice(0, 5).some(e => q.outcomes.some(o => o.id === q.winner && o.name.en === e.best.name.en)))
  if (!of.length) return ''
  return of.length > 2 ? t('w_early3', { n: of.length }) : t('w_early', { x: list(of.map(q => (ro ? `„${q.question.ro}”` : `“${q.question.en}”`)), lang) })
}

// ------------------------------------------------------------- pictures

/** As long as a still is on its way, or if it never comes, what stands behind the canvas shows. hue: a poster's title is bone and drawn without the still too, so only colour counts. */
function hideBlank(c: HTMLCanvasElement, hue = false) {
  const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  let lit = 0
  for (let k = 0; k < px.length; k += 4) if (px[k] + px[k + 1] + px[k + 2] > 90 && (!hue || Math.abs(px[k] - px[k + 2]) > 40)) lit++
  c.style.visibility = lit > px.length / 64 ? '' : 'hidden'
}
/** What was tested, in pixels: the second of a film that grabbed them, a poster, a cover, the three acts, the still of an option with nothing to play. Without any, the letter. flat: half as high as wide. now: it plays, so the picture moves with it. */
function Piece({ m, i, flat = true, now }: { m: Market; i: number; flat?: boolean; now?: Now }) {
  const { lang } = useI18n(), box = useRef<HTMLCanvasElement>(null), film = useRef<HTMLVideoElement>(null), o = m.outcomes[i], id = o.media?.src === 'code' ? o.media.id : '', peak = m.pulse?.peak[i] ?? null
  const file = o.media?.src === 'file' && o.media.id ? `/api/${location.pathname.split('/')[1]}/media/${o.media.id}` : ''
  const kind = o.acts && m.acts ? 'acts' : m.kind === 'poster' && id ? 'poster' : pictureOf(o) ? 'real' : FILMS[id] ? 'film' : SONGS[id] ? 'song' : m.pic && !o.media ? 'still' : ''
  useEffect(() => {
    const c = box.current, g = c?.getContext('2d')
    if (!c || !g) return
    const live = kind === 'film' || !still() ? now : undefined
    const paint = () => {
      c.width = kind === 'poster' ? 120 : 112; c.height = kind === 'poster' ? 180 : flat ? 56 : 92; g.setTransform(2, 0, 0, 2, 0, 0)
      const x = { w: c.width / 2, h: c.height / 2 }, color = COLOR[o.letter]
      if (kind === 'poster') drawPoster(g, id, color, lang)
      else if (kind === 'real') { g.setTransform(1, 0, 0, 1, 0, 0); drawStill(g, pictureOf(o)!, null, c.width, c.height, 0, 1, color) }
      else if (kind === 'still') { g.setTransform(1, 0, 0, 1, 0, 0); drawStill(g, m.pic!, i, c.width, c.height, 0, 1, color) }
      else if (kind === 'song') { if (live) drawCover(g, id, live.at(), live.dur, live.loud(), color, x); else drawCover(g, id, 0, 1, 0.6, color, x) }
      else if (kind === 'acts') o.acts!.forEach((a, k) => { const w = Math.floor((c.width - 4) / 3); g.setTransform(1, 0, 0, 1, k * (w + 2), 0); drawAct(g, faceOf(m.acts![a]), w, c.height, 1) })
      else if (live) drawFilm(g, id, live.at(), color, lang, still(), x)
      else {        // a black cut or a word on the screen is no picture: the shot before it is
        const shot = FILMS[id].shots.findLast(([at, what]) => at <= (peak ?? 0) && what !== 'cut' && what !== 'text') ?? FILMS[id].shots[0], next = FILMS[id].shots[FILMS[id].shots.indexOf(shot) + 1]?.[0] ?? 99
        drawFilm(g, id, 1000 * (peak !== null && peak < next && peak > shot[0] + 0.4 ? peak : shot[0] + 0.6), color, lang, false, x)
      }
      if (!live) hideBlank(c, kind === 'poster')
    }
    if (live) return beat(24, paint)
    paint()
    void document.fonts.load('20px "Jersey 25"', 'AĂȘ').then(paint)
    return onArt(paint)
  }, [kind, id, peak, lang, o.letter, m.id, flat, now])   // eslint-disable-line
  useEffect(() => {
    const v = film.current
    if (!v || !now) return
    void v.play().catch(() => {})
    const off = beat(8, () => { const at = now.at() / 1000; if (Math.abs(v.currentTime - at) > 0.2) v.currentTime = at })      // the sound leads, also while it still loads
    return () => { off(); v.pause(); v.currentTime = peak ?? 1 }
  }, [now])   // eslint-disable-line
  if (kind) return <span className="s-pic" aria-hidden="true"><i className={`display c-${o.letter}`}>{o.letter}</i><canvas ref={box} /></span>
  if (m.kind === 'poster' && file) return <span className="s-pic"><img src={file} alt="" /></span>
  if (file && o.media!.type?.startsWith('video')) return <span className="s-pic"><video ref={film} src={`${file}#t=${peak ?? 1}`} muted playsInline preload="metadata" aria-hidden="true" /></span>
  return <span className="s-pic is-letter" aria-hidden="true">{toneOf(m, i) === 'N' ? <i className="display" style={{ background: 'var(--k)' }}>–</i> : <i className={`display c-${o.letter}`}>{o.letter}</i>}</span>
}

/** A real title may be long and stays on one line. */
const Name = ({ m, i }: { m: Market; i: number }) => { const name = m.outcomes[i].name[useI18n().lang]; return <p className={`s-name ${m.real ? name.length > 22 ? 'is-real is-long' : 'is-real' : ''}`}><Let l={toneOf(m, i)} size={0} /><span className="display" title={m.real ? name : undefined}>{name}</span></p> }
/** A number that counts up once, when its scene opens, and after that only runs to what it has become. */
function Roll({ p, f = p => `${pct(p)}%` }: { p: number; f?: (p: number) => string }) {
  const [to, set] = useState(() => (still() ? p : 0)), now = useRoll(to)
  useEffect(() => set(p), [p])
  return <>{f(now)}</>
}

/** 32 columns of cells, one per stretch of the piece. The best one is bone: it is the number beside it. now: it plays, and a light runs through the columns that sound. */
function Strip({ heat, l, top, now }: { heat: number[]; l: Letter; top: number; now?: Now }) {
  const light = useRef<HTMLElement>(null), col = (ms: number) => Math.min(31, Math.floor((ms / now!.dur) * 32))
  useEffect(() => now && beat(30, () => { light.current!.style.transform = `translateX(${col(now.at()) * 25}%)` }), [now])   // eslint-disable-line
  return (
    <span className="s-heat" aria-hidden="true">
      {heat.map((v, k) => <i key={k} className={`${k === top ? 'on' : v > 0 ? `c-${l}` : 'none'} ${now && k >= col(now.from) && k <= col(now.to) ? 'in' : ''}`} style={{ '--v': Math.max(1, Math.round(v * 8)), '--n': k } as CSSProperties} />)}
      {now && <span className="s-light"><b ref={light} style={{ transform: `translateX(${col(now.from) * 25}%)` }} /></span>}
    </span>
  )
}

/** A line-up's acts as a bar chart made of their own pictures: the more fans want one, the higher it stands. The three that go best together are lit. */
function Acts({ m }: { m: Market }) {
  const { lang } = useI18n(), r = m.pulse!.reach!, order = m.acts!.map((_, i) => i).sort((a, b) => r.acts[b] - r.acts[a] || a - b), high = r.acts[order[0]] || 1
  return (
    <ol className="s-acts">
      {order.map(i => (
        <li key={i} className={r.best.acts.includes(i) ? 'in' : ''} style={{ '--h': r.acts[i] / high } as CSSProperties}>
          <b className="display"><Roll p={r.acts[i]} /></b><Act look={faceOf(m.acts![i])} lit={r.best.acts.includes(i)} /><span>{m.acts![i].name[lang]}</span>
        </li>
      ))}
    </ol>
  )
}
function Act({ look, lit }: { look: number | string; lit: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const paint = () => { const c = ref.current; if (!c) return; drawAct(c.getContext('2d')!, look, 80, 120, lit ? 1 : 0); hideBlank(c) }; paint(); return onArt(paint) }, [look, lit])
  return <span className="s-act"><canvas ref={ref} width={80} height={120} aria-hidden="true" /></span>
}

// ------------------------------------------------------------- the scenes

export interface Stage { snap: Snapshot; m: Market; scene: Scene; other: boolean; onOther: (on: boolean) => void; wide: boolean; pace: number; join: ReactNode; steps: string[]; idea?: string; writing: boolean; onIdea: (() => void) | null; ideaText: string; onStart?: () => void; onOwn: () => void }
export function SceneView({ snap, m, scene, other, onOther, wide, pace, join, steps, idea, writing, onIdea, ideaText, onOwn }: Stage) {
  const x = useI18n(), { t, lang, num, num2 } = x, size = wide ? 'wall' : 'page', r = m.pulse, has = (k: 'age' | 'type') => !!r?.seg[k].length, by = (other && has('type')) || !has('age') ? 'type' : 'age', share = shares(m), top = !m.history.length ? -1 : m.status === 'resolved' ? m.outcomes.indexOf(leader(m)) : best(share)
  const title = scene === 'result' ? glue(m.question[lang]) : t(scene !== 'why' ? `w_${scene}Q` : m.kind === 'plain' ? 'c_reasonsQ' : m.kind === 'lineup' ? 'w_acts' : m.kind === 'poster' ? 'w_spot' : 'p_s3')
  const play = usePlay(m, snap.arena, scene === 'why' ? scene : null), now = play.now, yt = scene === 'why' && play.tube, lead = scene === 'why' ? play.show ?? grabs(m) : -1, hear = play.label, label2 = yt ? t('y_replay') : hear(lead)
  const line = sentence(scene, snap, m, by, x, yt && play.show !== null ? play.show : undefined), empty = (what: string) => <p className="s-empty">{what}</p>
  const all = m.outcomes.map((_, i) => i), real = isReal(snap), own = <Slab kind="go" onClick={onOwn}>{t('y_own')}</Slab>, askAi = (kind: 'go' | 'ghost') => onIdea && <Slab kind={kind} busy={writing} disabled={writing} onClick={onIdea}>{ideaText}</Slab>

  /** Every option against the same few groups of fans. lit: the cells that stand out; the others stay bone or dim. */
  const table = (cols: { name: string; p: number[]; lit: (i: number) => boolean }[]) => (
    <ol className="s-rows is-table" style={{ '--cols': cols.length } as CSSProperties}>
      <li className="s-head" aria-hidden="true">{cols.map(c => <span key={c.name}>{c.name}</span>)}</li>
      {all.map(i => (
        <li key={i} className="s-row" data-l={toneOf(m, i)}><Piece m={m} i={i} /><Name m={m} i={i} />{cols.map(c => (
          <span key={c.name} className={`s-val ${c.lit(i) ? '' : 'is-dim'}`}><b className="s-n display" aria-label={`${c.name}, ${pct(c.p[i])}%`}><Roll p={c.p[i]} /></b><Cells p={c.p[i]} l={m.outcomes[i].letter} /></span>
        ))}</li>
      ))}
    </ol>
  )

  const body = {
    result: () => (
      <>
        <div className="s-join">{join}</div>
        {other ? <Chart key={m.id} m={m} size={size} pace={pace} /> : (
          <ol className="s-rows is-result">{all.map(i => { const o = m.outcomes[i]; return (
            <li key={i} className={`s-row ${i === top ? 'is-top' : ''}`} data-l={toneOf(m, i)}><Piece m={m} i={i} flat={i !== top} /><div className="s-mid"><Name m={m} i={i} /><Cells p={share[i]} l={o.letter} /></div><span className="s-of"><b className="s-n display"><Roll p={share[i]} /></b>{i === top && <span>{t('c_share')}</span>}</span></li>
          ) })}</ol>
        )}
      </>
    ),
    why: () => m.kind === 'lineup' ? (r?.reach ? <Acts m={m} /> : empty(t('w_ten')))
      : m.kind === 'plain' ? <div className="s-why"><Reasons key={m.id} m={m} pace={pace} /></div>
      : m.kind === 'poster' ? <Moments key={m.id} m={m} size={size} pace={0} />
        : !r?.peak.some(p => p !== null) ? empty(t('p_wMarks')) : <>
          {yt && <Screen m={m} i={lead} room={snap.arena} play={play} name={`option-${'abc'[lead]}`} />}
          <ol className="s-rows is-why">{all.filter(i => m.outcomes[i].media).map(i => { const p = r.peak[i], on = now?.i === i ? now : undefined, label = hear(i); return (
            <li key={i} className={`s-row ${on ? 'is-on' : ''}`}>{!yt && <Piece m={m} i={i} now={on} />}<div className="s-mid"><Name m={m} i={i} /><Strip heat={r.heat[i]} l={m.outcomes[i].letter} top={p === null ? -1 : best(r.heat[i])} now={on} /></div><b className="s-n display">{p !== null && <><Roll p={p} f={n => num2(n, 1)} /><small> s</small></>}</b>{label && <button type="button" className="s-tap" aria-label={`${m.outcomes[i].name[lang]}. ${on ? t('askStop') : label}`} onClick={() => play.play(i)} />}</li>
          ) })}</ol>
        </>,
    who: () => r?.seg[by].length ? table(groups(m, by).map(g => ({ name: g.g < 0 ? t('p_other') : (by === 'age' ? AGES : TYPES)[g.g][lang], p: g.heads, lit: k => pct(g.heads[k]) === pct(Math.max(...g.heads)) }))) : empty(t('w_group')),
    trust: () => r?.n ? table([{ name: `${t('w_plain')}: ${r.n}`, p: r.heads, lit: () => false }, { name: `${up(took(m, lang))}: ${r.trusted}`, p: r.headsT, lit: () => true }]) : empty(t('p_noTakes')),
    spread: () => !snap.kpi.invited ? empty(t('noSpread')) : <><Chains snap={snap} per={wide ? 15 : 8} /><ol className="s-names">{inviters(snap).slice(0, 3).map((f, i) => <li key={f.code}><span className="display">{f.handle}</span><span className="s-of"><b className="s-n display">+<Roll p={f.reach} f={n => num(Math.round(n))} /></b>{!i && <span>{t('w_friends')}</span>}</span></li>)}</ol></>,
    ears: () => snap.ears.length ? <ol className="s-names is-ears">{snap.ears.slice(0, 5).map((e, i) => <li key={e.code}><span className="display">{e.handle}</span><span><Block l={e.best.letter} />{e.best.name[lang]}</span><span className="s-of"><b className="s-n display"><Roll p={e.best.p} /></b>{!i && <span>{t('c_then')}</span>}</span></li>)}</ol>
      : empty(t(snap.markets.some(q => q.status === 'resolved') ? 'nobodyFirst' : 'earsLater')),
    next: () => !m.history.length ? real ? <div className="s-none">{empty(steps[0])}{own}</div> : empty(steps[0]) : (
      <div className="s-next">
        <div className="s-about">{about(m).map((i, k, all) => <div key={i}><span className="s-live" style={{ viewTransitionName: `option-${'abc'[i]}` }}><Live m={m} o={m.outcomes[i]} room={snap.arena} at={k} of={all.length} /></span><Name m={m} i={i} /></div>)}</div>
        <div className="s-todo">
          <p className="s-lead">{says(m, lang)}</p>
          {steps.slice(1).map(s => <p key={s} className="s-more">{s}</p>)}
          {idea && <p className="s-idea" role="status"><span className="tag ai">AI</span><span>{idea}</span></p>}
          {real ? <div className="s-do">{own}{askAi('ghost')}</div> : askAi('go')}
        </div>
      </div>
    ),
  }[scene]()
  const choice: [string, string] | null = scene === 'result' ? [t('backingRow'), t('c_guess')] : scene === 'who' && has('age') && has('type') ? [t('p_segAge'), t('p_segType')] : null

  return (
    <main className={`scene sc-${scene} ${yt ? 'is-tv' : ''} ${real ? 'is-real' : ''}`}>
      {(!m.real || m.pic || m.outcomes.some(o => o.media?.src === 'code' && !o.media.id?.startsWith('real/'))) && <span className="made" role="img" aria-label={t('p_ai')}>AI</span>}
      <div className="s-title">
        <h1 className={title.length > 30 ? 'is-long' : ''}>{title}</h1>
      </div>
      <div className="s-body">{body}</div>
      <div className="s-foot">
        <div className="s-last">{scene === 'result' && other ? <LeanTake m={m} /> : line && <p className="s-says">{line}</p>}<VotesLine m={m} room={scene === 'spread' || scene === 'ears' ? snap.kpi : undefined} /></div>
        {choice && <Pick label={t('p_views')} all={[['0', choice[0]], ['1', choice[1]]]} now={other ? '1' : '0'} onPick={v => onOther(v === '1')} />}
        {hear(lead) && <Slab kind="go" arrow={false} className="s-hear" busy={play.wait} onClick={() => play.play(now?.i ?? lead)}><svg viewBox="0 0 8 8" aria-hidden="true"><path d={now ? 'M1 1h6v6H1z' : 'M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z'} /></svg><b data-wide={label2}>{now ? t('askStop') : label2}</b></Slab>}
      </div>
    </main>
  )
}
