import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteFooter, SiteNav } from '../components/SiteNav'
import { CallField } from '../components/CallField'
import { Decisions } from '../components/learn/Decisions'
import { AccuracyStation } from '../components/learn/AccuracyStation'
import { ThresholdDemo } from '../components/learn/ThresholdDemo'
import { CostStation } from '../components/learn/CostStation'
import { RaceStation } from '../components/learn/RaceStation'
import { TreeStation } from '../components/learn/TreeStation'
import { ForestStation } from '../components/learn/ForestStation'
import { KnnDemo } from '../components/learn/KnnDemo'
import { ExtrapolateDemo } from '../components/learn/ExtrapolateDemo'
import { Questions, Quiz } from '../components/learn/Questions'
import { glossary, questions } from '../components/learn/content'
import { campaign, dataset, fmt, recommendations, testResult, threshold, timeSplit } from '../data/project'
import './learn.css'

const STATIONS = [
  { id: 'st-accuracy', label: 'Why accuracy misleads', real: true },
  { id: 'st-threshold', label: 'Threshold, precision and recall', real: true },
  { id: 'st-cost', label: 'What a call costs', real: true },
  { id: 'st-race', label: 'Random versus ranked', real: true },
  { id: 'st-tree', label: 'How a decision tree decides', real: false },
  { id: 'st-forest', label: 'How a random forest votes', real: false },
  { id: 'st-knn', label: 'Why default kNN overfit', real: false },
  { id: 'st-time', label: 'Why the winner lost later', real: false },
]
const SECTIONS = [
  { id: 'minute', label: 'The project in one minute' },
  { id: 'decisions', label: 'The story in seven decisions' },
  { id: 'lab', label: 'The lab: eight stations' },
  { id: 'glossary', label: 'Glossary in plain words' },
  { id: 'questions', label: 'Questions the professor may ask' },
  { id: 'quiz', label: 'Quiz me' },
]
/* Where each glossary term can be seen working. */
const SEE: Record<string, { href: string; label: string }> = {
  Leakage: { href: '#decisions', label: 'decision 1' },
  Pipeline: { href: '#decisions', label: 'decision 3' },
  'Cross-validation': { href: '#decisions', label: 'decision 3' },
  'ROC AUC': { href: '#st-threshold', label: 'station 2' },
  Precision: { href: '#st-threshold', label: 'station 2' },
  Recall: { href: '#st-threshold', label: 'station 2' },
  Threshold: { href: '#st-cost', label: 'station 3' },
  Overfitting: { href: '#st-tree', label: 'station 5' },
  Bootstrap: { href: '#st-forest', label: 'station 6' },
  'Class weights': { href: '#st-accuracy', label: 'station 1' },
}

function useActive(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(e.target.id) }, { rootMargin: '-25% 0px -65% 0px' })
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el) })
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return active
}

export default function Learn() {
  const active = useActive([...SECTIONS.map((s) => s.id), ...STATIONS.map((s) => s.id)])
  const inLab = active === 'lab' || active.startsWith('st-')
  const gbT = timeSplit.models[0], lrT = timeSplit.models[2]
  const [sorted, setSorted] = useState(false)
  useEffect(() => { document.title = 'Learn the project · Who should the bank call?'; const t = window.setTimeout(() => setSorted(true), 900); return () => clearTimeout(t) }, [])
  const minute = [
    { fig: '89%', text: <>of the bank's calls ended without a subscription. The campaign manager has a fixed number of agents and has to choose whom they call.</> },
    { fig: fmt.int(dataset.rows), text: <>past calls from one Portuguese bank, {dataset.period}. Before a call is made, we predict whether the client will subscribe to a term deposit, and use that probability to sort the call list.</> },
    { fig: '7', text: <>kinds of model, compared fairly: same pipeline, same five folds, judged on ROC AUC. We dropped call duration because it is only known after the call.</> },
    { fig: fmt.auc(testResult.auc), text: <>ROC AUC for tuned gradient boosting on {fmt.int(dataset.test)} clients it had never seen. Cross-validation had promised {fmt.auc(testResult.cvAuc)}, so the estimate was honest.</> },
    { fig: fmt.int(campaign.model.calls), text: <>calls instead of {fmt.int(campaign.all.calls)} when we call above a score of {threshold.tuned.toFixed(2)}. That reaches {campaign.model.subs} of {campaign.all.subs} subscribers ({campaign.kept}%) and misses {campaign.missed}.</> },
    { fig: fmt.auc(gbT.later), text: <>is where boosting lands when trained on earlier calls and scored on later ones. The model mostly learned when to call, from economy columns. Logistic regression holds {fmt.auc(lrT.later)}.</> },
  ]
  return (
    <>
      <SiteNav />
      <main id="main" className="ln">
        <header className="ln-hero on-ink">
          <div className="page ln-hero-in">
            <div>
              <h1>Learn the project</h1>
              <p className="ln-lead">A lab for the three of us. Read the story once, then put your hands on it: move the threshold, change what a call costs, grow a tree until it memorises, and let the flash cards ask what the professor might.</p>
              <p className="ln-hero-links"><a className="btn btn-primary" href="#lab">Go to the lab</a><a className="btn btn-ghost" href="#quiz">Quiz me</a></p>
            </div>
            <figure className="ln-hero-field">
              <CallField sorted={sorted} reveal label="The 8,236 test-set calls, first in the order dialled, then sorted by the model's score." />
              <figcaption>{sorted ? 'The same 8,236 test calls, sorted by the model. That reordering is the whole project.' : '8,236 test calls in the order the bank dialled. Yellow said yes.'}</figcaption>
            </figure>
          </div>
        </header>

        <div className="ln-body page">
          <nav className="ln-index" aria-label="On this page">
            <p>On this page</p>
            <ol>
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} aria-current={active === s.id || (s.id === 'lab' && inLab) ? 'true' : undefined}>{s.label}</a>
                  {s.id === 'lab' && (
                    <ol className="ln-index-sub">
                      {STATIONS.map((st, k) => <li key={st.id}><a href={`#${st.id}`} aria-current={active === st.id ? 'true' : undefined}><span>{k + 1}</span>{st.label}</a></li>)}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          </nav>

          <div className="ln-content">
            <section id="minute" className="ln-sec">
              <h2>The project in one minute</h2>
              <ol className="ln-minute">
                {minute.map((x) => <li key={x.fig}><span className="num">{x.fig}</span><p>{x.text}</p></li>)}
              </ol>
              <p className="ln-advice"><strong>What we would tell the bank.</strong> {recommendations.map((r) => r.title).join(' ')} And remember the limits: one bank, one crisis, assumed costs, prediction and not causation.</p>
            </section>

            <section id="decisions" className="ln-sec">
              <h2>The story in seven decisions</h2>
              <p>The project is a chain of seven choices. For each one, know what we did, why, how it works, what came out, and what we turned down.</p>
              <Decisions />
            </section>

            <section id="lab" className="ln-sec ln-lab">
              <h2>The lab: eight stations</h2>
              <p>Stations 1 to 4 run on our real test-set results. Stations 5 to 8 are toys built on invented points to show how a method behaves, and each one says so.</p>
              <p className="ln-lab-key"><span className="tag tag-real">Project result</span> the team's saved predictions and reported figures <span className="tag tag-illustrative">Illustration, not project data</span> invented points for teaching</p>
              <AccuracyStation />
              <ThresholdDemo />
              <CostStation />
              <RaceStation />
              <TreeStation />
              <ForestStation />
              <KnnDemo />
              <ExtrapolateDemo />
            </section>

            <section id="glossary" className="ln-sec">
              <h2>Glossary in plain words</h2>
              <dl className="ln-gloss">
                {glossary.map((g) => (
                  <div key={g.term}>
                    <dt>{g.term}</dt>
                    <dd>{g.plain}{SEE[g.term] && <> <a href={SEE[g.term].href}>See it at {SEE[g.term].label}</a></>}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section id="questions" className="ln-sec">
              <h2>Questions the professor may ask</h2>
              <p>{questions.length} questions with short answers. Learn the idea and the one number that backs it, in your own words.</p>
              <Questions />
            </section>
          </div>
        </div>

        <section id="quiz" className="ln-quizband on-ink">
          <div className="page">
            <h2>Quiz me</h2>
            <p className="ln-quiz-lead">One card at a time, shuffled. Answer aloud before you turn it over.</p>
            <Quiz />
          </div>
        </section>

        <section className="ln-next page">
          <h2>Where to go next</h2>
          <p>See every chart and result in context, or rehearse with the team's slides and the optional narration.</p>
          <div className="ln-presets">
            <a className="btn btn-primary" href="/present">Start presentation</a>
            <Link className="btn btn-ghost" to="/explore">Explore the project</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
