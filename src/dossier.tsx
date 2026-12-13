import { useEffect, useRef, useState, type ReactNode } from 'react'
import { hold, inText, reason, VERDICT } from '../shared/brief.ts'
import { backing, count, leader, NAME, pct, sleeper, type Desk, type Market, type Snapshot } from '../shared/game.ts'
import { AGES, TYPES } from '../shared/pulse.ts'
import { CHANGE, WHY } from '../shared/tags.ts'
import { best, Let, toneOf, top, VotesLine, votesOf } from './admin/charts/pix.tsx'
import { qualityLine, type Admin } from './desk.tsx'
import './dossier.css'
import { useI18n } from './i18n.ts'
import { Slab } from './kit.tsx'
import { Block, Calm, isReal, Photos, Piece } from './parts.tsx'
import { partner } from './partners.ts'
import { Brief, Ears, Kpis, Makers, Spreaders } from './stats.tsx'
import { Moments, Reach, Stamp, viewsOf } from './views.tsx'

/** Each option's share of all votes in %, the same numbers as on the screens. */
const votes = (m: Market) => m.outcomes.map(o => pct(backing(m, o)))
/** The winner, or the option with the most votes. */
const first = (m: Market) => (m.status === 'resolved' ? leader(m) : m.outcomes[best(votes(m))])

/** What the room's host takes to the meeting. Nothing here is worked out that the wall does not already show. */
export function Dossier({ snap, m: now, arena, admin, bullets, idea, onClose }: { snap: Snapshot; m: Market; arena: string; admin: Admin | null; bullets: string[]; idea?: string; onClose: () => void }) {
  const i18n = useI18n(), { t, lang, num2 } = i18n
  const box = useRef<HTMLDialogElement>(null), [desk, setDesk] = useState<Desk | null>(null), [copied, setCopied] = useState('')
  const look = partner(arena), tested = snap.markets.filter(m => m.pulse)
  /** What somebody forwards: a line for every question that has been called, whose votes they are, and where to look. */
  const copy = () => {
    const lines = snap.markets.filter(m => m.history.length).map(m => {
      const top = first(m), q = m.question[lang], x = top.name[lang], at = m.kind === 'poster' ? null : m.pulse?.peak[m.outcomes.indexOf(top)] ?? null
      return `${m.status === 'resolved' ? `${q} ${t('winner')}: ${x}.` : t('y_sum', { q, x, p: votes(m)[m.outcomes.indexOf(top)] })}${at === null ? '' : ` ${t('y_sumAt', { s: num2(at, 1) })}`} ${votesOf(m, i18n)}.`
    })
    Promise.resolve().then(() => navigator.clipboard.writeText([...lines, `${location.origin}/${arena}`].join('\n'))).then(() => setCopied(t('y_copied')), () => setCopied(t('failed'))).then(() => setTimeout(setCopied, 2000, ''))
  }
  useEffect(() => {
    box.current?.showModal()
    let later: ReturnType<typeof setTimeout>, gone = false
    // The desk is on paper too, so printing waits for its answer.
    void (admin ? admin<Desk>('desk').then(setDesk, () => {}) : Promise.resolve()).then(() => { if (!gone) later = setTimeout(() => print(), 700) })
    return () => { gone = true; clearTimeout(later) }
  }, [])   // eslint-disable-line
  return (
    <dialog ref={box} className="dossier" data-scene="spoiled" aria-label={t('dossier')} onClose={onClose}>
      <div className="d-tools">
        <Slab kind="go" onClick={() => print()}>{t('printDossier')}</Slab>
        <Slab kind="ghost" arrow={false} onClick={copy}>{copied || t('y_copy')}</Slab><span className="sr" role="status">{copied}</span>
        <button type="button" className="x" aria-label={t('close')} onClick={() => box.current?.close()}>×</button>
      </div>
      <Calm value={true}>
        <header className="d-head">
          {look ? <img src={look.logo} alt={look.name} /> : <span className="display">{NAME}</span>}
          <div><h1>{t('dossier')}</h1><p>{t('declassified', { d: new Date().toLocaleDateString(lang === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) })}</p></div>
        </header>
        <Kpis snap={snap} size="page" />
        <h2>{t('d_call')}</h2>
        <table className="d-calls">
          <thead><tr><th /><th /><th>{t('backingRow')}</th><th>{t('c_guess')}</th><th>{t('h_verdict')}</th></tr></thead>
          <tbody>
            {snap.markets.map(m => {
              const top = first(m), at = m.outcomes.indexOf(top), hot = sleeper(m), v = m.status === 'open' && m.pulse?.verdict
              return (
                <tr key={m.id}>
                  <td>{m.question[lang]}<small>{t(m.status === 'resolved' ? 'winner' : 'leads')}{m.firsts.length > 0 && `. ${t('firsts')}: ${m.firsts.map(f => `${f.handle} ${pct(f.p)}%`).join(', ')}`}{hot && hot !== top && `. ${t('sleeper')}: ${hot.name[lang]}`}</small><VotesLine m={m} /></td>
                  <td><Let l={toneOf(m, at)} /> {top.name[lang]}</td>
                  <td>{votes(m)[at]}%</td><td>{pct(top.p)}%</td>
                  <td>{v && <>{v.o !== null && <Let l={toneOf(m, v.o)} size={20} />} {VERDICT[v.v][lang]}</>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="d-brief"><Brief bullets={bullets} idea={idea} note={now.status === 'open' ? hold(now, lang) : null} /></div>
        <div className="d-two">
          <section><h2>{t('d_early')}</h2><Ears snap={snap} /></section>
          <section><h2>{t('d_spread')}</h2><Spreaders snap={snap} /></section>
        </div>
        {tested.map(m => <Sheet key={m.id} m={m} arena={arena} />)}
        <section className="d-quality">
          <h2>{t('p_quality')}</h2>
          <ul>{tested.map(m => <li key={m.id}><b>{m.question[lang]}</b> {qualityLine(m, i18n)}</li>)}</ul>
          {desk && <p>{t('h_handed', { n: desk.claims.filter(c => c.done).length })}</p>}
          <Makers snap={snap} />
        </section>
        <Photos markets={snap.markets} />
      </Calm>
    </dialog>
  )
}

/** One question: the decision, the shares it rests on, what the piece does to people, and who they are. */
function Sheet({ m, arena }: { m: Market; arena: string }) {
  const { t, lang } = useI18n(), r = m.pulse!, views = viewsOf(m), o = r.verdict.o ?? r.headsT.indexOf(Math.max(...r.headsT)), p = votes(m), ahead = best(p), real = top(m)      // real: in front among the votes that count
  const word = (i: number) => (toneOf(m, i) === 'N' ? t('c_neitherWord') : inText(m.outcomes[i], lang))
  const list = (tags: [number, number][], names: { en: string; ro: string }[]) => tags.map(([i, p]) => `${names[i][lang]} ${p}%`).join(', ')
  const row = (title: string, text: ReactNode) => text && <p><b>{title}</b> {text}</p>
  return (
    <section className="d-sheet">
      <h2>{m.question[lang]}</h2>
      <div className="d-two d-top">
        <div className="d-why"><Stamp m={m} size="page" />{m.status === 'open' && <p>{p[real] < p[ahead] && `${t('c_twist', { x: word(ahead), y: word(real) })} `}{reason(m, lang)} {hold(m, lang)}</p>}</div>
        <table>
          <thead><tr><th /><th>{t('backingRow')}</th><th>{t('c_guess')}</th><th>{t('k_wants')}</th></tr></thead>
          <tbody>{m.outcomes.map((x, i) => (
            <tr key={x.id}><td className="d-name"><Let l={toneOf(m, i)} size={18} /> {x.name[lang]}</td><td>{p[i]}%</td><td>{pct(x.p)}%</td><td>{r.want[i] === null ? '' : `${r.want[i]}%`}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {isReal(m) && m.kind !== 'poster' && <div className="d-pics">{m.outcomes.filter(x => x.media || x.acts || x.photo).map(x => <figure key={x.id}><Piece m={m} o={x} room={arena} /><figcaption><Block l={x.letter} size={18} />{x.media?.by && t('y_credit', { x: x.media.by })}</figcaption></figure>)}</div>}
      {views.includes('moments') && <Moments m={m} size="page" pace={0} />}
      {views.includes('reach') && <Reach m={m} size="page" pace={0} />}
      <div className="d-two"><Groups m={m} by="age" /><Groups m={m} by="type" /></div>
      <div className="d-said">
        {row(`${m.outcomes[o].name[lang]}. ${t('p_why')}`, list(r.why[o], WHY[m.kind]))}
        {row(t('p_change'), list(r.change, CHANGE[m.kind]))}
      </div>
    </section>
  )
}

/** Who picks what, as numbers. Only groups of ten fans or more are ever sent. */
function Groups({ m, by }: { m: Market; by: 'age' | 'type' }) {
  const { t, lang } = useI18n(), list = m.pulse!.seg[by]
  return (
    <table className="d-groups">
      <thead><tr><th>{t(by === 'age' ? 'p_segAge' : 'p_segType')}</th>{list.length > 0 && m.outcomes.map((o, i) => <th key={o.id}><Let l={toneOf(m, i)} size={16} /></th>)}<th /></tr></thead>
      <tbody>
        {list.map(g => <tr key={g.g}><td>{g.g < 0 ? t('p_other') : (by === 'age' ? AGES : TYPES)[g.g][lang]}</td>{g.heads.map((h, i) => <td key={i} className={h === Math.max(...g.heads) ? 'top' : ''}>{pct(h)}%</td>)}<td>{count(lang, g.fans, String(g.fans), 'fan', lang === 'ro' ? 'fani' : 'fans')}</td></tr>)}
        {!list.length && <tr><td>{t('p_wGroups')}</td><td /></tr>}
      </tbody>
    </table>
  )
}
