/* Illustration only: invented points, not project data. */
import { useState } from 'react'
import { C, Legend, LineChart } from '../charts'
import { Station } from './util'
import { timeSplit } from '../../data/project'

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const truth = (x: number) => 52 - 9.5 * x
const r = rng(7)
const noise = () => (r() + r() + r() - 1.5) * 5
const TRAIN: [number, number][] = Array.from({ length: 38 }, (_, i) => { const x = 1.3 + (3.75 * (i + r() * 0.8)) / 38; return [x, Math.max(1, truth(x) + noise())] })
const LATER: [number, number][] = Array.from({ length: 12 }, (_, i) => { const x = 0.63 + (0.62 * (i + r() * 0.8)) / 12; return [x, truth(x) + noise()] })

// "tree": six leaves over the training range, each predicting its own average
const LEAVES = 6, lo = 1.3, hi = 5.05, step = (hi - lo) / LEAVES
const leafMean = Array.from({ length: LEAVES }, (_, i) => { const pts = TRAIN.filter((p) => Math.min(LEAVES - 1, Math.floor((p[0] - lo) / step)) === i); return pts.reduce((s, p) => s + p[1], 0) / pts.length })
const treeAt = (x: number) => leafMean[Math.max(0, Math.min(LEAVES - 1, Math.floor((x - lo) / step)))]
const treeLine: [number, number][] = [[0.4, leafMean[0]], ...leafMean.flatMap((v, i) => [[lo + i * step, v], [lo + (i + 1) * step, v]] as [number, number][]), [5.3, leafMean[LEAVES - 1]]]
// least-squares straight line on the training points
const mx = TRAIN.reduce((s, p) => s + p[0], 0) / TRAIN.length, my = TRAIN.reduce((s, p) => s + p[1], 0) / TRAIN.length
const slope = TRAIN.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / TRAIN.reduce((s, p) => s + (p[0] - mx) ** 2, 0)
const lineAt = (x: number) => my + slope * (x - mx)
const mae = (f: (x: number) => number) => LATER.reduce((s, p) => s + Math.abs(f(p[0]) - p[1]), 0) / LATER.length

export function ExtrapolateDemo() {
  const [later, setLater] = useState(false)
  const g = timeSplit.models[0], l = timeSplit.models[2]
  return (
    <Station id="st-time" n={8} kind="illustration" title="Why the winner lost on later calls"
      lead="A tree predicts the average of a leaf it has already seen. When the world moves outside the range it trained on, it has no new leaf to use and repeats its last answer. A straight line carries its slope along."
      project={<>We trained on the earliest 80% of calls and scored the latest 20%. Euribor there was {timeSplit.later.euribor}%, below the {timeSplit.earlier.euribor}% seen in training, and the yes-rate jumped from 6% to 31%. Gradient boosting fell from {g.random.toFixed(3)} to {g.later.toFixed(3)}; logistic regression from {l.random.toFixed(3)} to {l.later.toFixed(3)}. We measured it and could not fix it.</>}
      note="These points are invented for teaching. In the toy, the yes-rate rises steadily as the interest rate falls; in the real data we do not know the true shape, and a straight line can also stop holding. The toy only shows the mechanism.">
      <div className="ln-ext">
        <div>
          <div className="st-clock" data-later={later} aria-hidden="true">
            <span className="st-clock-track"><i className="st-clock-later" /><i className="st-clock-train" /><b className="st-clock-now" /></span>
            <span className="st-clock-labels"><span>Later calls: rates the model never saw</span><span>Training period: rates from 1.3% to 5%</span></span>
          </div>
          <Legend items={[{ label: 'Tree: one flat step per leaf', color: C.yes }, { label: 'Straight-line model', color: C.no }]} />
          <LineChart ariaLabel="Invented example. Training points cover interest rates from 1.3 to 5. A tree fit is a staircase that stays flat below 1.3; a straight line keeps rising. Later points below 1.3 sit above the tree's flat step."
            width={760} height={430}
            x={{ domain: [0.4, 5.3], ticks: [1, 2, 3, 4, 5], label: 'Interest rate (%)', format: (v) => String(v) }}
            y={{ domain: [0, 60], ticks: [0, 20, 40, 60], label: 'Share saying yes (%)' }}
            bands={[{ from: 0.4, to: 1.3, label: 'never seen in training', show: later }]}
            series={[{ id: 'line', points: [[0.4, lineAt(0.4)], [5.3, lineAt(5.3)]], color: C.no, width: 2.5 }, { id: 'tree', points: treeLine, color: C.yes, width: 3 }]}>
            {({ sx, sy }) => (
              <g>
                {TRAIN.map((p, i) => <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={4} fill="var(--on-ink)" opacity={0.55} />)}
                <g className="dotmark" data-on={later}>
                  {LATER.map((p, i) => <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={5.5} fill="none" stroke="var(--coral)" strokeWidth={2.2} />)}
                </g>
              </g>
            )}
          </LineChart>
        </div>
        <div className="ln-ext-side">
          <button className="btn btn-primary" aria-pressed={later} onClick={() => setLater((v) => !v)}>{later ? 'Go back to the training period' : 'Let time move on'}</button>
          <dl className="ln-stats" aria-live="polite">
            <div><dt>Tree, average miss on later points</dt><dd>{later ? `${mae(treeAt).toFixed(1)} points` : 'hidden'}</dd></div>
            <div><dt>Line, average miss on later points</dt><dd>{later ? `${mae(lineAt).toFixed(1)} points` : 'hidden'}</dd></div>
          </dl>
          <p className="ln-read">
            Inside the range it trained on, the staircase fits well. Left of it, the tree has no leaf to use, so it repeats its last step. The line carries its slope into the new range.
          </p>
        </div>
      </div>
    </Station>
  )
}
