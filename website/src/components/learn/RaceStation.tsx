import { useEffect, useMemo, useRef, useState } from 'react'
import { CallField } from '../CallField'
import { C, Legend, LineChart } from '../charts'
import { campaign, fmt, results } from '../../data/project'
import { usePrefersReducedMotion } from '../../lib/hooks'
import { Station } from './util'

const CALLS = campaign.model.calls, N = results.test.n, POS = results.test.pos
const cum = (() => { const a = new Uint16Array(N + 1); for (let i = 0; i < N; i++) a[i + 1] = a[i] + (results.rankBits[i] === '1' ? 1 : 0); return a })()

export function RaceStation() {
  const reduced = usePrefersReducedMotion()
  const [k, setK] = useState(0)
  const [running, setRunning] = useState(false)
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const run = () => {
    cancelAnimationFrame(raf.current)
    if (reduced) { setK(CALLS); return }
    setRunning(true)
    const t0 = performance.now(), ms = 5200
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / ms))
      setK(Math.round(CALLS * p))
      if (p < 1) raf.current = requestAnimationFrame(tick); else setRunning(false)
    }
    raf.current = requestAnimationFrame(tick)
  }
  const ranked = cum[k]
  const random = Math.round((campaign.random.subs * k) / CALLS)   // random calls find subscribers at the average rate
  const share = k / N
  const done = k === CALLS
  const gainsSoFar = useMemo(() => results.gains.filter((g) => g[0] <= share + 1e-9), [share])
  return (
    <Station id="st-race" n={4} kind="real" title="Random versus ranked"
      lead="Calling fewer people is easy. The question is whether the model picks better people than chance would, with the same number of calls."
      project={<>The same {fmt.int(CALLS)} calls reach {campaign.random.subs} subscribers at random and {campaign.model.subs} from the top of the model's list: {campaign.lift} times as many. The top 10% of scores alone holds 44.6% of all subscribers.</>}
      note="Right-hand field and the curve: the real test-set ranking. Left-hand field: the same clients in shuffled order; its counter rises at the average rate and ends on the reported 218 (one random draw in the notebook's printed run reached 234).">
      <div className="st-race">
        <div className="st-race-bar">
          <button className="btn btn-primary" onClick={run} disabled={running}>{done ? 'Run it again' : running ? 'Calling…' : `Make ${fmt.int(CALLS)} calls`}</button>
          <span className="st-race-calls" aria-live="off"><span className="num">{fmt.int(k)}</span> calls made</span>
        </div>
        <div className="st-race-lanes">
          <div className="st-lane">
            <p className="st-lane-head"><span>At random</span><span className="num" aria-live={done ? 'polite' : 'off'}>{random}</span></p>
            <CallField sorted={false} reveal called={k} randomPick label={`Random calls: ${random} subscribers found after ${k} calls.`} />
          </div>
          <div className="st-lane is-model">
            <p className="st-lane-head"><span>From the top of the model's list</span><span className="num yes" aria-live={done ? 'polite' : 'off'}>{ranked}</span></p>
            <CallField sorted reveal called={k} label={`Ranked calls: ${ranked} subscribers found after ${k} calls.`} />
          </div>
        </div>
        <div className="st-race-chart">
          <div>
            <Legend items={[{ label: 'Model ranking', color: C.yes }, { label: 'Random order', color: C.no, dashed: true }]} />
            <LineChart ariaLabel="Cumulative gains on the test set: share of subscribers reached against share of the list called, best scores first." width={760} height={330}
              x={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Share of the list called' }}
              y={{ domain: [0, 1], ticks: [0, 0.5, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Subscribers reached' }}
              series={[
                { id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, width: 2 },
                { id: 'ghost', points: results.gains, color: 'var(--ink-3)', width: 3 },
                { id: 'g', points: gainsSoFar.length > 1 ? gainsSoFar : [[0, 0], [0.0001, 0]], color: C.yes, width: 4.5 },
              ]}
              dots={[{ x: share, y: ranked / POS, label: k ? `${((ranked / POS) * 100).toFixed(0)}% reached` : '', dx: 14, dy: 20 }, { x: share, y: share, color: C.no, label: '' }]} />
          </div>
          <p className="st-say" aria-live="polite">
            {k === 0 ? 'Both plans get the same number of calls. Press the button and watch what each one finds.'
              : done ? `Same effort, ${ranked} against ${random}. The dashed line is what chance gives you; the gap above it is what the model adds.`
              : 'The model spends its first calls where the yeses are thickest.'}
          </p>
        </div>
      </div>
    </Station>
  )
}
