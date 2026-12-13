// The night in 20 seconds: one question again from its first call to the verdict. Everything comes from the snapshot,
// so it also plays from the last one this browser has kept, without a network.
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { leader, type Market, type Snapshot } from '../shared/game.ts'
import { useI18n } from './i18n.ts'
import { beat, Decrypt, still } from './kit.tsx'
import { store } from './net.ts'
import { Block } from './parts.tsx'
import { advice, demoOf } from './scenes.tsx'
import { Chains, Chart } from './stats.tsx'
import { Moments, Stamp, viewsOf } from './views.tsx'
import './night.css'

const key = (arena: string) => `app:night:${arena}`
let saved = 0
/** Keeps the newest snapshot for a night without a network, every five seconds at most. */
export const keep = (s: Snapshot) => { if (Date.now() - saved > 5000) { saved = Date.now(); store.set(key(s.arena), JSON.stringify(s)) } }
export const kept = (arena: string): Snapshot | null => { try { return JSON.parse(store.get(key(arena)) ?? 'null') } catch { return null } }

/** When the calls end, when the heat ends and when it is over, in seconds. A question without heat goes on with its calls until then. */
const CALLS = 11, HEAT = 15, END = 20
/** The question as it stood after n calls. What came later is not told: no winner, no verdict. */
const after = (m: Market, n: number): Market => {
  const history = m.history.slice(0, n), now = history.at(-1)
  return { ...m, history, status: 'open', winner: null, outcomes: m.outcomes.map((o, i) => ({ ...o, p: now ? now[i + 1] : 1 / 3 })) }
}

/** quiet: the wall plays it by itself. at: the question on screen; one that hardly anybody called gives way to the busiest. */
export function Night({ snap, at, size, quiet, onEnd }: { snap: Snapshot; at: number; size: 'wall' | 'page'; quiet: boolean; onEnd: () => void }) {
  const { t, lang } = useI18n(), [s] = useState(snap)           // what comes in now is not part of it
  const m = useMemo(() => { const now = s.markets[Math.min(at, s.markets.length - 1)]; return now.history.length > 9 ? now : s.markets.reduce((a, x) => (x.history.length > a.history.length ? x : a)) }, [s])   // eslint-disable-line
  const all = m.history.length, heat = viewsOf(m).includes('moments') && !!m.pulse?.peak.some(p => p !== null), calls = heat ? CALLS : HEAT
  const [{ n, part }, set] = useState({ n: still() ? all : 0, part: 'calls' as 'calls' | 'heat' | 'verdict' })
  useEffect(() => {
    const t0 = performance.now()
    return beat(30, now => {
      const sec = (now - t0) / 1000
      if (sec >= END) { onEnd(); return false }
      const next = { n: still() ? all : Math.min(all, Math.ceil(Math.max(0, (sec - 0.8) / (calls - 2)) * all)), part: sec < calls ? 'calls' as const : sec < HEAT ? 'heat' as const : 'verdict' as const }
      set(was => (was.n === next.n && was.part === next.part ? was : next))
    })
  }, [])   // eslint-disable-line

  // Fans stand in the order in which they came in, so the tree grows in that order, at the pace of the calls.
  const fans = all ? Math.ceil((n / all) * s.tree.length) : s.tree.length, full = n === all
  const grown = useMemo(() => ({ ...s, tree: s.tree.slice(0, fans), spreaders: full ? s.spreaders : [] }), [s, fans, full])
  const then = useMemo(() => after(m, n), [m, n])
  // The option the verdict is about, which need not be the one the crowd believes in.
  const v = m.pulse?.verdict, won = m.status === 'resolved' || !v ? leader(m) : v.o === null ? null : m.outcomes[v.o]
  const clock = new Date(m.history[Math.max(0, n - 1)]?.[0] ?? 0).toLocaleTimeString(lang === 'ro' ? 'ro-RO' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" className={`night night-${size}`} data-scene={part === 'verdict' ? 'spoiled' : 'sealed'} aria-label={`${t('h_night')}. ${t('close')}`} onClick={onEnd}>
      {!quiet && <i className="bigqr" style={{ display: 'none' }} />}{/* as in the code show: the chat leaves the keys alone */}
      <Decrypt as="h1" className="night-t" text={t('h_night')} />
      {part === 'verdict' ? (
        <span className="night-end">
          <Stamp m={m} size={size} />
          {won && <span className="night-o display"><Block l={won.letter} /><Decrypt text={won.name[lang]} delay={350} /></span>}
          <span className="night-why">{demoOf(s) ? `${t('y_inDemo')} ${advice(m, lang).why}` : advice(m, lang).why.replace(/^\p{L}/u, x => x.toUpperCase())}</span>
        </span>
      ) : (
        <>
          <span className="night-q">{m.question[lang]}</span>
          <span className="night-main" key={part}>{part === 'heat' ? <Moments m={m} size={size} pace={0} /> : <Chart m={then} size={size} pace={0} />}</span>
          <span className="night-tree"><Chains snap={grown} per={size === 'wall' ? 15 : 8} /></span>
          <span className="night-n"><span><b className="display">{clock}</b></span><span><b className="display">{fans}</b>{t('k_fans')}</span></span>
        </>
      )}
      <span className="night-time" aria-hidden="true">{Array.from({ length: END }, (_, i) => <i key={i} style={{ '--n': i } as CSSProperties} />)}</span>
    </button>
  )
}
