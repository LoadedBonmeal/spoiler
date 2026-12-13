// The sums under the charts.
import type { Market } from '../../../shared/game.ts'

export const best = (h: number[]) => h.indexOf(Math.max(...h))
/** The whole cells each share gets, so that together they are always `of`. Without any votes nobody gets one. */
export function cut(p: number[], of: number): number[] {
  const sum = p.reduce((a, x) => a + x, 0)
  if (!sum) return p.map(() => 0)
  const raw = p.map(x => (x / sum) * of), out = raw.map(Math.floor)
  const next = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0])
  for (let k = 0, left = of - out.reduce((a, x) => a + x, 0); k < left; k++) out[next[k][1]]++
  return out
}
/** After how many answers the one in front took the lead for good. 0: from the first on. */
export function turn(h: Market['history']): number {
  const lead = h.map(([, ...p]) => best(p)), last = lead.at(-1)
  return lead.findLastIndex(x => x !== last) + 1
}
/** Romanian puts "de" between a number and what it counts from 20 on, by its last two digits: 101 fani, 120 de fani. For a text with {n} {de}fani in it. */
export const de = (n: number) => (n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : '')
