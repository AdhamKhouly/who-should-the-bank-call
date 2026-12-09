/* Illustration only: invented points, not project data. */
import { useMemo, useState } from 'react'
import { C } from '../charts'
import { models, otherModels } from '../../data/project'
import { FOREST, FOREST_CURVE, FOREST_SIZE, SINGLE_TREE_ACC, WAVY_TRAIN, forestProb, probOf } from './toy'
import { Count, Station } from './util'

const GX = 40, GY = 26, W = 400, H = 260
const cells = Array.from({ length: GX * GY }, (_, i) => [((i % GX) + 0.5) / GX, (Math.floor(i / GX) + 0.5) / GY] as [number, number])
const SAMPLES: { label: string; x: [number, number] }[] = [
  { label: 'Client near the border', x: [0.3, 0.62] },
  { label: 'Client deep in yes country', x: [0.7, 0.9] },
  { label: 'Client deep in no country', x: [0.2, 0.1] },
]

function Map({ prob, title, sample, onPick }: { prob: (x: [number, number]) => number; title: string; sample: [number, number]; onPick: (x: [number, number]) => void }) {
  const grid = useMemo(() => cells.map(prob), [prob])
  return (
    <figure className="st-map">
      <figcaption>{title}</figcaption>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. Yellow regions predict yes, blue regions predict no.`}
        onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); onPick([(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height]) }}>
        {grid.map((p, i) => <rect key={i} x={(i % GX) * (W / GX)} y={H - (Math.floor(i / GX) + 1) * (H / GY)} width={W / GX + 0.5} height={H / GY + 0.5} fill={p > 0.5 ? C.yes : C.no} opacity={0.08 + Math.abs(p - 0.5) * 0.7} />)}
        {WAVY_TRAIN.map((p, i) => <circle key={i} cx={p.x[0] * W} cy={H - p.x[1] * H} r={2.6} fill={p.c ? C.yes : C.no} stroke="var(--ink)" strokeWidth={0.7} />)}
        <g transform={`translate(${sample[0] * W},${H - sample[1] * H})`}><circle r={9} fill="none" stroke="var(--on-ink)" strokeWidth={2.5} /><circle r={3} fill="var(--on-ink)" /></g>
      </svg>
    </figure>
  )
}

export function ForestStation() {
  const [n, setN] = useState(FOREST_SIZE)
  const [which, setWhich] = useState(0)
  const [sample, setSample] = useState<[number, number]>(SAMPLES[0].x)
  const [round, setRound] = useState(0)   // re-run the vote animation
  const votes = useMemo(() => FOREST.map((t) => (probOf(t, sample) > 0.5 ? 1 : 0)), [sample])
  const yes = votes.slice(0, n).reduce((s: number, v) => s + v, 0)
  const single = useMemo(() => (x: [number, number]) => probOf(FOREST[which], x), [which])
  const forest = useMemo(() => (x: [number, number]) => forestProb(n, x), [n])
  const rf = models.find((m) => m.name === 'Random Forest')!, gb = models.find((m) => m.name === 'Gradient Boosting')!
  const vote = otherModels.find((o) => o.name.startsWith('Soft'))!
  const pick = (x: [number, number]) => { setSample(x); setRound((v) => v + 1) }
  return (
    <Station id="st-forest" n={6} kind="illustration" title="How a random forest votes"
      lead="One deep tree is jumpy: it carves islands around noisy points. A forest grows many trees, each on a different resample of the data, and averages their votes. The mistakes differ from tree to tree, so they cancel."
      project={<>The random forest scored {rf.def.toFixed(3)} with default settings and {rf.tuned.toFixed(3)} tuned, close to gradient boosting at {gb.tuned.toFixed(3)}. A soft vote of our top three models scored {vote.auc.toFixed(3)}, no better than boosting alone, so we did not stack further.</>}
      note="These points are invented for teaching: two groups split by a wavy line, with one point in five deliberately mislabelled. The 25 trees are grown here, in your browser, each on a bootstrap sample with one randomly chosen input per split. Accuracy is used only because the toy groups are balanced.">
      <div className="st-forest">
        <div className="st-forest-maps">
          <Map prob={single} title={`Tree ${which + 1} alone: ${(SINGLE_TREE_ACC[which] * 100).toFixed(0)}% on unseen points`} sample={sample} onPick={pick} />
          <Map prob={forest} title={`Average of ${n} tree${n === 1 ? '' : 's'}: ${(FOREST_CURVE[n - 1] * 100).toFixed(0)}% on unseen points`} sample={sample} onPick={pick} />
        </div>
        <div className="st-forest-side">
          <div className="ln-ctrl">
            <label htmlFor="forest-n">Trees in the forest: <strong className="yes">{n}</strong></label>
            <input id="forest-n" type="range" min={1} max={FOREST_SIZE} value={n} onChange={(e) => setN(+e.target.value)} />
          </div>
          <div className="ln-ctrl">
            <span id="sample-label">Ask the forest about one client <span className="ln-hint">(or click either map)</span></span>
            <div className="ln-presets" role="group" aria-labelledby="sample-label">
              {SAMPLES.map((s) => <button key={s.label} className="btn btn-ghost btn-small" aria-pressed={s.x === sample} onClick={() => pick(s.x)}>{s.label}</button>)}
            </div>
          </div>
          <div className="st-votes" key={`${round}-${n}`} role="group" aria-label="Each tree's vote for this client. Select a tree to see its map.">
            {votes.map((v, i) => (
              <button key={i} className={`st-vote ${v ? 'is-yes' : 'is-no'} ${i >= n ? 'is-out' : ''}`} style={{ animationDelay: `${i * 55}ms` }} aria-pressed={i === which}
                aria-label={`Tree ${i + 1} votes ${v ? 'yes' : 'no'}${i >= n ? ', not in the forest' : ''}`} onClick={() => setWhich(i)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v6M12 9L6 15M12 9l6 6M6 15l-3 5M6 15l3 5M18 15l-3 5M18 15l3 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            ))}
          </div>
          <div className="st-tally" aria-live="polite">
            <span className="st-tally-bar"><i style={{ width: `${(yes / n) * 100}%` }} /></span>
            <p><span className="num yes"><Count to={yes} ms={n * 55 + 200} /></span> of {n} trees say yes, so the forest's score is <strong>{(yes / n).toFixed(2)}</strong>. {yes / n > 0.5 ? 'It predicts yes.' : 'It predicts no.'}</p>
          </div>
        </div>
      </div>
    </Station>
  )
}
