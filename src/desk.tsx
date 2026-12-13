// The forms for tests, rewards, today's challenge and the quality of answers. The admin panel shows each on the page it belongs to.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Desk, Letter, Market, Text, Vertical } from '../shared/game.ts'
import { demos, code as piece } from '../shared/material.ts'
import { KINDS, LEVELS, REWARDS, videoId, type Kind, type Media, type Reward } from '../shared/pulse.ts'
import { dict, useI18n, type I18n, type Key } from './i18n.ts'
import { Slab } from './kit.tsx'
import { Block } from './parts.tsx'
import { left } from './scenes.tsx'
import { COLOR } from './sky.tsx'
import { drawStill } from './stage.ts'
import { tube, type Tube } from './tube.ts'
import { Art, Cells } from './views.tsx'

export type Admin = <T>(path: string, body?: object) => Promise<T>
const SAYS: Record<string, Key> = {
  NO_FAN: 'noFan', NO_CODE: 'p_noCode', HAVE_IT: 'h_done', FULL: 'h_full', LIMIT: 'errLimit', SHORT: 'h_short', PLAY: 'e_PLAY',
  BIG_FILE: 'e_BIG_FILE', BAD_FILE: 'e_BAD_FILE', NO_SPACE: 'e_NO_SPACE', NO_RIGHTS: 'e_NO_RIGHTS', NO_VIDEO: 'y_noVideo',
}
/** Why it did not work, in words a host can act on. */
export const say = (t: I18n['t'], e: unknown) => t(SAYS[(e as Error).message] ?? 'failed')
const Note = ({ bad, children }: { bad: boolean; children: ReactNode }) => <p className={bad ? 'error' : 'said'} role={bad ? 'alert' : 'status'}>{children}</p>

/** One action at a time, its answer in place, and the desk read again afterwards. */
function useRun(admin: Admin, reload: () => Promise<void>) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false), [note, setNote] = useState<{ text: string; bad: boolean } | null>(null)
  const run = async (path: string, body: object, done?: string): Promise<boolean> => {
    if (busy) return false
    setBusy(true); setNote(null)
    try { await admin(path, body); await reload(); if (done) setNote({ text: done, bad: false }); return true }
    catch (e) { setNote({ text: say(t, e), bad: true }); await reload().catch(() => {}); return false } finally { setBusy(false) }
  }
  return { run, busy, note: note && <Note bad={note.bad}>{note.text}</Note> }
}

// ------------------------------------------------------------- uploads

/** What each kind of test can play or show. The server holds the same list. */
const WANT: Partial<Record<Kind, ('audio' | 'image' | 'video')[]>> = { hook: ['audio'], poster: ['image'], teaser: ['video'], duel: ['video', 'image', 'audio'] }
const MB = 1_000_000

/** Checked before anything is sent: is it the right sort, does an iPhone play it, how long is it. Pictures are drawn again, which makes them small and leaves their location data behind. */
async function prepare(f: File, kind: Kind): Promise<{ blob: Blob; dur: number }> {
  const sort = f.type.split('/')[0] as 'audio' | 'image' | 'video', stop = (why: string) => { throw new Error(why) }
  const head = String.fromCharCode(...new Uint8Array(await f.slice(0, 4).arrayBuffer()))
  if (head === 'OggS' || head === '\x1aEß£') stop('PLAY')          // Ogg and WebM
  if (!WANT[kind]?.includes(sort)) stop('BAD_FILE')
  if (sort === 'image') {
    const img = await createImageBitmap(f).catch(() => stop('BAD_FILE')) as ImageBitmap, k = Math.min(1, 1080 / Math.max(img.width, img.height))
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) }), g = c.getContext('2d')!
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)        // a JPEG has no see-through parts
    g.drawImage(img, 0, 0, c.width, c.height)
    const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', 0.85))
    return { blob: blob ?? stop('BAD_FILE') as never, dur: 3000 }
  }
  if (f.size > (sort === 'audio' ? 6 : 15) * MB) stop('BIG_FILE')
  const bytes = await f.arrayBuffer()
  // An MP4 can hold pictures only newer phones decode.
  if (sort === 'video' && /stsd[\s\S]{12}(av01|vp0[89])/.test(new TextDecoder('latin1').decode(bytes))) stop('PLAY')
  const sec = sort === 'audio'
    ? await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes).then(b => b.duration, () => stop('BAD_FILE') as never)
    : await new Promise<number>((ok, no) => {
      const v = document.createElement('video'), src = URL.createObjectURL(f)
      v.onloadedmetadata = () => { URL.revokeObjectURL(src); ok(v.duration) }
      v.onerror = () => { URL.revokeObjectURL(src); no(new Error('BAD_FILE')) }
      v.preload = 'metadata'; v.src = src
    })
  if (!(sec >= 1)) stop('SHORT')
  return { blob: f, dur: Math.min(30_000, Math.round(sec * 1000)) }  // a longer piece plays its first 30 seconds
}

/** fetch cannot say how far an upload is. */
const send = (path: string, blob: Blob, pin: string, on: (p: number) => void) => new Promise<{ id: string; type: string }>((ok, no) => {
  const x = new XMLHttpRequest()
  x.open('POST', `/api/${path}`)
  x.setRequestHeader('x-admin-pin', pin)
  x.responseType = 'json'; x.timeout = 180_000
  x.upload.onprogress = e => on(e.loaded / e.total)
  x.onload = () => (x.status < 300 && x.response ? ok(x.response) : no(new Error(x.response?.error ?? 'OOPS')))
  x.onerror = x.ontimeout = () => no(new Error('NET'))
  x.send(blob)
})

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
/** The second a link points to: t=90, t=1m30s, start=90. */
const startOf = (link: string) => { const [, h = 0, m = 0, s = 0] = /[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/.exec(link) ?? []; return +h * 3600 + +m * 60 + +s }
/** "Artist - Title (Official Video) | Label" without what is only there for YouTube's search. */
const short = (title: string) => title.split(/\s*[([|]/)[0].trim() || title
const [LEAST, MOST] = [8, 20], OPEN = 36e6      // seconds of a section; and, in ms, an end so late that the host can look around

/**
 * A section of a video on YouTube, seen in YouTube's own player with its own buttons, so the host can look for the place.
 * It counts once it has played here: nothing else proves that the owner lets it play on our address. Only the option
 * that is being worked on has a player.
 */
function Clip({ admin, letter, on, onOn, onPiece }: { admin: Admin; letter: Letter; on: boolean; onOn: () => void; onPiece: (m: Media | null, name?: Text, note?: Text) => void }) {
  const { t } = useI18n(), box = useRef<HTMLDivElement>(null), yt = useRef<Tube | null>(null), asked = useRef(false)
  const [video, setVideo] = useState<{ id: string; title: string; by: string; tall: boolean } | null>(null), [from, setFrom] = useState(0), [len, setLen] = useState(12), [most, setMost] = useState(MOST)
  const [run, setRun] = useState<'' | 'check' | 'wait' | 'ok'>(''), [note, setNote] = useState('')
  const last = useRef('')
  async function look(link: string, done: boolean) {
    const id = videoId(link) ?? ''
    if (id === last.current) { if (done && !id && link.trim()) setNote(t('y_notLink')); return }
    last.current = id
    setVideo(null); setNote(done && !id && link.trim() ? t('y_notLink') : ''); setRun(id && 'check'); onPiece(null)
    if (!id) return
    onOn()
    try {
      const v = await admin<{ id: string; title: string; by: string; tall: boolean }>('video', { link })
      if (last.current !== id) return
      const name = short(v.title), by = v.by || 'YouTube'
      setFrom(startOf(link)); setMost(MOST); setVideo(v); setRun('')
      onPiece(null, { en: name, ro: name }, { en: by, ro: by })
    } catch (e) { if (last.current === id) { last.current = ''; setRun(''); setNote(say(t, e)) } }
  }
  /** A new place has not been played yet. */
  const move = (s: number, l = len) => { setFrom(s); setLen(l); setMost(MOST); setRun(''); setNote(''); onPiece(null) }
  const now = useRef({ from, len }); now.current = { from, len }
  const player = () => yt.current ??= tube(box.current!, (s, error) => {
    if (s === 'fail') { yt.current?.end(); yt.current = null; asked.current = false; setRun(''); setNote(t([100, 101, 150].includes(error ?? 0) ? 'y_refused' : 'y_noTube')); return }
    if (s === 'end') yt.current!.cue(video!.id, now.current.from * 1000, OPEN)
    if (s === 'ask' || s === 'late') setRun(x => (x === 'wait' ? '' : x))
    if (!asked.current || s !== 'play' && s !== 'end') return
    asked.current = false
    // What is left of the video from here on is the longest section there can be. One that starts behind the end never plays.
    const { from, len } = now.current, all = Math.floor(yt.current!.long() / 1000), left = s === 'end' ? 0 : all ? Math.min(MOST, all - from) : MOST
    if (left < LEAST) { yt.current!.pause(); setRun(''); setNote(t('y_earlier')); return }
    setMost(left); setLen(Math.min(len, left)); setRun('ok')
    onPiece({ src: 'yt', id: video!.id, from: from * 1000, dur: Math.min(len, left) * 1000, ...(video!.by && { by: video!.by }), ...(video!.tall && { tall: true }) })
  }, true)
  useEffect(() => {
    if (!on || !video) return
    player().cue(video.id, from * 1000, OPEN)
    return () => { yt.current?.end(); yt.current = null; asked.current = false; setRun(r => (r === 'wait' ? '' : r)) }
  }, [on, video])   // eslint-disable-line
  const part = { a: clock(from), b: clock(from + len) }
  return (
    <>
      <label>{t('y_paste')}<input name={`link${letter}`} required inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://youtu.be/…"
        onChange={e => void look(e.target.value, (e.nativeEvent as InputEvent).inputType === 'insertFromPaste')} onBlur={e => void look(e.target.value, true)} /></label>
      {!video && <p className="dust" role="status">{run === 'check' ? '…' : t('y_pasteNote')}</p>}
      {video && (
        <>
          <div className="m-video"><Art w={160} h={90} of={video.id} draw={g => drawStill(g, `yt:${video.id}${video.tall ? ':tall' : ''}`, null, 160, 90, 0, 1, COLOR[letter])} /><p className="said">✓ {video.title}<small>{video.by && t('y_credit', { x: video.by })}</small></p></div>
          {!on ? <>{run === 'ok' && <p>{part.a} – {part.b}</p>}<Slab kind="ghost" onClick={onOn}>{t('y_change')}</Slab></> : (
            <>
              <div ref={box} className={`m-tube ${video.tall ? 'is-tall' : ''}`} />
              <div className="pair">
                <label>{t('y_from')}<input type="number" name={`from${letter}`} inputMode="numeric" required min={0} max={36000} step={1} value={Number.isNaN(from) ? '' : from} onChange={e => move(e.target.valueAsNumber)} /></label>
                <Slab kind="ghost" arrow={false} onClick={() => move(Math.floor((yt.current?.at() ?? 0) / 1000))}>{t('y_useNow')}</Slab>
              </div>
              <label>{t('y_long')}<span className="m-long"><input type="range" name={`long${letter}`} min={LEAST} max={most} step={1} value={len} onChange={e => move(from, e.target.valueAsNumber)} /><output>{len} s</output></span></label>
              <Slab kind="go" busy={run === 'wait'} disabled={Number.isNaN(from)} onClick={() => { box.current!.scrollIntoView({ block: 'nearest' }); setNote(''); setRun('wait'); asked.current = true; player().play(video.id, from * 1000, (from + len) * 1000) }}>{t('y_playPart')}</Slab>
              {run === 'ok' && <p className="said" role="status">{t('y_plays', part)}</p>}
            </>
          )}
        </>
      )}
      {note && <p className="error" role="alert">{note}</p>}
    </>
  )
}

/** What one option plays or shows: a section of a video on YouTube, a piece that comes with the app, or the host's own file. */
function Material({ kind, arena, pin, admin, letter, clip, on, onOn, onPiece, onBusy }: { kind: Kind; arena: string; pin: string; admin: Admin; letter: Letter; clip?: boolean; on: boolean; onOn: () => void; onPiece: (m: Media | null, name?: Text, note?: Text) => void; onBusy: (on: boolean) => void }) {
  const { t, lang, num2 } = useI18n(), [linked, setLinked] = useState(!!clip)
  const [own, setOwn] = useState(false), [rights, setRights] = useState(false), [file, setFile] = useState<File | null>(null)
  const [up, setUp] = useState<number | null>(null), [note, setNote] = useState(''), [dur, setDur] = useState(0)
  async function take(f: File | null, may: boolean) {
    setFile(f); setNote(''); setDur(0); onPiece(null)
    if (!f) return
    if (!may) { setNote(t('e_NO_RIGHTS')); return }
    setUp(0); onBusy(true)
    try {
      const x = await prepare(f, kind), r = await send(`${arena}/admin/media?rights=1`, x.blob, pin, setUp)
      if (!WANT[kind]!.includes(r.type.split('/')[0] as 'audio')) throw new Error('BAD_FILE')
      setDur(x.dur); onPiece({ src: 'file', id: r.id, dur: x.dur })
    } catch (e) { setNote(say(t, e)) } finally { setUp(null); onBusy(false) }
  }
  return (
    <div className="material">
      <label>{t('p_material')}
        <select required name={`material${letter}`} defaultValue={clip ? 'yt' : ''} disabled={up !== null} onChange={e => {
          const id = e.target.value, x = demos(kind).find(d => d.id === id)
          setLinked(id === 'yt'); setOwn(id === 'file'); setFile(null); setNote(''); setDur(0); onPiece(x ? piece(id) : null, x?.name)
        }}>
          <option value="" disabled>{t('h_choose')}</option>
          {kind !== 'poster' && <option value="yt">{t('y_link')}</option>}
          {demos(kind).map(d => <option key={d.id} value={d.id}>{d.name[lang]}</option>)}
          <option value="file">{t('p_upload')}</option>
        </select>
      </label>
      {linked && <Clip admin={admin} letter={letter} on={on} onOn={onOn} onPiece={onPiece} />}
      {own && (
        <>
          <label className="check"><input type="checkbox" checked={rights} disabled={up !== null} onChange={e => { setRights(e.target.checked); if (e.target.checked && file && !dur) void take(file, true) }} />{t('p_mayUse')}</label>
          <label>{t('h_file')}<input type="file" required name={`file${letter}`} disabled={up !== null} accept={WANT[kind]!.map(x => `${x}/*`).join()} onChange={e => void take(e.target.files?.[0] ?? null, rights)} /></label>
          {up !== null && <span role="progressbar" aria-valuenow={Math.round(up * 100)} aria-label={t('p_upload')}><Cells p={up} l={null} /></span>}
          {dur > 0 && <p className="said" role="status">✓ {file!.name}{kind !== 'poster' && `, ${num2(dur / 1000, 1)} s`}</p>}
          {note && <p className="error" role="alert">{note}</p>}
        </>
      )}
    </div>
  )
}

// ------------------------------------------------------------- a new test

const KIND: Record<Kind, Key> = { plain: 'p_k_plain', hook: 'p_k_hook', teaser: 'p_k_teaser', poster: 'p_k_poster', duel: 'p_k_duel', lineup: 'p_k_lineup' }
const USUAL: Record<Kind, Vertical> = { plain: 'music', hook: 'music', teaser: 'film', poster: 'film', duel: 'brand', lineup: 'festival' }
const none = [null, null, null]

/** own: the short way for the host's own videos, of this vertical. Two links come first, and the words are written already. usual: what this company tests most, so the form starts there. */
export function AddTest({ arena, pin, admin, own, usual = 'music', onLive }: { arena: string; pin: string; admin: Admin; own?: Vertical; usual?: Vertical; onLive: () => void }) {
  const { t } = useI18n(), form = useRef<HTMLFormElement>(null)
  const [kind, setKind] = useState<Kind>(own ? 'duel' : KINDS.find(k => k !== 'plain' && USUAL[k] === usual) ?? 'hook'), [on, setOn] = useState<Letter>('A'), [media, setMedia] = useState<(Media | null)[]>(none)
  const [busy, setBusy] = useState(0), [note, setNote] = useState(''), [ro, setRo] = useState(!!own)      // words that are written already must be seen in both languages
  const [acts, setActs] = useState(5), [sets, setSets] = useState<number[][]>([[], [], []]), [, typed] = useState(0)
  const options = (kind === 'duel' ? ['A', 'B'] : ['A', 'B', 'C']) as Letter[], plays = kind !== 'plain' && kind !== 'lineup'

  const field = (name: string, label: string, max: number, fill?: Key) => (
    <div className="pair" key={name}>
      <label>{label}<input name={name} required maxLength={max} autoComplete="off" defaultValue={own && fill && dict.en[fill]} /></label>
      <label className="is-ro">{t('f_ro')}<input name={`${name}_ro`} maxLength={max} lang="ro" autoComplete="off" defaultValue={own && fill && dict.ro[fill]} /></label>
    </div>
  )
  /** A piece brings its name along, as long as the host has not written another one. */
  const named = (field: string, name: Text) => {
    for (const [k, v] of [[field, name.en], [`${field}_ro`, name.ro]]) {
      const el = form.current!.elements.namedItem(k) as HTMLInputElement
      if (el.value === (el.dataset.was ?? '')) el.dataset.was = el.value = v.slice(0, el.maxLength).trim()
    }
  }
  const words = (
    <>
        <div className="pair">
          {!own && <label>{t('p_what')}<select name="kind" value={kind} onChange={e => {
            const k = e.target.value as Kind
            setKind(k); setMedia(none); setNote(''); (form.current!.elements.namedItem('vertical') as HTMLSelectElement).value = USUAL[k]
          }}>{KINDS.map(k => <option key={k} value={k}>{t(KIND[k])}</option>)}</select></label>}
          <label>{t('f_vertical')}<select name="vertical" defaultValue={own ?? usual}>{(['music', 'film', 'festival', 'brand'] as const).map(v => <option key={v} value={v}>{t(v)}</option>)}</select></label>
        </div>
        {field('question', t('f_question'), 80, 'y_ownQ')}{field('context', t('f_context'), 120, 'y_ownC')}{field('criterion', t('f_criterion'), 60, 'y_ownK')}
    </>
  )
  async function live(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const f = new FormData(e.currentTarget), both = (k: string) => ({ en: f.get(k), ro: f.get(`${k}_ro`) || undefined })
    const none = plays ? options.find((_, i) => !media[i]) : undefined
    if (none) { setNote(t(f.get(`material${none}`) === 'yt' ? 'y_playFirst' : 'e_BAD_FILE')); return }
    if (kind === 'lineup' && (sets.some(s => s.length !== 3) || new Set(sets.map(s => [...s].sort().join())).size < 3)) { setNote(t('h_three')); return }
    setBusy(n => n + 1); setNote('')
    try {
      await admin('market', {
        kind, vertical: f.get('vertical'), early: f.has('early'), question: both('question'), context: both('context'), criterion: both('criterion'),
        ...(kind === 'lineup' && { acts: Array.from({ length: acts }, (_, i) => ({ name: both(`act${i}`), tag: both(`tag${i}`), look: i % 6 })) }),
        outcomes: options.map((l, i) => ({ name: both(`name${l}`), note: both(`note${l}`), ...(plays && { media: media[i] }), ...(kind === 'lineup' && { acts: sets[i] }) })),
      })
      onLive()
    } catch (x) { setNote(say(t, x)) } finally { setBusy(n => n - 1) }
  }

  return (
    <form ref={form} className={ro ? 'has-ro' : ''} onSubmit={live} onInput={() => { if (kind === 'lineup') typed(n => n + 1) }}>
      <p className="dust">{t('addNote')}</p>
      <label className="check"><input type="checkbox" checked={ro} onChange={e => setRo(e.target.checked)} />{t('f_both')}</label>
      {!own && words}
      {kind === 'lineup' && (
        <>
          {Array.from({ length: acts }, (_, i) => (
            <fieldset key={i}><legend>{t('p_act')} {i + 1}</legend>{field(`act${i}`, t('p_act'), 24)}{field(`tag${i}`, t('p_tag'), 24)}
              {i > 4 && i === acts - 1 && <Slab kind="ghost" arrow={false} onClick={() => { setActs(i); setSets(all => all.map(s => s.filter(a => a !== i))) }}>{t('h_remove')}</Slab>}
            </fieldset>
          ))}
          {acts < 8 && <Slab kind="ghost" arrow={false} onClick={() => setActs(n => n + 1)}>{t('p_addAct')}</Slab>}
        </>
      )}
      {options.map((l, i) => (
        <fieldset key={l}><legend><Block l={l} size={32} />{t('f_name', { l })}</legend>
          {plays && <Material key={kind} kind={kind} arena={arena} pin={pin} admin={admin} letter={l} clip={!!own} on={on === l} onOn={() => setOn(l)} onBusy={on => setBusy(n => n + (on ? 1 : -1))}
            onPiece={(m, name, note) => { setNote(''); setMedia(all => all.map((x, k) => (k === i ? m : x))); if (name) named(`name${l}`, name); if (note) named(`note${l}`, note) }} />}
          {field(`name${l}`, t('h_name'), 28)}{field(`note${l}`, t('f_note'), 60)}
          {kind === 'lineup' && (
            <div className="acts" role="group" aria-label={t('h_act3')}><p>{t('h_act3')}</p>
              {Array.from({ length: acts }, (_, a) => (
                <label key={a} className="check"><input type="checkbox" name={`set${l}`} checked={sets[i].includes(a)} disabled={!sets[i].includes(a) && sets[i].length > 2}
                  onChange={e => setSets(all => all.map((s, k) => (k !== i ? s : e.target.checked ? [...s, a] : s.filter(x => x !== a))))} /><ActName form={form} i={a} /></label>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      {kind === 'duel' && <p className="neither"><Block l="C" size={32} />{t('h_neither')}</p>}
      {own && words}
      <label className="check"><input name="early" type="checkbox" />{t('p_early')}</label>
      {note && <p className="error" role="alert">{note}</p>}
      <Slab kind="go" type="submit" disabled={busy > 0} busy={busy > 0}>{t('publish')}</Slab>
    </form>
  )
}

/** The name as typed above, so the host ticks acts and not numbers. */
function ActName({ form, i }: { form: { current: HTMLFormElement | null }; i: number }) {
  const { t } = useI18n()
  return <>{(form.current?.elements.namedItem(`act${i}`) as HTMLInputElement | null)?.value || `${t('p_act')} ${i + 1}`}</>
}

// ------------------------------------------------------------- rewards

/** Codes that fans show at the desk, and the ones already handed over. */
export function Claims({ desk, admin, reload }: { desk: Desk; admin: Admin; reload: () => Promise<void> }) {
  const { t, lang } = useI18n(), { run, busy, note } = useRun(admin, reload)
  const open = desk.claims.filter(c => !c.done), done = desk.claims.filter(c => c.done).slice(0, 5)
  const give = (code: string) => run('handover', { code: code.trim().toUpperCase() })
  return (
    <div className="stacked">
      <form className="hand" onSubmit={async e => { e.preventDefault(); const f = e.currentTarget; if (await give(String(new FormData(f).get('code')))) f.reset() }}>
        <label>{t('p_code')}<input name="code" required minLength={6} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} /></label>
        <Slab kind="go" type="submit" disabled={busy}>{t('p_hand')}</Slab>
      </form>
      {note}
      {!desk.claims.length && <p className="dust">{t('p_noCodes')}</p>}
      <ul className="claims">
        {open.map(c => (
          <li key={c.code}><b className="display">{c.code}</b><span>{c.handle}<small>{c.title[lang]}</small></span><Slab kind="ghost" arrow={false} disabled={busy} onClick={() => void give(c.code)}>{t('p_hand')}</Slab></li>
        ))}
        {done.map(c => <li key={c.code} className="is-done"><b className="display">{c.code}</b><span>{c.handle}<small>{c.title[lang]}</small></span><span>{t('p_received')}</span></li>)}
      </ul>
    </div>
  )
}

/** What fans can get. What was saved comes back from the server and starts the list afresh. */
export function Rewards({ desk, admin, reload }: { desk: Desk; admin: Admin; reload: () => Promise<void> }) {
  const [saved, setSaved] = useState(false)
  return <RewardList key={JSON.stringify(desk.rewards)} list={desk.rewards} admin={admin} reload={reload} saved={saved} setSaved={setSaved} />
}

function RewardList({ list, admin, reload, saved, setSaved }: { list: Reward[]; admin: Admin; reload: () => Promise<void>; saved: boolean; setSaved: (on: boolean) => void }) {
  const { t, lang } = useI18n(), { run, busy, note } = useRun(admin, reload)
  const [rows, setRows] = useState(() => list.map((r, i) => ({ ...r, key: i }))), next = useRef(list.length)
  const edit = (key: number, to: Partial<Reward>) => { setSaved(false); setRows(all => all.map(r => (r.key === key ? { ...r, ...to } : r))) }
  const add = (r: Reward) => { setSaved(false); setRows(all => [...all, { ...r, key: next.current++ }]) }
  const whole = (r: Reward & { key: number }, k: 'cost' | 'stock', label: string, max: number) => (
    <label>{label}<input type="number" inputMode="numeric" required min={0} max={max} step={1} value={Number.isNaN(r[k]) ? '' : r[k]} onChange={e => edit(r.key, { [k]: e.target.valueAsNumber })} /></label>
  )
  return (
    <form onSubmit={async e => {
      e.preventDefault()
      setSaved(await run('rewards', { rewards: rows.map(({ key: _, ...r }) => ({ ...r, title: { en: r.title.en.trim(), ro: r.title.ro.trim() || r.title.en.trim() } })) }))
    }}>
      {rows.map(r => (
        <fieldset key={r.key} className="reward">
          <div className="pair">
            <label>{t('h_name')}<input required maxLength={40} value={r.title.en} onChange={e => edit(r.key, { title: { ...r.title, en: e.target.value } })} /></label>
            <label>{t('f_ro')}<input maxLength={40} lang="ro" value={r.title.ro} onChange={e => edit(r.key, { title: { ...r.title, ro: e.target.value } })} /></label>
          </div>
          <div className="three">
            {whole(r, 'cost', t('p_cost'), 5000)}
            <label>{t('p_fromLevel')}<select value={r.level} onChange={e => edit(r.key, { level: Number(e.target.value) })}>{/* The top level needs a forecast that came true, and rewards are for taking part. */}{LEVELS.slice(0, 3).map((l, i) => <option key={l.en} value={i}>{l[lang]}</option>)}</select></label>
            {whole(r, 'stock', t('p_stock'), 999)}
          </div>
          <div className="pair">
            {r.kind === 'host' ? <label className="check"><input type="checkbox" checked={r.adult} onChange={e => edit(r.key, { adult: e.target.checked })} />{t('p_18')}</label> : <span />}
            <Slab kind="ghost" arrow={false} onClick={() => { setSaved(false); setRows(all => all.filter(x => x.key !== r.key)) }}>{t('h_remove')}</Slab>
          </div>
        </fieldset>
      ))}
      {rows.length < 6 && (
        <>
          <Slab kind="ghost" arrow={false} onClick={() => add({ id: '', title: { en: '', ro: '' }, cost: 100, level: 0, stock: 10, adult: true, kind: 'host' })}>{t('p_addReward')}</Slab>
          {REWARDS.filter(x => !rows.some(r => r.id === x.id)).map(x => <Slab key={x.id} kind="ghost" arrow={false} onClick={() => add(x)}>+ {x.title[lang]}</Slab>)}
        </>
      )}
      {note}{saved && <Note bad={false}>{t('h_saved')}</Note>}
      <Slab kind="ink" type="submit" disabled={busy}>{t('save')}</Slab>
    </form>
  )
}

// ------------------------------------------------------------- today's challenge

export function Daily({ desk, markets, admin, reload }: { desk: Desk; markets: Market[]; admin: Admin; reload: () => Promise<void> }) {
  const { t, lang } = useI18n(), { run, busy, note } = useRun(admin, reload), { on, market, done } = desk.daily
  const open = markets.filter(m => m.status === 'open' && !m.early)      // everybody must be able to do it
  const set = (to: Partial<Desk['daily']>) => void run('daily', { on, market, ...to })
  return (
    <div className="stacked">
      <label className="check"><input name="daily" type="checkbox" checked={on} disabled={busy} onChange={e => set({ on: e.target.checked })} />{t('p_dOn')}</label>
      <label>{t('h_test')}<select name="daily-test" value={open.some(m => m.id === market) ? market! : ''} disabled={busy || !on} onChange={e => set({ market: e.target.value || null })}>
        <option value="">{t('p_dAuto')}</option>
        {open.map(m => <option key={m.id} value={m.id}>{m.question[lang]}</option>)}
      </select></label>
      <p>{t('p_dCount', { n: done })}</p>
      {note}
    </div>
  )
}

// ------------------------------------------------------------- quality

const FLAG = { SPEED: 'p_fSPEED', ODD: 'p_fODD', HEDGE: 'p_fHEDGE', SAME: 'p_fSAME', SKIP: 'p_fSKIP', OUT: 'p_fOUT' } as const
/** How many of a question's fans count, and why the others do not. The panel and the dossier say the same. */
export const qualityLine = (m: Market, i18n: I18n): string => (m.pulse ? left(m, i18n.lang) : i18n.t('p_noTakes'))

export function Quality({ desk, admin, reload }: { desk: Desk; admin: Admin; reload: () => Promise<void> }) {
  const { t } = useI18n(), { run, busy, note } = useRun(admin, reload), [all, setAll] = useState(false)
  const rows = all ? desk.fans : desk.fans.slice(0, 8)
  return (
    <div className="stacked">
      {note}
      {!desk.fans.length && <p className="dust">{t('p_noTakes')}</p>}
      {desk.fans.length > 0 && (
        <table className="q-table">
          <thead><tr><th>{t('k_fans')}</th><th>{t('p_quality')}</th><th>{t('p_tests')}</th><th><span className="sr">{t('p_count')}</span></th></tr></thead>
          <tbody>
            {rows.map(f => (
              <tr key={f.handle} className={f.out ? 'is-out' : ''}>
                <td>{f.handle}<small>{[...f.flags, ...(f.out ? ['OUT' as const] : [])].map(x => t(FLAG[x])).join(', ')}</small></td>
                <td className="display">{f.quality}</td><td>{f.takes}</td>
                <td><button type="button" className="advice" disabled={busy} onClick={() => void run('exclude', { handle: f.handle, out: !f.out })}>{t(f.out ? 'p_count' : 'p_leave')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {desk.fans.length > 8 && <Slab kind="ghost" arrow={false} aria-expanded={all} onClick={() => setAll(v => !v)}>{t(all ? 'showLess' : 'h_all')}</Slab>}
      <details>
        <summary>{t('fa_rename')}</summary>
        <form onSubmit={async e => { e.preventDefault(); const f = e.currentTarget; if (await run('unname', { handle: String(new FormData(f).get('handle')).trim() }, t('h_saved'))) f.reset() }}>
          <label>{t('unnameWho')}<input name="handle" required maxLength={24} autoComplete="off" /></label>
          <Slab kind="ink" type="submit" disabled={busy}>{t('unname')}</Slab>
        </form>
      </details>
    </div>
  )
}
