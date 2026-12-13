/**
 * Songs, teasers, posters and ads a host uploads. They live in the room's own database,
 * cut into parts, so there is no file storage to pay for. A reset of the room deletes them.
 *
 * ponytail: 60 MB per room and whole files in memory while saving. Object storage if hosts need more.
 */
const PART = 1_500_000, ROOM = 60_000_000
const MB = 1_000_000
const LIMIT = { audio: 6 * MB, image: 3 * MB, video: 15 * MB }
export const MAX_UPLOAD = LIMIT.video

const says = (b: Uint8Array, at: number, text: string) => [...text].every((c, i) => b[at + i] === c.charCodeAt(0))

/** What the bytes really are. The name and type a browser sends are not trusted. Only what every iPhone plays: no Ogg, no WebM. */
export function sniff(b: Uint8Array): string | null {
  if (says(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg'
  if (says(b, 0, 'RIFF')) return says(b, 8, 'WAVE') ? 'audio/wav' : says(b, 8, 'WEBP') ? 'image/webp' : null
  if (says(b, 4, 'ftyp')) return says(b, 8, 'M4A') ? 'audio/mp4' : ['avif', 'heic', 'mif1', 'qt  '].some(x => says(b, 8, x)) ? null : 'video/mp4'
  if (b[0] === 0x89 && says(b, 1, 'PNG')) return 'image/png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  return null
}

export function typeOf(storage: DurableObjectStorage, id: string): string | null {
  if (!storage.sql.exec("select 1 from sqlite_master where name = 'media'").toArray().length) return null
  return (storage.sql.exec('select type from media where id = ? and part = 0', id).toArray()[0]?.type as string) ?? null
}

export interface Slice { type: string; size: number; from: number; to: number; data: ArrayBuffer }

/** The id, or why it cannot be taken. */
export function save(storage: DurableObjectStorage, bytes: ArrayBuffer): { id: string; type: string } | 'BAD_FILE' | 'BIG_FILE' | 'NO_SPACE' {
  const type = sniff(new Uint8Array(bytes))
  if (!type) return 'BAD_FILE'
  if (bytes.byteLength > LIMIT[type.split('/')[0] as keyof typeof LIMIT]) return 'BIG_FILE'
  const sql = storage.sql, id = crypto.randomUUID()
  sql.exec('create table if not exists media (id text not null, part integer not null, type text not null, size integer not null, data blob not null, primary key (id, part))')
  const used = sql.exec('select coalesce(sum(size), 0) as n from media where part = 0').one().n as number
  if (used + bytes.byteLength > ROOM) return 'NO_SPACE'
  storage.transactionSync(() => {
    for (let i = 0; i * PART < bytes.byteLength; i++) sql.exec('insert into media values (?, ?, ?, ?, ?)', id, i, type, bytes.byteLength, bytes.slice(i * PART, (i + 1) * PART))
  })
  return { id, type }
}

/** Players ask for pieces ("bytes=0-"), and Safari plays nothing unless it gets exactly the piece it asked for. */
export function load(storage: DurableObjectStorage, id: string, range: string | null): Slice | 'RANGE' | null {
  const sql = storage.sql
  if (!sql.exec("select 1 from sqlite_master where name = 'media'").toArray().length) return null
  const head = sql.exec('select type, size from media where id = ? and part = 0', id).toArray()[0] as { type: string; size: number } | undefined
  if (!head) return null
  const { type, size } = head, ask = /^bytes=(\d*)-(\d*)$/.exec(range ?? '')
  let from = 0, to = size - 1
  if (ask && (ask[1] || ask[2])) {
    from = ask[1] ? +ask[1] : Math.max(0, size - +ask[2])
    if (ask[1] && ask[2]) to = Math.min(to, +ask[2])
    if (from > to) return 'RANGE'
  }
  const out = new Uint8Array(to - from + 1)
  for (const r of sql.exec('select part, data from media where id = ? and part between ? and ? order by part', id, Math.floor(from / PART), Math.floor(to / PART))) {
    const at = (r.part as number) * PART, data = new Uint8Array(r.data as ArrayBuffer)
    const piece = data.subarray(Math.max(0, from - at), to - at + 1)
    out.set(piece, Math.max(0, at - from))
  }
  return { type, size, from, to, data: out.buffer }
}
