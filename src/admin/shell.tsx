// The frame of the admin panel: where you are, how you get elsewhere, and the assistant beside it.
import { Component, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { NAME } from '../../shared/game.ts'
import { useI18n, type Key } from '../i18n.ts'
import { onSize } from '../kit.tsx'
import { LangToggle } from '../parts.tsx'
import { partner } from '../partners.ts'
import Ai from './ai.tsx'
import type { Brand, Ctx, Place } from './types.ts'
import './shell.css'

/** Twelve by twelve cells, so that each one is two whole pixels on screen. */
const SHAPES = {
  today: '..#......#../############/############/#..........#/#........#.#/#.......##.#/#.#....##..#/#.##..##...#/#..####....#/#...##.....#/#..........#/############',
  tests: '###.########/###.########/###........./............/###.######../###.######../###........./............/###.####..../###.####..../###........./............',
  fans: '....####..../...######.../...######.../...######.../....####..../............/..########../.##########./############/############/############/............',
  room: '#####..#####/#...#..#...#/#.#.#..#.#.#/#...#..#...#/#####..#####/............/............/#####..##.##/#...#..#..#./#.#.#...###./#...#..#...#/#####..##.##',
  screen: '............/############/#..........#/#..........#/#..........#/#..........#/#..........#/############/.....##...../...######.../............/............',
  out: '............/#####......./#......#..../#......##.../#..#######../#..########./#..########./#..#######../#......##.../#......#..../#####......./............',
  star: '.....##...../.....##...../....####..../....####..../..########../############/############/..########../....####..../....####..../.....##...../.....##.....',
  plus: '............/.....##...../.....##...../.....##...../.....##...../.##########./.##########./.....##...../.....##...../.....##...../.....##...../............',
}
export type Shape = keyof typeof SHAPES
const PATHS = Object.fromEntries(Object.entries(SHAPES).map(([k, rows]) => [k, rows.split('/').flatMap((r, y) => [...r.matchAll(/#+/g)].map(x => `M${x.index} ${y}h${x[0].length}v1h-${x[0].length}z`)).join('')]))
export const Icon = ({ of }: { of: Shape }) => <svg className="sh-ico" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true"><path d={PATHS[of]} fill="currentColor" /></svg>

export const PLACES: Place[] = ['today', 'tests', 'fans', 'room']

/** The company's logo as it is, or our name in a room without a company. */
export function Mark({ arena }: { arena: string }) {
  const look = partner(arena)
  return look ? <img src={look.logo} alt={look.name} width={look.size[0]} height={look.size[1]} /> : <b className="display">{NAME}</b>
}

/** A link inside the panel: a real address, so it can also be opened in another tab. */
export function Go({ to, go, children, ...rest }: { to: string; go: () => void; children: ReactNode; className?: string; style?: CSSProperties; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  return <a href={to} {...rest} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go() }}>{children}</a>
}

/** A page that breaks says so in its own place: the rest of the panel goes on working. `at`: another page starts afresh. */
export class Guard extends Component<{ at: string; says: ReactNode; children: ReactNode }, { broke: string | null }> {
  state = { broke: null as string | null }
  static getDerivedStateFromError = () => ({ broke: '' })
  componentDidCatch() { this.setState({ broke: this.props.at }) }
  componentDidUpdate() { if (this.state.broke && this.state.broke !== this.props.at) this.setState({ broke: null }) }
  render() { return this.state.broke === null ? this.props.children : this.props.says }
}

const small = () => innerWidth < 1280
export function Shell({ ctx, brand, base, place, task, open, setOpen, onOut, onScreen, children }: {
  ctx: Ctx | null; brand: Brand; base: string; place: Place; task: { id?: string; market?: string; n: number } | null; open: boolean; setOpen: (on: boolean) => void
  onOut: () => void; onScreen: () => void; children: ReactNode
}) {
  const { t } = useI18n(), root = useRef<HTMLDivElement>(null), dock = useRef<HTMLElement>(null), from = useRef<HTMLElement | null>(null)
  const [over, setOver] = useState(small)      // the assistant lies over the page, so the page behind it is out of reach
  // A phone's keyboard covers the lower part of the page. The sheet stands on it.
  useEffect(() => {
    const fit = () => {
      const v = window.visualViewport
      setOver(small())
      root.current?.style.setProperty('--seen', `${Math.round(v?.height ?? innerHeight)}px`)
      root.current?.style.setProperty('--under', `${Math.max(0, Math.round(innerHeight - (v?.height ?? innerHeight) - (v?.offsetTop ?? 0)))}px`)
    }
    fit()
    return onSize(fit)
  }, [])
  const was = useRef(open)
  useEffect(() => {
    if (was.current === open) return
    was.current = open
    if (open) { delete document.documentElement.dataset.aiNews; from.current = document.activeElement as HTMLElement | null }
    else if (dock.current?.contains(document.activeElement) || document.activeElement === document.body) from.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]') && (over || dock.current?.contains(e.target as Node))) setOpen(false) }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open, over, setOpen])

  /** The sheet follows the finger and closes if it is let go a good way down, or fast. */
  const grab = (e: PointerEvent<HTMLElement>) => {
    const el = dock.current!, y = e.clientY, t0 = e.timeStamp, bar = e.currentTarget
    bar.setPointerCapture(e.pointerId)
    const move = (x: globalThis.PointerEvent) => { el.style.transition = 'none'; el.style.transform = `translateY(${Math.max(0, x.clientY - y)}px)` }
    const end = (x: globalThis.PointerEvent) => {
      const d = x.clientY - y
      bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', end); bar.removeEventListener('pointercancel', end)
      el.style.transition = el.style.transform = ''
      if (d > 120 || d > 24 && d / (x.timeStamp - t0) > 0.5) setOpen(false)
    }
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end)
  }

  const behind = open && over
  return (
    <div ref={root} className={`sh ${open ? 'is-ai' : ''}`} style={{ '--brand': brand.accent } as CSSProperties}>
      <header className="sh-top" inert={behind}>
        <Go to={base} go={() => ctx?.go({ place: 'today' })} aria-label={t('nav_today')}><Mark arena={ctx?.arena ?? brand.slug} /></Go>
        <LangToggle />
      </header>
      <nav className="sh-nav" aria-label={t('nav_places')} inert={behind}>
        <Go to={base} className="sh-logo" go={() => ctx?.go({ place: 'today' })} aria-label={t('nav_today')}><Mark arena={ctx?.arena ?? brand.slug} /></Go>
        {PLACES.map(p => (
          <Go key={p} to={p === 'today' ? base : `${base}/${p}`} className={`sh-go is-${p}`} aria-current={p === place ? 'page' : undefined} go={() => ctx?.go({ place: p })}><Icon of={p} /><span>{t(`nav_${p}` as Key)}</span></Go>
        ))}
        <button type="button" className="sh-go sh-ask" aria-expanded={open} aria-controls="sh-ai" onClick={() => setOpen(!open)}><Icon of="star" /><span>{t('nav_ai')}</span></button>
        <Go to={`${base}/screen`} className="sh-go is-foot" go={onScreen}><Icon of="screen" /><span>{t('nav_screen')}</span></Go>
        <button type="button" className="sh-go is-foot" onClick={onOut}><Icon of="out" /><span>{t('nav_out')}</span></button>
        <LangToggle />
      </nav>
      <main className="sh-main" inert={behind}><div className="sh-in">{children}</div></main>
      {behind && <button type="button" className="sh-scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />}
      <aside ref={dock} id="sh-ai" className="sh-ai" aria-label={t('nav_ai')} inert={!open}>
        <i className="sh-grab" aria-hidden="true" onPointerDown={grab} />
        {ctx && <Guard at={String(open)} says={<p className="sh-broke">{t('failed')}</p>}><Ai ctx={ctx} task={task} open={open} onClose={() => setOpen(false)} /></Guard>}
      </aside>
    </div>
  )
}
