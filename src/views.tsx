// The other three readings of a question, and the verdict. The wall, the stacked page, the chat and the printed dossier share them.
// data-mark names each mark for the chat: whoever taps one asks about exactly that point.
import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { VERDICT } from '../shared/brief.ts'
import { zoneName, atSecond } from '../shared/figures.ts'
import { count, leader, pct, type Letter, type Market } from '../shared/game.ts'
import { FILMS, SONGS } from '../shared/material.ts'
import { AGES, TYPES } from '../shared/pulse.ts'
import { useI18n } from './i18n.ts'
import { Decrypt } from './kit.tsx'
import { Block, Calm, Pct, useShown } from './parts.tsx'
import { COLOR } from './sky.tsx'
import { drawFilm, drawPoster, onArt } from './stage.ts'
import './views.css'

type Size = 'wall' | 'page'
export const VIEWS = ['forecast', 'moments', 'audience', 'reach'] as const
export type View = (typeof VIEWS)[number]
/** The readings this question has. */
export const viewsOf = (m: Market): View[] => VIEWS.filter(v => (v === 'moments' ? m.kind !== 'plain' && m.kind !== 'lineup' : v === 'reach' ? m.kind === 'lineup' : true))

const at = (n: number) => ({ '--n': n }) as CSSProperties
/** One of a few choices, as plain words. The chosen one is filled. */
export function Pick<T extends string>({ all, now, onPick, label, className = '' }: { all: [T, string][]; now: T; onPick: (v: T) => void; label: string; className?: string }) {
  return <span className={`pick ${className}`} role="group" aria-label={label}>{all.map(([v, name]) => <button key={v} type="button" aria-pressed={v === now} onClick={() => onPick(v)}>{name}</button>)}</span>
}

/** The app's own posters and films, drawn by the player's stage. Once more when the pixel font is there, for the words in them. `of` says what is drawn. */
export function Art({ w, h, of, draw, className }: { w: number; h: number; of: string; draw: (g: CanvasRenderingContext2D) => void; className?: string }) {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const paint = () => { const g = c.current?.getContext('2d'); if (g) draw(g) }
    paint()
    void document.fonts.load('20px "Jersey 25"', 'AĂȘ').then(paint)
    return onArt(paint)
  }, [of])   // eslint-disable-line
  return <canvas ref={c} width={w} height={h} className={className} aria-hidden="true" />
}

/** Twenty cells, five percent each. Only a cell whose state changes moves. l null: bone. */
export const Cells = ({ p, l }: { p: number; l: Letter | null }) => (
  <span className="cells" aria-hidden="true">{Array.from({ length: 20 }, (_, n) => <i key={n} className={n < Math.round(p * 20) ? (l ? `c-${l}` : 'on') : undefined} style={at(n)} />)}</span>
)

/** Columns rise once, when the view appears. pace 0 (the host's keys) and the printed page have them up at once. */
const useRise = (pace: number) => {
  const calm = useContext(Calm), [rise] = useState(!calm && pace > 0)
  return rise ? 'rises' : ''
}
const Empty = ({ children }: { children: ReactNode }) => <p className="v-empty">{children}</p>

// ------------------------------------------------------------- moments

const HIGH = 8
/** Where the piece changes: the shots of a film, the bars of a song. An uploaded file is one stretch. */
function parts(id: string, dur: number): number[] {
  const shots = FILMS[id]?.shots.map(([s]) => s * 1000), bars = SONGS[id]?.bars
  return shots ?? Array.from({ length: bars ?? 1 }, (_, i) => (i * dur) / (bars ?? 1))
}

/** Which second grabs them, and what the piece does there. Posters: which part they look at first. */
export function Moments({ m, size, pace = 1 }: { m: Market; size: Size; pace?: number }): ReactElement {
  const { t, lang, num2 } = useI18n(), rise = useRise(pace)
  const r = m.pulse, rows = m.outcomes.map((o, i) => ({ o, i, media: o.media! })).filter(x => x.media)
  const poster = m.kind === 'poster', bins = poster ? 12 : 32
  return (
    <div className={`mo mo-${size} ${poster ? 'is-poster' : ''} ${rise}`} style={{ '--rows': rows.length } as CSSProperties}>
      {rows.map(({ o, i, media }) => {
        const heat = r?.heat[i] ?? Array<number>(bins).fill(0), peak = r?.peak[i] ?? null, some = peak !== null
        const top = some ? heat.indexOf(Math.max(...heat)) : -1, name = o.name[lang]
        const says = !some ? t('p_wMarks') : poster ? zoneName(peak, lang) : atSecond(m, i, peak, lang) ?? ''
        const label = <span className="mo-end" data-mark={`o=${i}`}><Block l={o.letter} />{some && !poster && <b className="display">{num2(peak, 1)}<small> s</small></b>}<span>{name}</span></span>
        const fine = media.id.startsWith('real/') ? 2 : 1      // a real poster has its title in the picture
        if (poster) return (
          <div key={o.id} className="mo-row" role="img" aria-label={`${name}: ${says}`}>
            {/* The heat is light on the poster: where nobody looked it stays dark. */}
            <span className={`mo-zones ${some ? 'is-lit' : ''}`}>
              {/* A locked early test comes without the name of its material. */}
              {media.src === 'code' && media.id ? <Art w={60 * fine} h={90 * fine} of={`${media.id}${lang}`} draw={g => { g.setTransform(fine, 0, 0, fine, 0, 0); drawPoster(g, media.id, COLOR[o.letter], lang) }} /> : media.src === 'file' && media.id && <img src={`/api/${location.pathname.split('/')[1]}/media/${media.id}`} alt="" />}
              {heat.map((v, z) => <i key={z} data-mark={`o=${i}&i=${z}`} className={z === top ? 'on' : v > 0 ? `z-${Math.ceil(v * 3)}` : undefined} style={at(z)} />)}
            </span>
            {label}<span className="mo-says">{says}</span>
          </div>
        )
        const film = !!FILMS[media.id], stills = size === 'wall' ? 8 : 5
        const cuts = parts(media.id, media.dur), here = some ? cuts.findLastIndex(c => c <= peak * 1000) : -1
        return (
          <div key={o.id} className={`mo-row ${film ? 'is-film' : ''}`} role="img" aria-label={`${name}: ${some ? `${num2(peak, 1)} s. ` : ''}${says}`}>
            <svg viewBox={`0 0 ${bins * 9} ${HIGH * 6}`} preserveAspectRatio="none" aria-hidden="true">
              {heat.map((v, k) => {
                const n = some ? Math.round(v * HIGH) || +(v > 0) : 0
                return (
                  <g key={k} data-mark={`o=${i}&i=${k}`} className={k === top ? 'mo-top' : n ? `n-${o.letter}` : 'mo-none'} style={at(k)}>
                    <rect x={k * 9} width="9" height={HIGH * 6} fill="none" pointerEvents="all" />
                    <path d={Array.from({ length: n || 1 }, (_, c) => `M${k * 9} ${(HIGH - c) * 6 - 5}h8v5h-8z`).join('')} />
                  </g>
                )
              })}
            </svg>
            {film && <Art w={96 * stills} h={54} className="mo-stills" of={`${media.id}${lang}${peak}`} draw={g => {
              for (let k = 0; k < stills; k++) {
                const from = (k / stills) * media.dur, to = ((k + 1) / stills) * media.dur
                g.setTransform(1, 0, 0, 1, 96 * k, 0); drawFilm(g, media.id, (from + to) / 2, COLOR[o.letter], lang, true)
                if (some && !(peak * 1000 >= from && peak * 1000 < to)) { g.fillStyle = '#0a0a0b99'; g.fillRect(0, 0, 96, 54) }
              }
            }} />}
            {cuts.length > 1 && <span className="mo-parts" aria-hidden="true">{cuts.map((c, k) => <i key={k} className={k === here ? 'on' : undefined} style={{ flexGrow: (cuts[k + 1] ?? media.dur) - c }} />)}</span>}
            <span className="mo-says">{says}</span>
            {label}
          </div>
        )
      })}
    </div>
  )
}

// ------------------------------------------------------------- audience

/** Twenty cells shared out between the options, so that they always add up to twenty. */
function twenty(h: number[]): number[] {
  const raw = h.map(x => x * 20), out = raw.map(Math.floor)
  const order = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0])
  for (let k = 0, left = 20 - out.reduce((a, x) => a + x, 0); k < left; k++) out[order[k % 3][1]]++
  return out
}
const best = (h: number[]) => h.indexOf(Math.max(...h))

/** Who likes what. The room stands first, so a group that differs is seen against it. Never a group under ten fans. */
export function Audience({ m, by, size, pace = 1 }: { m: Market; by: 'age' | 'type'; size: Size; pace?: number }): ReactElement {
  const { t, lang } = useI18n(), rise = useRise(pace), r = m.pulse, groups = r?.seg[by] ?? []
  if (!r || !groups.length) return <div className={`au au-${size}`}><Empty>{t('p_wGroups')}</Empty></div>
  const all = [{ g: null as number | null, fans: r.trusted, heads: r.headsT }, ...groups], room = best(r.headsT)
  return (
    <div className={`au au-${size} ${rise}`}>
      <div className="au-cols" style={{ '--cols': all.length } as CSSProperties}>
        {all.map(({ g, fans, heads }) => {
          const lead = best(heads), o = m.outcomes[lead]
          const name = g === null ? t('p_trusted') : g < 0 ? t('p_other') : (by === 'age' ? AGES : TYPES)[g][lang]
          const cells = twenty(heads).flatMap((n, i) => Array<Letter>(n).fill(m.outcomes[i].letter))
          return (
            <div key={g} className={g === null ? 'au-col au-all' : 'au-col'} data-mark={g === null ? undefined : `g=${g}`}>
              <span className="au-name">{name}</span>
              <span className="au-stack" role="img" aria-label={m.outcomes.map((x, i) => `${x.name[lang]} ${pct(heads[i])}%`).join(', ')}>{cells.map((l, n) => <i key={n} className={`c-${l}`} style={at(n)} />)}</span>
              <span className="au-lead"><Block l={o.letter} /><b className="display"><Pct p={heads[lead]} /></b></span>
              <span className="au-n">{count(lang, fans, String(fans), 'fan', lang === 'ro' ? 'fani' : 'fans')}</span>
              {g !== null && lead !== room && <span className="tag">{t('p_differs')}</span>}
            </div>
          )
        })}
      </div>
      <p className="v-key">{m.outcomes.map(o => <span key={o.id}><Block l={o.letter} />{o.name[lang]}</span>)}</p>
    </div>
  )
}

// ------------------------------------------------------------- reach

/** How many fans find at least one act they want: each act alone, each line-up, and the best three acts there are. */
export function Reach({ m, trusted = true, size, pace = 1 }: { m: Market; trusted?: boolean; size: Size; pace?: number }): ReactElement {
  const { t, lang } = useI18n(), [box, shown] = useShown<HTMLDivElement>(), r = m.pulse?.reach, acts = m.acts ?? []
  if (!r) return <div className={`re re-${size}`}><Empty>{t('p_wReach')}</Empty></div>
  const each = trusted ? r.acts : r.raw.acts, top = trusted ? r.best : r.raw.best, order = acts.map((_, i) => i).sort((a, b) => r.acts[b] - r.acts[a] || a - b)
  const row = (key: string, head: ReactNode, name: ReactNode, p: number, l: Letter | null, mark?: string) => (
    <div key={key} className="re-set" data-mark={mark}>{head}<b className="display"><Pct p={p} /></b><span className="re-name">{name}</span><Cells p={shown || !pace ? p : 0} l={l} /></div>
  )
  return (
    <div ref={box} className={`re re-${size} ${pace ? '' : 'is-set'}`}>
      <div className="re-acts">
        {order.map(i => (
          <div key={i} className={`re-act ${top.acts.includes(i) ? 'in' : ''}`} data-mark={`i=${i}`}>
            <span className="re-name">{acts[i].name[lang]}</span>
            <span className="re-in">{m.outcomes.map(o => (o.acts?.includes(i) ? <Block key={o.id} l={o.letter} /> : null))}</span>
            <Cells p={shown || !pace ? each[i] : 0} l={null} /><b className="display"><Pct p={each[i]} /></b>
          </div>
        ))}
      </div>
      <div className="re-sets">
        {m.outcomes.map((o, i) => row(o.id, <Block l={o.letter} />, o.name[lang], trusted ? r.sets[i].reach : r.raw.sets[i], o.letter, `o=${i}`))}
        {row('own', <span className="block re-own" aria-hidden="true" />, <>{t('p_own')}<small>{top.acts.map((a, k) => <span key={a}>{acts[a].name[lang]}{trusted && ` ${pct(r.best.steps[k])}%`}</span>)}</small></>, top.reach, null)}
      </div>
    </div>
  )
}

// ------------------------------------------------------------- verdict

/** The verdict as one big word beside the option it is about. It lands again only when it changes. */
export function Stamp({ m, size }: { m: Market; size: Size }): ReactElement {
  const { t, lang } = useI18n(), calm = useContext(Calm), v = m.pulse?.verdict, done = m.status === 'resolved'
  if (!v && !done) return <></>
  // Once the answer is known there is nothing left to decide, and an old INVEST on the one that lost would mislead.
  const word = done ? t('winner') : VERDICT[v!.v][lang], o = done ? leader(m) : v!.o === null ? null : m.outcomes[v!.o]
  return (
    <p className={`stamp stamp-${size} display ${word.length > 7 ? 'is-long' : ''}`}>
      {o && <Block l={o.letter} />}
      {calm ? word : <Decrypt key={`${word}${o?.letter}`} text={word} ms={300} />}
      {o && <span className="sr">{o.name[lang]}</span>}
    </p>
  )
}
