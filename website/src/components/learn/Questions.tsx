import { useMemo, useState } from 'react'
import { questionGroups, questions, type QA } from './content'

export function Questions() {
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const f = filter.trim().toLowerCase()
  const shown = useMemo(() => questions.filter((x) => !f || `${x.q} ${x.a}`.toLowerCase().includes(f)), [f])
  const allOpen = shown.length > 0 && shown.every((x) => open.has(x.q))
  const toggle = (q: string, on: boolean) => setOpen((s) => { const n = new Set(s); on ? n.add(q) : n.delete(q); return n })
  return (
    <div className="ln-qa">
      <div className="ln-qa-bar">
        <label className="ln-qa-filter"><span>Filter questions</span>
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Try SMOTE, threshold, time" />
        </label>
        <button className="btn btn-ghost btn-small" onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((x) => x.q)))}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
        <span className="soft" role="status">{shown.length} of {questions.length} questions</span>
      </div>
      {shown.length === 0 && <p>No question matches "{filter}". Clear the filter to see all {questions.length}.</p>}
      {questionGroups.map((g) => {
        const qs = shown.filter((x) => x.group === g)
        if (!qs.length) return null
        return (
          <section key={g} className="ln-qa-group">
            <h3>{g}</h3>
            {qs.map((x) => (
              <details key={x.q} open={open.has(x.q)} onToggle={(e) => toggle(x.q, (e.currentTarget as HTMLDetailsElement).open)}>
                <summary>{x.q}</summary>
                <p>{x.a}</p>
              </details>
            ))}
          </section>
        )
      })}
    </div>
  )
}

/* Flash cards. Space or Enter turns the card, the arrow keys move between questions. */
export function Quiz() {
  const [order, setOrder] = useState<QA[]>(() => shuffle(questions))
  const [i, setI] = useState(0)
  const [show, setShow] = useState(false)
  const [known, setKnown] = useState(0)
  const q = order[i]
  const move = (d: number) => { setShow(false); setI((v) => (v + d + order.length) % order.length) }
  const knew = () => { setKnown((v) => v + 1); move(1) }
  const again = () => {   // put this card back near the end of the pile
    setShow(false)
    setOrder((o) => { const n = [...o]; const [c] = n.splice(i, 1); n.push(c); return n })
  }
  const restart = () => { setOrder(shuffle(questions)); setI(0); setShow(false); setKnown(0) }
  return (
    <div className="ln-quiz on-ink" onKeyDown={(e) => {
      if ((e.target as HTMLElement).closest('.ln-quiz-actions')) return
      if (e.key === 'ArrowRight') { e.preventDefault(); move(1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1) }
    }}>
      <div className="ln-quiz-top">
        <p className="ln-quiz-meta" aria-live="polite">Card {i + 1} of {order.length}, from {q.group.toLowerCase()}</p>
        <p className="ln-quiz-meta">{known} answered without looking</p>
      </div>
      <button className="ln-card" data-flipped={show} aria-pressed={show} onClick={() => setShow((v) => !v)}
        aria-label={show ? `Answer: ${q.a} Press to turn the card back.` : `Question: ${q.q} Press to see the answer.`}>
        <span className="ln-card-in">
          <span className="ln-card-face ln-card-front"><span className="ln-quiz-q">{q.q}</span><span className="ln-card-hint">Say your answer out loud, then turn the card.</span></span>
          <span className="ln-card-face ln-card-back"><span className="ln-card-a">{q.a}</span></span>
        </span>
      </button>
      <div className="ln-quiz-actions">
        <button className="btn btn-ghost btn-small" onClick={() => move(-1)}>Previous</button>
        <button className="btn btn-primary" onClick={() => setShow((v) => !v)}>{show ? 'Hide answer' : 'Show answer'}</button>
        {show && <button className="btn btn-ghost" onClick={knew}>I knew it</button>}
        {show && <button className="btn btn-ghost" onClick={again}>Ask me again later</button>}
        <button className="btn btn-ghost btn-small" onClick={() => move(1)}>Next question</button>
        <button className="btn btn-ghost btn-small" onClick={restart}>Shuffle</button>
      </div>
      <p className="ln-quiz-keys">Keyboard: Space or Enter turns the card, left and right arrows change the question.</p>
    </div>
  )
}
function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
