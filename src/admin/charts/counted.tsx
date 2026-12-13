// Whose answers count: everybody who voted as one block of people, and what changes once those who rushed are left out.
import type { CSSProperties } from 'react'
import { inText, took } from '../../../shared/brief.ts'
import { count, pct, type Lang, type Market } from '../../../shared/game.ts'
import { useI18n } from '../../i18n.ts'
import { useIn } from '../../motion.ts'
import type { ChartBase } from '../types.ts'
import { best, Cells, Empty, Let, misled, Take, toneOf } from './pix.tsx'

/** Who was left out and why, in words. */
export function left(m: Market, lang: Lang): string {
  const ro = lang === 'ro', r = m.pulse!, c = r.n - r.trusted, many = (n: number) => +(n !== 1), song = m.kind === 'hook', film = m.kind === 'teaser' || m.kind === 'duel'
  const did = (k: string, n: number) => (({
    SPEED: ['answered too fast', ['a răspuns prea repede', 'au răspuns prea repede'][many(n)]],
    SKIP: [song ? 'did not listen' : film ? 'did not watch' : 'did not finish', song ? ['nu a ascultat', 'nu au ascultat'][many(n)] : film ? ['nu s-a uitat', 'nu s-au uitat'][many(n)] : ['nu a terminat', 'nu au terminat'][many(n)]],
    HEDGE: ['backed everything', ['a ales toate variantele', 'au ales toate variantele'][many(n)]],
    ODD: ['sent impossible data', ['a trimis date imposibile', 'au trimis date imposibile'][many(n)]],
    SAME: ['always gave the same answer', ['a dat mereu același răspuns', 'au dat mereu același răspuns'][many(n)]],
    OUT: [['was taken out by the host', 'were taken out by the host'][many(n)], ['a fost scos de organizator', 'au fost scoși de organizator'][many(n)]],
  } as Record<string, string[]>)[k] ?? ['', ''])[+ro]
  const all = Object.entries(r.left).sort((a, b) => b[1] - a[1]), of = count(lang, r.n, String(r.n), 'fan', ro ? 'fani' : 'fans')
  if (!c) return ro ? `Contează toți: ${of}.` : `Everybody counts: ${of}.`
  return `${ro ? `Am scos ${c} din ${of}` : `We left out ${c} of ${of}`}: ${all.length === 1 ? `${ro || c === 1 ? '' : 'they '}${did(all[0][0], c)}` : all.map(([k, n]) => `${n} ${did(k, n)}`).join(', ')}.`
}

/** Everybody as one cell; the ones who count are filled. On a very full night one cell stands for several fans. */
export function People({ m, pace = 1 }: ChartBase) {
  const { t } = useI18n(), r = m.pulse!, per = Math.ceil(r.n / 200), n = Math.ceil(r.n / per), on = Math.round(r.trusted / per), ref = useIn<HTMLDivElement>(pace ? 0 : null)
  return <div ref={ref} className="ct-people m-print" style={{ '--cols': n > 100 ? 20 : 10, '--p': n > 100 ? '12px' : '18px', '--n': Math.ceil(n / (n > 100 ? 20 : 10)) } as CSSProperties} role="img" aria-label={t('c_countN', { a: r.trusted, n: r.n })}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < on ? 'on' : undefined} />)}{per > 1 && <small>{t('c_per', { n: per })}</small>}</div>
}
/** The order of the options among everybody, and among those who count. Lines that cross are the story. */
function Order({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse!, rank = (h: number[]) => [0, 1, 2].sort((a, b) => h[b] - h[a] || a - b), a = rank(r.heads), b = rank(r.headsT)
  const side = (o: number[], h: number[]) => <ol>{o.map(i => <li key={i}><Let l={toneOf(m, i)} /><b>{pct(h[i])}%</b><span className="sr">{m.outcomes[i].name[lang]}</span></li>)}</ol>
  return (
    <div className="ct-order">
      <h3>{t('c_all')}</h3><h3>{t('c_trusted', { did: took(m, lang) })}</h3>
      {side(a, r.heads)}
      <svg viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">{[0, 1, 2].map(i => <path key={i} data-l={toneOf(m, i)} d={`M0 ${a.indexOf(i) * 50 + 25}H12L88 ${b.indexOf(i) * 50 + 25}H100`} />)}</svg>
      {side(b, r.headsT)}
    </div>
  )
}
export function Counted({ m, pace = 1 }: ChartBase) {
  const { lang } = useI18n()
  if (!m.pulse?.n) return <Empty><Cells value={0} /><Cells value={0} /></Empty>
  return <div className="ct"><People m={m} pace={pace} /><div className="ct-side">{m.pulse.trusted > 0 && <Order m={m} />}<p>{left(m, lang)}</p></div></div>
}
export function CountedTake({ m }: { m: Market }) {
  const { t, lang } = useI18n(), r = m.pulse, x = r?.trusted ? misled(r) : null, name = (i: number) => (toneOf(m, i) === 'N' ? t('c_neitherWord') : inText(m.outcomes[i], lang))
  return r?.n ? <Take b={t('c_countN', { a: r.trusted, n: r.n })}>{r.trusted > 0 && (x ? t('c_changes', { a: name(x[0]), b: name(x[1]) }) : t('c_same', { x: name(best(r.headsT)) }))}</Take> : null
}
