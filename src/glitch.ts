import { flushSync } from 'react-dom'

/** The page tears into bands that jump aside and settle one by one in their new form: the language switch.
 *  The old and the new picture of the page are the browser's own (View Transitions); without them, or with reduced motion, the change is plain. */
const TIME = 460, FRAMES = 10, CELL = 8

export function glitch(change: () => void): void {
  const root = document.documentElement
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return }
  root.dataset.glitch = ''
  const move = document.startViewTransition(() => flushSync(change))
  move.ready.then(() => {
    const h = innerHeight, bands: [number, number, number][] = []      // top, bottom, the frame on which it changes over
    for (let y = 0; y < h;) { const to = Math.min(h, y + CELL * (2 + Math.floor(Math.random() * 10))); bands.push([y, to, 1 + Math.floor(Math.random() * (FRAMES - 3))]); y = to }
    // One polygon for all bands that are on: it runs back along the left edge, so nothing shows between them.
    const clip = (on: (at: number) => boolean) => {
      const p = bands.filter(b => on(b[2])).map(([a, z]) => `0 ${a}px, 100% ${a}px, 100% ${z}px, 0 ${z}px, 0 ${a}px`)
      return p.length ? `polygon(0 0, ${p.join(', 0 0, ')}, 0 0)` : 'polygon(0 0, 0 0, 0 0)'
    }
    const jump = (far: number) => `translateX(${CELL * Math.round((Math.random() - 0.5) * 2 * far)}px)`
    const play = (layer: string, on: (frame: number) => (at: number) => boolean, still: number) =>
      root.animate(Array.from({ length: FRAMES }, (_, i) => ({ clipPath: i === still ? 'none' : clip(on(i)), transform: i === still ? 'none' : jump(i < 3 || i > FRAMES - 4 ? 2 : 6), easing: 'step-end' })),
        { duration: TIME, pseudoElement: `::view-transition-${layer}(root)`, fill: 'both' })
    play('old', i => at => at > i, 0)
    play('new', i => at => at <= i, FRAMES - 1)
  }).catch(() => {})
  void move.finished.catch(() => {}).then(() => { delete root.dataset.glitch })
}
