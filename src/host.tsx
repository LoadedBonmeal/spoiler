// The stage of a room: one question, one picture, one sentence at a time, and under it the decision. Behind the PIN it is the whole admin panel
// (admin/index.tsx asks for the PIN); at /<room>/admin/screen it is the big screen for the people in front of it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { template } from '../shared/brief.ts'
import { drawable } from '../shared/figures.ts'
import { NAME, pct, type Brief as Advice, type Desk, type Market, type Outcome, type Snapshot } from '../shared/game.ts'
import { tasksFor } from '../shared/tasks.ts'
import Ai, { AiKey } from './admin/ai.tsx'
import { Guard } from './admin/bits.tsx'
import { brandOf } from './admin/brands.ts'
import { Page, pageOf, PAGES, type PageId } from './admin/menu.tsx'
import { Announce, RoomStrip, Strip } from './admin/strip.tsx'
import { toDecide } from './admin/today.tsx'
import type { Ctx, View } from './admin/types.ts'
import { explain } from './ask.tsx'
import { useAuto } from './auto.ts'
import { Dossier } from './dossier.tsx'
import { useI18n, type Key } from './i18n.ts'
import { Decrypt, dissolve, setScene, Slab, still, wipe } from './kit.tsx'
import { go as slideTo, Pager, slide, type Dir } from './native.tsx'
import { go as move, usePath } from './nav.ts'
import { api, useCode, type Code } from './net.ts'
import { keep, kept, Night } from './night.tsx'
import { Block, LangToggle, LiveQr, Slip } from './parts.tsx'
import { partner, type Look } from './partners.ts'
import './room.css'
import { HOLD, type Has, type Spot } from './round.ts'
import { aboutOf, Decide, inviters, isReal, nextReading, SceneView, scenesOf, titleOf } from './scenes.tsx'
import { CodeShow } from './show.tsx'
import { useLight } from './sky.tsx'
import './stage.css'
import { Pick } from './views.tsx'

const W = 1920, H = 1080
/** Rooms where a fan needs a code to get in, so the plain address is no use on the screen. */
const DOORS = ['hall', 'stage']
/** Where a model answers, the server gives it longer than ten seconds. */
const SLOW = /^(task|ask|brief)\b/
const VIEWS: View[] = ['result', 'why', 'who', 'own', 'next']
const viewOf = (v?: string): View => VIEWS.find(x => x === v) ?? 'result'

/** The address behind /<room>/admin as a place of the stage, and back. On the big screen everything stands behind /screen. */
function read(rest: string[], big: boolean, s: Snapshot | null): Spot {
  if (big) return rest[0] === 'decide' || rest[0] === 'board' ? { at: rest[0] } : { at: 'q', id: (s?.markets.find(m => m.id === rest[0]) ?? s?.markets.find(m => m.status === 'open') ?? s?.markets[0])?.id ?? '', view: viewOf(rest[1]) }
  if (rest[0] === 't') return { at: 'q', id: rest[1] ?? '', view: viewOf(rest[2]) }
  if (rest[0] === 'board') return { at: 'board' }
  const page = pageOf(`/${rest.join('/')}`) ?? (rest[0] === 'room' ? 'code' : null)      // where the code of the room used to be
  return page ? { at: 'page', id: page } : { at: 'decide' }
}
const write = (to: Spot, big: boolean) => to.at === 'q' ? `${big ? '/screen' : '/t'}/${encodeURIComponent(to.id)}${to.view === 'result' ? '' : `/${to.view}`}` : to.at === 'page' ? PAGES[to.id as PageId].to : big ? `/screen/${to.at}` : to.at === 'board' ? '/board' : ''

export default function Host({ arena, pin, snap, online, big, onOut }: { arena: string; pin: string; snap: Snapshot | null; online: boolean; big: boolean; onOut: () => void }) {
  const { t, lang } = useI18n(), brand = brandOf(arena), stage = useRef<HTMLDivElement>(null), { phone, slim, wide } = useSize(stage)
  const path = usePath().split('/').filter(Boolean).map(decodeURIComponent), cut = path.indexOf('admin') + 1, base = `/${path.slice(0, cut).join('/')}`
  const spot = read(path.slice(cut + (big ? 1 : 0)), big, snap)
  const [reading, setReading] = useState({ of: '', n: 0 }), [reveal, setReveal] = useState<string | null>(null), [closing, setClosing] = useState<string | null>(null), [pick, setPick] = useState('')
  const [dossier, setDossier] = useState(false), [bigQr, setBigQr] = useState(false), [night, setNight] = useState<Snapshot | null>(null), [pace, setPace] = useState(1)
  const [idea, setIdea] = useState<{ key: string; brief: Advice } | null>(null), [writing, setWriting] = useState(false)
  const [open, setOpen] = useState(false), [task, setTask] = useState<{ id?: string; market?: string; n: number } | null>(null), [desk, setDesk] = useState<Desk | null>(null)

  // ------------------------------------------------------------- the room and its host

  const admin = useCallback(<T,>(what: string, body: object = {}, wait?: number) => api<T>(`${arena}/admin/${what}`, body, { 'x-admin-pin': pin }, wait ?? (SLOW.test(what) ? 30_000 : undefined)), [arena, pin])
  const code = useCode(useCallback(() => api<Code>(`${arena}/code`, undefined, pin ? { 'x-admin-pin': pin } : {}, 5000), [arena, pin]))      // the code of a room with a door is for its host only
  const out = useRef(onOut); out.current = onOut
  const reload = useCallback(async () => { try { setDesk(await admin<Desk>('desk')) } catch (e) { if ((e as Error).message === 'BAD_PIN') out.current(); throw e } }, [admin])
  // What fans ask for at the desk is not part of the live feed: it is read again on every page, and every ten seconds where it is shown.
  const shows = spot.at === 'page' && !['menu', 'tests', 'new', 'own', 'real'].includes(spot.id)
  useEffect(() => {
    if (!pin || big) return
    const get = () => { if (!document.hidden) void reload().catch(() => {}) }
    get()
    if (!shows) return
    const every = setInterval(get, 10_000)
    return () => clearInterval(every)
  }, [reload, shows, pin, big])
  useEffect(() => { if (snap) keep(snap) }, [snap])

  // ------------------------------------------------------------- what there is to show

  // The tests ready for a decision, the most solid first. A vote that lands does not shuffle them under somebody's eyes.
  const line = useRef<string[]>([]), ready = useMemo(() => {
    const now = toDecide(snap?.markets ?? []), ids = now.map(m => m.id)
    line.current = [...line.current.filter(id => ids.includes(id)), ...ids.filter(id => !line.current.includes(id))]
    return line.current.map(id => now.find(m => m.id === id)!)
  }, [snap])
  const has: Has = {
    decide: ready.length > 0, board: snap ? brand.scenes(snap, null).length : 0, own: m => brand.scenes(snap!, m).length, code: !!code && code !== 'locked',
    why: m => scenesOf(m).includes('why') && drawable(aboutOf('why', m, 0)!, snap!), who: m => drawable(aboutOf('who', m, 0)!, snap!),
  }
  const { shot, turn: round, toggle } = useAuto(snap, !wide || spot.at === 'page' || open || dossier || !!closing || bigQr || !!night, has)
  /** What the stage shows: where its host is, or what plays by itself. */
  const played = useRef<{ spot: Spot; other: number } | null>(null)
  if (!shot) played.current = null; else if (shot.kind === 'scene') played.current = shot
  const here = played.current?.spot ?? spot, all = snap?.markets ?? []
  const viewsOf = (m: Market): View[] => scenesOf(m).flatMap(v => (v === 'next' && brand.scenes(snap!, m).length ? ['own' as const, v] : [v]))
  const fit = (v: View, m: Market): View => (viewsOf(m).includes(v) ? v : 'result')
  const m = here.at === 'q' ? all.find(x => x.id === here.id) : here.at === 'decide' ? ready.find(x => x.id === pick) ?? ready[0] : undefined
  const view = here.at === 'q' && m ? fit(here.view, m) : 'result', key = here.at === 'q' ? `${here.id}/${view}` : here.at === 'page' ? here.id : here.at, other = played.current?.other ?? (reading.of === key ? reading.n : 0)
  const parts = snap && here.at === 'board' ? brand.scenes(snap, null) : snap && m && view === 'own' ? brand.scenes(snap, m) : [], part = parts[Math.min(other, parts.length - 1)]
  const busiest = all.filter(x => x.status === 'open').reduce<Market | undefined>((a, x) => (!a || x.history.length > a.history.length ? x : a), undefined)
  const title = !snap ? '' : here.at === 'page' ? t(PAGES[here.id as PageId].title) : here.at === 'decide' ? titleOf('decide', m, t, lang) : part ? part.title[lang] : here.at === 'board' ? '' : !m ? t('t_gone') : titleOf(view === 'own' ? 'result' : view, m, t, lang)

  // ------------------------------------------------------------- moving about

  const was = useRef(spot), roof = useRef<Spot>({ at: 'decide' }); was.current = spot
  if (spot.at === 'decide' || spot.at === 'board' || spot.at === 'page' && spot.id === 'tests') roof.current = spot
  /** pace 0: at once, without a move. dir: how it moves on a phone. From question to question a phone keeps one step in its history. */
  const show = useCallback((to: Spot, pace = 1, dir: Dir = 'tab') => {
    const next = base + write(to, big)
    setReveal(null)
    if (next === location.pathname) return
    const go = (replace = false) => { setPace(pace); move(next, replace) }
    if (innerWidth >= 700) { if (pace) dissolve(go); else go() }
    else if (was.current.at === 'q' && to.at === 'q') slide(pace ? 'tab' : 'none', () => go(true))
    else slideTo(next, dir)
  }, [base, big])
  const setOther = (n: number) => dissolve(() => setReading({ of: key, n }))
  /** To the panel from the big screen, or to the sign-in. */
  const leave = useCallback(() => { if (document.fullscreenElement) void document.exitFullscreen(); const s = was.current; dissolve(() => move(base + (pin && s.at !== 'page' ? write(s, false) : ''))) }, [base, pin])
  const up = () => { if (here.at === 'page' && here.id !== 'menu' && here.id !== 'tests') show({ at: 'page', id: 'menu' }, 1, 'back'); else if (here.at !== 'decide') show(here.at === 'board' || key === 'tests' ? { at: 'decide' } : roof.current, 1, 'back') }
  const screen = () => { void document.documentElement.requestFullscreen?.().catch(() => {}); dissolve(() => move(`${base}/screen${spot.at === 'page' ? '' : write(spot, true).slice(7)}`)) }

  const ai = useCallback<Ctx['ai']>((id, market) => { setTask(x => ({ id, market, n: (x?.n ?? 0) + 1 })); setOpen(true) }, [])
  // Only of a question with clips and three options. The assistant would start from another question otherwise.
  const twos = useMemo(() => (snap && pin && !big ? tasksFor(snap).find(t => t.id === 'rematch')?.markets ?? [] : []), [snap, pin, big]), again = (x: Market) => (twos.includes(x.id) ? () => ai('rematch', x.id) : undefined)
  const go = useCallback<Ctx['go']>(to => {
    const s = was.current, id = to.market ?? (!to.place && to.view && s.at === 'q' ? s.id : null)
    show(id ? { at: 'q', id, view: to.view ?? 'result' } : to.place === 'tests' ? { at: 'page', id: to.view ? to.view === 'own' ? 'own' : 'new' : 'tests' } : to.place === 'fans' ? { at: 'page', id: 'fans' } : to.place === 'room' ? { at: 'page', id: 'code' } : { at: 'decide' }, 1, 'push')
  }, [show])
  const ctx = useMemo<Ctx | null>(() => snap && { arena, snap, desk, admin, pin, online, reload, go, ai, out: onOut }, [arena, snap, desk, admin, pin, online, reload, go, ai, onOut])

  const list = here.at === 'decide' ? ready : here.at === 'q' ? all : [], at = m ? list.indexOf(m) : -1
  const to = (i: number, pace = 1) => { const x = list[(i + list.length) % list.length]; if (!x) return; if (here.at === 'q') show({ at: 'q', id: x.id, view: fit(view, x) }, pace); else if (pace) dissolve(() => setPick(x.id)); else setPick(x.id) }
  const tabs: { key: string; name: string; spot: Spot }[] = here.at === 'q' ? m ? viewsOf(m).map(v => ({ key: `${m.id}/${v}`, name: v === 'own' ? brand.word[lang] : t(`v_${v}` as Key), spot: { at: 'q', id: m.id, view: v } })) : []
    : [{ key: 'decide', name: t('st_decide'), spot: { at: 'decide' } }, ...(has.board ? [{ key: 'board', name: brand.word[lang], spot: { at: 'board' } as Spot }] : []), ...(big ? [] : [{ key: 'tests', name: t('nav_tests'), spot: { at: 'page', id: 'tests' } as Spot }])]
  const turn = (by: number, pace: number) => { const i = tabs.findIndex(x => x.key === key); if (tabs.length) show(tabs[(Math.max(0, i) + by + tabs.length) % tabs.length].spot, pace) }

  // ------------------------------------------------------------- what a question needs besides its numbers

  const ideaOf = (x?: Market) => (idea && idea.key === `${x?.id}:${lang}` ? idea.brief : null), bullets = snap && m ? template({ ...snap, spreaders: inviters(snap) }, m.id, lang) : []
  const polish = async () => {
    if (writing || !m) return
    if (!pin) { leave(); return }
    setWriting(true)
    // The server gives two models 12 seconds each.
    try { const brief = await admin<Advice>('brief', { market: m.id, lang }, 27_000); setIdea({ key: `${m.id}:${lang}`, brief }) } catch { setIdea(null) } finally { setWriting(false) }
  }
  const simming = useRef(false)
  const simulate = async () => {
    if (simming.current) return
    if (!pin) { leave(); return }
    simming.current = true
    try { for (let i = 0; i < 15; i++) { await admin('sim'); await new Promise(r => setTimeout(r, 330)) } } catch { /* not in this room */ } finally { simming.current = false }
  }

  // ------------------------------------------------------------- light, ground and the moment a question closes

  useLight(m ?? busiest, true, 0.78)
  // Black while the question on screen is open, paper once it is closed. If that happens while we watch, the new ground comes in over the old one, and with it the winner.
  const closed = here.at === 'q' && m?.status === 'resolved', ground = useRef({ key: '', closed: false }), wasOpen = useRef(new Set<string>())
  useLayoutEffect(() => {
    const now = ground.current, shut = all.filter(x => (x.status === 'open' ? (wasOpen.current.add(x.id), false) : wasOpen.current.delete(x.id))).at(-1)
    const id = here.at === 'q' ? here.id : here.at
    if (shut && here.at !== 'page') {
      ground.current = { key: shut.id, closed: true }
      void wipe(() => flushSync(() => { setReveal(shut.id); if (!shot && (spot.at !== 'q' || spot.id !== shut.id)) move(base + write({ at: 'q', id: shut.id, view: 'result' }, big)); setScene('spoiled') }), '#efede6')
    } else if (now.key === id && now.closed !== closed && snap) {
      ground.current = { key: id, closed }
      void wipe(() => setScene(closed ? 'spoiled' : 'sealed'), closed ? '#efede6' : '#0a0a0b')
    } else if (now.key !== id || now.closed !== closed) { ground.current = { key: id, closed }; setScene(closed ? 'spoiled' : 'sealed') }
  }, [snap, key, closed])   // eslint-disable-line
  useEffect(() => { if (round && shot?.kind !== 'reveal') setReveal(null) }, [round])   // eslint-disable-line

  // A new page starts at its top, with its title read out. While the stage plays by itself nobody is interrupted.
  const body = useRef<HTMLElement>(null), known = !!snap, place = here.at === 'q' ? here.id : key
  useEffect(() => {
    if (shot) return
    body.current?.scrollTo(0, 0)
    const h1 = document.querySelector<HTMLElement>('.st-title h1')
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }) }
  }, [place, known])   // eslint-disable-line
  useEffect(() => { if (title && !shot) document.title = `${title} · ${partner(arena)?.name ?? NAME}` }, [title, arena, !shot])   // eslint-disable-line
  useEffect(() => { document.querySelector('.st-tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [key, lang, phone, known])

  // ------------------------------------------------------------- keys

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const on = e.target as Element
      if (e.defaultPrevented || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || on.closest?.('input, textarea, select, video, [contenteditable]')) return
      if (bigQr) { setBigQr(false); return }
      if (night) { setNight(null); return }
      if (reveal) { setReveal(null); return }
      const page = here.at === 'page' && here.id !== 'tests', n = Number(e.key), pace = e.repeat ? 0 : 1
      if (e.key === 'Escape') { if (big) leave(); else up(); return }
      if (e.code === 'KeyN' && !e.repeat) { setNight(snap ?? kept(arena)); return }
      if (!snap) return
      if (n >= 1 && n <= all.length) show({ at: 'q', id: all[n - 1].id, view: 'result' }, pace)
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (page) return; turn(e.key === 'ArrowLeft' ? -1 : 1, pace) }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (!list.length) return; to(at + (e.key === 'ArrowUp' ? -1 : 1), pace) }      // elsewhere they scroll
      else if (e.code === 'Space') {
        const hear = document.querySelector<HTMLButtonElement>('.s-hear')
        if (!hear || on.closest?.('button, a')) return      // whatever was reached with Tab gets the bar itself
        if (!e.repeat) hear.click()
      } else if (e.repeat) return
      else if (e.shiftKey && e.code === 'KeyD') void simulate()
      else if (e.code === 'KeyV') { if (parts.length > 1) setOther((other + 1) % parts.length); else if (here.at === 'q' && m && view !== 'own') setOther(nextReading(view, m, other)) }
      else if (e.code === 'KeyR' || e.shiftKey && e.code === 'KeyX') { if (big) leave(); else if (key !== 'menu') show({ at: 'page', id: 'menu' }, 1, 'push') }
      else if (e.code === 'KeyX') { const about = here.at === 'q' && m && view !== 'own' && aboutOf(view, m, other); if (about && drawable(about, snap)) explain(about, body.current!) }
      else if (e.code === 'KeyB') { if (!m) return; if (here.at !== 'q' || view !== 'next') show({ at: 'q', id: m.id, view: 'next' }); void polish() }
      else if (e.code === 'KeyA') { if (!wide || page) return; toggle() }
      else if (e.code === 'KeyQ') { if (code === 'locked') leave(); else setBigQr(true) }
      else if (e.code === 'KeyP') setDossier(true)
      else if (e.code === 'KeyF') { if (!big) screen(); else void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()) }
      else return
      e.preventDefault()
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  })   // every render: cheaper than naming the ten things it reads

  // ------------------------------------------------------------- the picture

  const look = partner(arena), scan = t(snap && isReal(snap) ? 'y_scan' : 'scan'), qr = <LiveQr now={code} url={`${location.origin}/${arena}`} title={scan} />
  const address = !DOORS.includes(arena) && <span className="url">{location.host}<wbr />/{arena}</span>
  const call = snap?.ticker.find(x => x.kind === 'call'), its = call && all.length ? all.reduce((a, x) => ((x.history.at(-1)?.[0] ?? 0) > (a.history.at(-1)?.[0] ?? 0) ? x : a)).outcomes.find(o => o.letter === call.letter) : undefined      // the newest vote belongs to the question whose newest point is the newest of all
  const join = <><h2>{scan}</h2>{code === 'locked' ? <>{qr}<Slab kind="go" onClick={leave}>{t('pinForCode')}</Slab></> : <button type="button" aria-label={t('bigQr')} onClick={() => setBigQr(true)}>{qr}</button>}{address}{call && its && <p className="s-newest"><b>{call.handle}</b> {t('w_chose')} <b>{its.name[lang]}</b></p>}</>

  const scene = (x: Market, n: number): ReactNode => {
    const v = fit(here.at === 'q' ? here.view : 'result', x), own = v === 'own' ? brand.scenes(snap!, x) : [], its = own[Math.min(n, own.length - 1)], asked = ideaOf(x)
    return its ? <its.View key={its.id + x.id} ctx={ctx!} m={x} />
      : <SceneView key={x.id} snap={snap!} m={x} scene={v as Exclude<View, 'own'>} other={n} onOther={setOther} pace={pace} join={big && x.status === 'open' ? join : undefined} steps={x === m ? bullets : template({ ...snap!, spreaders: inviters(snap!) }, x.id, lang)}
        idea={asked?.idea} writing={writing} onIdea={pin && !big && x.status === 'open' && x.history.length ? () => void polish() : null} ideaText={t(writing ? 'polishing' : !asked ? 'w_plan' : asked.idea ? 'b_again' : 'h_noIdea')}
        onOwn={big ? undefined : () => show({ at: 'page', id: 'own' }, 1, 'push')} onRematch={again(x) ?? null} />
  }
  const decide = (x: Market | undefined) => <Decide key={x?.id} snap={snap!} m={x ?? null} idea={ideaOf(x)?.idea} onProof={x && !big ? () => show({ at: 'q', id: x.id, view: 'result' }, 1, 'push') : undefined} onClose={x && !big ? () => setClosing(x.id) : undefined} join={join} />
  const inside = () => here.at === 'page' ? <Page id={here.id as PageId} ctx={ctx!} /> : here.at === 'board' ? part && <part.View key={part.id} ctx={ctx!} m={null} />
    : here.at === 'q' && !m ? <p className="st-gone"><Slab kind="go" onClick={() => show({ at: 'page', id: 'tests' })}>{t('t_all')}</Slab></p>
      : phone && list.length > 1 ? <Pager key={here.at} label={t('w_of', { a: at + 1, b: list.length })} index={Math.max(0, at)} count={list.length} onIndex={i => to(i, 0)} render={i => (here.at === 'decide' ? decide(list[i]) : scene(list[i], i === at ? other : 0))} />
        : here.at === 'decide' ? decide(m) : scene(m!, other)

  const steps = list.length > 1 && <span className="st-step"><button type="button" aria-label={t('w_before')} onClick={() => to(at - 1)}>‹</button><span title={m?.question[lang]}>{slim ? `${at + 1}/${list.length}` : t('w_of', { a: at + 1, b: list.length })}</span><button type="button" aria-label={t('w_after')} onClick={() => to(at + 1)}>›</button></span>
  const menu = here.at === 'page' && here.id !== 'tests'
  const play = wide && !menu && <button type="button" className="st-play" data-play="" aria-pressed={!!round} aria-label={t(round ? 'st_stop' : 'st_play')} title={t(round ? 'st_stop' : 'st_play')} onClick={toggle}><svg viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true"><path d={round ? 'M1 1h2v6H1zM5 1h2v6H5z' : 'M2 0h1v8H2zM3 1h1v6H3zM4 2h1v4H4zM5 3h1v2H5z'} fill="currentColor" /></svg></button>
  const shown = all.find(x => x.id === reveal), quiet = (e: MouseEvent) => e.preventDefault()      // a click in the bar leaves no focus behind, or the space bar would press that button again
  return (
    <>
      <div ref={stage} className={`st is-${here.at}`} data-big={big || undefined} style={{ '--brand': brand.accent } as CSSProperties}>
        <header className="st-top">
          {!big && here.at !== 'decide' && <button type="button" className="st-up" aria-label={t('st_back')} onClick={up}><svg viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true"><path d="M5 0h1v2H5zM4 1h1v2H4zM3 2h1v4H3zM2 3h1v2H2zM4 5h1v2H4zM5 6h1v2H5z" fill="currentColor" /></svg></button>}
          <a className="st-home" href={big ? undefined : base} aria-label={look?.name ?? NAME} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); if (!big) show({ at: 'decide' }, 1, 'back') }}>{look && <Logo look={look} turn={key} />}<span className="st-mark display">{NAME}</span></a>
          {!online && <span className="st-off" role="status">{t('reconnecting')}</span>}
          {slim && <span className="st-side">{play}{steps}<LangToggle /></span>}
        </header>
        <div className="st-title" style={{ '--len': Math.max(12, title.length) } as CSSProperties}>{title && <Decrypt key={key} as="h1" text={title} />}</div>
        <main ref={body} className="st-main">
          {snap && <div className="st-in" key={here.at === 'q' ? 'q' : here.at === 'page' ? here.id : here.at}><Guard at={`${key}/${other}`} says={<p className="st-gone"><button type="button" className="link" onClick={() => location.reload()}>{t('retry')}</button></p>}>{inside()}</Guard></div>}
          {parts.length > 1 && <Pick className="st-pick" label={t('p_views')} all={parts.map((p, i) => [String(i), p.label[lang]])} now={String(Math.min(other, parts.length - 1))} onPick={i => setOther(Number(i))} />}
        </main>
        {snap && here.at === 'board' ? <RoomStrip snap={snap} /> : here.at !== 'page' && m && <Strip m={m} onAct={big || here.at === 'decide' ? undefined : m.status === 'open' ? () => setClosing(m.id) : again(m)} />}
        <nav className="st-bar" data-stay="" onMouseDown={quiet} aria-label={t('nav_places')}>
          {round && <i key={round.n} className="st-time" style={{ animationDuration: `${HOLD[round.shot.kind]}ms` }} aria-hidden="true" />}
          {!slim && <span className="st-side">{play}{steps}</span>}
          <span className="st-tabs">{tabs.map(x => <button key={x.key} type="button" aria-current={x.key === key ? 'page' : undefined} onClick={() => show(x.spot)}>{x.name}</button>)}</span>
          <span className="st-side">
            {!slim && <LangToggle />}
            {big ? <button type="button" className="st-out" aria-label={t('nav_back')} title={t('nav_back')} onClick={leave}>×</button> : <>
              <button type="button" className="st-menu" aria-current={menu ? 'page' : undefined} onClick={() => { if (key === 'menu') up(); else show({ at: 'page', id: 'menu' }, 1, menu ? 'back' : 'push') }}>{t('m_menu')}</button>
              <AiKey open={open} onClick={() => setOpen(!open)} />
            </>}
          </span>
        </nav>
      </div>
      {shown && <Over own={1040}><Reveal key={shown.id} m={shown} onClose={() => setReveal(null)} /></Over>}
      {snap && <Lights snap={snap} />}
      {snap && (bigQr || shot?.kind === 'code') && <Over><CodeShow qr={qr} code={code} snap={snap} m={m ?? all[0]} address={address} auto={!bigQr} onClose={() => setBigQr(false)} /></Over>}
      {(night || shot?.kind === 'night' && snap) && <Over><Night snap={night ?? snap!} at={Math.max(0, at)} size={wide ? 'wall' : 'page'} quiet={!night} onEnd={() => setNight(null)} /></Over>}
      {ctx && pin && !big && <Ai ctx={ctx} task={task} open={open} onClose={() => setOpen(false)} />}
      {ctx && closing && all.some(x => x.id === closing) && <Announce ctx={ctx} m={all.find(x => x.id === closing)!} onClose={() => setClosing(null)} />}
      {dossier && snap && all.length > 0 && <Dossier snap={snap} arena={arena} admin={pin ? admin : null} m={m ?? all[0]} bullets={template({ ...snap, spreaders: inviters(snap) }, (m ?? all[0]).id, lang)} idea={ideaOf(m)?.idea} onClose={() => setDossier(false)} />}
    </>
  )
}

/** The partner's logo as it is. It turns once when the stage moves on, and passes its edge from front to front, so it never reads mirrored. */
function Logo({ look, turn }: { look: Look; turn: string }) {
  const ref = useRef<HTMLImageElement>(null), was = useRef(turn)
  const ratio = look.size[0] / look.size[1], w = Math.min(124 * Math.sqrt(ratio), 96 * ratio)      // a long name gets more width, a square one more height, so all weigh the same
  useEffect(() => {
    if (was.current === turn) return
    was.current = turn
    const at = (deg: number) => `perspective(800px) rotateY(${deg}deg)`
    if (!still()) ref.current!.animate([{ transform: at(0), easing: 'ease-in' }, { transform: at(90), offset: 0.5 }, { transform: at(-90), offset: 0.5, easing: 'ease-out' }, { transform: at(0) }], 600)
  }, [turn])
  return <img ref={ref} className="st-logo" src={look.logo} alt={look.name} width={look.size[0]} height={look.size[1]} style={{ '--w': Math.round(w), '--r': ratio, aspectRatio: ratio } as CSSProperties} />
}

/** phone: the touch form. slim: the bar has no room for everything. wide: there is room for the stage to play by itself, and for the large drawings. */
function useSize(stage: RefObject<HTMLElement | null>) {
  const read = () => ({ phone: innerWidth < 700, slim: (stage.current?.clientWidth ?? innerWidth) <= 1040, wide: innerWidth >= 1100 })
  const [s, set] = useState(read)
  useLayoutEffect(() => {
    const look = () => set(old => { const now = read(); return now.phone === old.phone && now.slim === old.slim && now.wide === old.wide ? old : now }), o = new ResizeObserver(look)      // the assistant takes its width from the stage
    o.observe(stage.current!)
    return () => o.disconnect()
  }, [])   // eslint-disable-line
  return s
}
/** The moments that take the whole screen are drawn for 1920 x 1080 and scaled to it; on a small window they lay themselves out. */
function Over({ own = 0, children }: { own?: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [size, set] = useState<[number, number] | null>(null)      // its own size, not the window's: an open assistant takes a part of that
  useLayoutEffect(() => { const el = box.current!, read = () => set([el.clientWidth, el.clientHeight]), o = new ResizeObserver(read); read(); o.observe(el); return () => o.disconnect() }, [])
  const scale = size ? Math.min(size[0] / W, size[1] / H) : 0
  return <div ref={box} className="st-over">{size && (innerWidth < 1100 || size[0] < own ? children : <div className="wall-fit" style={{ width: W * scale, height: H * scale }}><div className="wall" style={{ transform: `scale(${scale})` }}>{children}</div></div>)}</div>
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
