// How the room leaned: one column for every answer, always full, so nothing crosses and the eye only follows which colour grows.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { inText } from '../../../shared/brief.ts'
import { pct, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import type { ChartBase } from '../types.ts'
import { best, cut, de, Empty, Let, Take, toneOf } from './pix.tsx'
import { turn } from './sums.ts'

const ROWS = 10, KEPT = 240      // the room sends its last 240 answers
/** cell: its size in px. least: from how many answers on there is something to draw. names: under each share, for a place that does not say them already. */
export function Lean({ m, pace = 1, cell = 14, least = 5, names }: ChartBase & { cell?: number; least?: number; names?: boolean }) {
  const { t, lang, num } = useI18n(), h = m.history, n = h.length, step = cell + 2, box = useRef<HTMLDivElement>(null), [cols, setCols] = useState(24), ref = useIn<HTMLDivElement>(pace ? 0 : null), flip = turn(h)
  useLayoutEffect(() => {
    const fit = new ResizeObserver(([e]) => setCols(Math.max(8, Math.floor((e.contentRect.width + 2) / step))))
    fit.observe(box.current!)
    return () => fit.disconnect()
  }, [step])
  const none = n < least, rowOf = (c: number) => Math.floor((c / (cols - 1)) * (n - 1)), at = flip ? Array.from({ length: cols }, (_, c) => c).find(c => rowOf(c) >= flip) ?? cols - 1 : -1
  const now = none ? [] : m.outcomes.map((_, i) => h[n - 1][i + 1]), end = cut(now, ROWS), gap = names ? Math.max(46, cell * 2.8) : Math.max(26, cell * 2)
  // The three shares stand beside their colour, and make room for each other.
  const ys = end.map((c, i) => (end.slice(0, i).reduce((a, x) => a + x, 0) + c / 2) * step)
  ys.forEach((y, i) => { ys[i] = Math.max(y, i ? ys[i - 1] + gap : gap / 2) })
  for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? ROWS * step - 2 - gap / 2 : ys[i + 1] - gap)
  const plot = (
    <div ref={box} className={`ln-plot ${at > 0 ? 'has-flip' : ''}`} style={{ '--cell': `${cell}px`, '--cols': cols } as CSSProperties}>
      {at > 0 && <span className={`ln-flip ${at > cols / 2 ? 'is-late' : ''}`} style={{ '--at': at } as CSSProperties}><span>{t('c_flip')}</span></span>}
      <div ref={ref} className="ln-cols m-cols" role="img" aria-label={none ? t('c_empty0') : m.outcomes.map(o => `${o.name[lang]} ${pct(o.p)}%`).join(', ')}>
        {Array.from({ length: cols }, (_, c) => <span key={c} style={{ '--i': Math.min(c, 40) / 2, '--n': ROWS } as CSSProperties}>{!none && cut(h[rowOf(c)].slice(1), ROWS).map((k, o) => <i key={o} data-l={toneOf(m, o)} data-mark={`i=${rowOf(c)}&o=${o}`} style={{ height: k * step }} />)}</span>)}
      </div>
    </div>
  )
  if (none) return <Empty need={least - n}>{plot}</Empty>
  return (
    <div className={`ln ${names ? 'has-names' : ''}`} style={{ '--cell': `${cell}px` } as CSSProperties}>
      {plot}
      <div className="ln-end" style={{ height: ROWS * step - 2 }}>{now.map((p, i) => <span key={i} style={{ top: ys[i] }}><Let l={toneOf(m, i)} size={Math.max(20, cell * 1.5)} /><b>{pct(p)}%</b>{names && <small>{m.outcomes[i].id === m.winner && '✓ '}{m.outcomes[i].name[lang]}</small>}</span>)}</div>
      <p className="ln-foot"><span>{n < KEPT ? t('c_lean_from') : t('c_lean_kept', { n: num(KEPT) })}</span><span>{t('c_lean_to')}</span></p>
    </div>
  )
}
export function LeanTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), n = m.history.length, flip = turn(m.history)
  if (n < 5) return null
  const last = best(m.history[n - 1].slice(1)), x = toneOf(m, last) === 'N' ? t('c_neitherWord') : inText(m.outcomes[last], lang)
  return <Take b={n >= KEPT ? t('c_leadsNow', { x }) : flip ? t(flip === 1 ? 'c_flipped1' : 'c_flipped', { x, n: flip, de: de(flip) }) : t('c_noflip', { x })}>{t('c_lean_how')}</Take>
}
