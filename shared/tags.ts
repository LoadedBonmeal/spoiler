import type { Text } from './game.ts'
import type { Kind } from './pulse.ts'

/** Feedback is fixed tags, never free text: nothing to moderate, nothing personal, and every answer can be counted. The order is stored, so add at the end only. */
const tags = (en: string[], ro: string[]): Text[] => en.map((x, i) => ({ en: x, ro: ro[i] }))
const filmWhy = tags(['The opening', 'The story', 'The look', 'The ending', 'Made me laugh', 'Made me curious', 'The sound', 'Would share'], ['Începutul', 'Povestea', 'Imaginea', 'Finalul', 'M-a făcut să râd', 'Mi-a stârnit curiozitatea', 'Sunetul', 'Aș da share'])
const filmChange = tags(['Nothing', 'Faster start', 'Shorter', 'Clearer story', 'Stronger ending', 'Less text'], ['Nimic', 'Început mai rapid', 'Mai scurt', 'Poveste mai clară', 'Final mai puternic', 'Mai puțin text'])
export const WHY: Record<Kind, Text[]> = {
  hook: tags(['The beat', 'The melody', 'The drop', 'The mood', 'Stuck in my head', 'Sounds new', 'Would dance', 'Would share'], ['Ritmul', 'Melodia', 'Drop-ul', 'Atmosfera', 'Îmi rămâne în cap', 'Sună a ceva nou', 'Aș dansa', 'Aș da share']),
  poster: tags(['The picture', 'The title', 'The colours', 'The mystery', 'The faces', 'Easy to read', 'Looks new', 'Would stop scrolling'], ['Imaginea', 'Titlul', 'Culorile', 'Misterul', 'Fețele', 'Ușor de citit', 'Pare ceva nou', 'M-aș opri din scroll']),
  lineup: tags(['One act I love', 'Good mix', 'New names', 'Big names', 'Right for dancing', 'Right for friends', 'Worth the trip', 'Would buy early'], ['Un artist preferat', 'Un mix bun', 'Nume noi', 'Nume mari', 'Bun de dans', 'De mers cu prietenii', 'Merită drumul', 'Aș lua bilet din timp']),
  plain: tags(['Sounds fun', 'Feels new', 'Easy to explain', 'Friends would come', 'Worth paying for', 'Right timing', 'Fits the brand', 'Would share'], ['Pare distractiv', 'Pare nou', 'Ușor de explicat', 'Ar veni și prietenii', 'Merită banii', 'E momentul potrivit', 'Se potrivește cu brandul', 'Aș da share']),
  teaser: filmWhy, duel: tags(['The opening', 'The idea', 'The style', 'The ending', 'Made me smile', 'Made me curious', 'The sound', 'Would share'], ['Începutul', 'Ideea', 'Stilul', 'Finalul', 'M-a făcut să zâmbesc', 'Mi-a stârnit curiozitatea', 'Sunetul', 'Aș da share']),
}
export const CHANGE: Record<Kind, Text[]> = {
  hook: tags(['Nothing', 'Shorter intro', 'Bigger drop', 'Faster', 'Slower', 'More melody'], ['Nimic', 'Intro mai scurt', 'Drop mai mare', 'Mai rapid', 'Mai lent', 'Mai multă melodie']),
  poster: tags(['Nothing', 'Bigger title', 'Less on it', 'Show a face', 'Bolder colours', 'Say more'], ['Nimic', 'Titlu mai mare', 'Mai aerisit', 'Să apară o față', 'Culori mai tari', 'Mai multe informații']),
  lineup: tags(['Nothing', 'One bigger name', 'More new acts', 'More variety', 'Less variety', 'A local act'], ['Nimic', 'Un nume mai mare', 'Mai mulți artiști noi', 'Mai multă varietate', 'Mai puțină varietate', 'Un artist local']),
  plain: tags(['Nothing', 'Make it simpler', 'Make it bigger', 'Make it cheaper', 'Make it shorter', 'Explain it better'], ['Nimic', 'Mai simplu', 'Mai mare', 'Mai ieftin', 'Mai scurt', 'Mai bine explicat']),
  teaser: filmChange, duel: tags(['Nothing', 'Faster start', 'Shorter', 'Clearer idea', 'Stronger ending', 'Simpler'], ['Nimic', 'Început mai rapid', 'Mai scurt', 'O idee mai clară', 'Final mai puternic', 'Mai simplu']),
}
