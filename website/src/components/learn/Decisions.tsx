import { useRef, useState } from 'react'
import { decisions } from './content'

/* A small moving diagram for each decision. Decorative: the text beside it says the same thing. */
function Glyph({ id }: { id: string }) {
  const common = { viewBox: '0 0 240 120', className: `dg dg-${id}`, 'aria-hidden': true } as const
  switch (id) {
    case 'duration': return (
      <svg {...common}>
        <line x1="14" y1="70" x2="226" y2="70" className="dg-axis" />
        <circle cx="62" cy="70" r="7" className="dg-yes" /><text x="62" y="98" textAnchor="middle">we decide here</text>
        <rect x="84" y="62" width="120" height="16" className="dg-grow dg-no" /><text x="144" y="50" textAnchor="middle">call duration</text>
        <line x1="78" y1="86" x2="210" y2="54" className="dg-strike" />
      </svg>)
    case 'unknown': return (
      <svg {...common}>
        <text x="60" y="76" textAnchor="middle" className="dg-big dg-fadeout">999</text>
        <path d="M100 66h34M124 56l12 10-12 10" className="dg-axis" fill="none" />
        <rect x="150" y="44" width="70" height="44" className="dg-pop dg-yes" /><text x="185" y="72" textAnchor="middle" className="dg-on-yes dg-pop">never = 1</text>
        <text x="60" y="104" textAnchor="middle">a code, not a number</text>
      </svg>)
    case 'pipeline': return (
      <svg {...common}>
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={14 + i * 34} y="40" width="28" height="34" className={`dg-no dg-fold dg-fold-${i}`} />)}
        <rect x="192" y="40" width="34" height="34" className="dg-lock" /><text x="209" y="62" textAnchor="middle" className="dg-on-ink">test</text>
        <text x="97" y="98" textAnchor="middle">each fold takes a turn as the check</text>
      </svg>)
    case 'metric': return (
      <svg {...common}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={22 + i * 25} y="34" width="17" height="44" className={`dg-sort dg-sort-${i} ${[2, 5, 7].includes(i) ? 'dg-yes' : 'dg-no'}`} />)}
        <text x="120" y="102" textAnchor="middle">score the order, not the yes or no</text>
      </svg>)
    case 'models': return (
      <svg {...common}>
        <line x1="14" y1="70" x2="226" y2="70" className="dg-axis" />
        {[[40, 0], [92, 1], [150, 2], [176, 3], [188, 4]].map(([x, i]) => <circle key={i} cx={x} cy="70" r="7" className={`dg-no dg-tune dg-tune-${i}`} />)}
        <text x="24" y="98">default</text><text x="216" y="98" textAnchor="end">tuned: five within 0.02</text>
      </svg>)
    case 'threshold': return (
      <svg {...common}>
        <rect x="14" y="48" width="212" height="26" className="dg-no" opacity="0.35" />
        <rect x="14" y="48" width="212" height="26" className="dg-yes dg-cut-fill" />
        <line x1="14" y1="38" x2="14" y2="84" className="dg-cut" />
        <text x="14" y="102">0.09</text><text x="120" y="102" textAnchor="middle">0.50</text><text x="120" y="30" textAnchor="middle">where the call list stops</text>
      </svg>)
    default: return (
      <svg {...common}>
        <rect x="14" y="44" width="150" height="30" className="dg-no" /><rect x="168" y="44" width="58" height="30" className="dg-miss dg-slide" />
        <text x="89" y="64" textAnchor="middle" className="dg-on-ink">train on earlier 80%</text><text x="197" y="64" textAnchor="middle" className="dg-on-ink dg-slide">later 20%</text>
        <text x="120" y="100" textAnchor="middle">score on calls that came afterwards</text>
      </svg>)
  }
}

/* Seven decisions along one path. Tabs follow the WAI-ARIA pattern: arrows move, Home/End jump. */
export function Decisions() {
  const [i, setI] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const d = decisions[i]
  const go = (n: number, focus = false) => {
    const k = Math.max(0, Math.min(decisions.length - 1, n))
    setI(k)
    if (focus) tabs.current[k]?.focus()
  }
  return (
    <div className="ln-dec">
      <div className="ln-path" role="tablist" aria-label="The seven decisions" style={{ ['--progress' as string]: String(i / (decisions.length - 1)) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(i + 1, true) }
          else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1, true) }
          else if (e.key === 'Home') { e.preventDefault(); go(0, true) }
          else if (e.key === 'End') { e.preventDefault(); go(decisions.length - 1, true) }
        }}>
        {decisions.map((x, k) => (
          <button key={x.id} ref={(el) => { tabs.current[k] = el }} role="tab" id={`dec-tab-${x.id}`} aria-selected={k === i} aria-controls="dec-panel"
            tabIndex={k === i ? 0 : -1} className={`ln-path-stop ${k < i ? 'is-done' : ''}`} onClick={() => go(k)}>
            <span className="ln-path-n num">{k + 1}</span><span className="ln-path-label">{x.short}</span>
          </button>
        ))}
      </div>
      <article className="ln-dec-panel" role="tabpanel" id="dec-panel" aria-labelledby={`dec-tab-${d.id}`} tabIndex={0} key={d.id}>
        <header className="ln-dec-head">
          <div>
            <h3>{d.title}</h3>
            <p className="ln-dec-fig"><span className="num">{d.figure}</span><span>{d.figureLabel}</span></p>
          </div>
          <div className="ln-dec-glyph"><Glyph id={d.id} /></div>
        </header>
        <dl className="ln-dec-body">
          <div><dt>What we did</dt><dd>{d.did}</dd></div>
          <div><dt>Why</dt><dd>{d.why}</dd></div>
          <div><dt>How it works</dt><dd>{d.how}</dd></div>
          <div><dt>What the result means</dt><dd>{d.means}</dd></div>
          <div className="ln-dec-not"><dt>What we did not choose</dt><dd>{d.notChosen}</dd></div>
        </dl>
        <footer className="ln-dec-foot">
          <button className="btn btn-ghost btn-small" onClick={() => go(i - 1)} disabled={i === 0}>Previous decision</button>
          <span className="soft" aria-live="polite">Decision {i + 1} of {decisions.length}</span>
          <button className="btn btn-ghost btn-small" onClick={() => go(i + 1)} disabled={i === decisions.length - 1}>Next decision</button>
        </footer>
      </article>
    </div>
  )
}
