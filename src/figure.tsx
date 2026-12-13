// The charts an answer can carry, drawn from the live numbers with the same parts the projector uses, and the same charts as a few pixels.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from 'react'
import { sentences } from '../shared/ask.ts'
import { group, planOf, reason, VERDICT } from '../shared/brief.ts'
import { drawable, zoneName, type About, type Figure as Fig } from '../shared/figures.ts'
import { backing, pct, type Lang, type Letter, type Market, type Snapshot } from '../shared/game.ts'
import { Let, toneOf } from './admin/charts/pix.tsx'
import { useI18n, type I18n, type Key } from './i18n.ts'
import { still } from './kit.tsx'
import { Pct, useShown } from './parts.tsx'
import { Chart, Compare, Ears, Makers, Spreaders, Tree } from './stats.tsx'
import { layout } from './tree.ts'
import { Audience, Cells, Moments, Reach } from './views.tsx'

export { drawable }
export type { About, Fig }

/** Every mark carries its place as a query string (`o=0&k=belief`); this is the same thing as numbers. */
type Point = About & { k?: string; m?: number }      // k: which of two bars. m: number of a question in the plan
const read = (mark: string): Partial<Point> => Object.fromEntries([...new URLSearchParams(mark)].map(([k, v]) => [k, k === 'fan' || k === 'k' ? v : Number(v)]))
const TITLE: Partial<Record<Fig['kind'], Key>> = { tree: 'tree', ears: 'ears', zero: 'spreaders', makers: 'p_makers' }
/** The second chart about the same question says which reading of it this is. */
const VIEW: Partial<Record<Fig['kind'], Key>> = { line: 'c_lean', heads: 'heads', trusted: 'p_trusted', moments: 'p_vMoments', groups: 'p_vAudience', reach: 'p_vReach' }

/** What the mark says when it is touched, and what one would ask about it. */
function tell(a: Point, snap: Snapshot, i: I18n): { says: string; ask: Key } {
  const { t, lang, num2 } = i, m = a.m ? snap.markets[a.m - 1] : snap.markets.find(x => x.id === a.market), r = m?.pulse, o = a.o === undefined ? undefined : m?.outcomes[a.o], name = o?.name[lang] ?? ''
  if (a.m && m) return { says: m.pulse ? reason(m, lang) : `${m.outcomes[planOf(snap).find(x => x.n === a.m)?.o ?? 0].name[lang]} · ${t('p_vForecast')}`, ask: m.pulse ? 'p_s1' : 's_forecast' }
  if (a.fan) {
    const f = snap.tree.find(x => x.c === a.fan), s = snap.spreaders.find(x => x.code === a.fan), e = snap.ears.find(x => x.code === a.fan), k = snap.makers.find(x => x.code === a.fan)
    const more = a.kind === 'ears' && e ? `${t('e_best')} ${pct(e.best.p)}%` : a.kind === 'makers' && k ? `${k.pulse} ${t('p_pulse')}` : s ? `${t('s_reach')} ${s.reach}` : ''
    return { says: [f?.h ?? s?.handle ?? e?.handle ?? k?.handle, more].filter(Boolean).join(' · '), ask: a.kind === 'ears' || a.kind === 'makers' ? 'l_gotHere' : 'l_brought' }
  }
  if (a.kind === 'line' && a.i !== undefined && m?.history[a.i]) {
    const now = m.history[a.i], was = m.history[a.i - 1] ?? [0, 1 / 3, 1 / 3, 1 / 3], up = a.o ?? 0
    const big = [1, 2, 3].some(n => Math.abs(now[n] - was[n]) >= 0.05)
    return { says: `${new Date(now[0]).toLocaleTimeString(lang === 'ro' ? 'ro-RO' : 'en-GB')} · ${name} ${pct(was[up + 1])}% → ${pct(now[up + 1])}%`, ask: big ? 'l_jump' : 'l_here' }
  }
  if (a.kind === 'trusted' && r && o) return { says: `${name} · ${t('p_allFans')} ${pct(r.heads[a.o!])}% · ${t('p_trusted')} ${pct(r.headsT[a.o!])}%`, ask: 'l_leftOut' }
  if (a.kind === 'moments' && r && o && a.i !== undefined) {
    const at = o.media ? `${num2(((a.i + 0.5) * o.media.dur) / r.heat[a.o!].length / 1000, 1)} s` : ''
    return { says: `${name} · ${m!.kind === 'poster' ? zoneName(a.i, lang) : at} · ${pct(r.heat[a.o!][a.i])}%`, ask: m!.kind === 'poster' ? 'l_here' : 'l_second' }
  }
  if (a.kind === 'groups' && r && a.g !== undefined) {
    const by = a.arg ?? 'age', g = r.seg[by].find(x => x.g === a.g)
    return { says: `${group(by, a.g, lang)} · ${g?.fans ?? 0} ${t('k_fans').toLowerCase()}`, ask: 'l_group' }
  }
  if (a.kind === 'reach' && r?.reach && a.i !== undefined) return { says: `${m!.acts![a.i].name[lang]} · ${pct(r.reach.acts[a.i])}%`, ask: 'l_actAdds' }
  if (a.kind === 'reach' && r?.reach && o) return { says: `${name} · ${pct(r.reach.sets[a.o!].reach)}%`, ask: 'l_here' }
  if (a.kind === 'heads' && o) return { says: `${name} · ${t('backingRow')} ${pct(backing(m!, o))}% · ${t('c_guess')} ${pct(o.p)}%`, ask: pct(backing(m!, o)) >= pct(o.p) ? 'l_moreHeads' : 'l_moreBelief' }
  return { says: o ? `${name} · ${pct(o.p)}%` : '', ask: 'l_here' }
}

/** What a row of the plan asks: the verdict explained, on the chart it rests on. */
const rowAbout = (m: Market): About => ({ kind: m.pulse?.reach ? 'reach' : 'heads', market: m.id })
/** Every open question on one page: what it is about, how strong, and what to do. The stamps land last. */
function Plan({ snap, onAsk }: { snap: Snapshot; onAsk?: (q: string, a: About, from: HTMLElement) => void }) {
  const { t, lang } = useI18n(), [box, shown] = useShown<HTMLOListElement>()
  return (
    <ol ref={box} className={`plan ${shown ? 'on' : ''}`}>
      {planOf(snap).map(({ m, n, v, o, share }, i) => (
        <li key={m.id}>
          <button type="button" data-l={toneOf(m, o)} data-mark={`m=${n}`} style={{ '--n': i } as CSSProperties} onClick={e => onAsk?.(t(v ? 'p_s1' : 's_forecast'), rowAbout(m), e.currentTarget)}>
            <Let l={toneOf(m, o)} size={0} />
            <span className="plan-q display">{m.question[lang]}</span>
            <span className="plan-o">{m.outcomes[o].name[lang]}</span>
            <Cells p={shown ? share : 0} l={m.outcomes[o].letter} />
            <b className="display"><Pct p={share} /></b>
            {v && <span className={`plan-v display v-${v}`}>{VERDICT[v][lang]}</span>}
          </button>
        </li>
      ))}
    </ol>
  )
}

// ------------------------------------------------------------- the big picture

interface Spot { mark: string; x: number; y: number; h: number }      // h: height of the mark, for a label that has no room above it
/**
 * drawn: it comes from a window where it already stands, so it does not draw itself again. plain: no title, the question above it says it. lit: the marks the text is talking about right now; everything else steps back.
 * onMark: a mark was touched, hovered (asked undefined) or asked about.
 */
export function Figure({ snap, again, drawn, plain, lit, onLight, onAsk, children, ...f }: Fig & {
  snap: Snapshot; again?: boolean; drawn?: boolean; plain?: boolean; lit?: string[]; onLight?: (mark: string | null) => void; onAsk?: (q: string, a: About, from: HTMLElement) => void; children?: ReactNode
}): ReactElement | null {
  const i18n = useI18n(), { t, lang } = i18n
  const box = useRef<HTMLElement>(null), slab = useRef<HTMLButtonElement>(null)
  const [spot, setSpot] = useState<Spot | null>(null), [pinned, setPinned] = useState(false)
  const m = snap.markets.find(x => x.id === f.market), b = snap.markets.find(x => x.id === f.other), about = (mark: string): Point => ({ ...f, ...read(mark) })

  // ------------------------------------------------------------- marks
  /** The steps of the forecast have no element of their own: they are read from where the pointer is over the plot. */
  const calls = f.kind === 'line' && m ? steps(m) : []
  const plot = () => box.current?.querySelector<HTMLElement>('.plot')
  const scale = () => { const el = box.current!; return el.getBoundingClientRect().width / el.offsetWidth || 1 }
  const place = (r: { left: number; top: number; width: number; height: number }) => { const b = box.current!.getBoundingClientRect(), k = scale(); return { x: (r.left + r.width / 2 - b.left) / k, y: (r.top - b.top) / k, h: r.height / k } }
  const stepAt = (n: number, o: number): Spot => {
    const r = plot()!.getBoundingClientRect(), line = (g: number) => plot()!.querySelector(`[data-g="${g}"]`)!.getBoundingClientRect(), hi = line(75), lo = line(25)
    const i = calls[n], p = m!.history[i][o + 1], y = lo.top + lo.height / 2 - ((p - 0.25) / 0.5) * (lo.top - hi.top)
    return { mark: `i=${i}&o=${o}`, ...place({ left: r.left + Math.min(1, (n + 1) / Math.max(8, calls.length + 1)) * r.width, top: y, width: 0, height: 0 }) }
  }
  const find = (e: { target: EventTarget; clientX: number; clientY: number }): Spot | null => {
    const el = (e.target as Element).closest<HTMLElement>('[data-mark]')
    if (el) return { mark: el.dataset.mark!, ...place(el.getBoundingClientRect()) }
    const r = calls.length && (e.target as Element).closest('.plot') ? plot()!.getBoundingClientRect() : null
    if (!r) return null
    const n = Math.max(0, Math.min(calls.length - 1, Math.round(((e.clientX - r.left) / r.width) * Math.max(8, calls.length + 1)) - 1))
    const b = box.current!.getBoundingClientRect(), y = (e.clientY - b.top) / scale()
    return [0, 1, 2].slice(0, m!.outcomes.length).map(o => stepAt(n, o)).reduce((x, z) => (Math.abs(z.y - y) < Math.abs(x.y - y) ? z : x))
  }
  const light = (s: Spot | null) => { setSpot(s); onLight?.(s && s.mark) }
  const over = (e: PointerEvent) => { if (pinned || e.pointerType !== 'mouse') return; const s = find(e); if (s?.mark !== spot?.mark) light(s) }
  const press = (e: { target: EventTarget; clientX: number; clientY: number }) => { if ((e.target as Element).closest('button')) return; const s = find(e); light(s); setPinned(!!s) }
  // Arrow keys walk the marks of the chart that has the focus.
  const keys = (e: KeyboardEvent) => {
    const go = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (e.key === 'Escape' && spot) { e.stopPropagation(); light(null); setPinned(false); box.current!.focus(); return }
    if ((e.key === 'Enter' || e.key === ' ') && e.target === box.current && spot) { e.preventDefault(); setPinned(true); return }
    if (!go || (e.target !== box.current && !(e.target as Element).closest('.fig-ask'))) return
    e.preventDefault(); e.stopPropagation(); setPinned(false)
    if (calls.length) {
      const now = spot ? read(spot.mark) : { i: calls.at(-1), o: 0 }, n = calls.indexOf(now.i!), side = e.key === 'ArrowUp' || e.key === 'ArrowDown'
      light(stepAt(side ? n : Math.max(0, Math.min(calls.length - 1, spot ? n + go : n)), side ? ((now.o ?? 0) + go + m!.outcomes.length) % m!.outcomes.length : now.o ?? 0))
    } else {
      const all = [...box.current!.querySelectorAll<HTMLElement>('[data-mark]')], n = all.findIndex(x => x.dataset.mark === spot?.mark), el = all[(n + go + all.length) % all.length]
      if (el) light({ mark: el.dataset.mark!, ...place(el.getBoundingClientRect()) })
    }
    box.current!.focus()
  }
  useEffect(() => { if (pinned) slab.current?.focus({ preventScroll: true }) }, [pinned, spot])
  // Touching anything else takes the offered question away.
  useEffect(() => {
    if (!pinned) return
    const off = (e: Event) => { if (!box.current?.contains(e.target as Node)) { light(null); setPinned(false) } }
    addEventListener('pointerdown', off)
    return () => removeEventListener('pointerdown', off)
  }, [pinned])   // eslint-disable-line

  // Words light marks: the marks know nothing of it, so this writes the state onto them.
  const key = (spot ? [spot.mark] : lit ?? []).join(' ')
  const [named, setNamed] = useState<Spot | null>(null)
  useLayoutEffect(() => {
    const el = box.current, on = key ? key.split(' ') : []
    if (!el) return
    const letters = new Set(on.map(x => read(x).o).filter(x => x !== undefined))
    el.toggleAttribute('data-dim', on.length > 0)
    for (const [n, l] of ['a', 'b', 'c'].entries()) el.toggleAttribute(`data-${l}`, letters.has(n))
    let hit: HTMLElement | null = null
    for (const x of el.querySelectorAll<HTMLElement>('[data-mark]')) {
      const yes = on.some(k => k === x.dataset.mark || covers(k, x.dataset.mark!))
      x.toggleAttribute('data-on', yes)
      if (yes && !hit) hit = x
    }
    setNamed(!spot && on.length === 1 && hit && (on[0].includes('k=') || !on[0].startsWith('o=')) ? { mark: on[0], ...place(hit.getBoundingClientRect()) } : null)
  }, [key, snap])   // eslint-disable-line

  if (!drawable(f, snap)) return null
  const pace = still() || drawn ? 0 : 0.5, tip = spot ?? named, word = tip && tell(about(tip.mark), snap, i18n)
  const own = TITLE[f.kind] ?? (again ? VIEW[f.kind] : undefined), title = own ? t(own) : m?.question[lang]
  return (
    <figure ref={box} className={`fig on-${f.kind} ${m?.kind === 'poster' ? 'is-poster' : ''}`} tabIndex={0} aria-label={title} onPointerMove={over} onPointerLeave={() => { if (!pinned) light(null) }} onClick={press} onKeyDown={keys} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { light(null); setPinned(false) } }}>
      {((title && !plain) || children) && f.kind !== 'pair' && <figcaption>{!plain && <h3>{title}</h3>}{children}</figcaption>}
      <div className="fig-in">
        {f.kind === 'line' && <Chart m={m!} size="page" pace={pace} />}
        {(f.kind === 'heads' || f.kind === 'trusted') && <Compare m={m!} />}
        {f.kind === 'moments' && <Moments m={m!} size="page" pace={pace} />}
        {f.kind === 'groups' && <Audience m={m!} by={f.arg ?? 'age'} size="page" pace={pace} />}
        {f.kind === 'reach' && <Reach m={m!} trusted size="page" pace={pace} />}
        {f.kind === 'plan' && <Plan snap={snap} onAsk={onAsk} />}
        {f.kind === 'tree' && <Tree snap={snap} />}
        {f.kind === 'ears' && <Ears snap={snap} />}
        {f.kind === 'zero' && <Spreaders snap={snap} />}
        {f.kind === 'makers' && <Makers snap={snap} />}
        {f.kind === 'pair' && [m!, b!].map(x => <div key={x.id} className="fig-half"><h3>{x.question[lang]}</h3><Chart m={x} size="page" pace={pace} /></div>)}
      </div>
      {tip && word && (
        <div className={`fig-tip ${tip.y < 100 ? 'under' : ''}`} style={{ '--x': `${tip.x}px`, '--y': `${tip.y < 100 ? tip.y + tip.h : tip.y}px`, '--l': `${tip.x}fr`, '--r': `${Math.max(1, box.current!.offsetWidth - tip.x)}fr` } as CSSProperties}>
          <div><span role="status">{word.says}</span>
          {pinned && spot && onAsk && <button ref={slab} type="button" className="fig-ask" onClick={e => { const { k: _, m: row, ...a } = about(spot.mark); onAsk(t(word.ask), row ? rowAbout(snap.markets[row - 1]) : a, e.currentTarget); light(null); setPinned(false) }}>{t(word.ask)}<i aria-hidden="true">→</i></button>}</div>
          {calls.length > 0 && spot && <i className="fig-dot" />}
        </div>
      )}
    </figure>
  )
}
/** "o=1" names the whole option, so it covers "o=1&k=belief" too. */
export const covers = (k: string, mark: string) => { const want = [...new URLSearchParams(k)], has = new URLSearchParams(mark); return want.every(([n, v]) => has.get(n) === v) }
/** The calls the forecast draws, as places in m.history. A long night keeps every second one, then every third: the same rule as in Chart. */
function steps(m: Market) {
  const n = m.history.length, every = Math.ceil(n / 50) || 1
  return m.history.map((_, i) => i).filter(i => (i + 1) % every === 0 || i === n - 1)
}

// ------------------------------------------------------------- the same chart in a few pixels

const W = 30, H = 18
type Dot = [x: number, y: number, w: number, h: number, tone: Letter | '', strength?: number]
const ABC: Letter[] = ['A', 'B', 'C']
function dots(f: Fig, s: Snapshot): Dot[] {
  const m = s.markets.find(x => x.id === f.market), r = m?.pulse, three = [0, 1, 2]
  const pairs = (a: number[], b: number[]): Dot[] => three.flatMap(o => [[0, o * 7, Math.max(1, Math.round(a[o] * W)), 2, ABC[o], 0.4], [0, o * 7 + 2, Math.max(1, Math.round(b[o] * W)), 2, ABC[o]]] as Dot[])
  const bars = (v: number[], h: number): Dot[] => v.map((x, n) => [0, n * (h + 1), Math.max(1, Math.round((x / Math.max(...v)) * W)), h, ''] as Dot)
  const curve = (x: Market, from: number, w: number): Dot[] => {
    const rows = [[0, 1 / 3, 1 / 3, 1 / 3], ...x.history], y = (c: number, o: number) => Math.round((1 - rows[Math.round((c / (w - 1)) * (rows.length - 1))][o + 1]) * (H - 1))
    return three.flatMap(o => Array.from({ length: w }, (_, c): Dot => { const a = y(Math.max(0, c - 1), o), b = y(c, o); return [from + c, Math.min(a, b), 1, Math.abs(a - b) + 1, ABC[o]] }))
  }
  switch (f.kind) {
    case 'line': return curve(m!, 0, W)
    case 'pair': return [...curve(m!, 0, 14), ...curve(s.markets.find(x => x.id === f.other)!, 16, 14)]
    case 'heads': return pairs(m!.outcomes.map(o => backing(m!, o)), m!.outcomes.map(o => o.p))
    case 'trusted': return pairs(r!.heads, r!.headsT)
    case 'moments': return m!.kind === 'poster'
      ? three.flatMap(o => r!.heat[o].map((v, z): Dot => [o * 10 + (z % 3) * 3, 1 + Math.floor(z / 3) * 4, 3, 4, ABC[o], 0.15 + v * 0.85]))
      : three.flatMap(o => Array.from({ length: W }, (_, c): Dot => { const h = Math.round(r!.heat[o][c + 1] * 5); return [c, o * 6 + 6 - Math.max(1, h), 1, Math.max(1, h), ABC[o], h ? 1 : 0.3] }))
    case 'groups': { const g = r!.seg[f.arg ?? 'age'], w = Math.floor((W + 2) / g.length) - 2; return g.flatMap((x, n) => { let y = 0; return three.map((o): Dot => { const h = o === 2 ? H - y : Math.round(x.heads[o] * H), d: Dot = [n * (w + 2), y, w, h, ABC[o]]; y += h; return d }) }) }
    case 'reach': return bars([...r!.reach!.acts].sort((a, b) => b - a).slice(0, 6), 2)
    case 'plan': {
      const rows = planOf(s).slice(0, 5), step = Math.floor((H + 1) / rows.length), h = Math.min(4, step - 1)
      return rows.flatMap(({ m, o, share, v }, n): Dot[] => [[0, n * step, 4, h, m.outcomes[o].letter], [5, n * step, Math.max(1, Math.round(share * 17)), h, m.outcomes[o].letter, 0.5], ...(v ? [[24, n * step, 6, h, '', v === 'wait' ? 0.3 : 1] as Dot] : [])])
    }
    case 'ears': return bars(s.ears.slice(0, 3).map(x => x.score), 5)
    case 'zero': return bars(s.spreaders.slice(0, 3).map(x => x.reach), 5)
    case 'makers': return bars(s.makers.slice(0, 3).map(x => x.pulse), 5)
    case 'tree': {
      const { nodes, leaves } = layout(s.tree), deep = Math.max(...nodes.map(n => n.depth)), x = (d: number) => 4 + Math.round((d / deep) * (W - 6)), y = (v: number) => Math.round((v / leaves) * (H - 2))
      return [[0, H / 2 - 2, 4, 4, ''], ...nodes.map((n): Dot => [x(n.depth), y(n.y), 2, 1, n.fan.o ?? '', n.fan.o ? 1 : 0.4])]
    }
  }
}
export function Mini({ f, snap }: { f: Fig; snap: Snapshot }) {
  return <svg className="mini" viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">{drawable(f, snap) && dots(f, snap).map(([x, y, w, h, l, k], n) => <rect key={n} x={x} y={y} width={w} height={h} className={`m-${l || 'x'}`} opacity={k} />)}</svg>
}

// ------------------------------------------------------------- the words that name a mark

export interface Link { text: string; mark: string; l?: Letter; fig: number }
/** Names that stand in the charts of an answer (one that stands in both comes twice), longest first, so "The Face" never hides in "The Face Off". */
export function namesOf(figs: Fig[], s: Snapshot, lang: Lang): Link[] {
  const all = figs.flatMap((f, fig): Link[] => {
    const m = s.markets.find(x => x.id === f.market), fans = (a: { handle: string; code: string }[]) => a.slice(0, 3).map(x => ({ text: x.handle, mark: `fan=${x.code}`, fig }))
    const options = (x?: Market) => x?.outcomes.map((o, n) => ({ text: o.name[lang], mark: `o=${n}`, l: o.letter, fig })) ?? []
    if (f.kind === 'plan') return planOf(s).map(x => ({ text: x.m.outcomes[x.o].name[lang], mark: `m=${x.n}`, l: x.m.outcomes[x.o].letter, fig }))
    if (f.kind === 'ears') return fans(s.ears)
    if (f.kind === 'makers') return fans(s.makers)
    if (f.kind === 'zero' || f.kind === 'tree') return fans(s.spreaders)
    if (f.kind === 'reach') return [...options(m), ...(m?.acts ?? []).map((a, i) => ({ text: a.name[lang], mark: `i=${i}`, fig }))]
    return f.kind === 'pair' ? [...options(m), ...options(s.markets.find(x => x.id === f.other))] : options(m)
  })
  return all.filter(x => x.text).sort((a, b) => b.text.length - a.text.length)
}
/** Every percentage the charts show, and whose it is. */
export function valuesOf(figs: Fig[], s: Snapshot): { n: number; mark: string; fig: number }[] {
  return figs.flatMap((f, fig) => {
    const m = s.markets.find(x => x.id === f.market), r = m?.pulse, each = (k: string, v: (o: number) => number) => m!.outcomes.map((_, o) => ({ n: pct(v(o)), mark: `o=${o}${k && `&k=${k}`}`, fig }))
    switch (f.kind) {
      case 'plan': return planOf(s).map(x => ({ n: pct(x.share), mark: `m=${x.n}`, fig }))
      case 'line': case 'pair': return each('', o => m!.outcomes[o].p)
      case 'heads': return [...each('belief', o => m!.outcomes[o].p), ...each('heads', o => backing(m!, m!.outcomes[o]))]
      case 'trusted': return r ? [...each('trusted', o => r.headsT[o]), ...each('heads', o => r.heads[o])] : []
      case 'reach': return r?.reach ? [...each('', o => r.reach!.sets[o].reach), ...r.reach.acts.map((p, i) => ({ n: pct(p), mark: `i=${i}`, fig }))] : []
      default: return []
    }
  })
}
export type Piece = string | (Link & { num?: boolean })
/** Cuts a line into plain text, names and numbers that stand in a chart. A number belongs to the option named last, and only if that option has it.
 *  before: what the lines above named last ("The Face leads. It has 44%."); it is brought up to date. */
export function pieces(line: string, names: Link[], values: ReturnType<typeof valuesOf>, before: { last: Link[] }): Piece[] {
  const esc = names.map(n => n.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), cut = new RegExp(`(${[...esc, '\\d+(?:[.,]\\d+)?\\s?%'].join('|')})`, 'gi')
  const out: Piece[] = []
  const [whole, left] = sentences(line, names.map(n => n.text))
  for (const sentence of [...whole, left]) {
    const parts = sentence.split(cut).filter(Boolean), named = parts.map(p => names.filter(n => n.text.toLowerCase() === p.toLowerCase()))
    parts.forEach((p, i) => {
      if (named[i].length) { out.push({ ...named[i][0], text: p }); return }
      const n = /^\d+\s?%$/.test(p) ? parseInt(p) : NaN, hits = values.filter(v => v.n === n)
      const near = [...named.slice(0, i).reverse(), ...named.slice(i), before.last].flat(), mine = (x: Link) => hits.find(h => h.fig === x.fig && covers(x.mark, h.mark)), who = near.find(mine)
      out.push(who ? { ...who, ...mine(who)!, text: p, num: true } : p)
    })
    before.last = named.findLast(x => x.length) ?? before.last
  }
  return out
}
