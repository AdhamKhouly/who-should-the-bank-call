/* Illustration only: invented clients, not project data. */
import { Component, lazy, type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { C, Legend, LineChart } from '../charts'
import { models } from '../../data/project'
import { hasWebGL, usePrefersReducedMotion } from '../../lib/hooks'
import { MAX_DEPTH, TREES, TREE_CURVE, TREE_FEATURES, pathOf } from './toy'
import { layout, type Placed } from './treeLayout'
import { Station, useNear } from './util'

const Tree3D = lazy(() => import('./Tree3D'))
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

const CLIENTS: { name: string; x: [number, number] }[] = [
  { name: 'Client A', x: [0.9, 2] },
  { name: 'Client B', x: [4.6, 1] },
  { name: 'Client C', x: [1.2, 9] },
]
const fmtThr = (f: 0 | 1, v: number) => `${v.toFixed(TREE_FEATURES[f].digits === 0 ? 1 : 2)}${TREE_FEATURES[f].unit}`
const question = (p: Placed) => `${TREE_FEATURES[p.node.f!].name} ≤ ${fmtThr(p.node.f!, p.node.thr!)}?`

/* Flat drawing of the same tree: the fallback without WebGL, on small screens and with reduced motion. */
function Tree2D({ nodes, width, depth, pathIds, marker }: { nodes: Placed[]; width: number; depth: number; pathIds: Set<number>; marker: [number, number, number] | null }) {
  const W = 760, H = 460, mx = 40, my = 74
  const sx = (x: number) => mx + ((x + width / 2) / width) * (W - 2 * mx), sy = (y: number) => my + (-y / Math.max(1.25, depth * 1.25)) * (H - my - 30)
  return (
    <svg className="chart st-tree-2d" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The toy decision tree drawn flat: questions at the top, answers in the leaves at the bottom.">
      {nodes.map((p) => p.parent && <line key={`e${p.node.id}`} x1={sx(p.parent.x)} y1={sy(p.parent.y)} x2={sx(p.x)} y2={sy(p.y)} stroke={pathIds.has(p.node.id) ? C.yes : 'var(--ink-3)'} strokeWidth={pathIds.has(p.node.id) ? 3 : 1.5} />)}
      {nodes.map((p) => p.leaf
        ? <rect key={p.node.id} x={sx(p.x) - 5} y={sy(p.y) - 5} width={10} height={10} fill={p.node.yes / p.node.n > 0.5 ? C.yes : C.no} opacity={pathIds.size && !pathIds.has(p.node.id) ? 0.5 : 1} />
        : <circle key={p.node.id} cx={sx(p.x)} cy={sy(p.y)} r={pathIds.has(p.node.id) ? 7 : 5} fill="var(--on-ink)" opacity={pathIds.size && !pathIds.has(p.node.id) ? 0.5 : 1} />)}
      {marker && <circle cx={sx(marker[0])} cy={sy(marker[1])} r={9} fill="none" stroke="var(--on-ink)" strokeWidth={3} />}
    </svg>
  )
}

export function TreeStation() {
  const reduced = usePrefersReducedMotion()
  const [depth, setDepth] = useState(3)
  const [client, setClient] = useState<number | null>(null)
  const [t, setT] = useState(0)                 // position of the dropping client along its path
  const [use3d, setUse3d] = useState(false)
  const [ref, near] = useNear<HTMLDivElement>('300px')
  useEffect(() => { setUse3d(!reduced && hasWebGL() && window.innerWidth >= 760) }, [reduced])
  // Scrolling away unmounts the canvas and releases its context on purpose; that is not a failure.
  const nearRef = useRef(near); nearRef.current = near
  const fail = () => { if (nearRef.current) setUse3d(false) }

  const tree = TREES[depth - 1]
  const lay = useMemo(() => layout(tree), [tree])
  const byId = useMemo(() => new Map(lay.nodes.map((p) => [p.node.id, p])), [lay])
  const path = useMemo(() => (client == null ? [] : pathOf(tree, CLIENTS[client].x).map((n) => byId.get(n.id)!)), [client, tree, byId])
  const pathIds = useMemo(() => new Set(path.slice(0, Math.floor(t) + 1).map((p) => p.node.id)), [path, t])

  const raf = useRef(0)
  useEffect(() => {
    cancelAnimationFrame(raf.current)
    if (!path.length) { setT(0); return }
    const end = path.length - 1
    if (reduced || end === 0) { setT(end); return }
    const t0 = performance.now(), per = 620
    const tick = (now: number) => { const v = Math.max(0, Math.min(end, (now - t0) / per)); setT(v); if (v < end) raf.current = requestAnimationFrame(tick) }
    setT(0); raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [path, reduced])

  const marker = useMemo<[number, number, number] | null>(() => {
    if (!path.length) return null
    const i = Math.max(0, Math.min(path.length - 1, Math.floor(t))), j = Math.min(path.length - 1, i + 1), k = t - i
    const e = k * k * (3 - 2 * k), a = path[i], b = path[j]
    return [a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e + 0.25, a.z + (b.z - a.z) * e]
  }, [path, t])
  const rootQ = lay.nodes[0].leaf ? null : question(lay.nodes[0])

  const cur = TREE_CURVE[depth - 1]
  const best = TREE_CURVE.reduce((a, b) => (b.held > a.held ? b : a))
  const leaf = path.length ? path[path.length - 1].node : null
  const arrived = path.length > 0 && t >= path.length - 1
  const tr = models.find((m) => m.name === 'Decision Tree')!
  const view = { nodes: lay.nodes, width: lay.width, depth: lay.depth, pathIds, marker }

  return (
    <Station id="st-tree" n={5} kind="illustration" title="How a decision tree decides"
      lead="A tree asks one yes-or-no question at a time and sends each client left or right. The answer is whatever most training clients in the final leaf did. Let it grow without limit and it keeps asking questions until it has memorised every client."
      project={<>With no depth limit our decision tree scored {tr.def.toFixed(3)} in cross-validation, close to a coin flip. Limited to depth 8 with at least 20 clients per leaf it scored {tr.tuned.toFixed(3)}. Same data, same method: the only change was stopping it from memorising.</>}
      note="The clients, the questions and every cut-off here are invented for teaching. The two inputs borrow project column names so the questions read naturally. The tree is grown in your browser on 260 made-up training clients and checked on 400 made-up clients it never saw. Accuracy is used only because this toy is simpler than our ranking problem.">
      <div className="st-tree">
        <div className="st-tree-view" ref={ref}>
          {use3d && near ? (
            <Guard onFail={fail}>
              <Suspense fallback={<div className="st-loading" role="status">Growing the tree…</div>}>
                <Tree3D {...view} onFail={fail} />
              </Suspense>
            </Guard>
          ) : use3d ? <div className="st-loading" role="status">Growing the tree…</div> : <Tree2D {...view} />}
          {rootQ && <p className="st-tree-root"><span>yes, go left</span><strong>First question: {rootQ}</strong><span>no, go right</span></p>}
          <p className="st-tree-key"><span><i className="sw" style={{ background: 'var(--on-ink)' }} />question</span><span><i className="sw" style={{ background: C.yes }} />leaf says yes</span><span><i className="sw" style={{ background: C.no }} />leaf says no</span>{use3d && <span className="st-tree-hint">Drag to turn the tree</span>}</p>
        </div>
        <div className="st-tree-side">
          <div className="ln-ctrl">
            <label htmlFor="tree-depth">Questions allowed in a row: <strong className="yes">{depth === MAX_DEPTH ? 'no limit' : depth}</strong></label>
            <input id="tree-depth" type="range" min={1} max={MAX_DEPTH} value={depth} onChange={(e) => setDepth(+e.target.value)} aria-valuetext={depth === MAX_DEPTH ? 'no limit' : `depth ${depth}`} />
            <div className="ln-presets">
              <button className="btn btn-ghost btn-small" aria-pressed={depth === 1} onClick={() => setDepth(1)}>1</button>
              <button className="btn btn-ghost btn-small" aria-pressed={depth === best.depth} onClick={() => setDepth(best.depth)}>{best.depth}, best on unseen</button>
              <button className="btn btn-ghost btn-small" aria-pressed={depth === MAX_DEPTH} onClick={() => setDepth(MAX_DEPTH)}>No limit</button>
            </div>
          </div>
          <dl className="ln-stats" aria-live="polite">
            <div><dt>Right on training clients</dt><dd>{(cur.train * 100).toFixed(0)}%</dd></div>
            <div><dt>Right on unseen clients</dt><dd className="yes">{(cur.held * 100).toFixed(0)}%</dd></div>
          </dl>
          <div className="st-tree-curve">
            <Legend items={[{ label: 'Training clients', color: C.no }, { label: 'Unseen clients', color: C.yes }]} />
            <LineChart ariaLabel={`Accuracy of the toy tree by depth. Training accuracy climbs to 100 percent; accuracy on unseen clients peaks at depth ${best.depth} and then falls.`} width={460} height={250}
              x={{ domain: [1, MAX_DEPTH], ticks: [1, 4, 8, 12], label: 'Depth' }} y={{ domain: [0.7, 1], ticks: [0.7, 0.8, 0.9, 1], format: (v) => `${Math.round(v * 100)}%` }}
              series={[{ id: 'tr', points: TREE_CURVE.map((c) => [c.depth, c.train] as [number, number]), color: C.no, width: 3 }, { id: 'he', points: TREE_CURVE.map((c) => [c.depth, c.held] as [number, number]), color: C.yes, width: 3.5 }]}
              dots={[{ x: depth, y: cur.train, color: C.no, label: '' }, { x: depth, y: cur.held, label: '' }]} />
          </div>
          <div className="ln-ctrl">
            <span id="drop-label">Drop a client through the tree</span>
            <div className="ln-presets" role="group" aria-labelledby="drop-label">
              {CLIENTS.map((c, i) => <button key={c.name} className="btn btn-ghost btn-small" aria-pressed={client === i} onClick={() => setClient(i)}>{c.name}</button>)}
            </div>
          </div>
          <ol className="st-tree-path" aria-live="polite">
            {client == null && <li className="soft">Pick a client. Each one is invented: an Euribor level and a number of calls so far.</li>}
            {client != null && <li><strong>{CLIENTS[client].name}</strong>: Euribor {CLIENTS[client].x[0].toFixed(1)}%, {CLIENTS[client].x[1]} calls so far.</li>}
            {path.slice(0, -1).map((p, i) => i <= Math.floor(t) && (
              <li key={p.node.id}>{question(p)} <strong>{CLIENTS[client!].x[p.node.f!] <= p.node.thr! ? 'Yes, go left.' : 'No, go right.'}</strong></li>
            ))}
            {arrived && leaf && <li className="st-tree-verdict">Leaf reached: {leaf.yes} of {leaf.n} training clients here said yes, so the tree answers <strong className={leaf.yes / leaf.n > 0.5 ? 'yes' : ''}>{leaf.yes / leaf.n > 0.5 ? 'yes' : 'no'}</strong>{leaf.n <= 3 ? '. A leaf this small is a guess from almost no evidence.' : '.'}</li>}
          </ol>
        </div>
      </div>
    </Station>
  )
}
