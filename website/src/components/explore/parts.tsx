/* Interactive pieces used only by the Explore page. All figures come from src/data/project.ts. */
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { C, Confusion, Dumbbells, HBars, Legend, LineChart, Plate } from '../charts'
import { CallField } from '../CallField'
import {
  atThreshold, campaign, dataset, ecb, edaLabels, fmt, importance, kbest, lasso, models, results,
  sensitivity, testResult, threshold, timeSplit,
} from '../../data/project'
import { useInView, usePrefersReducedMotion } from '../../lib/hooks'


/* Draw a chart at the pixel width of its container so labels stay a readable size on any screen. */
export function Fit({ ratio = 0.5, minH = 280, maxH = 520, children }: { ratio?: number; minH?: number; maxH?: number; children: (w: number, h: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(760)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => setW(Math.max(300, Math.round(el.clientWidth / 10) * 10))
    set()
    const ro = new ResizeObserver(set); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return <div ref={ref} className="ex-fit">{children(w, Math.round(Math.min(maxH, Math.max(minH, w * ratio))))}</div>
}

/* ---------- Photo with a cobalt duotone ---------- */
export function Photo({ src, alt, ratio = '4 / 3', position = 'center', className = '' }: { src: string; alt: string; ratio?: string; position?: string; className?: string }) {
  return (
    <div className={`ex-photo ${className}`} style={{ aspectRatio: ratio }}>
      <img src={src} alt={alt} loading="lazy" decoding="async" style={{ objectPosition: position }} />
    </div>
  )
}

/* ---------- Segmented control (real buttons) ---------- */
export function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="ex-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

/* ---------- 3a. Subscription rate by group ---------- */
const EDA_KEYS = ['poutcome', 'age_group', 'job', 'contact', 'calls', 'default'] as const
export function EdaExplorer() {
  const [key, setKey] = useState<(typeof EDA_KEYS)[number]>('poutcome')
  const [ref, seen] = useInView<HTMLDivElement>(0.25)
  const meta = edaLabels[key]
  const data = results.eda[key]
  const keys = meta.order ?? Object.keys(data).sort((a, b) => data[b] - data[a])
  const max = 70
  const base = dataset.yesRate
  return (
    <div ref={ref}>
      <Plate title="A few groups say yes far more often, but they are small" tag="real"
        note={`Share of clients who subscribed, by group. Training set only (${fmt.int(dataset.train)} clients). The dashed line is the overall rate, ${base.toFixed(1)}%. These are associations, not causes.`}>
        <Segmented label="Group clients by" value={key} onChange={setKey}
          options={EDA_KEYS.map((k) => ({ value: k, label: edaLabels[k].title }))} />
        <div className="ex-rates" data-on={seen} key={key} role="list">
          {keys.map((k, i) => {
            const v = data[k]
            return (
              <div className="ex-rate" role="listitem" key={k} aria-label={`${meta.names?.[k] ?? k}: ${v.toFixed(1)}%`}>
                <span className="ex-rate-label">{meta.names?.[k] ?? k}</span>
                <span className="ex-rate-track">
                  <i className="ex-rate-fill" style={{ width: `${(v / max) * 100}%`, animationDelay: `${i * 45}ms` }} />
                  <i className="ex-rate-base" style={{ left: `${(base / max) * 100}%` }} />
                  <b style={{ left: `${(v / max) * 100}%` }}>{v.toFixed(1)}%</b>
                </span>
              </div>
            )
          })}
        </div>
        <p className="ex-plate-say" aria-live="polite">{meta.note}</p>
      </Plate>
    </div>
  )
}

/* ---------- 3b. The calendar chart ---------- */
export function CalendarChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const rate = results.byBlock.map((b) => [b[0], b[1]] as [number, number])
  const eur = results.byBlock.map((b) => [b[0], b[2]] as [number, number])
  return (
    <div ref={ref}>
      <Legend items={[{ label: 'Subscription rate (left axis)', color: C.yes }, { label: 'Euribor 3-month (right axis)', color: C.no }]} />
      <Fit ratio={0.46}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel="Subscription rate rises from under 8 percent to about 50 percent through the file while the 3-month Euribor falls from about 5 percent to about 1 percent."
        x={{ domain: [0, 40000], ticks: w < 560 ? [0, 20000, 40000] : [0, 8000, 16000, 24000, 32000, 40000], format: (v) => fmt.int(v), label: w < 560 ? 'Row number in the file (date order)' : 'Row number in the original file (date order, May 2008 to November 2010)' }}
        y={{ domain: [0, 60], ticks: [0, 15, 30, 45], format: (v) => `${v}%`, label: 'Subscribed' }}
        y2={{ domain: [0, 6], ticks: [0, 1.5, 3, 4.5], format: (v) => `${v}%`, label: 'Euribor' }}
        series={[
          { id: 'eur', points: eur, color: C.no, axis: 'y2', show: seen, width: 2.5, delay: 900 },
          { id: 'rate', points: rate, color: C.yes, area: true, show: seen, width: 3.5 },
        ]}
        marks={[{ x: 24000, label: 'Rates start to fall', show: seen, align: 'end' }]}
        hover hoverFormat={(x) => {
          const b = results.byBlock.find((r) => r[0] === x)
          return b ? `Rows ${fmt.int(b[0])}+: ${b[1].toFixed(1)}% subscribed, Euribor ${b[2].toFixed(2)}%` : ''
        }} />
)}</Fit>
    </div>
  )
}

/* ---------- 5. Feature selection ---------- */
export function SelectionChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const [which, setWhich] = useState<'both' | 'lasso' | 'kbest'>('both')
  const l = lasso.map((r) => [r.kept, r.auc] as [number, number])
  const k = kbest.map((r) => [r.k, r.auc] as [number, number])
  return (
    <div ref={ref}>
      <Plate title="Fifteen inputs rank clients as well as all sixty-two" tag="real"
        note="5-fold cross-validated ROC AUC on the training set, logistic regression. Lasso: inputs with a non-zero coefficient as the penalty weakens. SelectKBest: the k inputs with the highest F-statistic, chosen inside each fold.">
        <Segmented label="Selection method" value={which} onChange={setWhich}
          options={[{ value: 'both', label: 'Both methods' }, { value: 'lasso', label: 'Lasso' }, { value: 'kbest', label: 'SelectKBest' }]} />
        <Legend items={[{ label: 'SelectKBest', color: C.yes }, { label: 'Lasso', color: C.no }]} />
        <Fit ratio={0.62}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel="Cross-validated AUC against number of inputs kept. Both curves flatten at about 0.79 from 15 inputs onward."
          x={{ domain: [0, 64], ticks: [2, 15, 30, 45, 62], label: 'Inputs kept (of 62)' }}
          y={{ domain: [0.74, 0.8], ticks: [0.74, 0.76, 0.78], format: (v) => v.toFixed(2), label: 'CV ROC AUC' }}
          series={[
            { id: 'lasso', points: l, color: C.no, show: seen && which !== 'kbest', width: 2.5 },
            { id: 'kbest', points: k, color: C.yes, show: seen && which !== 'lasso' },
          ]}
          dots={[
            { x: 15, y: 0.7897, label: '15 inputs: 0.790', show: seen && which !== 'lasso', dy: 28, dx: 8 },
            { x: 62, y: 0.7907, label: 'All 62: 0.791', show: seen && which !== 'lasso', anchor: 'end', dx: -8, dy: -14 },
            { x: 5, y: 0.7731, label: '5 inputs: 0.773', color: C.no, show: seen && which === 'lasso', dy: 24, dx: 10 },
          ]}
          hover hoverFormat={(x, ys) => `${x} inputs: ${ys.filter((v): v is number => v != null).map((v) => v.toFixed(3)).join(' / ')}`} />
)}</Fit>
      </Plate>
    </div>
  )
}

/* ---------- 6. Pipeline ---------- */
const STAGES = [
  { name: 'Clean', short: 'Row-by-row rules only', detail: `Drop ${dataset.duplicates} duplicate rows and call duration, turn the 999 code in pdays into a contacted-before flag. These rules learn nothing from the data, so running them before the split cannot leak.` },
  { name: 'Split', short: '80 / 20, stratified', detail: `${fmt.int(dataset.train)} training clients and ${fmt.int(dataset.test)} test clients, both keeping the 11.3% subscription rate. Every chart, comparison and setting below uses the training set only.` },
  { name: 'Preprocess', short: 'Scale and one-hot', detail: `Standard scaling for 8 numeric columns, one-hot encoding for 10 categorical ones, the flag passed through: ${dataset.encodedInputs} model inputs. All of it lives inside the pipeline.` },
  { name: 'Compare', short: '7 models, 5-fold CV', detail: 'Logistic regression, kNN, Naive Bayes, linear SVM, decision tree, random forest and gradient boosting. Same preprocessing and the same five folds, so the scores are comparable.' },
  { name: 'Tune', short: 'Grid, random, halving', detail: 'Grid search where a few values cover the sensible range, randomized search for the two ensembles, halving search for the kernel SVM on a 6,000-row sample.' },
  { name: 'Decide', short: 'Threshold from call costs', detail: `A ranking is not a decision. The call or skip cut-off (${threshold.tuned.toFixed(2)}) is tuned by cross-validation on training data with a profit scorer.` },
  { name: 'Test', short: 'Once, at the end', detail: 'The model and the threshold are fixed before the test set is read. Nothing is re-selected afterwards.' },
]
export function Pipeline() {
  const [i, setI] = useState(2)
  const id = useId()
  return (
    <div className="ex-pipe">
      <ol className="ex-pipe-row" aria-label="The seven stages of the workflow">
        {STAGES.map((s, n) => (
          <li key={s.name}>
            <button type="button" aria-pressed={n === i} aria-controls={id} onClick={() => setI(n)}>
              <span className="ex-pipe-n">{n + 1}</span>
              <span className="ex-pipe-name">{s.name}</span>
              <span className="ex-pipe-short">{s.short}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="ex-pipe-detail" id={id} aria-live="polite"><strong>{STAGES[i].name}.</strong> {STAGES[i].detail}</p>
    </div>
  )
}

/* ---------- 8. Model comparison ---------- */
export function ModelCompare() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const [tuned, setTuned] = useState(true)
  const [sel, setSel] = useState(2)
  const m = models[sel]
  return (
    <div ref={ref}>
      <Plate title="Tuning rescued the models that overfit; the top five finish within 0.02" tag="real"
        note="5-fold cross-validated ROC AUC on the training set. The axis starts at 0.5, the score of a random ranking.">
        <div className="ex-row-controls">
          <button type="button" className="ex-toggle" aria-pressed={tuned} onClick={() => setTuned(!tuned)}>
            <i aria-hidden="true" />{tuned ? 'Tuned scores shown' : 'Show tuned scores'}
          </button>
        </div>
        <Dumbbells rows={models.map((x) => ({ label: x.name, a: x.def, b: x.tuned }))}
          domain={[0.5, 0.85]} ticks={[0.5, 0.6, 0.7, 0.8]} aLabel="Default settings" bLabel="Tuned" show={seen} showB={tuned} />
        <div className="ex-settings">
          <Segmented label="Show tuned settings for" value={sel} onChange={setSel} options={models.map((x, n) => ({ value: n, label: x.short }))} />
          <p aria-live="polite"><strong>{m.name}:</strong> {m.def.toFixed(3)} by default, {m.tuned.toFixed(3)} ± {m.tunedStd.toFixed(3)} after tuning. Chosen settings: {m.settings}.</p>
        </div>
      </Plate>
    </div>
  )
}

/* ---------- 9. ROC + bootstrap ---------- */
export function RocChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const a = atThreshold(0.09), b = atThreshold(0.5)
  const fpr = (r: typeof a) => r.fp / (r.fp + r.tn)
  return (
    <div ref={ref}>
      <Plate title={`On clients the model had never seen, ROC AUC is ${fmt.auc(testResult.auc)}`} tag="real"
        note={`Held-out test set, ${fmt.int(dataset.test)} clients, gradient boosting. The dashed diagonal is a random ranking (0.500). The two points are the same scores cut at two thresholds.`}>
        <Fit ratio={0.86}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel="ROC curve of the final model on the test set, bowing well above the diagonal."
          x={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Non-subscribers called (false positive rate)' }}
          y={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75], format: (v) => `${Math.round(v * 100)}%`, label: 'Subscribers reached' }}
          series={[
            { id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, show: seen, width: 2 },
            { id: 'roc', points: results.roc, color: C.yes, area: true, show: seen, width: 3.5 },
          ]}
          dots={[
            { x: fpr(a), y: a.recall, label: `Threshold 0.09: ${(a.recall * 100).toFixed(1)}% reached`, show: seen, dx: 14, dy: 20 },
            { x: fpr(b), y: b.recall, label: `Threshold 0.50: ${(b.recall * 100).toFixed(1)}%`, color: C.text, show: seen, dx: 14, dy: 18 },
          ]}
          hover hoverFormat={(x, ys) => `${(x * 100).toFixed(0)}% of non-subscribers, ${(((ys[1] ?? ys[0]) ?? 0) * 100).toFixed(0)}% of subscribers`} />
)}</Fit>
      </Plate>
    </div>
  )
}

export function BootstrapStrip() {
  const [ref, seen] = useInView<HTMLDivElement>(0.4)
  const { gb, lr } = results.bootstrap
  const lo = 0.786, hi = 0.802, W = 460, H = 200, L = 20, R = 20
  const sx = (v: number) => L + ((v - lo) / (hi - lo)) * (W - L - R)
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const b = testResult.bootstrap
  const rows = [{ name: 'Gradient boosting', v: gb, y: 50, c: C.yes }, { name: 'Logistic regression', v: lr, y: 122, c: C.no }]
  return (
    <div ref={ref}>
      <Plate title={`Boosting wins every one of ${b.refits} refits, by ${b.diff.toFixed(3)} on average`} tag="real"
        note={`Test ROC AUC after refitting each model on ${b.refits} bootstrap samples of the training set (same samples for both). Paired difference: ${b.diff.toFixed(3)}, middle 95% from ${b.diffLo.toFixed(3)} to ${b.diffHi.toFixed(3)}. Consistent, but under one AUC point.`}>
        <svg className="chart ex-strip" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Twenty bootstrap test AUCs per model. Gradient boosting ranges ${b.gb[0]} to ${b.gb[1]}, logistic regression ${b.lr[0]} to ${b.lr[1]}.`} data-on={seen}>
          {[0.786, 0.794, 0.802].map((t) => (
            <g key={t}><line x1={sx(t)} x2={sx(t)} y1={30} y2={H - 44} stroke="var(--line-ink)" /><text x={sx(t)} y={H - 20} textAnchor="middle">{t.toFixed(3)}</text></g>
          ))}
          {rows.map((r) => (
            <g key={r.name}>
              <text x={L} y={r.y - 26} textAnchor="start" className="label-strong">{r.name}</text>
              {r.v.map((v, i) => <circle key={i} className="ex-strip-dot" cx={sx(v)} cy={r.y} r={6} fill={r.c} style={{ transitionDelay: `${i * 35}ms` }} />)}
              <line x1={sx(mean(r.v))} x2={sx(mean(r.v))} y1={r.y - 14} y2={r.y + 14} stroke="var(--on-ink)" strokeWidth={2} />
            </g>
          ))}
        </svg>
      </Plate>
    </div>
  )
}

/* ---------- 10. Profit curve + threshold lab ---------- */
export function ProfitCurve() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const pts = results.cvProfit.filter((p) => p[0] <= 0.6)
  return (
    <div ref={ref}>
      <Plate title={`Call when P(yes) is above ${threshold.tuned.toFixed(2)}, not 0.50`} tag="real"
        note={`Profit per client in call-costs by threshold, 5-fold cross-validation on training data. Assumption: a call costs 1 and a subscription is worth ${threshold.saleValue} calls. The shaded band (${threshold.flatFrom.toFixed(2)} to ${threshold.flatTo.toFixed(2)}) is within 5% of the best.`}>
        <Fit ratio={0.6}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel="Profit per client peaks at 0.531 near a threshold of 0.09 and falls to 0.241 at 0.50."
          x={{ domain: [0, 0.6], ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], format: (v) => v.toFixed(2), label: 'Threshold on P(yes)' }}
          y={{ domain: [0, 0.66], ticks: [0, 0.2, 0.4, 0.6], format: (v) => v.toFixed(1), label: 'Profit per client' }}
          series={[{ id: 'profit', points: pts, color: C.yes, area: true, show: seen, width: 3.5 }]}
          bands={[{ from: threshold.flatFrom, to: threshold.flatTo, show: seen }]}
          marks={[{ x: 0.5, label: 'Default 0.50', show: seen, align: 'start', color: 'var(--sky)' }]}
          dots={[
            { x: threshold.tuned, y: threshold.profitTuned, label: `Tuned ${threshold.tuned.toFixed(2)}: ${threshold.profitTuned}`, show: seen, dx: 12, dy: -14 },
            { x: 0.5, y: threshold.profitDefault, label: `${threshold.profitDefault}`, color: C.no, show: seen, dx: 10, dy: -12 },
            { x: 0, y: threshold.profitCallAll, label: `Call everyone: ${threshold.profitCallAll}`, color: C.no, show: seen, dx: 12, dy: 24 },
          ]}
          hover hoverFormat={(x, ys) => `Threshold ${x.toFixed(2)}: ${(ys[0] ?? 0).toFixed(3)} per client`} />
)}</Fit>
      </Plate>
    </div>
  )
}

export function ThresholdLab() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const reduced = usePrefersReducedMotion()
  const [t, setT] = useState(threshold.tuned)
  const [stage, setStage] = useState(0) // 0 as dialled, 1 ranked, 2 cut
  useEffect(() => {
    if (!seen) return
    if (reduced) { setStage(2); return }
    setStage(1)
    const id = setTimeout(() => setStage(2), 2600)
    return () => clearTimeout(id)
  }, [seen, reduced])
  const r = atThreshold(t)
  const id = useId()
  const profit = r.profit(threshold.saleValue)
  return (
    <div className="ex-lab" ref={ref}>
      <div className="ex-lab-field">
        <Plate title="8,236 test calls, best score first" tag="real"
          note="Each dot is one test-set call. Yellow ended in a subscription. Calls are ordered by the model's score, filling columns from the left; everything right of the dashed line is skipped, and the coral dots are subscribers the bank would miss.">
          <CallField sorted={stage >= 1} called={stage >= 2 ? r.called : null}
            label={`Test-set calls ranked by model score. At threshold ${t.toFixed(2)} the model calls ${fmt.int(r.called)} clients and reaches ${fmt.int(r.tp)} of 928 subscribers.`} />
          <div className="ex-lab-stage">
            <Segmented label="Call list order" value={stage} onChange={setStage}
              options={[{ value: 0, label: 'As the bank dialled' }, { value: 1, label: 'Ranked by score' }, { value: 2, label: 'Ranked and cut' }]} />
          </div>
        </Plate>
      </div>
      <div className="ex-lab-side">
        <label className="ex-slider" htmlFor={id}>
          <span>Call a client when P(yes) is at least</span>
          <output className="num">{t.toFixed(2)}</output>
        </label>
        <input id={id} type="range" min={0.01} max={0.6} step={0.01} value={t}
          onChange={(e) => { setT(Number(e.target.value)); setStage(2) }}
          aria-valuetext={`Threshold ${t.toFixed(2)}: ${r.called} calls, ${r.tp} subscribers reached`} />
        <div className="ex-presets">
          <button type="button" onClick={() => { setT(threshold.tuned); setStage(2) }} aria-pressed={t === threshold.tuned}>Our threshold, 0.09</button>
          <button type="button" onClick={() => { setT(0.5); setStage(2) }} aria-pressed={t === 0.5}>The default, 0.50</button>
        </div>
        <dl className="ex-readout" aria-live="polite">
          <div><dt>Calls made</dt><dd>{fmt.int(r.called)}<small> of {fmt.int(dataset.test)}</small></dd></div>
          <div><dt>Subscribers reached</dt><dd className="yes-text">{fmt.int(r.tp)}<small> of {results.test.pos}</small></dd></div>
          <div><dt>Hit rate (precision)</dt><dd>{(r.precision * 100).toFixed(1)}%</dd></div>
          <div><dt>Recall</dt><dd>{(r.recall * 100).toFixed(1)}%</dd></div>
          <div><dt>Accuracy</dt><dd>{(r.accuracy * 100).toFixed(1)}%</dd></div>
          <div><dt>Profit at 10:1, call-costs</dt><dd>{fmt.int(profit)}</dd></div>
        </dl>
        <div className="plate ex-lab-cf"><Confusion tp={r.tp} fp={r.fp} fn={r.fn} tn={r.tn} show /></div>
        <p className="soft ex-fine">Real results: the saved test-set scores of the final model, re-cut at the threshold you choose. Accuracy falls below the 88.7% of the always-no model at our threshold, which is exactly why accuracy is the wrong yardstick here.</p>
      </div>
    </div>
  )
}

/* ---------- 11. Campaign replay ---------- */
export function CampaignBars() {
  const [ref, seen] = useInView<HTMLDivElement>(0.35)
  const plans = [campaign.all, campaign.model, campaign.random]
  return (
    <div ref={ref}>
      <Plate title="A quarter of the calls, two thirds of the subscribers" tag="real"
        note={`Bar length is calls made; the yellow part is calls that ended in a subscription. ${fmt.int(dataset.test)} test clients from a random split; talk time from the real call durations, which were never a model input.`}>
        <div className="ex-plans" data-on={seen}>
          {plans.map((p, i) => (
            <div className="ex-plan" key={p.label}>
              <div className="ex-plan-head"><strong>{p.label}</strong>
                <span>{fmt.int(p.calls)} calls, {fmt.int(p.subs)} subscribers, hit rate {p.hit.toFixed(1)}%, {p.hours} hours on the phone</span></div>
              <div className="ex-plan-bar" style={{ width: `${(p.calls / campaign.all.calls) * 100}%`, transitionDelay: `${i * 250}ms` }} role="img" aria-label={`${p.label}: ${p.calls} calls of which ${p.subs} subscribed`}>
                <i style={{ width: `${(p.subs / p.calls) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Plate>
    </div>
  )
}

export function GainsChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const top = campaign.top
  return (
    <div ref={ref}>
      <Plate title={`The top 10% of scores holds ${top[0].reached}% of all subscribers`} tag="real"
        note={`Cumulative gains on the test set: share of the ${results.test.pos} subscribers reached as more of the ranked list is called. Dashed line: calling in random order.`}>
        <Fit ratio={0.62}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel="Cumulative gains curve. 44.6 percent of subscribers are in the top 10 percent of scores, 64.4 percent in the top 20, 83.2 percent in the top half."
          x={{ domain: [0, 1], ticks: [0, 0.2, 0.5, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Share of the list called, best scores first' }}
          y={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75], format: (v) => `${Math.round(v * 100)}%`, label: 'Subscribers reached' }}
          series={[
            { id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, show: seen, width: 2 },
            { id: 'gains', points: results.gains, color: C.yes, area: true, show: seen, width: 3.5 },
          ]}
          dots={top.map((p, i) => ({ x: p.share / 100, y: p.reached / 100, label: w < 560 && (i === 1 || i === 2) ? undefined : `${p.reached}%`, show: seen, dx: 12, dy: 24, anchor: 'start' as const }))}
          hover hoverFormat={(x, ys) => `Call ${(x * 100).toFixed(0)}% of the list: reach ${(((ys[1] ?? ys[0]) ?? 0) * 100).toFixed(1)}%`} />
)}</Fit>
      </Plate>
    </div>
  )
}

export function Sensitivity() {
  const [w, setW] = useState(10)
  const row = sensitivity.find((s) => s.worth === w)!
  const say: Record<number, string> = {
    3: 'Calling everyone loses money. The model is the only profitable plan, calling about a tenth of the list.',
    5: 'Calling everyone still loses money. The model stays profitable on about 15% of the list.',
    10: 'Our base case. The model earns about four times as much as calling everyone.',
    20: 'The advantage shrinks to about 10%.',
    40: 'The model calls almost everyone and adds nothing.',
  }
  const max = Math.max(Math.abs(row.model), Math.abs(row.all))
  const bar = (v: number) => `${(Math.abs(v) / max) * 100}%`
  return (
    <Plate title="The model matters most when calls are expensive" tag="real"
      note={`Test set, ${fmt.int(dataset.test)} clients. Profit in call-costs. For each value the model calls a client when P(yes) is above 1 divided by that value. The subscription value is an assumption, varied here.`}>
      <Segmented label="A subscription is worth this many calls" value={w} onChange={setW}
        options={sensitivity.map((s) => ({ value: s.worth, label: `${s.worth} calls` }))} />
      <div className="ex-sens" aria-live="polite">
        <div className="ex-sens-row"><span>Model</span><span className="ex-sens-track"><i className="is-model" style={{ width: bar(row.model) }} /></span><b>{fmt.int(row.model)}</b></div>
        <div className="ex-sens-row"><span>Call everyone</span><span className="ex-sens-track"><i className={row.all < 0 ? 'is-loss' : ''} style={{ width: bar(row.all) }} /></span><b className={row.all < 0 ? 'is-loss' : ''}>{row.all < 0 ? `−${fmt.int(-row.all)}` : fmt.int(row.all)}</b></div>
        <p className="ex-plate-say">Threshold {row.threshold}: the model calls {row.called}% of the list and reaches {row.reached}% of subscribers. {say[w]}</p>
      </div>
    </Plate>
  )
}

export function DepositChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const pts = results.depositRate.map((v, i) => [i, v] as [number, number])
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return (
    <div ref={ref}>
      <Plate title="What a deposit cost the bank moved during the campaign" tag="real"
        note={`Average rate Portuguese banks paid households on new deposits of up to one year, monthly, % per year. Source: ${ecb.series}. The shaded span is the campaign period.`}>
        <Fit ratio={0.42}>{(w, h) => (
<LineChart width={w} height={h} ariaLabel={`Portuguese household deposit rates fall from ${ecb.may2008.deposit} percent in May 2008 to ${ecb.may2010.deposit} percent in May 2010, then rise to ${ecb.nov2010.deposit} percent by November 2010.`}
          x={{ domain: [0, 35], ticks: w < 560 ? [0, 12, 24] : [0, 6, 12, 18, 24, 30], format: (v) => `${mo[v % 12]} ${2008 + Math.floor(v / 12)}` }}
          y={{ domain: [0, 5.4], ticks: [0, 1, 2, 3, 4, 5], format: (v) => `${v}%`, label: 'Deposit rate' }}
          series={[{ id: 'dep', points: pts, color: C.no, show: seen, width: 3 }]}
          bands={[{ from: 4, to: 34, show: seen }]}
          dots={[
            { x: 4, y: ecb.may2008.deposit, label: `May 2008: ${ecb.may2008.deposit}%`, color: C.text, show: seen, dy: 26, dx: 4 },
            { x: 28, y: ecb.may2010.deposit, label: `May 2010: ${ecb.may2010.deposit}%`, color: C.text, show: seen, dy: 26, dx: -6, anchor: 'end' },
            { x: 34, y: ecb.nov2010.deposit, label: `Nov 2010: ${ecb.nov2010.deposit}%`, color: C.text, show: seen, dy: -14, dx: 0, anchor: 'end' },
          ]}
          hover hoverFormat={(x, ys) => `${mo[x % 12]} ${2008 + Math.floor(x / 12)}: ${(ys[0] ?? 0).toFixed(2)}%`} />
)}</Fit>
      </Plate>
    </div>
  )
}

/* ---------- 12. Challenge ---------- */
export function ImportanceBars() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  return (
    <div ref={ref}>
      <Legend items={[{ label: 'Period columns: economy and month', color: C.yes }, { label: 'Call and client columns', color: C.no }]} />
      <HBars show={seen} max={0.055} labelWidth="16rem" format={(v) => v.toFixed(3)}
        rows={importance.map((r) => ({ label: r.col, value: r.v, sd: r.sd, color: r.period ? C.yes : C.no, strong: r.period }))} />
    </div>
  )
}
export function TimeSplit() {
  const [ref, seen] = useInView<HTMLDivElement>(0.35)
  return (
    <div ref={ref}>
      <Dumbbells show={seen} worse bColor={C.miss} domain={[0.5, 0.85]} ticks={[0.5, 0.6, 0.7, 0.8]}
        aLabel="Random-split cross-validation" bLabel="Later 20% of calls"
        rows={timeSplit.models.map((m) => ({ label: m.name, a: m.random, b: m.later }))} />
    </div>
  )
}

export function Stat({ value, children, tone }: { value: ReactNode; children: ReactNode; tone?: 'yes' | 'miss' }) {
  return <div className={`ex-stat ${tone ? `is-${tone}` : ''}`}><span className="num">{value}</span><span>{children}</span></div>
}
