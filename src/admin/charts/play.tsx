// The second that grabs them, heard and seen: one player for the big screen, the question page and the boards.
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Market, Outcome } from '../../../shared/game.ts'
import { FILMS, SONGS } from '../../../shared/material.ts'
import { useI18n } from '../../i18n.ts'
import { beat } from '../../kit.tsx'
import { Piece } from '../../parts.tsx'
import { playPart, wake, warm, type Part } from '../../player.tsx'
import { ring } from '../../sky.tsx'
import { tube, tubes, type Tube } from '../../tube.ts'
import '../../scenes.css'

/** What sounds right now. All times in ms of the piece. */
export interface Now extends Part { i: number; from: number; to: number; dur: number }
/** show: the option whose video stands in YouTube's player, also once its part is over. label: what a button for this option says, null where nothing can be played. */
export interface Play {
  tube: boolean; now: Now | null; show: number | null; wait: boolean; fail: boolean; box: RefObject<HTMLSpanElement | null>
  play: (i: number, from?: number, to?: number) => void; stop: () => void; label: (i: number) => string | null
}
const onTube = (o?: Outcome) => o?.media?.src === 'yt'
/** What its button says. A poster and a line-up have no second, and a locked test comes without its piece. */
const verb = ({ media: x }: Outcome): 'w_hear' | 'w_see' | null => (!x?.id ? null : x.src === 'yt' ? 'w_see' : SONGS[x.id] || x.type?.startsWith('audio') ? 'w_hear' : FILMS[x.id] || x.type?.startsWith('video') ? 'w_see' : null)

/**
 * Plays one option at a time: without times the moment that grabs them, with a little before and after it. The same press again stops it. It ends with the question, the view and the tab.
 * A section of a video on YouTube plays in YouTube's own player, which stands in <Screen>. Nothing may ever lie over that player, and it may not play unseen: whatever covers it ends it. After its part it stays there with YouTube's red button.
 * view: null while nothing on screen can play, so nothing is made ready either.
 */
export function usePlay(m: Market, room: string, view: string | null = ''): Play {
  const { t, num2 } = useI18n(), box = useRef<HTMLSpanElement>(null), yt = useRef<Tube | null>(null), tv = m.outcomes.some(onTube)
  const [show, set] = useState<{ now: Now; run: 'wait' | 'play' | 'rest' | 'fail' } | null>(null), now = show?.run === 'play' ? show.now : null
  const end = () => { yt.current?.end(); yt.current = null; set(null) }
  useEffect(() => {
    if (!now) return
    const video = onTube(m.outcomes[now.i]), peak = (m.pulse?.peak[now.i] ?? 0) * 1000
    let rung = !video
    // A click into the player takes the keys away from the page.
    if (video && document.activeElement instanceof HTMLIFrameElement) document.activeElement.blur()
    const hide = () => { if (document.hidden) end() }, off = beat(video ? 15 : 30, () => {
      const at = now.at()
      if (!video) { if (at >= now.to) end(); return }
      if (!box.current) return      // the page around it has just gone
      const r = box.current.getBoundingClientRect()
      if (!box.current.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) || at > now.to + 1000) return end()
      if (rung || at < peak) return
      rung = true
      const here = document.querySelector('.is-on .s-heat .on, .px-heat.is-on .is-hot')?.getBoundingClientRect()
      if (here) ring(m.outcomes[now.i].letter, here.x, here.y)
    })
    document.addEventListener('visibilitychange', hide)
    return () => { off(); document.removeEventListener('visibilitychange', hide); if (!video) now.stop() }
  }, [now])   // eslint-disable-line
  useEffect(() => {
    // Made ready once the page stands still, so the first press sounds at once. Opening the loudspeaker is silent, but it stops the page for a tenth of a second.
    const early = view === null || !m.outcomes.some(verb) ? undefined : setTimeout(() => { if (tv) void tubes().catch(() => {}); else { wake(); void warm(m).catch(() => {}) } }, 600)
    return () => { clearTimeout(early); end() }
  }, [m.id, view])   // eslint-disable-line
  const play = (i: number, a?: number, b?: number) => {
    if (now?.i === i && (a === undefined || a === now.from)) return end()
    const media = m.outcomes[i].media!, video = onTube(m.outcomes[i]), peak = m.pulse?.peak[i] == null ? null : m.pulse.peak[i]! * 1000
    const from = Math.max(0, a ?? (peak === null ? 0 : peak - (video ? 2000 : 1000))), to = Math.min(media.dur, b ?? (peak === null ? 8000 : peak + (video ? 3000 : 2000)))
    if (!video) { yt.current?.end(); yt.current = null; return set({ now: { ...playPart(media, room, from, to), i, from, to, dur: media.dur }, run: 'play' }) }
    const start = media.from ?? 0, it = yt.current ??= tube(box.current!, s => {
      if (s === 'fail') { yt.current?.end(); yt.current = null }
      set(x => x && { ...x, run: s === 'play' || s === 'fail' ? s : 'rest' })      // ask, late: YouTube's own button stands there, or an advertisement
    })
    set({ run: 'wait', now: { i, from, to, dur: media.dur, at: () => Math.max(from, it.at() - start), loud: () => 0.5, stop: end } })
    it.play(media.id, start + from, start + to)
    box.current!.scrollIntoView({ block: 'nearest' })
  }
  return {
    tube: tv, now, show: show ? show.now.i : null, wait: show?.run === 'wait', fail: show?.run === 'fail', box, play, stop: end,
    label: i => { const k = i < 0 ? null : verb(m.outcomes[i]), p = m.pulse?.peak[i]; return k && p != null ? t(k, { x: num2(p, 1) }) : null },
  }
}

/** The picture of a video in pixels, and YouTube's player over it while there is one: an upright video leaves the picture at its sides. Whose video it is stands below. One per page, and only where `play.tube`. */
export function Screen({ m, i, room, play, name }: { m: Market; i: number; room: string; play: Play; name?: string }) {
  const { t } = useI18n(), o = m.outcomes[i]
  return (
    <div className="s-tv">
      <div className={`s-live s-screen ${o.media?.tall ? 'is-tall' : ''}`} style={name ? { viewTransitionName: name } : undefined}><Piece m={m} o={o} room={room} /><span ref={play.box} className="s-tube" /></div>
      <p className="s-by" role={play.fail ? 'alert' : undefined}>{play.fail ? t('y_noTube') : o.media?.by && t('y_credit', { x: o.media.by })}</p>
    </div>
  )
}
