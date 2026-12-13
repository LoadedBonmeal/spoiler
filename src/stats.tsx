// The live windows: the projector, the admin page on a phone, the fan's page and the printed dossier share them.
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { backing, kFactor, leader, pct, sleeper, topSleeper, type Market, type Snapshot, type TreeFan } from '../shared/game.ts'
import { LEVELS } from '../shared/pulse.ts'
import { best, Let, toneOf } from './admin/charts/pix.tsx'
import { turn } from './admin/charts/sums.ts'
import { useI18n } from './i18n.ts'
import { Decrypt, still, Win } from './kit.tsx'
import { Block, Calm, Num, Pct, signed, useRoll, useShown } from './parts.tsx'
import { layout, rowsOf } from './tree.ts'
import { Cells } from './views.tsx'

type Size = 'wall' | 'page'
const at = (n: number) => ({ '--n': n }) as CSSProperties

/** What a fan sees of a question before making a call on it. */
const Covered = () => <div className="covered"><i /><i /><i /><p>{useI18n().t('sealedPct')}</p></div>

// ------------------------------------------------------------- forecast

const PLOT = 600, PAD = 8
/** A number that counts up once, when its scene opens, and after that only runs to what it has become. */
export function Roll({ p, f = p => `${pct(p)}%` }: { p: number; f?: (p: number) => string }) {
  const calm = useContext(Calm), [to, set] = useState(() => (calm || still() ? p : 0)), now = useRoll(to)
  useEffect(() => set(p), [p])
  return <>{f(now)}</>
}
/**
 * The fans' guess, one step per answer: three lines as high as the box, each with a stroke of its own, the one in front drawn last and in full colour, and at its end its letter, share and name.
 * size: page shows every second answer from 50 on, wall from 100 on. pace: 1 on arrival, 0.5 for a later look, 0 for none.
 */
export function Chart({ m, size, pace = 1 }: { m: Market; size: Size; pace?: number }) {
  const { t, lang } = useI18n(), calm = useContext(Calm), plot = useRef<HTMLDivElement>(null), [h, setH] = useState(220)
  useLayoutEffect(() => { const el = plot.current!, fit = new ResizeObserver(() => setH(el.clientHeight || 220)); fit.observe(el); return () => fit.disconnect() }, [])
  const yOf = (p: number) => h - PAD - p * (h - 2 * PAD), gap = Math.min(h * 0.3, 184)
  const calls = [m.outcomes.map(() => 1 / 3), ...m.history.map(r => r.slice(1))], count = calls.length - 1
  const every = Math.ceil(count / (size === 'wall' ? 100 : 50)) || 1, rows = calls.filter((_, i) => i % every === 0 || i === count), last = rows.length - 1, step = PLOT / Math.max(8, rows.length)
  // Line ends follow the animated value; labels are pushed apart to stay readable.
  const ends = [useRoll(m.outcomes[0].p), useRoll(m.outcomes[1].p), useRoll(m.outcomes[2].p)], front = best(m.outcomes.map(o => o.p)), won = m.outcomes.findIndex(o => o.id === m.winner), lead = won < 0 ? front : won
  const before = useRef(count), rose = count > before.current ? calls[count].findIndex((p, i) => p > calls[count - 1][i]) : -1      // answers that were there when the chart appeared are not news
  const ys = ends.map((p, i) => ({ i, y: yOf(p) })).sort((a, b) => a.y - b.y)
  ys.forEach((e, n) => { e.y = Math.max(e.y, n ? ys[n - 1].y + gap : gap / 2) })
  for (let n = ys.length - 1; n >= 0; n--) ys[n].y = Math.min(ys[n].y, n === ys.length - 1 ? h - gap / 2 : ys[n + 1].y - gap)
  const label = (i: number) => ys.find(e => e.i === i)!.y, flip = turn(m.history), turned = Math.min(100, ((flip / every) * step) / PLOT * 100), kind = (i: number) => `l-${toneOf(m, i)} ${i === lead ? 'is-lead' : ''}`
  return (
    <div className={`chart chart-${size} ${calm || still() || !pace ? '' : 'is-new'}`} style={{ '--h': `${h}px`, '--pace': pace } as CSSProperties}>
      <div ref={plot} className="plot">
        {[75, 50, 25].map(g => <i key={g} className="grid" data-g={g} style={{ top: yOf(g / 100) }} />)}
        <svg viewBox={`0 0 ${PLOT} ${h}`} preserveAspectRatio="none" role="img" aria-label={m.outcomes.map(o => `${o.name[lang]} ${pct(o.p)}%`).join(', ')}>
          {[0, 1, 2].sort((a, b) => +(a === lead) - +(b === lead)).map(i => {
            let d = `M0 ${yOf(rows[0][i])}`
            for (let r = 1; r <= last; r++) d += `H${r * step}V${yOf(r === last ? ends[i] : rows[r][i])}`
            return <path key={i} d={`${d}H${PLOT}`} className={`line ${kind(i)}`} />
          })}
        </svg>
        {rose >= 0 && <i key={count} className={`spark c-${m.outcomes[rose].letter}`} style={{ top: yOf(ends[rose]) }} />}
        {!m.history.length && <p className="chart-empty">{t('waiting')}</p>}
        {flip > 0 && <i className="notch" style={{ left: `${turned}%` }} />}
      </div>
      <svg viewBox={`0 0 24 ${h}`} preserveAspectRatio="none" className="leads" aria-hidden="true">{[0, 1, 2].map(i => <path key={i} d={`M0 ${yOf(ends[i])}L24 ${label(i)}`} className={`lead ${kind(i)}`} />)}</svg>
      <div className="ends">{m.outcomes.map((o, i) => <div key={o.id} className={`end ${i === lead ? 'is-lead' : ''}`} style={{ top: label(i), ...at(i) }}><Let l={toneOf(m, i)} size={0} /><b className="display">{pace ? <Roll p={o.p} /> : <Pct p={o.p} />}</b><span>{o.id === m.winner && '✓ '}{o.name[lang]}</span></div>)}</div>
      <p className="chart-x"><span>{t('c_lean_from')}</span>{flip > 0 && turned > 24 && turned < 84 && <span style={{ left: `${turned}%` }}>{t('c_flip')}</span>}<span>{t('c_lean_to')}</span></p>
    </div>
  )
}

// ------------------------------------------------------------- heads and belief

/**
 * Why this is not a poll: heads counted, the same heads without the fans who never listened, and belief weighed.
 */
export function Compare({ m, sealed }: { m: Market; sealed?: boolean }) {
  const { t, lang } = useI18n()
  const [box, shown] = useShown<HTMLDivElement>()
  const s = sleeper(m), r = m.pulse, says = r && t('p_trustedN', { a: r.trusted, b: r.n })
  // From the rounded numbers on screen, so the sentence is what anybody can work out from them.
  const moved = r ? m.outcomes.map((o, i) => ({ o, by: pct(r.headsT[i]) - pct(backing(m, o)) })).sort((a, b) => a.by - b.by) : []
  return (
    <Win title={t('heads')} className="w-cmp" tag={!sealed && says ? <span className="cmp-tag">{says}</span> : undefined}>
      <div ref={box} className="cmp">
        {sealed ? <Covered /> : (
          <>
            <p className="cmp-head"><span aria-hidden="true">{t('backingRow')}</span><span>{says}</span><span aria-hidden="true">{t('c_guess')}</span></p>
            {m.outcomes.map((o, i) => (
              <div key={o.id} className="cmp-o" data-l={toneOf(m, i)}>
                <Let l={toneOf(m, i)} size={28} />
                <p className="cmp-name">{o.name[lang]}</p>
                {s === o && o !== leader(m) && <span className="tag cmp-s"><Decrypt text={t('sleeper')} /></span>}
                {([['backingRow', 'heads', backing(m, o)], ['p_trusted', 'trusted', r ? r.headsT[i] : null], ['c_guess', 'belief', o.p]] as const).map(([k, mark, p]) => (p === null ? <i key={k} hidden /> : (
                  <p key={k} className="cmp-r" data-mark={`o=${i}&k=${mark}`}><span className="cmp-l">{t(k)}</span><Cells p={shown ? p : 0} l={o.letter} /><b className="display">{shown ? <Pct p={p} /> : '0%'}</b></p>
                )))}
              </div>
            ))}
            {r && shown && (moved[0].by <= -3 || moved[2].by >= 3) && <p className="cmp-jokers">{t('p_jokers', { x: moved[0].o.name[lang], a: signed(moved[0].by), y: moved[2].o.name[lang], b: signed(moved[2].by) })}</p>}
          </>
        )}
      </div>
    </Win>
  )
}

// ------------------------------------------------------------- numbers

export function Kpis({ snap, size }: { snap: Snapshot; size: Size }) {
  const { t, num, num2, lang } = useI18n()
  const calm = useContext(Calm)
  const [box, shown] = useShown<HTMLDListElement>()
  const k = snap.kpi, star = topSleeper(snap.markets)?.name[lang] ?? '—'
  const n = (v: number, f = num) => (shown ? <Num n={v} f={f} /> : 0)
  return (
    <dl ref={box} className="kpis">
      <div style={at(0)}><dt>{t('k_fans')}</dt><dd>{n(k.fans)}</dd></div>
      {size === 'page' && <div style={at(1)}><dt>{t('k_calls')}</dt><dd>{n(k.calls)}</dd></div>}
      <div style={at(3)}><dt>{t('k_each')}</dt><dd>{n(kFactor(k) * 10, x => num2(x / 10, 1))}</dd></div>
      <div style={at(4)}><dt>{t('k_wants')}</dt><dd>{n(k.wants)}</dd></div>
      <div style={at(5)} className="kpi-name"><dt>{t('k_sleeper')}</dt><dd>{calm ? star : <Decrypt key={star} text={star} />}</dd></div>
    </dl>
  )
}

// ------------------------------------------------------------- tree

const TW = 552, TH = 284

/** Edges draw level by level and each fan snaps on when their line arrives. */
export function Tree({ snap }: { snap: Snapshot }) {
  const { t } = useI18n()
  const fans = snap.tree, star = snap.spreaders[0]?.code
  const [box, shown] = useShown<HTMLDivElement>()
  const { nodes, leaves, solos, hidden } = useMemo(() => layout(fans), [fans])
  // Who was there when the tree appeared, per round: everybody later is new and lights up once.
  const old = useMemo(() => new Set(fans.map(f => f.c)), [snap.round, shown])   // eslint-disable-line
  const first = useMemo(() => star, [snap.round, shown])                        // eslint-disable-line
  const strip = solos.length ? (nodes.length ? 92 : TH) : 0
  const area = TH - strip
  const row = leaves ? Math.min(30, area / leaves) : 0
  const s = Math.max(8, Math.min(24, Math.floor(row) - 4))
  const top = (area - row * leaves) / 2
  const x = (d: number) => 120 + d * 140
  const y = (n: number) => top + row * (n + 0.5)
  const alone = Math.max(8, Math.min(24, Math.floor(Math.sqrt((TW * (strip - 40)) / Math.max(1, solos.length))) - 4))
  const fit = Math.floor(TW / (alone + 4)) * Math.max(1, Math.floor((strip - 40) / (alone + 4)))
  // Counts of folded fans, skipping any that would print over the one above.
  let lastY = -99
  const counts = new Set(nodes.filter(n => n.folded > 0).sort((a, b) => a.y - b.y).filter(n => y(n.y) - lastY >= 22 && (lastY = y(n.y), true)))
  const look = (f: TreeFan) => `node ${f.o ? `n-${f.o}` : 'n-none'} ${old.has(f.c) ? '' : 'fresh'}`
  const when = (f: TreeFan, depth: number) => at(old.has(f.c) ? depth : 0)

  return (
    <Win title={t('tree')} className="w-tree">
      <div ref={box} className="tree">
        {star && <p className="star"><span className="tag">{t('patient')}</span> <b>{snap.spreaders[0].handle}</b></p>}
        {!fans.length ? <p className="empty">{t('treeEmpty')}</p> : shown && (
          <svg viewBox={`0 0 ${TW} ${TH}`} role="img" aria-label={t('tree')}>
            {nodes.length > 0 && <g><rect x="0" y={area / 2 - 26} width="56" height="52" className="root" /><text x="28" y={area / 2 + 10} textAnchor="middle" className="root-t">QR</text></g>}
            {nodes.map(n => {
              const px = n.parent ? x(n.parent.depth) + s : 56, py = n.parent ? y(n.parent.y) : area / 2
              const mid = (px + x(n.depth)) / 2
              return <path key={n.fan.c} d={`M${px} ${py}H${mid}V${y(n.y)}H${x(n.depth)}`} pathLength="1" className="edge-line" style={when(n.fan, n.depth)} />
            })}
            {nodes.map(n => (
              <g key={n.fan.c}>
                {n.fan.c === star && <rect x={x(n.depth) - 6} y={y(n.y) - s / 2 - 6} width={s + 12} height={s + 12} className={`ring ${star === first ? '' : 'fresh'}`} />}
                <rect x={x(n.depth)} y={y(n.y) - s / 2} width={s} height={s} data-mark={`fan=${n.fan.c}`} className={look(n.fan)} style={when(n.fan, n.depth)}><title>{n.fan.h}</title></rect>
                {counts.has(n) && <text className="n-count" x={x(n.depth) + s + 8} y={y(n.y) + 7}>+{n.folded}</text>}
              </g>
            ))}
            {strip > 0 && <text x="0" y={area + 22}>{t('alone')}: {solos.length}{hidden > 0 && ` · ${t('more', { n: hidden })}`}</text>}
            {strip > 0 && solos.slice(-fit).map((f, i) => {
              const per = Math.floor(TW / (alone + 4))
              return <rect key={f.c} x={(i % per) * (alone + 4) + 1} y={area + 36 + Math.floor(i / per) * (alone + 4)} width={alone} height={alone} data-mark={`fan=${f.c}`} className={look(f)} style={when(f, 1)}><title>{f.h}</title></rect>
            })}
          </svg>
        )}
      </div>
    </Win>
  )
}

const STEP = 34, DOT = 24
/** The chains for a whole screen, every fan as a bead in the colour of their call. per: how many beads to a line. The three who brought the most are larger. */
export function Chains({ snap, per }: { snap: Snapshot; per: number }) {
  const { t } = useI18n(), [box, shown] = useShown<HTMLDivElement>()
  const { chains, rows, hidden } = useMemo(() => rowsOf(snap.tree, per), [snap.tree, per])
  const old = useMemo(() => new Set(snap.tree.map(f => f.c)), [snap.round, shown])   // eslint-disable-line -- who comes later lights up once
  const top = [...snap.spreaders].sort((a, b) => b.reach - a.reach).slice(0, 3).map(s => s.code)
  const high = Math.max(8, rows) * STEP, up = (high - rows * STEP) / 2, y = (row: number) => up + (row + 0.5) * STEP, X = [142, 226, 290], end = X[2] + (per - 1) * STEP + 20
  const bead = (f: TreeFan, x: number, row: number, n: number) => { const s = top.includes(f.c) ? DOT + 8 : DOT; return <rect key={f.c} x={x - s / 2} y={y(row) - s / 2} width={s} height={s} data-mark={`fan=${f.c}`} className={`node ${f.o ? `n-${f.o}` : 'n-none'} ${old.has(f.c) ? '' : 'fresh'}`} style={at(old.has(f.c) ? n : 0)}><title>{f.h}</title></rect> }
  const line = (key: string, d: string, n: number) => <path key={key} d={d} pathLength="1" className="edge-line" style={at(n)} />
  return (
    <div ref={box} className="chains">
      {shown && rows > 0 && (
        <svg viewBox={`0 0 ${end} ${high + (hidden ? 48 : 0)}`} role="img" aria-label={t('tree')}>
          {chains.map(c => <g key={c.fan.c}>
            {line('in', `M84 ${high / 2}H112V${y(c.y)}H${X[0]}`, 0)}
            {c.twigs.map(w => <g key={w.fan.c}>
              {line('to', `M${X[0]} ${y(c.y)}H184V${y(w.y)}H${X[1]}`, 1)}
              {Array.from({ length: Math.ceil(w.run.length / per) }, (_, k) => line(`run${k}`, `M${X[1]} ${y(w.y)}${k ? `H256V${y(w.y + k)}` : ''}H${X[2] + (Math.min(per, w.run.length - k * per) - 1) * STEP}`, 2))}
              {w.run.map((f, k) => bead(f, X[2] + (k % per) * STEP, w.y + Math.floor(k / per), 2 + (k % per) / 4))}
              {bead(w.fan, X[1], w.y, 1)}
            </g>)}
            {bead(c.fan, X[0], c.y, 0)}
          </g>)}
          <rect y={high / 2 - 42} width="84" height="84" className="root" /><text x="42" y={high / 2 + 17} textAnchor="middle" className="root-t">QR</text>
          {hidden > 0 && <text x={X[0]} y={high + 36}>{t('more', { n: hidden })}</text>}
        </svg>
      )}
    </div>
  )
}

// ------------------------------------------------------------- boards and ticker

/** Rows that change place slide there instead of jumping. */
function useSlide<T extends HTMLElement>(ms: number, easing: string, flash: boolean) {
  const box = useRef<T>(null), was = useRef(new Map<string, [place: number, y: number]>())
  useLayoutEffect(() => {
    const now = new Map<string, [number, number]>()
    for (const el of box.current?.querySelectorAll<HTMLElement>('[data-row]') ?? []) {
      const key = el.dataset.row!, y = el.offsetTop, old = was.current.get(key), place = now.size
      now.set(key, [place, y])
      if (!old || old[0] === place || still()) continue
      el.animate([{ transform: `translateY(${old[1] - y}px)` }, { transform: 'none' }], { duration: ms, easing })
      if (flash) el.animate([{ background: 'var(--rule)' }, { background: 'var(--rule)' }], 500)
    }
    was.current = now
  })
  return box
}

function Board({ title, className, head, empty, rows }: { title: string; className: string; head: string[]; empty: string; rows: { key: string; handle: string; cells: ReactNode[] }[] }) {
  const body = useSlide<HTMLTableSectionElement>(300, 'cubic-bezier(.65, 0, .35, 1)', true)
  const [box, shown] = useShown<HTMLTableElement>()
  return (
    <Win title={title} className={className}>
      <table ref={box}>
        <thead><tr><th><span className="sr">{title}</span></th>{head.map(x => <th key={x}>{x}</th>)}</tr></thead>
        <tbody ref={body}>
          {shown && rows.map((r, i) => <tr key={r.key} data-row={r.key} data-mark={`fan=${r.key}`} style={at(i)}><td>{r.handle}</td>{r.cells.map((c, n) => <td key={n}>{c}</td>)}</tr>)}
          {!rows.length && <tr><td colSpan={head.length + 1} className="dust">{empty}</td></tr>}
        </tbody>
      </table>
    </Win>
  )
}

export function Ears({ snap }: { snap: Snapshot }) {
  const { t, num2 } = useI18n()
  return (
    <Board title={t('ears')} className="w-ears" head={[t('e_best'), t('e_off'), t('e_score')]} empty={t(snap.markets.some(x => x.status === 'resolved') ? 'nobodyFirst' : 'earsLater')}
      rows={snap.ears.slice(0, 3).map(e => ({
        key: e.code, handle: e.handle,
        cells: [<><Block l={e.best.letter} size={20} /> <Pct p={e.best.p} /></>, <Num n={e.brier * 100} f={n => num2(n / 100)} />, <Num n={e.score} />],
      }))} />
  )
}

export function Spreaders({ snap }: { snap: Snapshot }) {
  const { t, num, num2 } = useI18n()
  return (
    <Board title={t('spreaders')} className="w-zero" head={[t('s_direct'), t('s_reach'), t('s_score')]} empty={t('noSpread')}
      rows={snap.spreaders.slice(0, 3).map(s => ({
        key: s.code, handle: s.handle,
        cells: [<Num n={s.direct} f={num} />, <Num n={s.reach} f={num} />, <Num n={s.score * 10} f={n => num2(n / 10, 1)} />],
      }))} />
  )
}

/** Fans whose answers count most, and the Pulse they earned for them. */
export function Makers({ snap }: { snap: Snapshot }) {
  const { t, num, lang } = useI18n()
  return (
    <Board title={t('p_makers')} className="w-ears w-makers" head={[t('p_level'), t('p_pulse')]} empty={t('p_wMakers')}
      rows={snap.makers.slice(0, 3).map(x => ({ key: x.code, handle: x.handle, cells: [LEVELS[x.level][lang], <Num n={x.pulse} f={num} />] }))} />
  )
}

/** `quiet` leaves the percentages out, for a fan who has not made every call yet. */
export function Ticker({ snap, quiet }: { snap: Snapshot; quiet?: boolean }) {
  const { t } = useI18n()
  const list = useSlide<HTMLUListElement>(160, 'steps(4)', false)
  const total = snap.kpi.calls + snap.kpi.fans
  return (
    <Win title={t('ticker')} className="w-tick">
      <ul ref={list} className="ticker">
        {snap.ticker.slice(0, 6).map((r, i) => (
          <li key={`${r.kind}${r.handle}${r.letter}${total - i}`} data-row={`${r.kind}${r.handle}${r.letter}${total - i}`} style={at(i)}>
            <Block l={r.kind === 'call' ? r.letter : null} size={24} />
            <span className="who">{r.handle}</span>
            <span className="dust">{r.kind === 'join' ? t('joined') : quiet ? '' : `${pct(r.p!)}%`}</span>
          </li>
        ))}
        {!snap.ticker.length && <li className="dust">{t('waiting')}</li>}
      </ul>
    </Win>
  )
}

// ------------------------------------------------------------- advice

/** stamp: the verdict, where the projector has the heading. note: how solid it is, under the first line. */
/** Three lines written by our rules. Under them, when asked for, one idea of a model, the only line with the AI mark. */
export function Brief({ bullets, idea, writing, stamp, note, children }: { bullets: string[]; idea?: string; writing?: boolean; stamp?: ReactNode; note?: string | null; children?: ReactNode }) {
  const { t } = useI18n()
  return (
    <Win title={stamp ? <><span className="w-brief-t">{t('brief')}</span>{stamp}</> : t('brief')} className="w-brief" tag={children}>
      <ol className={`brief ${bullets.some((b, i) => b.length + (i ? 0 : note?.length ?? 0) > 160) ? 'long' : ''}`}>{bullets.map((b, i) => <li key={b}><b className="display" aria-hidden="true">{i + 1}</b><span>{b}{!i && note && <span className="hold"> {note}</span>}</span></li>)}</ol>
      {(writing || idea) && <p className="idea" role="status"><span className="tag ai">AI</span>{writing ? <Decrypt key="w" mode="idle" text={t('polishing')} /> : <Decrypt key={idea} text={idea!} />}</p>}
    </Win>
  )
}
