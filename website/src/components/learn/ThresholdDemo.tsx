import { useState } from 'react'
import { CallField } from '../CallField'
import { C, Confusion, LineChart } from '../charts'
import { atThreshold, fmt, results, testResult } from '../../data/project'
import { Histogram } from './AucDemo'
import { Count, Station } from './util'

const pct = (v: number) => `${(v * 100).toFixed(1)}%`
const at09 = atThreshold(0.09), at50 = atThreshold(0.5)
const pt = (r: typeof at09) => ({ roc: [r.fp / (r.fp + r.tn), r.recall] as [number, number], pr: [r.recall, r.precision] as [number, number] })

export function ThresholdDemo() {
  const [t, setT] = useState(9)
  const r = atThreshold(t / 100)
  const p = pt(r)
  return (
    <Station id="st-threshold" n={2} kind="real" title="The threshold and the precision–recall trade-off"
      lead="The model gives every client a score. The threshold is where the call list stops. Lower it and you reach more subscribers (recall) but a smaller share of your calls succeed (precision)."
      project={<>At 0.50 the model flags {fmt.int(at50.called)} clients and finds {at50.tp} of {results.test.pos} subscribers. At our 0.09 it flags {fmt.int(at09.called)} and finds {at09.tp}, missing {at09.fn}: precision {testResult.at009.precision.toFixed(3)}, recall {testResult.at009.recall.toFixed(3)}. The test ROC AUC of {testResult.auc} is the area under the left-hand curve.</>}
      note={`All four pictures use the final model's saved scores on the ${fmt.int(results.test.n)} held-out test clients. In the score chart each group is scaled to its own tallest bar on a square-root scale, because non-subscribers outnumber subscribers about eight to one. Compare shapes, not heights.`}>
      <div className="ln-thr">
        <div className="ln-thr-field">
          <CallField sorted reveal called={r.called} label={`Test clients sorted by score. At threshold ${r.t.toFixed(2)} the model calls ${fmt.int(r.called)} and reaches ${r.tp} of ${results.test.pos} subscribers.`} />
          <div className="ln-field-key" aria-hidden="true"><span>Highest scores</span><span>Lowest scores</span></div>
        </div>
        <div className="ln-ctrl">
          <label htmlFor="thr-slider">Call when P(yes) is at least <strong className="yes">{r.t.toFixed(2)}</strong></label>
          <input id="thr-slider" type="range" min={0} max={100} step={1} value={t} onChange={(e) => setT(+e.target.value)} aria-valuetext={`threshold ${r.t.toFixed(2)}, ${r.called} calls`} />
          <div className="ln-presets">
            <button className="btn btn-ghost btn-small" aria-pressed={t === 50} onClick={() => setT(50)}>0.50 default</button>
            <button className="btn btn-ghost btn-small" aria-pressed={t === 9} onClick={() => setT(9)}>0.09 ours</button>
            <button className="btn btn-ghost btn-small" aria-pressed={t === 0} onClick={() => setT(0)}>Call everyone</button>
            <button className="btn btn-ghost btn-small" aria-pressed={t === 100} onClick={() => setT(100)}>Call no one</button>
          </div>
        </div>
        <div className="ln-thr-out">
          <Confusion tp={r.tp} fp={r.fp} fn={r.fn} tn={r.tn} />
          <dl className="ln-stats" aria-live="polite">
            <div><dt>Calls made</dt><dd><Count to={r.called} ms={300} /></dd></div>
            <div><dt>Subscribers missed</dt><dd className="miss"><Count to={r.fn} ms={300} /></dd></div>
            <div><dt>Hit rate (precision)</dt><dd>{r.called ? <Count to={r.precision * 100} format={(v) => `${v.toFixed(1)}%`} ms={300} /> : 'no calls'}</dd></div>
            <div><dt>Subscribers reached (recall)</dt><dd className="yes"><Count to={r.recall * 100} format={(v) => `${v.toFixed(1)}%`} ms={300} /></dd></div>
          </dl>
        </div>
        <div className="st-curves">
          <figure>
            <figcaption>Every threshold at once: the ROC curve</figcaption>
            <LineChart ariaLabel={`ROC curve of the final model on the test set, area ${testResult.auc}. The dot marks threshold ${r.t.toFixed(2)}.`} width={480} height={400}
              x={{ domain: [0, 1], ticks: [0, 0.5, 1], label: 'Non-subscribers called', format: (v) => `${Math.round(v * 100)}%` }}
              y={{ domain: [0, 1], ticks: [0, 0.5, 1], label: 'Subscribers reached', format: (v) => `${Math.round(v * 100)}%` }}
              series={[{ id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, width: 2 }, { id: 'roc', points: results.roc, area: true }]}
              dots={[{ x: p.roc[0], y: p.roc[1], color: C.text, label: r.t.toFixed(2), dx: 12, dy: 22 }]} />
          </figure>
          <figure>
            <figcaption>The same thresholds as precision against recall</figcaption>
            <LineChart ariaLabel={`Precision against recall on the test set. The dot marks threshold ${r.t.toFixed(2)}: recall ${pct(r.recall)}, precision ${pct(r.precision)}.`} width={480} height={400}
              x={{ domain: [0, 1], ticks: [0, 0.5, 1], label: 'Recall: subscribers reached', format: (v) => `${Math.round(v * 100)}%` }}
              y={{ domain: [0, 1], ticks: [0, 0.5, 1], label: 'Precision: hit rate', format: (v) => `${Math.round(v * 100)}%` }}
              series={[{ id: 'base', points: [[0, 0.1127], [1, 0.1127]], color: C.no, dashed: true, width: 2 }, { id: 'pr', points: results.pr.filter((q) => q[0] > 0.004) }]}
              dots={r.called ? [{ x: p.pr[0], y: p.pr[1], color: C.text, label: r.t.toFixed(2), dx: 12, dy: -12 }] : []} />
          </figure>
          <figure>
            <figcaption>Where the scores sit</figcaption>
            <Histogram t={t / 100} />
          </figure>
        </div>
        <p className="ln-read" aria-live="polite">
          At {r.t.toFixed(2)} the model reaches <strong>{pct(r.recall)}</strong> of subscribers and <strong>{r.called ? pct(r.precision) : 'none'}</strong> of its calls succeed. The dashed lines are what chance gives:
          a diagonal on the left, the 11.3% base rate in the middle. In plain words, {testResult.auc} means: pick one subscriber and one non-subscriber at random, and that is how often the model scores the subscriber higher.
        </p>
      </div>
    </Station>
  )
}
