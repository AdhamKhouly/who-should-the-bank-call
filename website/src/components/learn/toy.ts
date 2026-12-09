/* Teaching toys only. Every point here is invented with a seeded generator; none of it is project data.
   A small CART (gini) so the tree and forest stations show real behaviour of the method on toy points. */
import { rng } from './util'

export type Pt = { x: [number, number]; c: 0 | 1 }
export type Node = { id: number; depth: number; n: number; yes: number; f?: 0 | 1; thr?: number; left?: Node; right?: Node }

const gini = (yes: number, n: number) => { if (!n) return 0; const p = yes / n; return 2 * p * (1 - p) }

export function grow(data: Pt[], maxDepth: number, opts: { minLeaf?: number; pickFeature?: () => 0 | 1 } = {}): Node {
  let id = 0
  const minLeaf = opts.minLeaf ?? 1
  const build = (pts: Pt[], depth: number): Node => {
    const yes = pts.reduce((s, p) => s + p.c, 0)
    const node: Node = { id: id++, depth, n: pts.length, yes }
    if (depth >= maxDepth || yes === 0 || yes === pts.length || pts.length < 2 * minLeaf) return node
    let best: { f: 0 | 1; thr: number; score: number } | null = null
    const feats: (0 | 1)[] = opts.pickFeature ? [opts.pickFeature()] : [0, 1]
    for (const f of feats) {
      const sorted = [...pts].sort((a, b) => a.x[f] - b.x[f])
      let ly = 0
      for (let i = 1; i < sorted.length; i++) {
        ly += sorted[i - 1].c
        if (sorted[i].x[f] === sorted[i - 1].x[f] || i < minLeaf || sorted.length - i < minLeaf) continue
        const score = (i * gini(ly, i) + (sorted.length - i) * gini(yes - ly, sorted.length - i)) / sorted.length
        if (!best || score < best.score - 1e-12) best = { f, thr: (sorted[i].x[f] + sorted[i - 1].x[f]) / 2, score }
      }
    }
    if (!best || best.score >= gini(yes, pts.length) - 1e-9) return node
    node.f = best.f; node.thr = best.thr
    node.left = build(pts.filter((p) => p.x[best!.f] <= best!.thr), depth + 1)
    node.right = build(pts.filter((p) => p.x[best!.f] > best!.thr), depth + 1)
    return node
  }
  return build(data, 0)
}
export function pathOf(root: Node, x: [number, number]) {
  const path = [root]
  let n = root
  while (n.left && n.right && n.f != null) { n = x[n.f] <= n.thr! ? n.left : n.right; path.push(n) }
  return path
}
export const probOf = (root: Node, x: [number, number]) => { const p = pathOf(root, x), leaf = p[p.length - 1]; return leaf.yes / leaf.n }
export const accuracy = (pred: (x: [number, number]) => number, pts: Pt[]) => pts.reduce((s, p) => s + ((pred(p.x) > 0.5 ? 1 : 0) === p.c ? 1 : 0), 0) / pts.length
export function flatten(root: Node) { const out: Node[] = []; const walk = (n: Node) => { out.push(n); if (n.left) walk(n.left); if (n.right) walk(n.right) }; walk(root); return out }

/* ---- Tree station toy: invented "clients" with two inputs that borrow project column names ---- */
export const TREE_FEATURES = [
  { name: 'Euribor', unit: '%', min: 0.6, max: 5, digits: 1 },
  { name: 'Calls so far', unit: '', min: 1, max: 12, digits: 0 },
] as const
function makeClients(n: number, seed: number): Pt[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    const e = 0.6 + r() * 4.4, k = 1 + r() * 11
    const u = (e - 0.6) / 4.4, v = (k - 1) / 11
    const p = u < 0.3 ? (v < 0.5 ? 0.9 : 0.3) : u < 0.62 ? (v < 0.25 ? 0.75 : 0.12) : 0.06
    return { x: [e, k] as [number, number], c: (r() < p ? 1 : 0) as 0 | 1 }
  })
}
export const CLIENTS_TRAIN = makeClients(260, 41), CLIENTS_HELD = makeClients(400, 77)
export const MAX_DEPTH = 12
export const TREES = Array.from({ length: MAX_DEPTH }, (_, i) => grow(CLIENTS_TRAIN, i + 1))
export const TREE_CURVE = TREES.map((t, i) => ({ depth: i + 1, train: accuracy((x) => probOf(t, x), CLIENTS_TRAIN), held: accuracy((x) => probOf(t, x), CLIENTS_HELD), leaves: flatten(t).filter((n) => !n.left).length }))

/* ---- Forest station toy: two blobs split by a wavy line, one point in five mislabelled ---- */
function makeWavy(n: number, seed: number): Pt[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    const x = r(), y = r()
    const truth = y > 0.5 + 0.22 * Math.sin(x * 6.2) ? 1 : 0
    return { x: [x, y] as [number, number], c: (r() < 0.2 ? 1 - truth : truth) as 0 | 1 }
  })
}
export const WAVY_TRAIN = makeWavy(200, 5), WAVY_HELD = makeWavy(300, 9)
export const FOREST_SIZE = 25
export const FOREST = (() => {
  const r = rng(2026)
  return Array.from({ length: FOREST_SIZE }, () => {
    const boot = Array.from({ length: WAVY_TRAIN.length }, () => WAVY_TRAIN[Math.floor(r() * WAVY_TRAIN.length)])   // bootstrap sample
    return grow(boot, 7, { pickFeature: () => (r() < 0.5 ? 0 : 1) })   // one random input considered per split
  })
})()
export const forestProb = (n: number, x: [number, number]) => { let s = 0; for (let i = 0; i < n; i++) s += probOf(FOREST[i], x) > 0.5 ? 1 : 0; return s / n }
export const FOREST_CURVE = Array.from({ length: FOREST_SIZE }, (_, i) => accuracy((x) => forestProb(i + 1, x), WAVY_HELD))
export const SINGLE_TREE_ACC = FOREST.map((t) => accuracy((x) => probOf(t, x), WAVY_HELD))
