import { idea, template } from '../shared/brief.ts'
import type { Brief, Lang, Snapshot } from '../shared/game.ts'
import { CHANGE, WHY } from '../shared/tags.ts'
import { CLAUDE, claude } from './claude.ts'

/** Both free Apache-2.0 open-weight models. The second runs if the first stumbles, and both stand behind Claude. */
const MODELS = ['@cf/openai/gpt-oss-120b', '@cf/mistralai/mistral-small-3.1-24b-instruct']

const prompt = (lang: Lang) => `You help a manager who makes songs, films, ads and festivals. Fans have just tested some options. The decision is already made and written; you only add one idea.
Write one idea for what to make and test next: a concrete new version, pairing or format that follows from why fans chose and what they asked to change. It must be something a fan could hear or see in under 20 seconds and choose between.
One sentence of at most 28 words, in ${lang === 'ro' ? 'natural, correct Romanian with diacritics (ă â î ș ț), addressing the reader as "tu" (imperative singular: "Testează", "Încearcă"; never the polite plural)' : 'plain English'}, starting with a verb. Use option names exactly as given. No numbers, no percentages. Do not repeat or judge the decision. Never name a real person, company, brand or app, unless it is one of the options. Fans have no points and no money in this: they choose a favourite and say whether the others will choose it too. Never write about chances, bets or points.
Answer with JSON only: {"idea":""}`

/** What to decide, what to change and whom to show it to come from rules and are always right. The model adds one idea below them, marked as its own. */
export async function brief(env: Env, s: Snapshot, marketId: string, lang: Lang): Promise<Brief> {
  const bullets = template(s, marketId, lang), m = s.markets.find(x => x.id === marketId) ?? s.markets[0]
  if (!m?.history.length) return { bullets }
  const r = m.pulse, data = JSON.stringify({
    type: m.vertical, test: m.kind, question: m.question[lang], decided: bullets,
    options: m.outcomes.map((o, i) => ({ name: o.name[lang], description: o.note[lang], why_fans_chose_it: r?.why[i]?.map(([t]) => WHY[m.kind][t][lang]) })),
    ...(m.acts && { acts: m.acts.map(a => `${a.name[lang]} (${a.tag[lang]})`) }),
    changes_asked_for: r?.change.map(([t]) => CHANGE[m.kind][t][lang]),
  })
  for (const model of env.ANTHROPIC_API_KEY ? [CLAUDE, ...MODELS] : MODELS) {
    const line = new AbortController()
    try {
      const write = async () => {
        if (model === CLAUDE) {
          let all = ''
          for await (const t of claude(env, { fixed: prompt(lang), messages: [{ role: 'user', content: data }], effort: 'high' }, line.signal)) all += t
          return all
        }
        const x = await env.AI.run(model as never, {
          messages: [{ role: 'system', content: prompt(lang) }, { role: 'user', content: data }],
          max_tokens: 900, ...(model.includes('gpt-oss') && { reasoning_effort: 'low' }),
        } as never) as { response?: unknown; choices?: { message?: { content?: string } }[] }
        return x.choices?.[0]?.message?.content ?? (typeof x.response === 'string' ? x.response : JSON.stringify(x.response ?? ''))
      }
      const text = await Promise.race([write(), new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), model === CLAUDE ? 20_000 : 12_000))])
      const found = idea(text, data, r?.verdict.v)
      if (found) return { bullets, idea: found }
      console.log('brief: refused', model, text.slice(0, 300))
    } catch (e) { line.abort(); console.log('brief:', model, (e as Error).message) }
  }
  return { bullets }
}
