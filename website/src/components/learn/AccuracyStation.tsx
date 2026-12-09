import { useState } from 'react'
import { CallField } from '../CallField'
import { atThreshold, baseline, fmt, results } from '../../data/project'
import { Count, Station } from './util'

const PLANS = [
  { id: 'none', label: 'Say no to everyone', t: 1, say: 'Nobody is called, so nothing can go wrong, and nothing is sold.' },
  { id: 'half', label: 'Our model at 0.50', t: 0.5, say: 'The usual cut-off. It calls only the surest clients and still looks very accurate.' },
  { id: 'ours', label: 'Our model at 0.09', t: 0.09, say: 'The cut-off we chose from call costs. It makes many more wrong calls on purpose.' },
] as const

export function AccuracyStation() {
  const [id, setId] = useState<(typeof PLANS)[number]['id']>('none')
  const plan = PLANS.find((p) => p.id === id)!
  const r = atThreshold(plan.t)
  const pos = results.test.pos
  return (
    <Station id="st-accuracy" n={1} kind="real" title="Why accuracy misleads"
      lead="Accuracy counts every correct answer the same. When nine clients in ten say no, the easiest way to be right is to say no to everyone."
      project={<>Predicting "no" for all clients is {baseline.nullAccuracy}% accurate and default logistic regression reaches {baseline.lrAccuracy.toFixed(1)}%. That is why we scored the ranking with ROC AUC and set the cut-off from costs.</>}
      note={`The ${fmt.int(results.test.n)} held-out test clients, sorted by the final model's score. Yellow tiles subscribed and were called; coral tiles subscribed and were skipped. Counts come from the team's saved test predictions.`}>
      <div className="st-acc">
        <div className="st-seg" role="group" aria-label="Which plan to score">
          {PLANS.map((p) => <button key={p.id} aria-pressed={p.id === id} onClick={() => setId(p.id)}>{p.label}</button>)}
        </div>
        <CallField sorted reveal called={r.called} label={`${plan.label}: ${fmt.int(r.called)} clients called, ${r.tp} of ${pos} subscribers reached, accuracy ${(r.accuracy * 100).toFixed(1)} percent.`} />
        <div className="st-acc-meters" aria-live="polite">
          <div className="st-meter">
            <span className="st-meter-label">Accuracy</span>
            <span className="st-meter-num num"><Count to={r.accuracy * 100} format={(v) => `${v.toFixed(1)}%`} /></span>
            <span className="st-meter-bar"><i style={{ width: `${r.accuracy * 100}%`, background: 'var(--sky)' }} /></span>
          </div>
          <div className="st-meter">
            <span className="st-meter-label">Subscribers found, of {pos}</span>
            <span className="st-meter-num num yes"><Count to={r.tp} /></span>
            <span className="st-meter-bar"><i style={{ width: `${(r.tp / pos) * 100}%`, background: 'var(--yellow)' }} /></span>
          </div>
          <p className="st-say">{plan.say} {id === 'none' ? 'The most accurate plan on this screen finds no one.' : id === 'ours' ? 'Accuracy is now below the do-nothing plan, and the campaign is far better.' : ''}</p>
        </div>
      </div>
    </Station>
  )
}
