import { useEffect, useState } from 'react'
import selly from './selly.png'
import './egg.css'

/**
 * The person at a company's sign-in: a real photo, cut out and reduced to 46 x 46 cells by code. No AI redrew a face.
 * Frames: rest, talk, blink. Set this to false to take the people out of the app.
 */
const SHOWN = true

/** Beach, Please! has had its head from the start, the others lie in public/owners with their credits. */
const HEADS: Record<string, string> = { beachplease: selly, global: '/owners/global.png', nibiru: '/owners/nibiru.png', vidra: '/owners/vidra.png', wbt: '/owners/wbt.png' }
export const hasHead = (slug: string) => SHOWN && Object.hasOwn(HEADS, slug)

/** Peeks over the PIN window and talks letter by letter, like a 2D game. `line` starts a new sentence. out: the PIN was right, the head goes down. n counts the wrong ones: it ducks. */
export function Kid({ slug, line, out, n: wrong = 0 }: { slug: string; line: string; out?: boolean; n?: number }) {
  const [n, setN] = useState(0)
  const [blink, setBlink] = useState(false)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(line.length); return }
    setN(0)
    let i = 0, beat: ReturnType<typeof setInterval>
    // The first line waits until the head is up.
    const go = setTimeout(() => { beat = setInterval(() => { setN(++i); if (i >= line.length) clearInterval(beat) }, 45) }, wrong ? 200 : 900)
    return () => { clearTimeout(go); clearInterval(beat) }
  }, [line])
  useEffect(() => {
    const t = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 130) }, 2600)
    return () => clearInterval(t)
  }, [])
  if (!hasHead(slug)) return null
  const talking = n > 0 && n < line.length
  return (
    <div className={`egg ${out ? 'is-out' : ''}`}>
      <i key={wrong} style={{ backgroundImage: `url(${HEADS[slug]})` }} className={`egg-kid ${wrong ? 'duck' : ''} ${talking && n % 4 < 2 ? 'talk' : blink ? 'blink' : ''} ${talking ? 'bob' : ''}`} aria-hidden="true" />
      <p className="egg-say" aria-label={line}><span aria-hidden="true">{line.slice(0, n)}<i /><span className="egg-rest">{line.slice(n)}</span></span></p>
    </div>
  )
}
