// The room itself: the code, starting with real people, what fans can get, today's challenge, and starting over.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { count } from '../../shared/game.ts'
import type { Text } from '../../shared/game.ts'
import { Claims, Daily, Rewards, say } from '../desk.tsx'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { buzz, go, Sheet } from '../native.tsx'
import { api, useCode, type Code as Now } from '../net.ts'
import { LiveQr, Photos } from '../parts.tsx'
import { partner } from '../partners.ts'
import { Pic } from './charts/pix.tsx'
import { about } from './today.tsx'
import type { Ctx } from './types.ts'

interface P { ctx: Ctx }
/** Rooms where a fan needs the code to get in, so the plain address is no use to anybody. */
const DOORS = ['hall', 'stage']

/** The code of the room, for as long as the page that shows it is open. */
export function RoomCode({ ctx }: { ctx: Pick<Ctx, 'arena' | 'pin'> }) {
  const { t } = useI18n(), { arena, pin } = ctx
  const now = useCode(useCallback(() => api<Now>(`${arena}/code`, undefined, { 'x-admin-pin': pin }, 5000), [arena, pin]))
  return <LiveQr now={now} url={`${location.origin}/${arena}`} title={t('r_code')} />
}

// ------------------------------------------------------------- rewards and today's challenge

export const Hand = ({ ctx: { desk, admin, reload } }: P) => <div className="pg-form">{desk && <Claims desk={desk} admin={admin} reload={reload} />}</div>
export const Shelf = ({ ctx: { desk, admin, reload } }: P) => <div className="pg-form pg-shelf">{desk && <Rewards desk={desk} admin={admin} reload={reload} />}</div>
/** The test of the day as fans see it, and beside it what can be changed. */
export function Today({ ctx: { desk, snap, admin, reload } }: P) {
  const { lang } = useI18n(), m = snap.markets.find(x => x.id === snap.daily)
  return (
    <div className="dy">
      {m && <div className="dy-pic"><Pic m={m} i={m.outcomes.indexOf(about(m))} ratio="16 / 9" live /><b className="display">{m.question[lang]}</b></div>}
      <div className="pg-form">{desk && <Daily desk={desk} markets={snap.markets} admin={admin} reload={reload} />}</div>
    </div>
  )
}

// ------------------------------------------------------------- the code, and at its end what cannot be taken back

/** One piece of work at a time, and in words how it went. */
function useWork({ reload }: Ctx) {
  const { t } = useI18n(), [busy, setBusy] = useState(''), [note, setNote] = useState<{ text: string; bad: boolean } | null>(null)
  const run = async (what: string, work: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(what); setNote(null)
    try { await work(); await reload(); buzz(); setNote({ text: t('r_done'), bad: false }); return true } catch (e) { setNote({ text: say(t, e), bad: true }); return false } finally { setBusy('') }
  }
  return { run, busy, note: note && <p className={note.bad ? 'error' : 'said'} role={note.bad ? 'alert' : 'status'}>{note.text}</p> }
}

export function Code({ ctx }: P) {
  const { t } = useI18n(), { arena, snap, admin } = ctx, address = `${location.origin}/${arena}`, plain = !DOORS.includes(arena)
  const [copied, setCopied] = useState(''), [over, setOver] = useState(false), { run, busy, note } = useWork(ctx), gone = useRef(false)
  useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])
  const copy = () => void Promise.resolve().then(() => navigator.clipboard.writeText(address)).then(() => { buzz(); setCopied(t('y_copied')) }, () => setCopied(address)).then(() => setTimeout(setCopied, 4000, ''))
  return (
    <>
      <div className="rm">
        <RoomCode ctx={ctx} />
        <div>
          <p className="pg-says">{t('r_codeSub')}</p>
          {plain && <p className="rm-url display">{location.host}<wbr />/{arena}</p>}
          {plain && <Slab kind="go" arrow={false} onClick={copy}>{copied || t('r_copy')}</Slab>}
          <Slab kind="ghost" onClick={() => go(`/${arena}/admin/screen`)}>{t('nav_screen')}</Slab>
          <span className="sr" role="status">{copied}</span>
        </div>
      </div>
      <div className="rm-more">
        {snap.simAllowed && <button type="button" disabled={!!busy} onClick={() => void run('sim', async () => { for (let i = 0; i < 15 && !gone.current; i++) { await admin('sim'); await new Promise(r => setTimeout(r, 330)) } })}><span>{t('r_sim')}</span><i aria-hidden="true">{busy ? '…' : '+'}</i></button>}
        <button type="button" onClick={() => setOver(true)}><span>{t('r_reset')}</span><i aria-hidden="true" className="is-go" /></button>
        {!over && note}
      </div>
      <Credits ctx={ctx} />
      <Sheet open={over} onClose={() => setOver(false)} label={t('r_reset')}><Reset ctx={ctx} /></Sheet>
    </>
  )
}

function Reset({ ctx }: P) {
  const { t, num } = useI18n(), { snap, admin, arena } = ctx, name = partner(arena)?.name ?? arena.toUpperCase(), { run, busy, note } = useWork(ctx), size = snap.markets[0]?.b ?? 1200
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget, f = new FormData(form)
    void run('reset', () => admin('reset', { liquidity: Number(f.get('size')), crowd: f.has('crowd') })).then(ok => ok && form.reset())
  }
  return (
    <form className="pg-form pg-sheet" onSubmit={send}>
      <h2>{t('r_reset')}</h2>
      <p>{t('r_resetSub')}</p>
      <label>{t('size')}<select name="size" defaultValue={size}>{[...new Set([1200, 3000, 6000, size])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v === 1200 ? t('size_s') : v === 3000 ? t('size_m') : v === 6000 ? t('size_l') : num(v)}</option>)}</select></label>
      {snap.simAllowed && <label className="check"><input name="crowd" type="checkbox" defaultChecked={snap.kpi.sim > 0} />{t('r_crowd')}</label>}
      <label>{t('r_type', { x: name })}<input name="word" required autoComplete="off" spellCheck={false} onInput={e => { const el = e.currentTarget; el.setCustomValidity(el.value.trim().toLowerCase() === name.toLowerCase() ? '' : t('r_type', { x: name })) }} /></label>
      {note}
      <Slab kind="ink" type="submit" arrow={false} busy={!!busy} disabled={!!busy}>{t('r_reset')}</Slab>
    </form>
  )
}

/** The simulated fans leave and the tests stay. Everybody is a square here: the real ones are lit. */
export function Real({ ctx }: P) {
  const { t, lang, num } = useI18n(), { arena, snap, admin } = ctx, { fans, sim } = snap.kpi, { run, busy, note } = useWork(ctx), [sure, setSure] = useState(false)
  const real = fans - sim, show = Math.min(fans, 240), lit = fans ? Math.round((real / fans) * show) : 0
  if (!sim) return <div className="rl"><p className="pg-says">{t('r_clearNone')}</p><Slab kind="go" onClick={() => go(`/${arena}/admin/code`)}>{t('r_code')}</Slab></div>
  return (
    <div className="rl">
      <div className="rl-all" aria-hidden="true">{Array.from({ length: show }, (_, i) => <i key={i} className={i < lit ? 'is-real' : ''} />)}</div>
      <p className="pg-says"><b>{t('r_clearSub', { x: count(lang, sim, num(sim), t('y_sim1'), t('y_sims')) })}</b> {real > 0 && t('r_clearReal', { x: count(lang, real, num(real), t('d_fan1'), t('d_fans')) })}</p>
      {note}
      <Slab kind={sure ? 'ink' : 'go'} arrow={false} busy={!!busy} disabled={!!busy} onBlur={() => setSure(false)} onClick={() => (sure ? void run('clear', () => admin('reset', { liquidity: snap.markets[0]?.b ?? 1200, crowd: false, keep: true })) : setSure(true))}>{t(sure ? 'r_sure' : 'm_real')}</Slab>
    </div>
  )
}

interface Owner { file: string; who: string; by: Text; url: string }
/** Who took the pictures: the ones in the questions, and the one the head at the sign-in was made from. */
function Credits({ ctx }: P) {
  const { t, lang } = useI18n(), [one, set] = useState<Owner>()
  useEffect(() => { void fetch('/owners/credits.json').then(r => r.json()).then((all: Owner[]) => set(all.find(x => x.file === ctx.arena)), () => {}) }, [ctx.arena])
  return (
    <div className="rm-photos">
      <Photos markets={ctx.snap.markets} />
      {one && <p>{t('r_photo', { x: one.who })} <a href={one.url} target="_blank" rel="noopener">{one.by[lang]}</a></p>}
    </div>
  )
}
