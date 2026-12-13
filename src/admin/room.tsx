// The settings of the room: its code, today's challenge, the rewards, the report, and starting over.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { template } from '../../shared/brief.ts'
import { count } from '../../shared/game.ts'
import type { Text } from '../../shared/game.ts'
import { Daily, Rewards, say } from '../desk.tsx'
import { Dossier } from '../dossier.tsx'
import { useI18n } from '../i18n.ts'
import { Slab } from '../kit.tsx'
import { go } from '../nav.ts'
import { LangToggle, Photos } from '../parts.tsx'
import { partner } from '../partners.ts'
import { inviters } from '../scenes.tsx'
import { RoomCode } from './today.tsx'
import type { Ctx } from './types.ts'

/** Rooms where a fan needs the code to get in, so the plain address is no use to anybody. */
const DOORS = ['hall', 'stage']

export default function Room({ ctx, base, onOut }: { ctx: Ctx; base: string; onOut: () => void }) {
  const { t, lang } = useI18n(), { arena, snap, desk, admin, reload } = ctx, address = `${location.origin}/${arena}`
  const [copied, setCopied] = useState(''), [report, setReport] = useState(false), m = snap.markets[0]
  const copy = () => void Promise.resolve().then(() => navigator.clipboard.writeText(address)).then(() => setCopied(t('y_copied')), () => setCopied(address)).then(() => setTimeout(setCopied, 4000, ''))
  return (
    <div className="sh-pg">
      <h1>{t('r_h1')}</h1>
      <div className="sh-grid">
        <section className="sh-blk sh-w5 rm-code">
          <h2>{t('r_code')}</h2>
          <RoomCode ctx={ctx} />
          <p>{t('r_codeSub')}</p>
          {!DOORS.includes(arena) && <p className="url">{location.host}<wbr />/{arena}</p>}
          {!DOORS.includes(arena) && <Slab kind="go" arrow={false} onClick={copy}>{copied || t('r_copy')}</Slab>}
          <Slab kind="ghost" onClick={() => go(`${base}/screen`)}>{t('nav_screen')}</Slab>
          <span className="sr" role="status">{copied}</span>
        </section>
        <div className="sh-w7 rm-right">
          <section className="sh-blk">
            <h2>{t('r_daily')}</h2>
            {desk && <div className="sh-form"><Daily desk={desk} markets={snap.markets} admin={admin} reload={reload} /></div>}
          </section>
          <section className="sh-blk">
            <h2>{t('r_report')}</h2>
            <p>{t('r_reportSub')}</p>
            <Slab kind="ghost" disabled={!m} onClick={() => setReport(true)}>{t('r_reportGo')}</Slab>
          </section>
          <section className="sh-blk">
            <h2>{t('r_panel')}</h2>
            <div className="rm-panel"><LangToggle /><Slab kind="ghost" arrow={false} onClick={onOut}>{t('nav_out')}</Slab></div>
          </section>
        </div>
        <section className="sh-blk sh-w12">
          <h2>{t('r_rewards')}</h2>
          {desk && <div className="sh-form rm-rewards"><Rewards desk={desk} admin={admin} reload={reload} /></div>}
        </section>
        <Careful ctx={ctx} />
      </div>
      <Credits ctx={ctx} />
      {report && m && <Dossier snap={snap} arena={arena} admin={admin} m={m} bullets={template({ ...snap, spreaders: inviters(snap) }, m.id, lang)} onClose={() => setReport(false)} />}
    </div>
  )
}

/** What cannot be taken back. Each asks once more before it happens. */
function Careful({ ctx }: { ctx: Ctx }) {
  const { t, lang, num } = useI18n(), { snap, admin, reload, arena } = ctx, { fans, sim } = snap.kpi, name = partner(arena)?.name ?? arena.toUpperCase()
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(''), [note, setNote] = useState<{ text: string; bad: boolean } | null>(null), gone = useRef(false)
  useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])
  const run = async (what: string, work: () => Promise<unknown>) => {
    if (busy) return
    setBusy(what); setNote(null)
    try { await work(); await reload(); setNote({ text: t('r_done'), bad: false }) } catch (e) { setNote({ text: say(t, e), bad: true }) } finally { setBusy(''); setSure(false) }
  }
  const size = snap.markets[0]?.b ?? 1200
  const reset = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget, f = new FormData(form)
    void run('reset', () => admin('reset', { liquidity: Number(f.get('size')), crowd: f.has('crowd') })).then(() => form.reset())
  }
  return (
    <section className="sh-blk sh-w12">
      <h2>{t('r_danger')}</h2>
      {note && <p className={note.bad ? 'error' : 'said'} role={note.bad ? 'alert' : 'status'}>{note.text}</p>}
      <div className="rm-careful">
        <div className="rm-sim">
          <h3>{t('r_clear')}</h3>
          <p>{sim ? t('r_clearSub', { x: count(lang, sim, num(sim), t('y_sim1'), t('y_sims')) }) : t('r_clearNone')} {sim > 0 && fans > sim && t('r_clearReal', { x: count(lang, fans - sim, num(fans - sim), t('d_fan1'), t('d_fans')) })}</p>
          {sim > 0 && <Slab kind={sure ? 'ink' : 'ghost'} arrow={false} busy={busy === 'clear'} disabled={!!busy} onBlur={() => setSure(false)} onClick={() => (sure ? void run('clear', () => admin('reset', { liquidity: size, crowd: false, keep: true })) : setSure(true))}>{t(sure ? 'r_sure' : 'r_clear')}</Slab>}
          {snap.simAllowed && <>
            <p>{t('r_simSub')}</p>
            <Slab kind="ghost" arrow={false} busy={busy === 'sim'} disabled={!!busy} onClick={() => void run('sim', async () => { for (let i = 0; i < 15 && !gone.current; i++) { await admin('sim'); await new Promise(r => setTimeout(r, 330)) } })}>{t('r_sim')}</Slab>
          </>}
        </div>
        <form className="sh-form" onSubmit={reset}>
          <h3>{t('r_reset')}</h3>
          <p>{t('r_resetSub')}</p>
          <div className="pair">
            <label>{t('size')}<select name="size" defaultValue={size}>{[...new Set([1200, 3000, 6000, size])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v === 1200 ? t('size_s') : v === 3000 ? t('size_m') : v === 6000 ? t('size_l') : num(v)}</option>)}</select></label>
            <label>{t('r_type', { x: name })}<input name="word" required autoComplete="off" spellCheck={false} onInput={e => { const el = e.currentTarget; el.setCustomValidity(el.value.trim().toLowerCase() === name.toLowerCase() ? '' : t('r_type', { x: name })) }} /></label>
          </div>
          {snap.simAllowed && <label className="check"><input name="crowd" type="checkbox" defaultChecked={sim > 0} />{t('r_crowd')}</label>}
          <Slab kind="ink" type="submit" arrow={false} busy={busy === 'reset'} disabled={!!busy}>{t('r_reset')}</Slab>
        </form>
      </div>
    </section>
  )
}

interface Owner { file: string; who: string; by: Text; url: string }
/** Who took the pictures: the ones in the questions, and the one the head at the sign-in was made from. */
function Credits({ ctx }: { ctx: Ctx }) {
  const { t, lang } = useI18n(), [one, set] = useState<Owner>()
  useEffect(() => { void fetch('/owners/credits.json').then(r => r.json()).then((all: Owner[]) => set(all.find(x => x.file === ctx.arena)), () => {}) }, [ctx.arena])
  return (
    <div className="rm-photos">
      <Photos markets={ctx.snap.markets} />
      {one && <p>{t('r_photo', { x: one.who })} <a href={one.url} target="_blank" rel="noopener">{one.by[lang]}</a></p>}
    </div>
  )
}
