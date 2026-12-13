import type { Task } from '../../shared/tasks.ts'

// What the admin typed is either a wish ("make a test about the encore") or a question ("why should we invest?"). No model decides that:
// a line that starts with something to do is a wish, everything else is a question. The panel shows which one it took, and one tap changes it.

const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
const PLEASE = /^(?:(?:please|pls|hey|ok|okay|can you|could you|would you|will you|i want you to|i want to|i want|i need|i'd like to|i'd like|we need|we want to|let'?s|te rog|va rog|hai sa|hai|poti sa|ai putea sa|vreau sa|as vrea sa|as vrea|vreau|vrem sa|vrem|am nevoie de)(?: |, ?))+/
const DO = /^(?:make|create|draft|write|prepare|start|set ?up|add|build|test|run|close|announce|plan|launch|new|ask (?:the |our )?(?:fans?|crowd|people|audience)|fa|fa-mi|faceti|sa faci|facem|creeaza|creezi|scrie|scrie-mi|scrii|pregateste|pregateste-mi|pregatesti|porneste|pornesti|adauga|adaugi|testeaza|testam|testezi|inchide|inchizi|anunta|anunti|planifica|lanseaza|intreaba (?:fanii|publicul|lumea))(?!\p{L})|^(?:a |an |un |o )?(?:test|question|intrebare|rematch|revansa|report|raport|reward|recompensa)(?!\p{L})(?!.*\?$)/u
/** Tasks that are asked for by one clear word. */
const WORD: [RegExp, string][] = [[/rematch|revans/, 'rematch'], [/\breport|\braport/, 'report'], [/\breward|recompens|premiu/, 'reward'], [/challenge|provocare/, 'daily'], [/^(?:close|inchi)|announce the winner|anunt\w* castigat/, 'close']]
const ASKS = /\b(?:test|question|intreb\w*|ask)\b/

/** The task a typed line asks for, or null if it is a question. */
export function wishOf(text: string, tasks: Task[]): Task | null {
  const all = plain(text), q = all.replace(PLEASE, '')
  if (!DO.test(q) || /^test (?:results?|rezult)/.test(q)) return null
  const named = WORD.find(([r]) => r.test(q))?.[1], hit = named && tasks.find(t => t.id === named)
  if (hit) return hit
  // "Write the trailer cut sheet": the words of a card's own title. A wish for a test stays a new test, whatever it is about.
  if (!ASKS.test(q)) {
    const stems = (t: string) => new Set((plain(t).match(/\p{L}{5,}/gu) ?? []).map(w => w.slice(0, 5))), mine = stems(q)
    const best = tasks.filter(t => t.kind === 'text').map(t => ({ t, n: [...mine].filter(w => stems(`${t.title.en} ${t.title.ro}`).has(w)).length })).sort((a, b) => b.n - a.n)[0]
    if (best?.n) return best.t
  }
  return tasks.find(t => t.id === 'free') ?? null
}

/** "make a test about the encore" is a wish for "The encore": without a model these words stand as the question. */
export function themeOf(text: string): string {
  const cut = text.trim().replace(/^.*?\b(?:test|question|întrebare|intrebare)\b\s*(?:nou[aă]?\s*)?(?:about|on|for|whether|if|despre|cu|pentru|legat[aă]? de|dacă|daca|:)\s+/iu, '').replace(/^(?:ask|întreabă|intreaba)\s+(?:the |our )?(?:fans?|crowd|people|audience|fanii|publicul|lumea)\s+(?:about\s+|despre\s+)?/iu, '').trim() || text.trim()
  return cut[0].toUpperCase() + cut.slice(1)
}
