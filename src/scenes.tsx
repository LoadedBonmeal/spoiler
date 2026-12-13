// What stands on the stage between the title and the decision: one picture, one sentence. An option stands in the same row in every scene,
// so when a scene changes it travels there (the names for that are in scenes.css). The frame around it is in host.tsx.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { inText, lowFirst, people, took, wouldDo } from '../shared/brief.ts'
import { zoneName, type About } from '../shared/figures.ts'
import { backing, count, leader, pct, type Lang, type Letter, type Market, type Snapshot } from '../shared/game.ts'
import { AGES, misled, TYPES } from '../shared/pulse.ts'
import { WHY } from '../shared/tags.ts'
import { de, Let, Pic, shares, toneOf } from './admin/charts/pix.tsx'
import { Screen, usePlay, type Now } from './admin/charts/play.tsx'
import { Reasons } from './admin/charts/reasons.tsx'
import { LeanTake, VotesTake } from './admin/charts/votes.tsx'
import type { Scene } from './ask.tsx'
import { useI18n, type I18n } from './i18n.ts'
import { beat, Slab } from './kit.tsx'
import { isReal as real } from './parts.tsx'
import { Chart, Roll } from './stats.tsx'
import { Cells, Moments, Pick } from './views.tsx'
import './scenes.css'

/** The scenes of a question that are drawn here. The company's own one stands between who and next. */
export type View = 'result' | 'why' | 'who' | 'next'
/** A question without anything to hear or see shows why they chose, once somebody has said it. */
export const scenesOf = (m: Market): View[] => (['result', 'why', 'who', 'next'] as const).filter(x => x !== 'why' || m.kind !== 'plain' || !!m.pulse?.why.some(w => w.length))
/** The readings a scene has for this question. Result: now, over time. Who: age, how they follow, the votes that count. */
const readings = (v: View, m: Market): number[] => (v === 'result' ? [0, 1] : v === 'who' ? [...(m.pulse?.seg.age.length ? [0] : []), ...(m.pulse?.seg.type.length ? [1] : []), ...(m.pulse?.n ? [2] : [])] : [])
const reading = (v: View, m: Market, n: number) => { const all = readings(v, m); return all.includes(n) ? n : all[0] ?? 0 }
/** The reading after this one, for the key V. */
export const nextReading = (v: View, m: Market, n: number) => { const all = readings(v, m); return all[(all.indexOf(reading(v, m, n)) + 1) % all.length] ?? 0 }
/** Real names in the room. */
export const isReal = (s: Snapshot) => s.markets.some(real)
/** What the chat explains when it is asked about a scene. other: which reading of it. */
export const aboutOf = (s: Scene, m: Market, other: number): About | null => {
  const [kind, own = true] = ({ result: ['line'], why: [m.kind === 'lineup' ? 'reach' : 'moments'], who: [other === 2 ? 'trusted' : 'groups'], trust: ['trusted'], spread: ['tree', false], ears: ['ears', false], next: ['plan', false] } as const)[s]
  return { kind, market: own ? m.id : null, ...(kind === 'groups' && { arg: other ? 'type' : 'age' }) } as About
}

const best = (h: number[]) => h.indexOf(Math.max(...h))
const up = (w: string) => w && w[0].toUpperCase() + w.slice(1)
const list = (a: string[], lang: Lang) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${lang === 'ro' ? 'și' : 'and'} ${a.at(-1)}`)

// ------------------------------------------------------------- what it means, in one sentence

/** Who was left out and why, in words. */
export function left(m: Market, lang: Lang): string {
  const ro = lang === 'ro', r = m.pulse!, c = r.n - r.trusted, many = (n: number) => +(n !== 1), song = m.kind === 'hook', film = m.kind === 'teaser' || m.kind === 'duel'
  const did = (k: string, n: number) => (({
    SPEED: ['answered too fast', ['a răspuns prea repede', 'au răspuns prea repede'][many(n)]],
    SKIP: [song ? 'did not listen' : film ? 'did not watch' : 'did not finish', song ? ['nu a ascultat', 'nu au ascultat'][many(n)] : film ? ['nu s-a uitat', 'nu s-au uitat'][many(n)] : ['nu a terminat', 'nu au terminat'][many(n)]],
    HEDGE: ['backed everything', ['a ales toate variantele', 'au ales toate variantele'][many(n)]],
    ODD: ['sent impossible data', ['a trimis date imposibile', 'au trimis date imposibile'][many(n)]],
    SAME: ['always gave the same answer', ['a dat mereu același răspuns', 'au dat mereu același răspuns'][many(n)]],
    OUT: [['was taken out by the host', 'were taken out by the host'][many(n)], ['a fost scos de organizator', 'au fost scoși de organizator'][many(n)]],
  } as Record<string, string[]>)[k] ?? ['', ''])[+ro]
  const all = Object.entries(r.left).sort((a, b) => b[1] - a[1]), of = count(lang, r.n, String(r.n), 'fan', ro ? 'fani' : 'fans')
  if (!c) return ro ? `Contează toți: ${of}.` : `Everybody counts: ${of}.`
  return `${ro ? `Am scos ${c} din ${of}` : `We left out ${c} of ${of}`}: ${all.length === 1 ? `${ro || c === 1 ? '' : 'they '}${did(all[0][0], c)}` : all.map(([k, n]) => `${n} ${did(k, n)}`).join(', ')}.`
}

/** In the order of the number that stands next to them. */
export const inviters = (s: Snapshot) => [...s.spreaders].sort((a, b) => b.reach - a.reach)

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
/** The advice in full: the decision, and the one reason. */
const says = (m: Market, lang: Lang) => { const { does, why } = advice(m, lang); return <><b>{glue(does)}.</b> {glue(up(why))}</> }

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

/** other: the reading on screen. o: the option whose second plays, otherwise the one the scene is about. */
function sentence(s: View, m: Market, other: number, { t, lang, num2 }: I18n, o = grabs(m)): ReactNode {
  const ro = lang === 'ro', r = m.pulse
  if (s === 'result') return other ? <LeanTake m={m} /> : <VotesTake m={m} />
  if (s === 'why') {
    if (m.kind === 'plain') { const i = best(shares(m)), w = r?.why[i]?.[0]; return w ? t('c_saysOf', { x: inText(m.outcomes[i], lang), y: WHY.plain[w[0]][lang] }) : '' }
    if (m.kind === 'lineup') { const b = r?.reach?.best; return b ? t('c_together', { x: list(b.acts.map(a => m.acts![a].name[lang]), lang), p: pct(b.reach) }) : '' }
    if (o < 0) return ''
    const p = r!.peak[o]!, x = inText(m.outcomes[o], lang)
    if (m.kind !== 'poster') return t('c_grabs', { x, s: num2(p, 1) })
    const z = zoneName(p, lang)
    return ro ? `La ${x} privirea merge întâi ${z}.` : `On ${x} the first look goes ${z.startsWith('just') ? '' : 'to the '}${z}.`
  }
  if (s !== 'who') return ''
  if (other < 2) {
    const by = other ? 'type' : 'age'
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
  const [plain, good] = (r?.n && misled(r)) || [], no = (k: number) => m.kind === 'duel' && k === 2, x = (k: number) => inText(m.outcomes[k], lang), did = took(m, lang)
  if (plain === undefined || good === undefined) return r?.n ? left(m, lang) : ''
  const [a, b] = ro ? [`La vot simplu ${no(plain) ? 'nu câștigă niciuna' : `câștigă ${x(plain)}`}.`, `Fanii care ${did} ${no(good) ? 'nu aleg niciuna' : `aleg ${x(good)}`}.`]
    : [`A plain vote picks ${no(plain) ? 'neither' : x(plain)}.`, `Fans who ${did} pick ${no(good) ? 'neither' : x(good)}.`]
  return `${a} ${b}`
}

// ------------------------------------------------------------- pictures

/** What was tested, in pixels, as large as its place. */
const Shot = ({ m, i, live }: { m: Market; i: number; live?: boolean }) => <span className="s-pic"><Pic m={m} i={i} ratio="auto" live={live} /></span>
/** A film the company sent itself: its picture follows the sound. */
function Clip({ src, peak, now }: { src: string; peak: number; now?: Now }) {
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = film.current
    if (!v || !now) return
    void v.play().catch(() => {})
    const off = beat(8, () => { const at = now.at() / 1000; if (Math.abs(v.currentTime - at) > 0.2) v.currentTime = at })      // the sound leads, also while it still loads
    return () => { off(); v.pause(); v.currentTime = peak }
  }, [now])   // eslint-disable-line
  return <span className="s-pic"><video ref={film} src={`${src}#t=${peak}`} muted playsInline preload="metadata" aria-hidden="true" /></span>
}
/** A real title may be long and stays on one line. */
const Name = ({ m, i }: { m: Market; i: number }) => { const name = m.outcomes[i].name[useI18n().lang]; return <p className={`s-name ${name.length > 22 ? 'is-long' : ''}`}><Let l={toneOf(m, i)} size={0} /><span className="display" title={name}>{glue(name)}</span></p> }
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
          <b className="display"><Roll p={r.acts[i]} /></b><span className="s-act"><Pic m={m} act={i} ratio="auto" /></span><span>{m.acts![i].name[lang]}</span>
        </li>
      ))}
    </ol>
  )
}
// ------------------------------------------------------------- the scenes

/** What the frame writes above a scene. */
export const titleOf = (v: View | 'decide', m: Market | null | undefined, t: I18n['t'], lang: Lang): string =>
  v === 'decide' ? t(m ? 's_decideQ' : 's_noneQ') : v === 'result' ? glue(m!.question[lang]) : t(v !== 'why' ? `w_${v}Q` : m!.kind === 'plain' ? 'c_reasonsQ' : m!.kind === 'lineup' ? 'w_acts' : m!.kind === 'poster' ? 'w_spot' : 'p_s3')

const Idea = ({ text }: { text: string }) => <p className="s-idea" role="status"><span className="tag ai">AI</span><span>{text}</span></p>
/** The options a decision is about, large, and beside them what to do. */
const Todo = ({ m, children }: { m: Market; children: ReactNode }) => {
  const { lang } = useI18n()
  return (
    <div className="s-next">
      <div className="s-about">{about(m).map((i, k) => <div key={i}><Shot m={m} i={i} live={!k} /><Name m={m} i={i} /></div>)}</div>
      <div className="s-todo m-rise"><p className="s-lead">{says(m, lang)}</p>{children}</div>
    </div>
  )
}

/** The first thing after the PIN: one test that is ready, what to do about it and why. Without any: the code for the next fans. */
export function Decide({ snap, m, idea, onProof, onClose, join }: { snap: Snapshot; m: Market | null; idea?: string; onProof?: () => void; onClose?: () => void; join?: ReactNode }) {
  const { t } = useI18n()
  // Only a test that waits for fans knows how many are missing.
  const need = Math.min(...snap.markets.filter(x => x.status === 'open' && x.pulse?.verdict.why === 'few').map(x => x.pulse!.verdict.need - x.pulse!.trusted))
  return (
    <div className="scene sc-decide"><div className="s-in"><div className="s-body">
      {m ? <Todo key={m.id} m={m}>{idea && <Idea text={idea} />}<div className="s-do">{onClose && <Slab kind="go" onClick={onClose}>{t('d_close')}</Slab>}{onProof && <Slab kind="ghost" onClick={onProof}>{t('s_proof')}</Slab>}</div></Todo>
        : <div className="s-none"><div className="s-join">{join}</div><p className="s-lead">{need > 0 && need < Infinity ? t(need === 1 ? 's_need1' : 's_need', { n: need, de: de(need) }) : t('s_need0')}</p></div>}
    </div></div></div>
  )
}

export interface Stage {
  snap: Snapshot; m: Market; scene: View; other: number; onOther: (n: number) => void; pace: number
  join?: ReactNode      // the code to scan, only where a room looks on
  steps: string[]; idea?: string; writing: boolean; onIdea: (() => void) | null; ideaText: string; onOwn?: () => void; onRematch: (() => void) | null
}
export function SceneView({ snap, m, scene, other: asked, onOther, pace, join, steps, idea, writing, onIdea, ideaText, onOwn, onRematch }: Stage) {
  const x = useI18n(), { t, lang, num2 } = x, r = m.pulse, other = reading(scene, m, asked), votes = m.outcomes.map(o => backing(m, o)), ahead = !m.history.length ? -1 : m.status === 'resolved' ? m.outcomes.indexOf(leader(m)) : votes.indexOf(Math.max(...votes))
  const play = usePlay(m, snap.arena, scene === 'why' ? scene : null), now = play.now, yt = scene === 'why' && play.tube, lead = scene === 'why' ? play.show ?? now?.i ?? grabs(m) : -1, hear = play.label, replay = yt ? t('y_replay') : hear(lead)
  const line = sentence(scene, m, other, x, scene === 'why' && play.show !== null ? play.show : undefined), empty = (what: string) => <p className="s-empty">{what}</p>, all = m.outcomes.map((_, i) => i)

  /** Every option against the same few groups of fans. lit: the cells that stand out; the others are dim. */
  const table = (cols: { name: string; p: number[]; lit: (i: number) => boolean }[]) => (
    <ol key={other} className="s-rows is-table" style={{ '--cols': cols.length } as CSSProperties}>
      <li className="s-head" aria-hidden="true">{cols.map(c => <span key={c.name}>{c.name}</span>)}</li>
      {all.map(i => (
        <li key={i} className="s-row" data-l={toneOf(m, i)}><Shot m={m} i={i} /><Name m={m} i={i} />{cols.map(c => (
          <span key={c.name} className={`s-val ${c.lit(i) ? '' : 'is-dim'}`}><b className="s-n display" aria-label={`${c.name}, ${pct(c.p[i])}%`}><Roll p={c.p[i]} /></b><Cells p={c.p[i]} l={m.outcomes[i].letter} /></span>
        ))}</li>
      ))}
    </ol>
  )
  const film = scene === 'why' && lead >= 0 ? m.outcomes[lead].media : undefined

  const body = {
    result: () => (
      <>
        {join && <div className="s-join">{join}</div>}
        {other ? <Chart key={m.id} m={m} size="wall" pace={pace} /> : (
          // The same votes as in the strip below. What is left when only the votes that count are counted stands in Who.
          <ol className="s-rows is-result">{all.map(i => (
            <li key={i} className={`s-row ${i === ahead ? 'is-top' : ''}`} data-l={toneOf(m, i)}><Shot m={m} i={i} live={i === ahead} /><div className="s-mid"><Name m={m} i={i} /><Cells p={votes[i]} l={m.outcomes[i].letter} /></div><span className="s-of"><b className={`s-n display ${votes[i] > .994 ? 'is-all' : ''}`}><Roll p={votes[i]} /></b>{i === ahead && <span>{t('c_share')}</span>}</span></li>
          ))}</ol>
        )}
      </>
    ),
    why: () => m.kind === 'lineup' ? (r?.reach ? <Acts m={m} /> : empty(t('w_ten')))
      : m.kind === 'plain' ? <div className="s-why"><Reasons key={m.id} m={m} pace={pace} /></div>
      : m.kind === 'poster' ? <Moments key={m.id} m={m} size="wall" pace={0} />
        : !r?.peak.some(p => p !== null) ? empty(t('p_wMarks')) : <>
          {yt ? <Screen m={m} i={lead} room={snap.arena} play={play} /> : film?.src === 'file' && film.type?.startsWith('video') ? <Clip key={lead} src={`/api/${snap.arena}/media/${film.id}`} peak={r.peak[lead] ?? 1} now={now ?? undefined} /> : <Shot m={m} i={lead} live />}
          <ol className="s-rows is-why">{all.filter(i => m.outcomes[i].media).map(i => { const p = r.peak[i], on = now?.i === i ? now : undefined, label = hear(i); return (
            <li key={i} className={`s-row ${on ? 'is-on' : ''}`}><div className="s-mid"><Name m={m} i={i} /><Strip heat={r.heat[i]} l={m.outcomes[i].letter} top={p === null ? -1 : best(r.heat[i])} now={on} /></div><b className="s-n display">{p !== null && <><Roll p={p} f={n => num2(n, 1)} /><small> s</small></>}</b>{label && <button type="button" className="s-tap" aria-label={`${m.outcomes[i].name[lang]}. ${on ? t('askStop') : label}`} onClick={() => play.play(i)} />}</li>
          ) })}</ol>
        </>,
    who: () => !r?.n ? empty(t('p_noTakes')) : other === 2
      ? table([{ name: `${t('s_all')}: ${r.n}`, p: r.heads, lit: () => false }, { name: `${t('s_count')}: ${r.trusted}`, p: r.headsT, lit: () => true }])
      : table(groups(m, other ? 'type' : 'age').map(g => ({ name: g.g < 0 ? t('p_other') : (other ? TYPES : AGES)[g.g][lang], p: g.heads, lit: k => pct(g.heads[k]) === pct(Math.max(...g.heads)) }))),
    next: () => !m.history.length ? <div className="s-none">{empty(steps[0])}{onOwn && <Slab kind="go" onClick={onOwn}>{t('y_own')}</Slab>}</div> : (
      <Todo key={m.id} m={m}>
        {steps.slice(1).map(s => <p key={s} className="s-more">{s}</p>)}
        {idea && <Idea text={idea} />}
        <div className="s-do">{onOwn && <Slab kind="go" onClick={onOwn}>{t('y_own')}</Slab>}{onIdea && <Slab kind="ghost" busy={writing} disabled={writing} onClick={onIdea}>{ideaText}</Slab>}{onRematch && r?.verdict.why === 'close' && <Slab kind="ghost" onClick={onRematch}>{t('d_rematch')}</Slab>}</div>
      </Todo>
    ),
  }[scene]()
  const name = [t('p_segAge'), t('p_segType'), t('s_count')], choice = readings(scene, m).map((n): [string, string] => [String(n), scene === 'result' ? t(n ? 'c_lean' : 'w_now') : name[n]])
  const foot = line || choice.length > 1 || hear(lead)

  return (
    <div className={`scene sc-${scene} ${join && scene === 'result' ? 'has-join' : ''}`}><div className="s-in">
      <div className="s-body">{body}</div>
      {foot && <div className="s-foot">
        {hear(lead) && <Slab kind="go" arrow={false} className="s-hear" busy={play.wait} onClick={() => play.play(now?.i ?? lead)}><svg viewBox="0 0 8 8" aria-hidden="true"><path d={now ? 'M1 1h6v6H1z' : 'M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z'} /></svg><b data-wide={replay}>{now ? t('askStop') : replay}</b></Slab>}
        <div className="s-says">{typeof line === 'string' ? <p>{glue(line)}</p> : line}</div>
        {choice.length > 1 && <Pick label={t('p_views')} all={choice} now={String(other)} onPick={n => onOther(+n)} />}
      </div>}
    </div></div>
  )
}
