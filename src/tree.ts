import type { TreeFan } from '../shared/game.ts'

export interface Node { fan: TreeFan; depth: number; y: number; parent: Node | null; folded: number }

/** Who brought whom. chains: everybody who came alone and brought somebody, the largest chain first. */
function family(fans: TreeFan[]) {
  const known = new Set(fans.map(f => f.c))
  const kids = new Map<string, TreeFan[]>()
  const roots: TreeFan[] = []
  for (const f of fans) {
    if (f.p && known.has(f.p)) kids.set(f.p, [...(kids.get(f.p) ?? []), f])
    else roots.push(f)
  }
  const size = (f: TreeFan): number => 1 + (kids.get(f.c) ?? []).reduce((a, k) => a + size(k), 0)
  return { kids, roots, size, chains: roots.filter(f => kids.has(f.c)).map(f => ({ f, n: size(f) })).sort((a, b) => b.n - a.n) }
}

export interface Twig { fan: TreeFan; y: number; run: TreeFan[] }
/**
 * The chains for a whole screen, so that every fan is large enough to see. Each friend of a first fan gets a row, and
 * everybody they brought, however far down, stands in it behind them: `per` to a line, 48 of them at most.
 * hidden: who did not fit into `room` rows.
 */
export function rowsOf(fans: TreeFan[], per: number, room = 20) {
  const { kids, chains } = family(fans), under = (f: TreeFan): TreeFan[] => (kids.get(f.c) ?? []).flatMap(k => [k, ...under(k)])
  let rows = 0, hidden = 0
  const out = chains.flatMap(({ f, n }) => {
    if (rows >= room) { hidden += n; return [] }
    const twigs = kids.get(f.c)!.flatMap((k): Twig[] => {
      const all = under(k), run = all.slice(0, 48), y = rows
      if (y >= room) { hidden += all.length + 1; return [] }
      rows += Math.max(1, Math.ceil(run.length / per)); hidden += all.length - run.length
      return [{ fan: k, y, run }]
    })
    return [{ fan: f, y: (twigs[0].y + twigs.at(-1)!.y) / 2, twigs }]
  })
  return { chains: out, rows, hidden }
}

/**
 * Tidy left-to-right tree: leaves take one row each, parents sit midway between
 * their first and last child. Same input, same picture, so nothing jitters.
 * Fans below column 3 fold into a count on their ancestor.
 */
export function layout(fans: TreeFan[], maxLeaves = 40) {
  const { kids, roots, size, chains } = family(fans)
  const solos = roots.filter(f => !kids.has(f.c))

  const nodes: Node[] = []
  let leaves = 0, hidden = 0
  const place = (fan: TreeFan, depth: number, parent: Node | null): Node => {
    const node: Node = { fan, depth, y: 0, parent, folded: 0 }
    nodes.push(node)
    const ks = kids.get(fan.c) ?? []
    if (!ks.length || depth === 2) {
      node.folded = size(fan) - 1
      node.y = leaves++
    } else {
      const placed = ks.map(k => place(k, depth + 1, node))
      node.y = (placed[0].y + placed[placed.length - 1].y) / 2
    }
    return node
  }
  for (const { f, n } of chains) {
    if (leaves >= maxLeaves) hidden += n
    else place(f, 0, null)
  }
  return { nodes, leaves, solos, hidden }
}
