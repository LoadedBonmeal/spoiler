import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { NAME, PARTNERS, type Letter, type Partner, type Snapshot } from '../shared/game.ts'
import { Crowd, type CrowdApi } from './crowd.tsx'
import './home.css'
import { useI18n } from './i18n.ts'
import { Decrypt, setScene, Spin, still } from './kit.tsx'
import { setMood } from './sky.tsx'
import { cameFrom } from './nav.ts'
import { store, useLive } from './net.ts'
import { LangToggle } from './parts.tsx'
import { LOOK, partner } from './partners.ts'
import { dive, QrLogo, surface } from './qr.tsx'

/** Times in ms. First visit: the headline decrypts alone in the middle, then moves up and the logos arrive under it. Any input skips it. */
const FIRST = { text: 1300, move: 1500, logos: 1750, step: 110, end: 3200 }
const AGAIN = { text: 450, move: 0, logos: 150, step: 50, end: 1200 }
const LETTERS: Letter[] = ['A', 'B', 'C']

export default function Home() {
  const { t, lang } = useI18n()
  const [back] = useState(() => cameFrom.slice(1).split('/')[0])
  const [plan] = useState(() => (partner(back) ? null : store.get('app:seen') ? AGAIN : FIRST))
  const [done, setDone] = useState(plan === null)
  const [leaving, setLeaving] = useState(false)
  const [host, setHost] = useState(false)      // the logos lead to the rooms' host side, where the PIN is asked
  const [pulse, setPulse] = useState<Partial<Record<Partner, number>>>({})
  const crowd = useRef<CrowdApi>(null), title = useRef<HTMLDivElement>(null), logos = useRef<HTMLElement>(null)
  const live = useRef<Partial<Record<Partner, Snapshot>>>({})

  useLayoutEffect(() => {
    setScene('sealed')
    store.set('app:seen', '1')
    return partner(back) ? surface(back) : undefined
  }, [back])

  // The headline waits in the middle of the screen, then takes its place.
  useLayoutEffect(() => {
    if (done || !plan?.move || still()) return
    const el = title.current!, box = el.getBoundingClientRect()
    const a = el.animate([{ transform: `translateY(${innerHeight / 2 - box.top - box.height / 2}px)` }, { transform: 'none' }], { duration: 800, delay: plan.move, easing: 'cubic-bezier(.77,0,.175,1)', fill: 'backwards' })
    return () => a.cancel()
  }, [done, plan])
  useEffect(() => {
    if (done || !plan) return
    const skip = () => setDone(true), timer = setTimeout(skip, plan.end)
    for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, skip, { passive: true })
    return () => { clearTimeout(timer); for (const e of ['pointerdown', 'keydown', 'wheel']) removeEventListener(e, skip) }
  }, [done, plan])

  /** Light in the crowd, sparks to that room's logo, and the logo takes the hit. */
  const call = useCallback((slug: Partner, letter: Letter, from?: { x: number; y: number }) => {
    const box = logos.current?.querySelector(`[data-slug=${slug}]`)?.getBoundingClientRect()
    crowd.current?.call(letter, box && { x: box.x + box.width / 2, y: box.y + box.height * 0.7, done: () => setPulse(p => ({ ...p, [slug]: (p[slug] ?? 0) + 1 })) }, from)
  }, [])
  const pick = useCallback((from?: { x: number; y: number }) => {
    const slug = PARTNERS[Math.floor(Math.random() * PARTNERS.length)]
    const m = live.current[slug]?.markets.find(x => x.status === 'open')
    let r = Math.random(), i = 0
    while (m && i < 2 && (r -= m.outcomes[i].p) > 0) i++
    call(slug, LETTERS[m ? i : Math.floor(r * 3)], from)
  }, [call])
  useEffect(() => {
    if (!done || still()) return
    pick()
    const every = setInterval(() => { if (!document.hidden) pick() }, 4200)
    return () => clearInterval(every)
  }, [done, pick])

  /** A real call in a room shows here at once. */
  const heard = useCallback((slug: Partner, s: Snapshot) => {
    const was = live.current[slug]
    live.current[slug] = s
    // The horizon here is all five rooms together.
    const open = Object.values(live.current).flatMap(r => r?.markets.filter(m => m.status === 'open') ?? [])
    if (open.length) setMood({ p: [0, 1, 2].map(i => open.reduce((a, m) => a + (m.outcomes[i]?.p ?? 0), 0) / open.length) })
    if (!was || s.kpi.calls <= was.kpi.calls) return
    const rise = s.markets.flatMap(m => m.outcomes.map(o => ({ l: o.letter, d: o.p - (was.markets.find(x => x.id === m.id)?.outcomes.find(x => x.id === o.id)?.p ?? o.p) })))
    call(slug, rise.reduce((a, b) => (b.d > a.d ? b : a)).l)
  }, [call])

  const enter = (slug: Partner) => { if (leaving) return; setLeaving(true); setDone(true); void dive(slug, host ? `/${slug}/admin` : undefined) }
  return (
    <div className={`home ${leaving ? 'leaving' : ''}`} onPointerDown={e => { if (done && !(e.target as Element).closest('button, a')) pick({ x: e.clientX, y: e.clientY }) }}>
      <Crowd api={crowd} wait={done || !plan ? 0 : plan.move} />
      <header className="home-bar"><span aria-label={NAME} role="img"><Spin width={168} /></span>
        <span className="tools"><LangToggle /><button type="button" className="hostbtn" aria-pressed={host} onClick={() => setHost(!host)}>{t('host')}</button></span></header>
      <main className="home-main">
        <div ref={title}><Decrypt as="h1" key={lang + host} text={t(host ? 'hostRoom' : 'headline')} mode={plan && !host ? 'idle' : 'glitch'} ms={plan?.text} /></div>
        <p className="home-says" style={{ '--at': `${done || !plan ? 0 : plan.logos}ms` } as CSSProperties}>{t(host ? 'hostRoomSub' : 'y_home')}</p>
        <nav ref={logos} className="gates" aria-label={t('pickRoom')}>
          {PARTNERS.map((slug, i) => <Logo key={slug} slug={slug} start={done || !plan ? null : plan.logos + i * plan.step} pulse={pulse[slug] ?? 0} onOpen={() => enter(slug)} />)}
        </nav>
      </main>
      <span className="made" role="img" aria-label={t('p_ai')}>AI</span>
      {done && PARTNERS.map(slug => <Feed key={slug} slug={slug} heard={heard} />)}
    </div>
  )
}

/** Listens to one room. Nothing to see. */
function Feed({ slug, heard }: { slug: Partner; heard: (slug: Partner, s: Snapshot) => void }) {
  const { snap } = useLive(slug, 'fan')
  useEffect(() => { if (snap) heard(slug, snap) }, [snap, slug, heard])
  return null
}

function Logo({ slug, start, pulse, onOpen }: { slug: Partner; start: number | null; pulse: number; onOpen: () => void }) {
  const { t } = useI18n(), look = LOOK[slug]
  const [hot, setHot] = useState(false)
  return (
    <button type="button" className="gate" data-slug={slug} style={{ '--wide': look.wide } as CSSProperties} aria-label={t('openRoom', { x: look.name })} onClick={onOpen}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHot(true) }} onPointerLeave={() => setHot(false)}
      onFocus={e => setHot(e.currentTarget.matches(':focus-visible'))} onBlur={() => setHot(false)}>
      <QrLogo slug={slug} start={start} hot={hot} pulse={pulse} />
    </button>
  )
}
