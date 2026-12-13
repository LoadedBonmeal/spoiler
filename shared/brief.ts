import { backing, count, leader, pct, points, sleeper, type Lang, type Market, type Snapshot, type Text } from './game.ts'
import { AGES, TYPES, type Verdict } from './pulse.ts'
import { CHANGE } from './tags.ts'

const t3 = (en: string, ro: string): Text => ({ en, ro })
export const VERDICT: Record<Verdict['v'], Text> = { invest: t3('INVEST', 'INVESTEȘTE'), rework: t3('REWORK', 'REFĂ'), drop: t3('DROP', 'RENUNȚĂ'), wait: t3('TOO EARLY', 'PREA DEVREME') }
/** An option's name inside a sentence. Romanian needs the quotes: „Oamenii” prinde, not Oamenii prinde. */
export const inText = (o: { name: Text }, lang: Lang) => (lang === 'ro' && !o.name.ro.includes('„') ? `„${o.name.ro}”` : o.name[lang])
const whole = (p: number) => Math.round(p * 100)
/** The name of a group of fans, as it stands in a sentence. */
export const group = (by: 'age' | 'type', g: number, lang: Lang) => (g < 0 ? (lang === 'ro' ? 'ceilalți' : 'the others') : (by === 'age' ? AGES : TYPES)[g][lang])

/** Inside a sentence: only the first letter goes small, so "TV" stays "TV". */
export const lowFirst = (x: string) => x.charAt(0).toLowerCase() + x.slice(1)
/** The same group as people, for the start of a sentence: "Fans aged 18 to 24". */
export const people = (by: 'age' | 'type', g: number, lang: Lang) => {
  const x = group(by, g, lang), low = lowFirst(x)
  if (g < 0) return lang === 'ro' ? 'Ceilalți fani' : 'The other fans'
  if (by === 'type') return lang === 'ro' ? `Fanii de ${low}` : `Fans who follow through ${low}`
  return lang === 'ro' ? (g === 0 ? 'Fanii sub 18 ani' : g === 3 ? 'Fanii de peste 35 de ani' : `Fanii de ${x} de ani`) : g === 0 ? 'Fans under 18' : `Fans aged ${low}`
}
/** The reason after the option has just been named: "It is 18 points ahead ...". */
const after = (m: Market, lang: Lang) => {
  const r = reason(m, lang), x = m.pulse?.verdict.o == null ? '' : inText(m.outcomes[m.pulse.verdict.o], lang), rest = r.slice(x.length + 1)
  return x && r.startsWith(`${x} `) ? (lang === 'ro' ? rest[0].toUpperCase() + rest.slice(1) : `It ${rest}`) : r
}
/** What a fan would do next, by kind of market: it finishes "30% of fans ...". */
const WOULD: Record<Market['vertical'], Text> = { music: t3('would play it again', 'ar mai asculta piesa'), film: t3('would watch it', 'ar vrea să vadă filmul'), festival: t3('would come for it', 'ar veni pentru asta'), brand: t3('would want to know more', 'ar vrea să afle mai mult') }
/** "Again" is only true where the song has been heard: a cover or "A rapper as a guest" plays nothing. */
const FIRST = t3('would listen to the song', 'ar asculta piesa')
export const wouldDo = (m: Market, lang: Lang) => (m.vertical === 'music' && (m.kind === 'plain' || m.kind === 'poster') ? FIRST : WOULD[m.vertical])[lang]

/** What the fans who count did, by kind of question: a song is heard, an ad is watched. A duel can be either. */
export const took = (m: Market, lang: Lang) => (m.kind === 'hook' || (m.kind === 'duel' && m.vertical === 'music') ? ['listened', 'au ascultat'] : m.kind === 'teaser' || m.kind === 'duel' ? ['watched', 's-au uitat'] : ['took their time', 'nu s-au grăbit'])[+(lang === 'ro')]

/** Why the verdict is what it is, in one sentence. Used word for word by the projector, the dossier, the brief and the chat. */
export function reason(m: Market, lang: Lang): string {
  const r = m.pulse, ro = lang === 'ro'
  if (!r) return ro ? 'Încă n-a răspuns nimeni.' : 'Nobody has answered yet.'
  const did = took(m, lang)
  const v = r.verdict, name = (i: number | null) => (i === null ? '' : inText(m.outcomes[i], lang)), x = name(v.o)
  const top = [0, 1, 2].sort((a, b) => r.headsT[b] - r.headsT[a] || a - b)[0]
  switch (v.why) {
    case 'few': return ro ? `E nevoie de 20 de fani care ${did}. Până acum: ${r.trusted}.` : `20 fans who ${did} are needed. Now: ${r.trusted}.`
    case 'demo': return ro ? 'Fanii sunt împărțiți. La nume reale decid doar fanii reali.' : 'Fans are split. With real names only real fans decide.'
    case 'neither': return ro ? `${whole(r.headsT[2])}% spun că nu merge niciuna.` : `${whole(r.headsT[2])}% say neither works.`
    case 'lead': return ro ? `${x} are un avans de ${points('ro', v.lead)} la fanii care ${did}. Pragul e ${v.need}.` : `${x} is ${points('en', v.lead)} ahead among fans who ${did}. The margin is ${v.need}.`
    case 'close': return v.lead < 1 ? (ro ? `Primele două variante sunt la egalitate la fanii care ${did}.` : `The first two options are level among fans who ${did}.`) : ro ? `${x} are un avans de doar ${points('ro', v.lead)}. Pragul e ${v.need}, deci e prea strâns.` : `${x} leads by ${points('en', v.lead)}. The margin is ${v.need}: too close to call.`
    case 'split': return ro ? `Cei mai mulți fani aleg ${x}, dar la „Ce cred fanii” conduce ${inText(leader(m), 'ro')}.` : `Most fans pick ${x}, but ${leader(m).name.en} leads the fans' guess.`
    case 'cold': return v.o === null
      ? (ro ? `Doar ${r.wantAll ?? 0}% dintre fanii care ${did} ${wouldDo(m, lang)}.` : `Only ${r.wantAll ?? 0}% of the fans who ${did} ${wouldDo(m, lang)}.`)
      : r.want[top] === null ? (ro ? `Fanii aleg ${x}, dar prea puțini ne-au spus dacă ${wouldDo(m, lang)}.` : `Fans pick ${x}, but too few say whether they ${wouldDo(m, lang)}.`)
        : (ro ? `Fanii aleg ${x}, dar doar ${r.want[top]}% ${wouldDo(m, lang)}.` : `Fans pick ${x}, but only ${r.want[top]}% ${wouldDo(m, lang)}.`)
    case 'reach': return ro ? `${x} ajunge la ${whole(r.reach!.sets[v.o!].reach)}% dintre fani.` : `${x} reaches ${whole(r.reach!.sets[v.o!].reach)}% of fans.`
    case 'swap': {
      const a = whole(r.reach!.sets[v.o!].reach), b = whole(r.reach!.best.reach), act = (i?: number) => m.acts![i!].name[lang]
      // One swap is named only if it really leads to the best three.
      return r.reach!.best.acts.filter(i => !m.outcomes[v.o!].acts!.includes(i)).length === 1
        ? (ro ? `${x} ajunge la ${a}%. Înlocuiește ${act(v.cut)} cu ${act(v.add)} și ajunge la ${b}%.` : `${x} reaches ${a}%. Swap ${act(v.cut)} for ${act(v.add)} and it reaches ${b}%.`)
        : (ro ? `${x} ajunge la ${a}%. Cu cei trei artiști aleși de public ar ajunge la ${b}%.` : `${x} reaches ${a}%. The crowd's own three acts reach ${b}%.`)
    }
  }
}
/** Every open question with what to do about it. share: reach for a line-up, trusted fans for a test, the fans' guess while nobody has been tested. */
export const planOf = (s: Snapshot) => s.markets.flatMap((m, i) => {
  const r = m.pulse, v = r?.n ? r.verdict : null, o = v ? v.o ?? r!.headsT.indexOf(Math.max(...r!.headsT)) : m.outcomes.indexOf(leader(m))
  return m.status === 'open' && m.history.length ? [{ m, n: i + 1, v: v?.v ?? null, o, share: r?.reach ? r.reach.sets[o].reach : v ? r!.headsT[o] : m.outcomes[o].p }] : []
})
/** The same in words: what is ready, what is not. */
export function plan(s: Snapshot, lang: Lang): string {
  const ro = lang === 'ro', rows = planOf(s), list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${ro ? 'și' : 'and'} ${a.at(-1)}`)
  const of = (v: Verdict['v'] | null) => rows.filter(x => x.v === v), names = (v: Verdict['v'] | null) => list(of(v).map(x => inText(x.m.outcomes[x.o], lang))), nth = (v: Verdict['v']) => `${ro ? (of(v).length > 1 ? 'întrebările' : 'întrebarea') : of(v).length > 1 ? 'questions' : 'question'} ${list(of(v).map(x => String(x.n)))}`
  if (!rows.length) return ro ? 'Nicio întrebare deschisă nu are încă răspunsuri.' : 'No open question has any answers yet.'
  return [
    of('invest').length ? (ro ? `Poți investi în: ${names('invest')}.` : `Ready to invest in: ${names('invest')}.`) : ro ? 'Încă nu e nimic în care să investești.' : 'Nothing is ready to invest in yet.',
    of('rework').length && (ro ? `De refăcut întâi: ${names('rework')}.` : `Rework first: ${names('rework')}.`),
    of('drop').length && (ro ? `Renunță la toate variantele de la ${nth('drop')}.` : `Drop every option: ${nth('drop')}.`),
    of('wait').length && (ro ? `E prea devreme la ${nth('wait')}.` : `Too early: ${nth('wait')}.`),
    of(null).length && (ro ? `Conduc acum, dar nu au fost testate: ${names(null)}.` : `Not tested, only ahead for now: ${names(null)}.`),
  ].filter(Boolean).join(' ')
}
/** How solid the verdict is, as a number of people one can picture. */
export function hold(m: Market, lang: Lang): string | null {
  const v = m.pulse?.verdict
  if (!v?.hold || v.over === undefined) return null
  const x = inText(m.outcomes[v.over], lang), n = v.hold
  return lang === 'ro'
    ? (n === 1 ? `Se schimbă dacă următorul fan de încredere alege ${x}.` : `Rămâne așa dacă următorii ${count('ro', n, String(n), 'fan', 'fani')} de încredere nu aleg toți ${x}.`)
    : (n === 1 ? `Flips if the next trusted fan picks ${x}.` : `Holds unless the next ${n} trusted fans ${n === 2 ? 'both' : 'all'} pick ${x}.`)
}
/** The listed group that likes the trusted favourite clearly more than everybody does: whom to show it first. */
export function fanGroup(m: Market): { by: 'age' | 'type'; g: number; o: number; share: number } | null {
  const r = m.pulse
  if (!r) return null
  const o = r.verdict.o ?? [0, 1, 2].sort((a, b) => r.headsT[b] - r.headsT[a])[0]
  const all = (['age', 'type'] as const).flatMap(by => r.seg[by].filter(g => g.g >= 0).map(g => ({ by, g: g.g, o, share: g.heads[o] }))).sort((a, b) => b.share - a.share)
  return all[0] && all[0].share >= r.headsT[o] + 0.05 ? all[0] : null
}

/** The brief itself: what to decide, what to change, whom to show it first. Every number comes from the room, none from a model. */
export function template(s: Snapshot, marketId: string, lang: Lang): string[] {
  const m = s.markets.find(x => x.id === marketId) ?? s.markets[0]
  const ro = lang === 'ro'
  const fans = (n: number) => count(lang, n, String(n), 'fan', ro ? 'fani' : 'fans')
  if (!m || !m.history.length) {
    return [ro ? 'Încă n-a ales nimeni. Planul apare după primele răspunsuri.' : 'Nobody has chosen yet. The plan appears after the first answers.']
  }
  const top = leader(m), done = m.status === 'resolved', r = done ? null : m.pulse, out: string[] = []
  if (done) {
    out.push(ro ? `Mergi pe ${inText(top, 'ro')}: a câștigat. Au ales așa ${fans(top.backers)}, iar „Ce cred fanii” era la ${pct(top.p)}% la final.`
      : `Go with ${top.name.en}: it won. ${fans(top.backers)} chose it, and the fans' guess was at ${pct(top.p)}% by the close.`)
  } else if (r) {
    const v = r.verdict, x = v.o === null ? '' : inText(m.outcomes[v.o], lang)
    const head = { invest: ro ? `Investește în ${x}.` : `Invest in ${x}.`, rework: ro ? `Refă ${x} înainte să decizi.` : `Rework ${x} before you decide.`, drop: m.real ? (ro ? 'Nicio variantă nu convinge încă. Renunță la ele și testează altele.' : 'None of these holds yet. Drop these options and test others.') : ro ? 'Renunță la variantele astea.' : 'Drop these options.', wait: ro ? 'E prea devreme pentru o decizie.' : 'It is too early to decide.' }[v.v]
    out.push(`${head.replace('..', '.')} ${after(m, lang)}`)      // "8 p.m." brings its own full stop
  } else {
    out.push(ro ? `Pornește cu ${inText(top, 'ro')}: are ${pct(top.p)}% la „Ce cred fanii”, față de 33% la început. Au ales așa ${fans(top.backers)}.`
      : `Lead with ${top.name.en}: the fans' guess is ${pct(top.p)}%, from 33% at the start, and ${fans(top.backers)} chose it.`)
  }

  const change = r?.change.find(([t]) => t > 0), fav = r && [0, 1, 2].sort((a, b) => r.headsT[b] - r.headsT[a] || a - b)[0], best = r?.reach?.best
  const at = r && fav !== null && fav !== undefined && m.kind !== 'poster' ? r.peak[fav] : null
  const sec = at === null || at === undefined ? '' : ro ? `Fanii reacționează la secunda ${String(at).replace('.', ',')}${change ? '; ' : '.'}` : `Fans react at second ${at}${change ? '; ' : '.'}`
  const hot = sleeper(m), sl = hot === top ? null : hot      // the leader is already line one
  const second = m.outcomes.filter(o => o !== top).sort((a, b) => b.p - a.p)[0]
  const early = done && m.firsts[0], no = m.kind === 'duel' && fav === 2
  out.push(early
    ? (ro ? `Data viitoare întreabă-i întâi pe cei care au știut: ${early.handle} a ales varianta câștigătoare când fanii îi dădeau doar ${pct(early.p)}%.` : `Next time ask the fans who knew: ${early.handle} chose it while the fans' guess was only ${pct(early.p)}%.`)
    : best
    ? (ro ? `Cei trei artiști care atrag cei mai mulți fani: ${best.acts.map(i => m.acts![i].name.ro).join(', ')}. Unul după altul, ajung la: ${best.steps.map(x => `${whole(x)}%`).join(', ')}.`
      : `The three acts that reach the most fans: ${best.acts.map(i => m.acts![i].name.en).join(', ')}. Added one by one: ${best.steps.map(x => `${whole(x)}%`).join(', ')}.`)
    : r && r.trusted >= 20 && (change || sec)
      ? `${sec}${change ? (no ? (ro ? `Cei care le refuză pe amândouă cer: „${CHANGE[m.kind][change[0]].ro}” (${change[1]}%).` : `Those who refuse both ask for: "${CHANGE[m.kind][change[0]].en}" (${change[1]}%).`) : ro ? `${sec ? 'cea' : 'Cea'} mai cerută schimbare la ${inText(m.outcomes[fav!], 'ro')}: „${CHANGE[m.kind][change[0]].ro}” (${change[1]}%).` : `${sec ? 'the' : 'The'} change they ask for most on ${m.outcomes[fav!].name.en}: "${CHANGE[m.kind][change[0]].en}" (${change[1]}%).`) : ''}`
      : sl && sl.guess !== null
        ? (ro ? `Mai testează puțin ${inText(sl, 'ro')}: au ales așa ${pct(backing(m, sl))}% dintre fani, iar ei se așteptau doar la ${pct(sl.guess)}%.`
          : `Keep a small test on ${sl.name.en}: ${pct(backing(m, sl))}% of fans chose it, and they expected only ${pct(sl.guess)}%.`)
        : (ro ? `Nu renunța încă la ${inText(second, 'ro')}: au ales așa ${pct(backing(m, second))}% dintre fani, iar la „Ce cred fanii” are ${pct(second.p)}%.`
          : `Do not drop ${second.name.en} yet: ${pct(backing(m, second))}% of fans chose it, and the fans' guess is ${pct(second.p)}%.`))

  const g = done ? null : fanGroup(m), refuse = g && m.kind === 'duel' && g.o === 2, sp = s.spreaders.slice(0, 3)
  out.push(refuse ? (ro ? `Testează întâi varianta nouă la ${lowFirst(people(g.by, g.g, 'ro'))}: ${whole(g.share)}% dintre ei le refuză pe amândouă.` : `Try the new version first on ${lowFirst(people(g.by, g.g, 'en'))}: ${whole(g.share)}% of them refuse both.`)
    : g ? (ro ? `Începe cu ${lowFirst(people(g.by, g.g, 'ro'))}: ${whole(g.share)}% dintre ei aleg ${inText(m.outcomes[g.o], 'ro')}.` : `Show ${m.outcomes[g.o].name.en} first to ${people(g.by, g.g, 'en').toLowerCase()}: ${whole(g.share)}% of them pick it.`)
    : sp.length
      ? (ro ? `Anunță-i primii pe cei care aduc cei mai mulți prieteni: ${sp.map(x => x.handle).join(', ')}.`
        : `Give the release first to the fans who bring the most friends: ${sp.map(x => x.handle).join(', ')}.`)
      : (ro ? 'Încă nu sunt invitații. Roagă-i pe fani să-și provoace prietenii înainte de lansare.'
        : 'No invites yet. Ask fans to challenge friends before the release.'))
  return out
}

export const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, "'")
/** The words of a bet, points put on an option, and the guess read as a count: no text says them, whoever wrote it. "19 points ahead" is the distance between two percentages and stays. Read on plain(). */
const OLD = new RegExp([
  /\b(?:bet(?:s|ting)?|wager\w*|odds|stak(?:es?|ed|ing)|gambl\w*|jackpot|all-in|all in(?= on\b|\W*$|[.,;:!?])|chances? (?:to win|of winning)|winning chances?)\b/,
  /\b(?:placed|places|placing|(?:to|fans|they|can|and|or|not|must|should) place|spen(?:t|ds?|ding)) (?:\S+ ){0,4}points?\b(?! (?:ahead|above|behind|below|over|clear|apart|in front|more|less|higher|lower))/,
  /\bput(?:s|ting)? (?:\S+ ){0,4}points? (?:on|into)\b|\bpoints? (?:placed|put|spent|on (?:it|them|an option|one option))\b/,
  /\b(?:pariu\w*|paria(?:t|za|ze|m)?|pariezi|miz(?:a|e|ei|elor|eaza|ezi|at)|cot(?:a|e|ei|ele|elor)|sanse(?:le|lor)?|sans[ae]i? (?:\S+ ){0,2}(?:sa|de|de a) castig\w*|pus[ea]? in joc)\b/,
  /\b(?:pun[ei]?|puna|pus[ei]?) (?:\S+ ){0,5}puncte(?:le)?(?= pe\b| in joc|\W*$)|\bpuncte(?:le)? puse\b/,
  // The fans' guess is no count of people: at 54% it is wrong that "54% expected it".
  /(?<!the )\b\d+% (?:of (?:the |all )?(?:other )?(?:fans|crowd|room|audience|people|others) )?(?:only |had |have )?(?:expect(?:ed)?|predict(?:ed)?|guess(?:ed)?|believed?|thought)\b|\bexpected by (?:only |just )?\d+%/,
  /\b\d+% (?:din(?:tre)? (?:toti )?fani\w* )?(?:se astept(?:au|a)|cred(?:eau)?|au (?:crezut|estimat|prezis))\b|\basteptat\w* de (?:doar |numai )?\d+%/,
].map(r => r.source).join('|'))
/** names: an option may be called "All In". */
export const stale = (t: string, names: string[] = []) => OLD.test(names.map(plain).filter(n => OLD.test(n)).reduce((x, n) => x.replaceAll(n, '#'), plain(t)))

const numbers = (s: string) => s.match(/\d+/g) ?? []
/** The screen carries no third-party names, and a model asked for advice likes to drop one. */
const BRANDS = /instagram|facebook|meta\b|tik ?tok|you ?tube|spotify|netflix|snapchat|whatsapp|twitter|google|reels|apple|amazon|hbo|disney/i

const WORDS: [Verdict['v'], RegExp][] = [['invest', /\binvest|\binvește/i], ['rework', /\brework|(?<!\p{L})ref(ă|a|aceți|acem|acere)(?!\p{L})/iu], ['drop', /\b(?:[Dd]rop|DROP) (?:it|this|these|them|both|all)\b|\b(?:[Dd]rop(?:ping)?|DROP) (?=\p{Lu}|\d)|\b[Rr]enunț/u]]
/** The verdict words a text uses. A model may word a verdict, never give another one. */
export const verdicts = (t: string) => WORDS.filter(([, r]) => r.test(t)).map(([v]) => v)

/** The one sentence a model may add: sane, no brand, no number that is not ours, and no other verdict. */
export function idea(text: string, data: string, given?: Verdict['v']): string | null {
  try {
    const { idea: x } = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { idea: unknown }
    const known = new Set(numbers(data))
    return typeof x === 'string' && x.length >= 20 && x.length <= 260 && !BRANDS.test(x) && !stale(x) && numbers(x).every(n => known.has(n)) && !/%/.test(x) && verdicts(x).every(v => v === given) ? x.trim() : null
  } catch { return null }
}
