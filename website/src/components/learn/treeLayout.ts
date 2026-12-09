import type { Node } from './toy'

export type Placed = { node: Node; x: number; y: number; z: number; leaf: boolean; parent?: Placed }

/* Leaves are spaced evenly left to right; a parent sits above the middle of its children.
   z fans left and right children apart so the tree has depth when you turn it. */
export function layout(root: Node): { nodes: Placed[]; width: number; depth: number } {
  const nodes: Placed[] = []
  let leafIndex = 0, maxDepth = 0
  const place = (n: Node, parent: Placed | undefined, z: number): Placed => {
    const p: Placed = { node: n, x: 0, y: -n.depth * 1.25, z, leaf: !n.left, parent }
    nodes.push(p)
    maxDepth = Math.max(maxDepth, n.depth)
    if (n.left && n.right) {
      const spread = 1.5 / (n.depth + 1.4)
      const a = place(n.left, p, z - spread), b = place(n.right, p, z + spread)
      p.x = (a.x + b.x) / 2
    } else p.x = leafIndex++
    return p
  }
  place(root, undefined, 0)
  const span = Math.max(1, leafIndex - 1)
  const width = Math.min(14, 2.2 + span * 0.42)
  for (const p of nodes) p.x = (p.x / span - 0.5) * width
  return { nodes, width, depth: maxDepth }
}
