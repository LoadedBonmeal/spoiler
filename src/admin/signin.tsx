// The way into the panel. A page of its own, with somebody from the company at the door.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Market } from '../../shared/game.ts'
import { hasHead, Kid } from '../egg.tsx'
import { useI18n, type Key } from '../i18n.ts'
import { Slab, still } from '../kit.tsx'
import { go } from '../nav.ts'
import { api } from '../net.ts'
import { LangToggle } from '../parts.tsx'
import { useLight } from '../sky.tsx'
import { brandOf } from './brands.ts'
import { Mark } from './bits.tsx'
import './pages.css'

export function SignIn({ arena, light, onIn }: { arena: string; light?: Market; onIn: (pin: string) => void }) {
  const { t } = useI18n(), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null)
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState<Key | null>(null), [wrong, setWrong] = useState(0), [out, setOut] = useState(false)
  useLight(light, true, 0.78)
  useEffect(() => { document.title = t('in_title'); if (matchMedia('(pointer: fine)').matches) field.current?.focus() }, [t])

  /** Only when asked to: ten wrong PINs from one address close the door for ten minutes, so a guess while somebody is still typing would cost them. */
  async function test() {
    if (out || busy) return
    setBusy(true); setNote(null)
    try {
      await api(`${arena}/admin/check`, {}, { 'x-admin-pin': v })
      setOut(true)
      setTimeout(() => onIn(v), still() || !hasHead(arena) ? 0 : 260)      // the head goes down first
    } catch (e) {
      const bad = (e as Error).message === 'BAD_PIN'
      setNote(bad ? 'in_wrong' : 'failed')
      if (!bad) return
      setWrong(n => n + 1)
      field.current?.select()
      if (!still()) box.current?.animate([0, -6, 6, -6, 6, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 240 })
    } finally { setBusy(false) }
  }

  const line = `in_line_${arena}` as Key, cells = Math.max(4, v.length)
  return (
    <div className="signin" style={{ '--brand': brandOf(arena).accent } as CSSProperties}>
      <header className="in-top"><button type="button" onClick={() => go('/')}><span aria-hidden="true">‹</span> {t('nav_home')}</button><LangToggle /></header>
      <main className="in-main">
        <div className="in-logo"><Mark arena={arena} /></div>
        <h1>{t('in_title')}</h1>
        <div ref={box} className={`in-win ${hasHead(arena) ? 'has-head' : ''}`}>
          {hasHead(arena) && <Kid slug={arena} out={out} n={wrong} line={t(wrong && arena === 'beachplease' ? 'in_no_beachplease' : line)} />}
          <form onSubmit={e => { e.preventDefault(); void test() }}>
            <label className="in-pin" style={{ '--cells': cells } as CSSProperties}>
              <span>{t('in_pin')}</span>
              <input ref={field} name="pin" type="password" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={64} value={v} aria-invalid={note === 'in_wrong'} aria-describedby="in-note" onChange={e => { setV(e.target.value); setNote(null) }} />
              <span className="in-cells" aria-hidden="true">{Array.from({ length: cells }, (_, i) => <i key={i} className={i < v.length ? 'on' : i === v.length ? 'at' : ''} />)}</span>
            </label>
            <p id="in-note" className="in-note" role="alert">{note && t(note)}</p>
            <Slab kind="go" type="submit" disabled={busy || out} busy={busy}>{t('in_go')}</Slab>
          </form>
        </div>
      </main>
    </div>
  )
}
