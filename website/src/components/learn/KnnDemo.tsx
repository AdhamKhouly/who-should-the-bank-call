/* Illustration only: invented points, not project data. */
import { useMemo, useState } from 'react'
import { C } from '../charts'
import { Station } from './util'
import { models } from '../../data/project'

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
type P = { x: number; y: number; c: 0 | 1 }
function make(n: number, seed: number): P[] {
  const r = rng(seed)
  return Array.from({ length: n }, () => {
    const x = r(), y = r()
    const truth = y > 0.5 + 0.2 * Math.sin(x * 6.2) ? 1 : 0
    return { x, y, c: (r() < 0.2 ? 1 - truth : truth) as 0 | 1 }   // one point in five is noise
  })
}
const TRAIN = make(160, 11), HELD = make(160, 29)
const GX = 44, GY = 28, KMAX = 81

/* For a query point, prefix[k] = number of class-1 points among its k nearest training points. */
function prefix(x: number, y: number) {
  const order = TRAIN.map((p, i) => [(p.x - x) ** 2 + (p.y - y) ** 2, i] as [number, number]).sort((a, b) => a[0] - b[0])
  const out = new Uint8Array(KMAX + 1)
  for (let k = 1; k <= KMAX; k++) out[k] = out[k - 1] + TRAIN[order[k - 1][1]].c
  return out
}

export function KnnDemo() {
  const [k, setK] = useState(5)
  const pre = useMemo(() => ({
    grid: Array.from({ length: GX * GY }, (_, i) => prefix(((i % GX) + 0.5) / GX, (Math.floor(i / GX) + 0.5) / GY)),
    train: TRAIN.map((p) => prefix(p.x, p.y)),
    held: HELD.map((p) => prefix(p.x, p.y)),
  }), [])
  const vote = (pf: Uint8Array) => (pf[k] * 2 > k ? 1 : 0)
  const acc = (pts: P[], pfs: Uint8Array[]) => pts.reduce((s, p, i) => s + (vote(pfs[i]) === p.c ? 1 : 0), 0) / pts.length
  const aTrain = acc(TRAIN, pre.train), aHeld = acc(HELD, pre.held)
  const W = 660, H = 420
  const knn = models.find((m) => m.name === 'kNN')!
  return (
    <Station id="st-knn" n={7} kind="illustration" title="Why default kNN overfit"
      lead="Nearest neighbours answers by asking the k most similar training clients. Ask too few and the model repeats their noise; ask enough and the noise averages out."
      project={<>kNN scored {knn.def.toFixed(3)} at the default k = 5 and {knn.tuned.toFixed(3)} at k = 600, out of 32,940 training clients. Imputing "unknown" or skipping the scaler both made it worse (0.772 to 0.766).</>}
      note="These points are invented for teaching: two groups split by a wavy line, with one point in five deliberately mislabelled. Filled dots are training points, rings are held-out points the model never saw. Accuracy is used here only because the toy groups are balanced.">
      <div className="ln-knn">
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" style={{ width: '100%', height: 'auto' }}
          aria-label={`Decision regions of a ${k}-nearest-neighbour model on invented points. Training accuracy ${(aTrain * 100).toFixed(0)}%, held-out accuracy ${(aHeld * 100).toFixed(0)}%.`}>
          {pre.grid.map((pf, i) => <rect key={i} x={(i % GX) * (W / GX)} y={H - (Math.floor(i / GX) + 1) * (H / GY)} width={W / GX + 0.5} height={H / GY + 0.5} fill={vote(pf) ? C.yes : C.no} opacity={vote(pf) ? 0.3 : 0.1} />)}
          {HELD.map((p, i) => <circle key={`h${i}`} cx={p.x * W} cy={H - p.y * H} r={4.5} fill="none" stroke={p.c ? C.yes : C.no} strokeWidth={1.6} opacity={0.9} />)}
          {TRAIN.map((p, i) => <circle key={`t${i}`} cx={p.x * W} cy={H - p.y * H} r={4.2} fill={p.c ? C.yes : C.no} stroke="var(--ink)" strokeWidth={1} />)}
        </svg>
        <div className="ln-knn-side">
          <div className="ln-ctrl">
            <label htmlFor="k-slider">Neighbours that vote: <strong className="yes">k = {k}</strong></label>
            <input id="k-slider" type="range" min={1} max={KMAX} step={2} value={k} onChange={(e) => setK(+e.target.value)} aria-valuetext={`k equals ${k}`} />
            <div className="ln-presets">
              <button className="btn btn-ghost btn-small" aria-pressed={k === 1} onClick={() => setK(1)}>k = 1</button>
              <button className="btn btn-ghost btn-small" aria-pressed={k === 5} onClick={() => setK(5)}>k = 5 default</button>
              <button className="btn btn-ghost btn-small" aria-pressed={k === 31} onClick={() => setK(31)}>k = 31</button>
            </div>
          </div>
          <dl className="ln-stats" aria-live="polite">
            <div><dt>Accuracy on training points</dt><dd>{(aTrain * 100).toFixed(0)}%</dd></div>
            <div><dt>Accuracy on held-out points</dt><dd className="yes">{(aHeld * 100).toFixed(0)}%</dd></div>
          </dl>
          <p className="ln-read">
            At k = 1 every training point votes for itself, so training accuracy is perfect and the map is full of islands around the noisy points. That is memorising.
            Raise k and the islands dissolve: training accuracy falls, and accuracy on points the model has not seen rises. Go far enough and the map becomes too smooth, so the best k has to be searched for.
          </p>
        </div>
      </div>
    </Station>
  )
}
