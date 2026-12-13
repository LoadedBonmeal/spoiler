// The big screen of a room: one question at a time for the people in front of it. The work is done in the admin panel (admin/index.tsx).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { template } from '../shared/brief.ts'
import { drawable } from '../shared/figures.ts'
import { NAME, pct, type Brief as Advice, type Market, type Outcome, type Snapshot } from '../shared/game.ts'
import { Ask, explain, type Scene } from './ask.tsx'
import { useAuto } from './auto.ts'
import { Dossier } from './dossier.tsx'
import { useI18n } from './i18n.ts'
import { Decrypt, dissolve, onSize, setScene, Slab, still, Win } from './kit.tsx'
import { cameFrom, go as move, pin as held, usePath } from './nav.ts'
import { api, useCode, useLive, type Code } from './net.ts'
import { keep, kept, Night } from './night.tsx'
import { useLight } from './sky.tsx'
import { Block, LangToggle, LiveQr, Slip } from './parts.tsx'
import { partner, type Look } from './partners.ts'
import './room.css'
import { aboutOf, inviters, isReal, SceneView, scenesOf } from './scenes.tsx'
import { CodeShow } from './show.tsx'
import { Pick } from './views.tsx'

const W = 1920, H = 1080
const SCENES: string[] = ['result', 'why', 'who', 'trust', 'spread', 'ears', 'next'] satisfies Scene[]
/** Rooms where a fan needs a code to get in, so the plain address is no use on the screen. */
const DOORS = ['hall', 'stage']

/** What the wall shows. other: the second reading of a scene that has one. pace 0: at once, without the dissolve. */
interface Place { at: number; scene: Scene; other: boolean; reveal: string | null; pace: number }

export default function Host({ arena }: { arena: string }) {
  const { t, lang } = useI18n()
  const { snap, online, missing } = useLive(arena, 'stage')
  // The address may name a question and a scene: .../admin/screen/<question>/<scene>.
  const path = usePath().split('/').filter(Boolean), after = path.slice(path.indexOf('screen') + 1), base = `/${path.slice(0, path.indexOf('admin') + 1).join('/')}`
  const [view, setView] = useState<Place & { paper: boolean }>({ at: 0, scene: SCENES.includes(after[1]) ? after[1] as Scene : 'result', other: false, reveal: null, pace: 1, paper: false })
  const [dossier, setDossier] = useState(false)
  const [bigQr, setBigQr] = useState(false)
  const [night, setNight] = useState<Snapshot | null>(null)
  const [ai, setAi] = useState<{ key: string; brief: Advice } | null>(null)
  const [writing, setWriting] = useState(false)
  const simming = useRef(false), pin = held.get()
  const { scale, wide } = useFit()

  const at = Math.min(view.at, (snap?.markets.length ?? 1) - 1), m = snap?.markets[at]
  const admin = useCallback(<T,>(path: string, body: object = {}, wait?: number) =>
    api<T>(`${arena}/admin/${path}`, body, { 'x-admin-pin': pin }, wait), [arena, pin])
  const code = useCode(useCallback(() => api<Code>(`${arena}/code`, undefined, pin ? { 'x-admin-pin': pin } : {}, 5000), [arena, pin]))      // the code of a room with a door is for its host only
  /** To the panel, to the page this screen was opened from. Without the PIN that is the sign-in. */
  const leave = useCallback(() => { if (document.fullscreenElement) void document.exitFullscreen(); const to = cameFrom.startsWith(base) && !cameFrom.includes('/screen') ? cameFrom : base; dissolve(() => move(to)) }, [base])

  // Black while the question on screen is open, paper once it is closed.
  const goal = useRef<Place>(view), feed = useRef(snap)
  feed.current = snap
  const closed = (at: number) => { const all = feed.current?.markets ?? []; return all[Math.min(at, all.length - 1)]?.status === 'resolved' }
  /** A new question starts with its result, a new scene with its first reading. */
  const go = useCallback((to: Partial<Place>) => {
    goal.current = { ...goal.current, reveal: null, pace: 1, ...(to.at !== undefined && { scene: 'result' as const }), ...((to.at !== undefined || to.scene) && { other: false }), ...to }
    const apply = () => setView({ ...goal.current, paper: closed(goal.current.at) })
    if (goal.current.pace) dissolve(apply); else apply()
  }, [])
  useLayoutEffect(() => setScene(view.paper ? 'spoiled' : 'sealed'), [view.paper])
  useLight(m, true, 0.78)

  useEffect(() => { if (snap) keep(snap) }, [snap])
  // The question named in the address, once the room is known and whenever the panel names another.
  const named = after[0], known = !!snap
  useEffect(() => {
    const at = feed.current?.markets.findIndex(x => x.id === named) ?? -1
    if (at >= 0) go({ at, scene: SCENES.includes(after[1]) ? after[1] as Scene : 'result', pace: 0 })
  }, [named, after[1], known])   // eslint-disable-line
  // A question that closes while we watch gets the reveal, on every open projector.
  const wasOpen = useRef(new Set<string>())
  useEffect(() => {
    let shown = false
    for (const x of snap?.markets ?? []) {
      if (x.status === 'open') wasOpen.current.add(x.id)
      else if (wasOpen.current.delete(x.id)) { shown = true; go({ at: snap!.markets.indexOf(x), reveal: x.id }) }
    }
    if (!shown && closed(goal.current.at) !== view.paper) go({ at: goal.current.at })   // a reset room
  }, [snap, go])   // eslint-disable-line

  // Nobody at the keys: the wall runs by itself, and the first input puts everything back.
  const was = useRef<Place>(view)
  const { shot, toggle } = useAuto(snap, wide, !!code && code !== 'locked',
    x => { if (x.kind === 'scene') go({ at: x.at, scene: x.scene, pace: 0 }); else if (x.kind !== 'reveal' && goal.current.reveal) go({ pace: 0 }) },
    () => go({ ...was.current, reveal: null, pace: 0 }))
  if (!shot) was.current = view

  const simulate = async () => {
    if (simming.current) return
    if (!pin) { leave(); return }
    simming.current = true
    try { for (let i = 0; i < 15; i++) { await admin('sim'); await new Promise(r => setTimeout(r, 330)) } } catch { /* not in this room */ } finally { simming.current = false }
  }

  const briefKey = `${m?.id}:${lang}`
  const polish = useCallback(async () => {
    if (writing || !m) return
    if (!pin) { leave(); return }
    setWriting(true)
    // The server gives two models 12 seconds each.
    try { setAi({ key: briefKey, brief: await admin<Advice>('brief', { market: m.id, lang }, 27_000) }) }
    catch { setAi(null) } finally { setWriting(false) }
  }, [admin, writing, m, lang, briefKey, pin, leave])

  const has = m ? scenesOf(m, snap!) : [], scene = has.includes(view.scene) ? view.scene : 'result'
  // On a phone the row of scene names is longer than the screen: the current one comes into view.
  useEffect(() => { if (!wide) document.querySelector('.w-scenes [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [scene, wide, lang, !snap])
  const all = snap?.markets.length ?? 1, step = (by: number, pace = 1) => go({ at: (Math.min(goal.current.at, all - 1) + by + all) % all, pace })
  const turn = (by: number, pace: number) => { const now = Math.max(0, has.indexOf(goal.current.scene)); go({ scene: has[(now + by + has.length) % has.length], pace }) }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).matches?.('input, textarea, select')) return
      if (bigQr) { setBigQr(false); return }
      if (night) { setNight(null); return }
      if (view.reveal) { go({}); return }
      if (e.key === 'Escape') { leave(); return }      // an open chat has taken it already
      const n = Number(e.key), pace = e.repeat ? 0 : 1
      if (n >= 1 && n <= all) go({ at: n - 1, pace })
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turn(e.key === 'ArrowLeft' ? -1 : 1, pace)
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') step(e.key === 'ArrowUp' ? -1 : 1, pace)
      else if (e.code === 'Space') {
        // Not under a chat that covers the wall, and whatever was reached with Tab gets the bar itself.
        const hear = document.querySelector<HTMLButtonElement>('.s-hear')
        if (!hear || e.target !== document.body || document.documentElement.dataset.ask === 'full') return
        if (!e.repeat) hear.click()
      } else if (e.repeat) return
      else if (e.code === 'KeyV') { if (scene === 'result' || scene === 'who') go({ other: !goal.current.other }) }
      else if (e.shiftKey && e.code === 'KeyD') void simulate()
      else if ((e.shiftKey && e.code === 'KeyX') || e.code === 'KeyR') leave()
      else if (e.code === 'KeyX') { const about = m && aboutOf(scene, m, view.other); if (about && drawable(about, snap!)) explain(about, document.querySelector<HTMLElement>('.s-body')!) }
      else if (e.code === 'KeyB') { if (scene !== 'next') go({ scene: 'next' }); void polish() }
      else if (e.code === 'KeyA') toggle(e)
      else if (e.code === 'KeyN') setNight(snap ?? kept(arena))
      else if (e.code === 'KeyQ') { if (code === 'locked') leave(); else setBigQr(true) }
      else if (e.code === 'KeyP') setDossier(true)
      else if (e.code === 'KeyF') void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
      else return
      e.preventDefault()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })   // every render: cheaper than naming the ten things it reads

  if (missing) return <main className="notice"><Win title={t('unknown')} tone="paper" /></main>
  const replay = (s: Snapshot, quiet: boolean) => <Night snap={s} at={view.at} size={wide ? 'wall' : 'page'} quiet={quiet} onEnd={() => setNight(null)} />
  if (!snap || !m) return night && <div className={wide ? 'wall-fit' : ''} style={wide ? { width: W * scale, height: H * scale } : undefined}><div className={wide ? 'wall' : 'stack'} style={wide ? { transform: `scale(${scale})` } : undefined}>{replay(night, false)}</div></div>

  const look = partner(arena), scan = t(isReal(snap) ? 'y_scan' : 'scan')
  const join = `${location.origin}/${arena}`
  const asked = ai?.key === briefKey ? ai.brief : null
  const bullets = template({ ...snap, spreaders: inviters(snap) }, m.id, lang)
  const shown = snap.markets.find(x => x.id === view.reveal)
  const qr = <LiveQr now={code} url={join} title={scan} />
  const address = !DOORS.includes(arena) && <span className="url">{location.host}<wbr />/{arena}</span>
  // The newest call belongs to the question whose newest point is the newest of all.
  const call = snap.ticker.find(x => x.kind === 'call'), its = snap.markets.reduce((a, x) => ((x.history.at(-1)?.[0] ?? 0) > (a.history.at(-1)?.[0] ?? 0) ? x : a)).outcomes.find(o => o.letter === call?.letter)

  return (
    <div className={wide ? 'wall-fit' : 'stack-fit'} style={wide ? { width: W * scale, height: H * scale } : undefined}>
      {/* A mouse click leaves no focus behind, or the space bar would press that button again. */}
      <div className={wide ? 'wall' : 'stack'} style={wide ? { transform: `scale(${scale})` } : undefined} onMouseDown={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur() }}>
        <header className="w-top">
          {look && <Logo look={look} wide={wide} turn={`${at}${scene}`} />}
          <span className="w-mark display">{NAME}</span>
        </header>

        <SceneView snap={snap} m={m} scene={scene} other={view.other} onOther={other => go({ other })} wide={wide} pace={view.pace} steps={bullets} idea={asked?.idea} writing={writing}
          onStart={leave} onOwn={() => move(`${base}/tests/new/own`)}
          onIdea={m.status === 'open' ? () => void polish() : null} ideaText={t(writing ? 'polishing' : !asked ? 'w_plan' : asked.idea ? 'b_again' : 'h_noIdea')}
          join={<>
            <h2>{scan}</h2>
            {code === 'locked' ? <>{qr}<Slab kind="go" onClick={leave}>{t('pinForCode')}</Slab></> : <button type="button" aria-label={t('bigQr')} onClick={() => setBigQr(true)}>{qr}</button>}
            {address}
            {call && its && <p className="s-newest"><b>{call.handle}</b> {t('w_chose')} <b>{its.name[lang]}</b></p>}
          </>} />

        <nav className="w-bar">
          <span className="w-step">
            <button type="button" aria-label={t('w_before')} onClick={() => step(-1)}>‹</button><span title={m.question[lang]}>{t('w_of', { a: at + 1, b: all })}</span><button type="button" aria-label={t('w_after')} onClick={() => step(1)}>›</button>
          </span>
          <Pick key={shot ? `${at}${scene}` : ''} className={`w-scenes ${shot?.kind === 'scene' ? 'is-auto' : ''}`} label={t('w_scenes')} all={has.map(s => [s, t(`w_${s}`)])} now={scene} onPick={scene => go({ scene })} />
          <span className="tools">{!online && <span role="status">{t('reconnecting')}</span>}<LangToggle /><button type="button" className="w-out" aria-label={t('nav_back')} title={t('nav_back')} onClick={leave}>×</button></span>
        </nav>

        {shown && <Reveal key={shown.id} m={shown} onClose={() => go({})} />}
        <Lights snap={snap} />
        {(bigQr || shot?.kind === 'code') && <CodeShow qr={qr} code={code} snap={snap} m={m} address={address} auto={!bigQr} onClose={() => setBigQr(false)} />}
        {night ? replay(night, false) : shot?.kind === 'night' && replay(snap, true)}
      </div>
      <Ask arena={arena} snap={snap} pin={pin} market={m.id} onNeedPin={leave} scene={scene} onScene={(scene, market) => { const n = snap.markets.findIndex(x => x.id === market); go({ ...(n >= 0 && { at: n }), scene }) }} />
      {dossier && <Dossier snap={snap} arena={arena} admin={pin ? admin : null} m={m} bullets={bullets} idea={asked?.idea} onClose={() => setDossier(false)} />}
    </div>
  )
}

/** The partner's logo as it is. It turns once when the wall moves on, and passes its edge from front to front, so it never reads mirrored. */
function Logo({ look, wide, turn }: { look: Look; wide: boolean; turn: string }) {
  const ref = useRef<HTMLImageElement>(null), was = useRef(turn)
  const ratio = look.size[0] / look.size[1], w = Math.min(124 * Math.sqrt(ratio), 96 * ratio) * (wide ? 1 : 0.5)      // a long name gets more width, a square one more height, so all weigh the same
  useEffect(() => {
    if (was.current === turn) return
    was.current = turn
    const at = (deg: number) => `perspective(800px) rotateY(${deg}deg)`
    if (!still()) ref.current!.animate([{ transform: at(0), easing: 'ease-in' }, { transform: at(90), offset: 0.5 }, { transform: at(-90), offset: 0.5, easing: 'ease-out' }, { transform: at(0) }], 600)
  }, [turn])
  return <img ref={ref} className="w-logo" src={look.logo} alt={look.name} width={Math.round(w)} height={Math.round(w / ratio)} />
}

/** The wall is a fixed picture scaled to the window; below 1100 px the same parts stack and scroll. */
function useFit() {
  const read = () => ({ scale: Math.min(innerWidth / W, innerHeight / H), wide: innerWidth >= 1100 })
  const [s, set] = useState(read)
  useEffect(() => onSize(() => set(old => { const now = read(); return now.scale === old.scale && now.wide === old.wide ? old : now })), [])
  return s
}

function Reveal({ m, onClose }: { m: Market; onClose: () => void }) {
  const { t, lang } = useI18n()
  const w = m.outcomes.find(o => o.id === m.winner) as Outcome, f = m.firsts[0]
  const long = w.name[lang].length
  return (
    <button type="button" className="reveal" data-scene="spoiled" onClick={onClose} aria-label={`${t('winner')}: ${w.name[lang]}. ${t('close')}`}>
      <span className="reveal-q">{m.question[lang]}</span>
      <span className={`reveal-name display ${long > 18 ? 'is-long' : long > 11 ? 'is-mid' : ''}`}><Block l={w.letter} /><Decrypt text={w.name[lang]} delay={250} /></span>
      {f ? (
        <>
          <span className="reveal-first">
            <b className={`display c-${w.letter}`}>{pct(f.p)}%</b>
            <span>{t('firstAt')}<strong className="display"><Decrypt text={f.handle} delay={1100} /></strong></span>
          </span>
          <span className="reveal-slips">
            {m.firsts.length > 1 && m.firsts.map((x, i) => <Slip key={x.handle} name={x.handle} letter={w.letter} chance={x.p} delay={1500 + i * 80} foot={`#${i + 1}`} />)}
          </span>
        </>
      ) : <span className="reveal-q">{t('nobodyFirst')}</span>}
    </button>
  )
}

const pop = (el: HTMLElement | null) => { el?.showPopover() }
/** A fan's name, for six seconds, right across the screen: the reward the host just handed over. The next one waits its turn. */
function Lights({ snap }: { snap: Snapshot }) {
  const { t } = useI18n()
  const [line, setLine] = useState<{ name: string; n: number }[]>([]), n = useRef(0), now = line[0]
  useEffect(() => { if (snap.lights) setLine(l => [...l, { name: snap.lights!, n: n.current++ }]) }, [snap])
  useEffect(() => {
    if (!now) return
    const later = setTimeout(() => setLine(l => l.slice(1)), 6480)
    return () => clearTimeout(later)
  }, [now])
  if (!now) return null
  // It dissolves in and out in blocks, like the change between two screens. A popover, so it also shows over the open host panel.
  return (
    <div key={now.n} ref={pop} popover="manual" className="lights" data-scene="spoiled" role="status">
      <span className="lights-in" aria-hidden="true">{Array.from({ length: 72 }, (_, i) => <i key={i} style={{ '--n': (i * 37) % 72 } as CSSProperties} />)}</span>
      <p className="display"><Decrypt text={t('p_thanks')} mode="idle" /></p>
      <strong className={`display ${now.name.length > 14 ? 'is-long' : ''}`}><Decrypt text={now.name} delay={240} /></strong>
    </div>
  )
}
