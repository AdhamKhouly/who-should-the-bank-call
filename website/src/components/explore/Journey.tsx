/* The data space: a scroll-driven journey. One fixed WebGL stage; each step sets a formation.
   Copy is short and sits in a narrow column; the full evidence for a chapter opens in a drawer. */
import { lazy, type ReactNode, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteFooter, SiteNav } from '../SiteNav'
import {
  atThreshold, baseline, campaign, dataset, edaLabels, fmt, limitations, models, otherModels, recommendations,
  sensitivity, testResult, threshold, timeSplit,
} from '../../data/project'
import { bodies, CHAPTERS } from './Classic'
import type { Formation, Spec } from './formations'

const Stage = lazy(() => import('./Stage'))
type ChapterId = (typeof CHAPTERS)[number][0]
const EDA_KEYS = ['poutcome', 'age_group', 'job', 'contact', 'calls', 'default'] as const

function Seg<T extends string | number | boolean>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="jr-seg" role="group" aria-label={label}>
      {options.map((o) => <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  )
}
const Fact = ({ n, children, tone }: { n: ReactNode; children: ReactNode; tone?: 'yes' | 'miss' }) => (
  <div className={`jr-fact ${tone ? `is-${tone}` : ''}`}><b className="num">{n}</b><span>{children}</span></div>
)

type StepDef = { id: string; chapter: ChapterId; evidence?: string; evidenceLabel?: string }
const STEPS: StepDef[] = [
  { id: 'intro', chapter: 'problem' },
  { id: 'problem', chapter: 'problem', evidence: 'problem' },
  { id: 'dataset', chapter: 'dataset', evidence: 'dataset' },
  { id: 'groups', chapter: 'eda', evidence: 'eda', evidenceLabel: 'Open the group chart' },
  { id: 'calendar', chapter: 'eda', evidence: 'calendar', evidenceLabel: 'Open the calendar chart' },
  { id: 'prep', chapter: 'prep', evidence: 'prep' },
  { id: 'features', chapter: 'features', evidence: 'features' },
  { id: 'method', chapter: 'method', evidence: 'method' },
  { id: 'metric', chapter: 'metric', evidence: 'metric' },
  { id: 'models', chapter: 'models', evidence: 'models' },
  { id: 'final', chapter: 'final', evidence: 'final' },
  { id: 'decision', chapter: 'decision', evidence: 'decision', evidenceLabel: 'Open the profit curve' },
  { id: 'business', chapter: 'business', evidence: 'business' },
  { id: 'importance', chapter: 'challenge', evidence: 'challenge' },
  { id: 'time', chapter: 'challenge', evidence: 'challenge' },
  { id: 'advice', chapter: 'advice' },
]
const BAND = new Set(['calendar', 'challenge'])

export default function Journey({ onFail }: { onFail: () => void }) {
  const [active, setActive] = useState(0)
  const [variable, setVariable] = useState<string>('poutcome')
  const [tuned, setTuned] = useState(false)
  const [later, setLater] = useState(false)
  const [t, setT] = useState(threshold.tuned)
  const [cut, setCut] = useState(false)
  const [view, setView] = useState<'list' | 'four'>('list')
  const [plan, setPlan] = useState<'all' | 'model' | 'random'>('all')
  const [worth, setWorth] = useState(10)
  const [fast, setFast] = useState(false)
  const [drawer, setDrawer] = useState<string | null>(null)
  const [formation, setFormation] = useState<Formation | null>(null)
  const [visible, setVisible] = useState(true)
  const [wide, setWide] = useState(() => window.innerWidth >= 1180)
  const stepEls = useRef<(HTMLElement | null)[]>([])
  const opener = useRef<HTMLElement | null>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const sliderId = useId()
  const step = STEPS[active]

  /* which step is at the reading line */
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i))
    }, { rootMargin: '-45% 0px -54% 0px' })
    stepEls.current.forEach((el) => el && io.observe(el))
    const vis = () => setVisible(!document.hidden)
    const rs = () => setWide(window.innerWidth >= 1180)
    document.addEventListener('visibilitychange', vis); window.addEventListener('resize', rs)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('resize', rs) }
  }, [])

  /* each step opens on its first beat, then plays its second beat by itself */
  useEffect(() => {
    setFast(false)
    const timers: number[] = []
    const id = STEPS[active].id
    if (id === 'models') { setTuned(false); timers.push(window.setTimeout(() => setTuned(true), 2600)) }
    if (id === 'time') { setLater(false); timers.push(window.setTimeout(() => setLater(true), 2600)) }
    if (id === 'decision') { setCut(false); setView('list'); timers.push(window.setTimeout(() => setCut(true), 2400)) }
    if (id === 'business') { setPlan('all'); timers.push(window.setTimeout(() => setPlan('model'), 2800)) }
    return () => timers.forEach(clearTimeout)
  }, [active])

  const spec: Spec = useMemo(() => {
    switch (step.id) {
      case 'intro': return { key: 'intro' }
      case 'problem': return { key: 'dialled' }
      case 'dataset': return { key: 'ribbon' }
      case 'groups': return { key: 'groups', variable }
      case 'calendar': return { key: 'calendar' }
      case 'prep': return { key: 'split' }
      case 'features': return { key: 'strands' }
      case 'method': return { key: 'pipeline' }
      case 'metric': return { key: 'allno' }
      case 'models': return { key: 'pillars', tuned }
      case 'final': return { key: 'roc' }
      case 'decision': return { key: 'cut', t, cut, view }
      case 'business': return { key: 'plans', plan }
      case 'importance': return { key: 'importance' }
      case 'time': return { key: 'timeflip', later }
      default: return { key: 'calm' }
    }
  }, [step.id, variable, tuned, later, t, cut, view, plan])

  /* evidence drawer: focus management + Escape */
  const open = useCallback((id: string, el: HTMLElement) => { opener.current = el; setDrawer(id) }, [])
  const close = useCallback(() => { setDrawer(null); opener.current?.focus() }, [])
  useEffect(() => {
    if (!drawer) return
    closeBtn.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.documentElement.style.overflow = '' }
  }, [drawer, close])

  const jump = (chapter: string) => {
    const i = STEPS.findIndex((s) => s.chapter === chapter && s.id !== 'intro')
    stepEls.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const r = atThreshold(t)
  const sens = sensitivity.find((s) => s.worth === worth)!
  const plans = { all: campaign.all, model: campaign.model, random: campaign.random }

  const legend: Record<string, ReactNode> = {
    intro: <>Each point is one of the {fmt.int(dataset.test)} calls in our held-out test set. <i className="jr-key yes" />Yellow ended in a subscription.</>,
    problem: <>The {fmt.int(dataset.test)} test-set calls in the order the bank dialled them. <i className="jr-key yes" />Yellow ended in a subscription: 928 of them.</>,
    dataset: <>The whole file in date order. Each point stands for about five calls. The yellow share in each stretch follows the real subscription rate there (training rows).</>,
    groups: <>A proportional picture: each block is 100% of one group and the yellow level is that group's subscription rate. Training set, {fmt.int(dataset.train)} clients. Not individual clients.</>,
    calendar: <>The same file in date order, 21 blocks of 2,000 rows. Yellow rises to each block's subscription rate; the blue line is the 3-month Euribor on its own scale (0 to 6%). Training rows.</>,
    prep: <>Each point stands for about five clients. The split is random and stratified, so both sides keep the 11.3% yellow share.</>,
    features: <>A diagram: each strand is one of the 62 model inputs after encoding. The 15 lit strands show how many SelectKBest needs to match all 62. 5-fold cross-validation, training set.</>,
    method: <>A diagram of the workflow. The points are the calls passing through seven stages; only the last stage touches the test set.</>,
    metric: <>The {fmt.int(dataset.test)} test-set calls, sorted by what actually happened. Saying no to everyone is right for every blue point and wrong for every coral one.</>,
    models: <>A diagram: pillar height is 5-fold cross-validated ROC AUC on the training set, starting at 0.5 (random ranking).</>,
    final: <>The {fmt.int(dataset.test)} test calls walked in score order: a subscriber steps up, a non-subscriber steps right. The path they trace is the ROC curve.</>,
    decision: <>The {fmt.int(dataset.test)} test calls, best score first. Faded points are skipped. <i className="jr-key miss" />Coral points are subscribers the bank would miss.</>,
    business: <>The {fmt.int(dataset.test)} test clients replayed as one campaign. Lit points are calls made; <i className="jr-key miss" />coral are subscribers not reached. Profit is in call-costs and the subscription value is an assumption; talk time uses the real call durations.</>,
    importance: <>A diagram: pillar height is the drop in test ROC AUC when that column is shuffled (10 repeats). <i className="jr-key yes" />Yellow pillars are economy and calendar columns.</>,
    time: <>A diagram: pillar height is ROC AUC above 0.5. First on the random split (5-fold CV), then refit on the earliest 80% of rows and scored on the latest 20%.</>,
    advice: <>The test-set call list as we would hand it to the campaign manager: ranked, and cut at 0.09.</>,
  }

  const copy: Record<string, ReactNode> = {
    intro: (<>
      <p className="jr-kicker">Explore the project</p>
      <h1>From 41,188 phone calls to a shorter call list</h1>
      <p className="jr-lede">Scroll, and the calls rearrange themselves into every finding of the project: the problem, the data, the models, the decision, and the part we could not fix.</p>
      <p className="jr-hint" aria-hidden="true"><span />Scroll to begin</p>
    </>),
    problem: (<>
      <h2>Nine calls in ten ended in a no</h2>
      <p>A Portuguese bank sold term deposits by phone. Most of the call centre's hours went to people who were never going to subscribe.</p>
      <div className="jr-facts"><Fact n={`${(100 - dataset.yesRate).toFixed(0)}%`}>of calls ended without a subscription</Fact></div>
      <p><strong>Who cares:</strong> the campaign manager, with a fixed number of agents and one decision every morning.</p>
      <p><strong>What we predict:</strong> before the call, will this client subscribe? We rank the list by that probability and call from the top.</p>
      <p className="jr-aside">Prediction, not explanation. Nothing here says that changing something causes more subscriptions.</p>
    </>),
    dataset: (<>
      <h2>One bank, three campaign years, and a financial crisis in the middle</h2>
      <p>{dataset.name}, documented by {dataset.citation}: real calls from {dataset.period}, with five economic indicators from Banco de Portugal.</p>
      <div className="jr-facts">
        <Fact n={fmt.int(dataset.rows)}>calls, one row per client</Fact>
        <Fact n={dataset.inputsUsed}>inputs known before dialling</Fact>
        <Fact n={`${dataset.yesRate.toFixed(1)}%`} tone="yes">subscribed</Fact>
      </div>
      <p>Watch the far end of the file. The yellow thickens there.</p>
    </>),
    groups: (<>
      <h2>A few groups say yes far more often, but they are small</h2>
      <p>Before any model, on the training clients only. Pick a column and the calls regroup.</p>
      <Seg label="Group the clients by" value={variable} onChange={(v) => setVariable(v)} options={EDA_KEYS.map((k) => ({ value: k as string, label: edaLabels[k].title }))} />
      <p className="jr-say" aria-live="polite">{edaLabels[variable].note}</p>
      <p className="jr-aside">Overall, 11.3% subscribe. These are associations, not causes.</p>
    </>),
    calendar: (<>
      <h2>The strongest pattern is the calendar, not the client</h2>
      <p>The file is in date order, so its length works as a rough clock. This is the picture that shaped the project.</p>
      <div className="jr-facts">
        <Fact n="under 8%">say yes in the first 24,000 rows, with the Euribor near 5%</Fact>
        <Fact n="about 50%" tone="yes">say yes in the last blocks, after rates collapse to about 1%</Fact>
      </div>
      <p className="jr-aside">We cannot say why. We can say that a model trained on one period may not carry to the next.</p>
    </>),
    prep: (<>
      <h2>Four cleaning rules, then a sealed test set</h2>
      <ul className="jr-list">
        <li><b>Dropped call duration.</b> It is only known after the call ends. Using it would be leakage.</li>
        <li><b>Turned the 999 code into a flag.</b> "Never contacted before" is not a very long wait.</li>
        <li><b>Removed {dataset.duplicates} exact duplicates.</b></li>
        <li><b>Kept "unknown" as a category.</b> Not knowing is itself a signal.</li>
      </ul>
      <p>Each rule looks at one row at a time, so none can leak. Then one client in five is set aside.</p>
    </>),
    features: (<>
      <h2>Nineteen columns become sixty-two inputs, and most are optional</h2>
      <p>Numbers are scaled and categories are one-hot encoded, inside the pipeline. Then we asked whether the models need them all.</p>
      <div className="jr-facts"><Fact n="0.790" tone="yes">with 15 selected inputs</Fact><Fact n="0.791">with all 62</Fact></div>
      <p>Lasso agrees with SelectKBest. Nothing to gain, so we kept everything.</p>
    </>),
    method: (<>
      <h2>One pipeline from raw rows to a call decision</h2>
      <p>Clean, split, preprocess, compare, tune, decide, test. Everything that learns lives inside the pipeline and is refit in every cross-validation fold, so no validation row ever influences training.</p>
      <p>The test set stays closed until stage seven, and is opened once.</p>
    </>),
    metric: (<>
      <h2>Accuracy would have fooled us</h2>
      <div className="jr-facts">
        <Fact n={`${baseline.nullAccuracy}%`}>accurate, by saying no to everyone. It finds nobody.</Fact>
        <Fact n={`${baseline.lrAccuracy.toFixed(1)}%`}>for default logistic regression. Barely better.</Fact>
      </div>
      <p>The bank ranks clients and calls from the top, so we score the ranking with <strong>ROC AUC</strong>: the chance a random subscriber is scored above a random non-subscriber.</p>
      <p>Numbers to beat: {fmt.auc(baseline.nullAuc)} and {fmt.auc(baseline.lrAuc)} ± {baseline.lrAucStd.toFixed(3)}.</p>
    </>),
    models: (<>
      <h2>Tuning rescued the models that overfit</h2>
      <p>Seven models, the same preprocessing, the same five folds. With default settings the tree and kNN overfit badly.</p>
      <Seg label="Settings" value={tuned} onChange={setTuned} options={[{ value: false, label: 'Default settings' }, { value: true, label: 'Tuned' }]} />
      <p className="jr-say" aria-live="polite">{tuned
        ? <>After tuning, five very different models finish within 0.02. Boosting leads at {fmt.auc(models[0].tuned)}, but its lead over the forest is inside the fold-to-fold noise (0.010).</>
        : <>Decision tree {fmt.auc(models[2].def)}, kNN {fmt.auc(models[4].def)}: far below logistic regression at {fmt.auc(models[3].def)}.</>}</p>
      <p className="jr-small">Also tried: {otherModels.map((m) => `${m.name} ${fmt.auc(m.auc)}`).join(', ')}.</p>
    </>),
    final: (<>
      <h2>The test set, opened once</h2>
      <div className="jr-facts">
        <Fact n={fmt.auc(testResult.auc)} tone="yes">ROC AUC on clients the model had never seen</Fact>
        <Fact n={fmt.auc(testResult.cvAuc)}>promised by cross-validation, so it was honest</Fact>
        <Fact n={fmt.auc(testResult.trainAuc)}>on the training data: overfitting is mild</Fact>
      </div>
      <p>Over 20 bootstrap refits boosting beats logistic regression every time, by {testResult.bootstrap.diff} on average. Consistent, but small. Hold on to that gap.</p>
    </>),
    decision: (<>
      <h2>A ranking is not a decision</h2>
      <p>We assume a call costs 1 and a subscription is worth {threshold.saleValue} calls, so it pays to call anyone above 0.10. Cross-validation picks 0.09.</p>
      <label className="jr-slider" htmlFor={sliderId}><span>Call when P(yes) is at least</span><output className="num">{t.toFixed(2)}</output></label>
      <input id={sliderId} type="range" min={0.01} max={0.6} step={0.01} value={t}
        onChange={(e) => { setFast(true); setCut(true); setT(Number(e.target.value)) }}
        aria-valuetext={`Threshold ${t.toFixed(2)}: ${r.called} calls, ${r.tp} subscribers reached`} />
      <div className="jr-row">
        <Seg label="Threshold presets" value={t} onChange={(v) => { setFast(false); setCut(true); setT(v) }} options={[{ value: threshold.tuned, label: 'Ours, 0.09' }, { value: 0.5, label: 'Default, 0.50' }]} />
        <Seg label="Arrange the calls as" value={view} onChange={(v) => { setFast(false); setCut(true); setView(v) }} options={[{ value: 'list' as const, label: 'Ranked list' }, { value: 'four' as const, label: 'Four outcomes' }]} />
      </div>
      <dl className="jr-readout" aria-live="polite">
        <div><dt>Calls made</dt><dd>{fmt.int(r.called)}</dd></div>
        <div><dt>Subscribers reached</dt><dd className="yes">{fmt.int(r.tp)}</dd></div>
        <div><dt>Subscribers missed</dt><dd className="miss">{fmt.int(r.fn)}</dd></div>
        <div><dt>Wasted calls</dt><dd>{fmt.int(r.fp)}</dd></div>
        <div><dt>Hit rate</dt><dd>{(r.precision * 100).toFixed(1)}%</dd></div>
        <div><dt>Accuracy</dt><dd>{(r.accuracy * 100).toFixed(1)}%</dd></div>
      </dl>
      <p className="jr-small">Real test-set results at the threshold you choose. Accuracy peaks when almost nobody is called, which is why it is the wrong yardstick.</p>
    </>),
    business: (<>
      <h2>A quarter of the calls, two thirds of the subscribers</h2>
            <Seg label="Campaign plan" value={plan} onChange={setPlan} options={[{ value: 'all' as const, label: 'Call everyone' }, { value: 'model' as const, label: 'Follow the model' }, { value: 'random' as const, label: 'Same calls, at random' }]} />
      <div className="jr-facts" aria-live="polite">
        <Fact n={fmt.int(plans[plan].calls)}>calls</Fact>
        <Fact n={plans[plan].subs} tone="yes">subscribers</Fact>
        <Fact n={`${plans[plan].hit}%`}>hit rate, {plans[plan].hours} hours on the phone</Fact>
      </div>
      <p className="jr-say">{plan === 'all' ? 'What the bank actually did.' : plan === 'model' ? <>{fmt.int(campaign.callsSaved)} fewer calls and about {campaign.hoursSaved} fewer hours. The honest cost: <span className="miss">{campaign.missed} subscribers missed</span>.</> : <>Not just fewer calls: the model finds {campaign.lift} times as many subscribers as the same effort at random.</>}</p>
      <div className="jr-worth">
        <span>If a subscription is worth</span>
        <Seg label="Subscription worth, in call-costs" value={worth} onChange={setWorth} options={sensitivity.map((s) => ({ value: s.worth, label: `${s.worth} calls` }))} />
        <p aria-live="polite">the model calls {sens.called}% of the list and earns <b className="yes">{fmt.int(sens.model)}</b>, against <b className={sens.all < 0 ? 'miss' : ''}>{sens.all < 0 ? `−${fmt.int(-sens.all)}` : fmt.int(sens.all)}</b> for calling everyone.</p>
      </div>
    </>),
    importance: (<>
      <h2>The model learned when to call more than whom to call</h2>
      <p>We shuffled each column on the test set and measured how far the AUC falls. The tall pillars are economy and calendar columns.</p>
      <p>They are identical for everyone called in the same weeks, so they cannot separate two clients on today's list. Age, job, marital status, education and loans each matter less than 0.001.</p>
      <p>Which made us ask: does this model survive into the future?</p>
    </>),
    time: (<>
      <h2>Train on the past, score the future: the ranking flips</h2>
      <Seg label="Evaluation" value={later} onChange={setLater} options={[{ value: false, label: 'Random split' }, { value: true, label: 'Later 20% of calls' }]} />
      <p className="jr-say" aria-live="polite">{later
        ? <>Boosting collapses to <span className="miss">{fmt.auc(timeSplit.models[0].later)}</span>. Logistic regression holds {fmt.auc(timeSplit.models[2].later)}. The winner becomes the loser.</>
        : <>On a random split: boosting {fmt.auc(timeSplit.models[0].random)}, forest {fmt.auc(timeSplit.models[1].random)}, logistic regression {fmt.auc(timeSplit.models[2].random)}.</>}</p>
      <p>Later Euribor ({timeSplit.later.euribor}) is below anything in training ({timeSplit.earlier.euribor}), and trees cannot split beyond values they have seen. Dropping the economy columns gives {timeSplit.withoutPeriodColumns.later} on later calls: better, still below logistic regression.</p>
      <p className="jr-verdict">We measured it. We could not fix it.</p>
      <p className="jr-small">A diagnostic, not a clean future test: settings were tuned on a random split that includes later rows.</p>
    </>),
    advice: (<>
      <h2>What we would tell the bank</h2>
      <ol className="jr-recs">{recommendations.map((x, i) => <li key={x.title}><span className="num">{i + 1}</span><div><b>{x.title}</b> {x.detail}</div></li>)}</ol>
      <h3>Limitations</h3>
      <ul className="jr-list jr-limits">{limitations.map((l) => <li key={l}>{l}</li>)}</ul>
      <div className="jr-next">
        <Link className="btn btn-ghost" to="/learn">Learn the project</Link>
        <a className="btn btn-primary" href="/present">Start presentation</a>
      </div>
    </>),
  }

  return (
    <div className="journey on-ink">
      <SiteNav onInk />
      <main id="main">
        <div className="jr-world">
          <div className="jr-stage" aria-hidden="true">
            <Suspense fallback={<div className="jr-loading"><span>Loading 8,236 calls</span></div>}>
              <Stage spec={spec} fast={fast} shift={wide ? 0.17 : 0.19} running={visible && !drawer} formation={formation} onFormation={setFormation} onFail={onFail} />
            </Suspense>
          </div>

          <nav className="jr-rail" aria-label="Chapters">
            <ol>
              {CHAPTERS.map(([id, name], i) => (
                <li key={id}><button type="button" aria-current={step.chapter === id && step.id !== 'intro' ? 'step' : undefined} onClick={() => jump(id)}>
                  <span className="jr-rail-n">{String(i + 1).padStart(2, '0')}</span><span className="jr-rail-name">{name}</span></button></li>
              ))}
            </ol>
          </nav>

          <div className="jr-steps">
            {STEPS.map((s, i) => (
              <section key={s.id} className={`jr-step jr-step-${s.id} ${i === active ? 'is-active' : ''}`} data-i={i} ref={(el) => { stepEls.current[i] = el }} aria-label={s.id === 'intro' ? 'Introduction' : CHAPTERS.find(([c]) => c === s.chapter)![1]}>
                <div className="jr-copy">
                  {s.id !== 'intro' && <p className="jr-chapter"><span>{String(CHAPTERS.findIndex(([c]) => c === s.chapter) + 1).padStart(2, '0')}</span>{CHAPTERS.find(([c]) => c === s.chapter)![1]}</p>}
                  {copy[s.id]}
                  {s.evidence && <button type="button" className="jr-evidence" onClick={(e) => open(s.evidence!, e.currentTarget)}>{s.evidenceLabel ?? 'Open the evidence'}</button>}
                </div>
              </section>
            ))}
          </div>

          <p className="jr-legend" key={step.id}><span>{legend[step.id]}</span></p>
        </div>
      </main>

      {drawer && (
        <div className="jr-drawer-wrap" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
          <div className="jr-drawer explore" role="dialog" aria-modal="true" aria-label="Evidence for this chapter">
            <header><p>The evidence, from our notebook</p><button type="button" ref={closeBtn} onClick={close}>Close</button></header>
            <div className={BAND.has(drawer) ? 'jr-drawer-band on-ink' : 'jr-drawer-body'}>
              <div className="ex-ch-in">{bodies[drawer]()}</div>
            </div>
          </div>
        </div>
      )}
      <SiteFooter />
    </div>
  )
}

