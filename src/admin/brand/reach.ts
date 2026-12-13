import type { Reach } from '../../../shared/pulse.ts'

/**
 * How many fans find somebody they want on a bill of up to three names, from what the room has counted: every name alone,
 * the planned nights and the best three with its steps. Those bills are exact. For any other one the same counts leave
 * only a span, because the panel has no single votes: [least, most]. Nothing in between is guessed.
 */
export function spanOf(r: Reach, sets: number[][], bill: number[]): [least: number, most: number] {
  if (!bill.length) return [0, 0]
  const add = (a: number[]) => a.reduce((x, i) => x + r.acts[i], 0), not = (a: number[], b: number[]) => a.filter(x => !b.includes(x))
  const known: [number[], number][] = [...r.acts.map((x, i): [number[], number] => [[i], x]), ...sets.map((s, i): [number[], number] => [s, r.sets[i].reach]), ...r.best.steps.map((x, i): [number[], number] => [r.best.acts.slice(0, i + 1), x])]
  const same = known.find(([k]) => k.length === bill.length && !not(k, bill).length)
  if (same) return [same[1], same[1]]
  const least = Math.max(
    ...known.map(([k, x]) => x - add(not(k, bill))),        // who wants a known bill, less those who may want only the names missing here
    add(bill) / bill.length,                                // nobody is counted more than once for each name
    1 - add(r.acts.map((_, i) => i).filter(i => !bill.includes(i))))      // everybody wants at least one name of all
  const most = Math.min(r.best.reach, ...known.map(([k, x]) => x + add(not(bill, k))))      // no three reach more than the best three
  return [Math.min(least, most), most]
}
