// Names fans choose themselves. They are shown on a projector, so the rules are strict and simple.

const bare = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const leet: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' }

/** Insults and slurs, English and Romanian. STEM blocks any word that contains it; WORD only the whole word. */
const STEM = /fuck|shit|cunt|nigg|fagg|whore|bitch|porn|hitler|nazi|rapist|retard|pedo(f|ph)|pula|puli[ie]|pizd|muie|futu|fute|fut[ae]i|curv[aei]|tarf[ae]|poponar|bulang|cacat|jidan|bozgor|handicapat/
const WORD = /^(ass|dick|cock|slut|twat|fag|isis|sex|cur|cacao?t|cioar[ae]|cioroi|tigan(i|ca)?|gaoz|coaie?|labar?|bou|prost(ul|i)?|idiot(ul|i)?)$/
/** Nobody plays as the host, the house or a partner. */
const HOUSE = /spoiler|admin|gazda|beachplease|globalrecords|nibiru|vidra|wbt|^host$/

/** The name as it will be shown, or null if it cannot be used. Letters, digits and spaces, 2 to 16, at most four digits: no phone number or address fits. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 64) return null
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim().toUpperCase()
  if (!/^[\p{Script=Latin}\d ]{2,16}$/u.test(name) || !/\p{L}/u.test(name) || (name.match(/\d/g) ?? []).length > 4) return null
  const plain = bare(name), spelled = plain.replace(/\d/g, d => leet[d] ?? d)
  for (const t of [plain, spelled]) {
    const joined = t.replace(/ /g, '')
    if (STEM.test(joined) || HOUSE.test(joined) || WORD.test(joined) || t.split(' ').some(w => WORD.test(w))) return null
  }
  return name
}
/** Two names that look alike on a screen are the same name. */
export const sameName = (a: string, b: string) => bare(a).replace(/ /g, '') === bare(b).replace(/ /g, '')
