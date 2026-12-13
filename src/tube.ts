// YouTube's own player, for material that lives on the owner's channel. Nothing of it is copied, cut or covered: we tell
// it which section to play and ask where it is. One player serves a whole visit to a question, because an iPhone lets a
// player make sound only after a finger has touched that very player once.
// Contact with Google begins when somebody opens such a question, and the player uses its cookie-free address.

interface Part { videoId: string; startSeconds: number; endSeconds: number }
interface YT { loadVideoById(v: Part): void; cueVideoById(v: Part): void; playVideo(): void; pauseVideo(): void; getCurrentTime(): number; getDuration(): number; getOption(module: 'captions', option: 'track'): { kind?: string } | undefined; setOption(module: 'captions', option: 'track', to: object): void; destroy(): void }
type Ready = new (box: HTMLElement, o: object) => YT
declare global { interface Window { YT?: { Player: Ready }; onYouTubeIframeAPIReady?: () => void } }

const PATIENCE = 8000
let api: Promise<Ready> | null = null
/** Loads YouTube's script once. A failed try may be repeated. */
export function tubes(): Promise<Ready> {
  return (api ??= new Promise<Ready>((yes, no) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api', async: true }), late = setTimeout(() => s.onerror!(new Event('late')), PATIENCE)
    window.onYouTubeIframeAPIReady = () => { clearTimeout(late); yes(window.YT!.Player) }
    s.onerror = () => { clearTimeout(late); s.remove(); api = null; no(new Error('youtube')) }
    document.head.append(s)
  }))
}

/**
 * What the player says about itself, so it is also true if the finger was on YouTube's own button.
 * ask: the browser wants that finger first. late: somebody pressed and nothing has played for eight seconds; it may
 * still come, an advertisement runs this long too. fail: YouTube refuses, with its number, or without one its player never came.
 * On rest and on end YouTube puts the title, its own button and more videos into its player, and no setting takes them
 * away. Nothing may lie over the player, but it need not stay: hide its box then and show our own still in its place.
 * For play() the box has to be on the page again, more than half of it in view: YouTube's rule for a start by script.
 */
export type TubeState = 'play' | 'rest' | 'end' | 'ask' | 'late' | 'fail'
/** Times are milliseconds of the video. play goes on where it was if that is where it stands. cue: the clean picture with the red button, which then plays this section. at: what is on the screen now. long: how long the whole video is, 0 until it has played. */
export interface Tube { play: (id: string, from: number, to: number) => void; cue: (id: string, from: number, to: number) => void; pause: () => void; at: () => number; long: () => number; end: () => void }
/** Puts a player into a box. controls: with YouTube's own bar, for a host who looks for the place. */
export function tube(box: HTMLElement, said: (s: TubeState, error?: number) => void, controls = false): Tube {
  let yt: YT | null = null, over = false, want: Part | null = null, start = false, state = -1, touched = false, seen = 0, since = 0, cueing = false, ran = false, late: ReturnType<typeof setTimeout> | undefined, back: ReturnType<typeof setTimeout> | undefined
  const hole = box.appendChild(document.createElement('div'))
  const say = (s: TubeState, error?: number) => { if (!over) said(s, error) }
  const wait = () => { clearTimeout(late); late = setTimeout(() => say(yt ? 'late' : 'fail'), PATIENCE) }
  const hold = () => { clearTimeout(late); if (start) late = setTimeout(() => say(state === 5 ? 'ask' : 'late'), PATIENCE) }      // 5: its picture with the red button is there. Before that it loads, or an advertisement does; a browser that holds it back says so itself
  // A finger inside YouTube's frame is nothing the page hears of, only that the focus has gone there.
  const press = () => setTimeout(() => { if (yt && state !== 1 && box.contains(document.activeElement)) { touched = true; wait() } })
  addEventListener('blur', press)
  const send = () => { clearTimeout(back); ran = false; if (yt && want) { if (start) yt.loadVideoById(want); else { cueing = true; yt.cueVideoById(want) } } }
  wait()
  tubes().then(Player => {
    if (over) return
    const p: YT = new Player(hole, {
      width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 0, controls: +controls, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady: () => { if (over) return p.destroy(); yt = p; box.dataset.ready = ''; hold(); send() },      // data-ready: until then our own picture can stand there
        onStateChange: ({ data }: { data: number }) => {
          if (over || ((data === 0 || data === 2) && !ran)) return      // this is still said of the video before
          state = data; since = performance.now(); seen = yt?.getCurrentTime() ?? 0
          if (data === 1) touched = ran = true
          if (data === 3 || (data < 0 && touched && start)) wait(); else if (data < 0 || data === 5) hold(); else clearTimeout(late)
          // A video asked for while the one before was still being cued is lost: YouTube never loads it.
          if (data === 5 && cueing) { cueing = false; if (start) send() }
          // Left alone, it would now show an arrow that starts the whole video, and other people's videos. Unless the next one follows at once.
          if (data === 0 && want) { start = false; clearTimeout(back); back = setTimeout(send, 500) }
          if (data >= 0 && data < 3) say(data === 1 ? 'play' : data === 2 ? 'rest' : 'end')
        },
        // Without being asked, YouTube writes what a machine has heard over the picture ("[sings]"). That goes. Captions somebody has written stay, for those who need them.
        onApiChange: () => { if (!controls && yt?.getOption('captions', 'track')?.kind === 'asr') yt.setOption('captions', 'track', {}) },
        onAutoplayBlocked: () => { clearTimeout(late); say('ask') },
        onError: ({ data }: { data: number }) => { clearTimeout(late); say('fail', data) },
      },
    })
  }).catch(() => { clearTimeout(late); say('fail') })
  return {
    play(id, from, to) {
      const here = state === 2 && want?.videoId === id && Math.abs(yt!.getCurrentTime() * 1000 - from) < 1000
      want = { videoId: id, startSeconds: from / 1000, endSeconds: to / 1000 }; start = true
      if (here) yt!.playVideo(); else { state = -1; send() }
      if (touched) wait(); else if (yt) hold()
    },
    cue(id, from, to) { want = { videoId: id, startSeconds: from / 1000, endSeconds: to / 1000 }; start = false; state = -1; clearTimeout(late); send() },
    pause() { if (yt) { clearTimeout(late); yt.pauseVideo() } else want = null },
    // YouTube says where it is about four times a second. Between two of its answers our own clock goes on.
    at() { const now = yt?.getCurrentTime() ?? 0; if (now !== seen) { seen = now; since = performance.now() } return 1000 * seen + (state === 1 ? Math.min(400, performance.now() - since) : 0) },
    long: () => 1000 * (yt?.getDuration() ?? 0),
    end() { over = true; clearTimeout(late); clearTimeout(back); removeEventListener('blur', press); delete box.dataset.ready; try { yt?.destroy() } catch { /* it is gone already */ } box.replaceChildren() },
  }
}
