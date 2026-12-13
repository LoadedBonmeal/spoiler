import { any } from './rooms.ts'

/**
 * Who may come in. Codes are signatures over the time, so showing a new one every
 * 15 seconds writes nothing. Only a code that was used is written down.
 *
 *   room     SIG              on the big screen: everybody in front of it, for 15 to 30 seconds
 *   friend   FAN.SIG          on a fan's phone: the same clock, one friend only
 *   link     FAN.STAMP.SIG    sent by message: one friend only, for a day
 *   ticket   FAN.STAMP.NONCE.SIG   what a code turns into the moment the page opens, for half an hour
 */
export const STEP = 15_000
const DAY = 864e5, TICKET = 30 * 60_000
const ABC = [...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789']
const nonce = () => Array.from({ length: 5 }, () => any(ABC)).join('')
export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')

async function sign(key: string, what: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(what)))
  return Array.from(mac.slice(0, 10), b => ABC[b % 32]).join('')     // 50 bits
}

export const left = (now: number) => STEP - (now % STEP)
const step = (now: number) => Math.floor(now / STEP)
export const roomCode = (key: string, now: number) => sign(key, `room ${step(now)}`)
export const friendCode = async (key: string, fan: string, now: number) => `${fan}.${await sign(key, `friend ${fan} ${step(now)}`)}`
export async function linkCode(key: string, fan: string, now: number) {
  const stamp = `${now.toString(36)}-${nonce()}`
  return `${fan}.${stamp}.${await sign(key, `link ${fan} ${stamp}`)}`
}
export async function newTicket(key: string, fan: string, now: number) {
  const stamp = now.toString(36), n = nonce()
  return `${fan}.${stamp}.${n}.${await sign(key, `ticket ${fan} ${stamp} ${n}`)}`
}

/** What a code stands for: the inviting fan ('' for the big screen) and whether it works once; null if it is wrong or too old. */
export async function readCode(key: string, code: string, now: number): Promise<{ fan: string; once: boolean } | null> {
  const part = code.split('.')
  if (part.length === 1) {
    for (const t of [now, now - STEP]) if (code === await roomCode(key, t)) return { fan: '', once: false }
  } else if (part.length === 2) {
    for (const t of [now, now - STEP]) if (code === await friendCode(key, part[0], t)) return { fan: part[0], once: true }
  } else if (part.length === 3 && part[2] === await sign(key, `link ${part[0]} ${part[1]}`)) {
    const age = now - parseInt(part[1], 36)
    if (age >= 0 && age < DAY) return { fan: part[0], once: true }
  }
  return null
}
export async function readTicket(key: string, ticket: string, now: number): Promise<{ fan: string } | null> {
  const part = ticket.split('.'), [fan, stamp, n, sig] = part
  // Exactly four parts: the whole text is what gets written down as used.
  if (part.length !== 4 || sig !== await sign(key, `ticket ${fan} ${stamp} ${n}`)) return null
  const age = now - parseInt(stamp, 36)
  return age >= 0 && age < TICKET ? { fan } : null
}
