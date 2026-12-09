import { useState } from 'react'
import { CallField } from '../CallField'
import { atThreshold, fmt, results, sensitivity } from '../../data/project'
import { Count, Station } from './util'

const N = results.test.n, POS = results.test.pos

/* For the five values the team reported we show the deck's own figures. Anything in between is
   computed here from the saved test predictions, with the threshold rounded to two decimals. */
function outcome(worth: number) {
  const s = sensitivity.find((x) => x.worth === worth)
  const t = 1 / worth
  const r = atThreshold(Math.round(t * 100) / 100)
  if (s) return { reported: true, t, calledShare: s.called / 100, calls: Math.round((s.called / 100) * N), model: s.model, all: s.all }
  return { reported: false, t, calledShare: r.called / N, calls: r.called, model: r.profit(worth), all: worth * POS - N }
}

export function CostStation() {
  const [worth, setWorth] = useState(10)
  const o = outcome(worth)
  const scale = Math.max(Math.abs(o.model), Math.abs(o.all), 1)
  const bar = (v: number) => ({ width: `${(Math.abs(v) / scale) * 50}%`, [v >= 0 ? 'left' : 'right']: '50%' })
  const ratio = o.all > 0 ? o.model / o.all : null
  return (
    <Station id="st-cost" n={3} kind="real" title="What a call costs"
      lead="The right cut-off is not a modelling choice. It follows from what one call costs against what one subscription earns."
      project={<>We assumed a subscription is worth 10 calls, which gives a cut-off of 1 ÷ 10 = 0.10; tuning by cross-validation gave 0.09. At 10 the model earns about four times as much as calling everyone, and at 40 it adds nothing.</>}
      note="Test set, 8,236 clients. Profit is in call-costs: a call costs 1. The five marked values are the figures the team reported. Values in between are computed from the saved test predictions with the cut-off rounded to two decimals. The value of a subscription is an assumption.">
      <div className="st-cost">
        <div className="ln-ctrl">
          <label htmlFor="worth-slider">One subscription is worth <strong className="yes">{worth} calls</strong></label>
          <input id="worth-slider" type="range" min={2} max={40} step={1} value={worth} onChange={(e) => setWorth(+e.target.value)} aria-valuetext={`${worth} calls`} />
          <div className="ln-presets" role="group" aria-label="Values the team reported">
            {sensitivity.map((s) => <button key={s.worth} className="btn btn-ghost btn-small" aria-pressed={s.worth === worth} onClick={() => setWorth(s.worth)}>{s.worth}</button>)}
          </div>
        </div>
        <div className="st-cost-rule" aria-live="polite">
          <span>Call when P(yes) is above</span>
          <span className="num">1 ÷ {worth} = <Count to={o.t} format={(v) => v.toFixed(3)} ms={350} /></span>
          <span>which is <strong><Count to={o.calledShare * 100} format={(v) => `${v.toFixed(0)}%`} ms={350} /></strong> of the list</span>
        </div>
        <CallField sorted reveal called={o.calls} label={`With a subscription worth ${worth} calls the model calls ${(o.calledShare * 100).toFixed(0)} percent of the list.`} />
        <div className="st-profit" aria-live="polite">
          {[['Follow the model', o.model, 'var(--yellow)'], ['Call everyone', o.all, 'var(--sky)']].map(([label, v, c]) => (
            <div className="st-profit-row" key={label as string}>
              <span className="st-profit-label">{label}</span>
              <span className="st-profit-track"><i className="st-profit-zero" /><i className="st-profit-bar" style={{ ...bar(v as number), background: (v as number) < 0 ? 'var(--coral)' : (c as string) }} /></span>
              <span className={`st-profit-num num ${(v as number) < 0 ? 'miss' : ''}`}><Count to={v as number} format={(x) => (x < 0 ? `−${fmt.int(Math.round(-x))}` : fmt.int(Math.round(x)))} ms={450} /></span>
            </div>
          ))}
          <p className="st-say">
            {o.all < 0 ? 'Calling everyone loses money. The model is the only plan that pays.'
              : ratio && ratio > 1.5 ? `The model earns about ${ratio.toFixed(1)} times as much as calling everyone.`
              : ratio && ratio > 1.02 ? `The model is ahead by ${((ratio - 1) * 100).toFixed(0)}%. The advantage is shrinking.`
              : 'The model now tells you to call almost everyone, so it adds nothing.'}
            {' '}{o.reported ? 'Reported figure.' : 'Computed from saved predictions.'}
          </p>
        </div>
      </div>
    </Station>
  )
}
