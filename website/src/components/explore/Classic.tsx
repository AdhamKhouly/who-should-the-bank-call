import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteFooter, SiteNav } from '../SiteNav'
import { Plate } from '../charts'
import {
  BootstrapStrip, CalendarChart, CampaignBars, DepositChart, EdaExplorer, GainsChart, ImportanceBars, ModelCompare,
  Photo, Pipeline, ProfitCurve, RocChart, SelectionChart, Sensitivity, Stat, ThresholdLab, TimeSplit,
} from './parts'
import {
  baseline, campaign, dataset, didNotHelp, ecb, fmt, imbalance, limitations, otherModels, preprocessingTests,
  recommendations, testResult, threshold, timeSplit,
} from '../../data/project'

export const CHAPTERS = [
  ['problem', 'The business problem'],
  ['dataset', 'The dataset'],
  ['eda', 'What the data shows'],
  ['prep', 'Data preparation'],
  ['features', 'Features and selection'],
  ['method', 'How we worked'],
  ['metric', 'How we kept score'],
  ['models', 'Model comparison'],
  ['final', 'The final model'],
  ['decision', 'From score to decision'],
  ['business', 'What it means for the bank'],
  ['challenge', 'Our biggest challenge'],
  ['advice', 'Advice and limits'],
] as const

const noRate = (100 - dataset.yesRate).toFixed(0)

/* Chapter bodies: used stacked on the classic page and inside the evidence drawer of the 3D journey. */
export const bodies: Record<string, () => ReactNode> = {
  problem: () => (<>
              <div className="ex-split ex-split-photo">
                <div>
                  <div className="ex-bignum"><span className="num">{noRate}%</span><span>of calls ended without a subscription</span></div>
                  <h3>Who cares</h3>
                  <p>The campaign manager. They have a fixed number of agents and one decision that matters every morning: whom do those agents call?</p>
                  <h3>What we predict</h3>
                  <p>Before the call is made, will this client subscribe, yes or no? We turn that into a probability, rank the list by it, and call from the top.</p>
                  <p className="ex-aside">This is prediction, not explanation. Nothing on this page should be read as "changing this causes more subscriptions".</p>
                </div>
                <Photo src="/assets/img/callcentre.webp" ratio="4 / 5" alt="Rows of call-centre cubicles running to the far end of a long room, agents in headsets seen from behind." />
              </div>
  </>),
  dataset: () => (<>
              <Photo className="ex-photo-wide" src="/assets/img/lisbon-bank.webp" ratio="21 / 8" position="center 40%" alt="The Rua Augusta arch and arcaded buildings on Praça do Comércio in Lisbon, with one person crossing the empty square." />
              <div className="ex-stats">
                <Stat value={fmt.int(dataset.rows)}>calls, one row per client's last contact</Stat>
                <Stat value={dataset.inputsUsed}>inputs known before dialling</Stat>
                <Stat value={`${dataset.yesRate.toFixed(1)}%`} tone="yes">subscribed: {fmt.int(dataset.yes)} yes against {fmt.int(dataset.no)} no</Stat>
              </div>
              <div className="ex-groups">
                {dataset.groups.map((g) => (
                  <div key={g.name} className={g.name === 'Economy' ? 'is-economy' : ''}>
                    <h3>{g.name}</h3>
                    <ul>{g.columns.map((c) => <li key={c}>{c}</li>)}</ul>
                    {g.name === 'Economy' && <p>Identical for everyone called in the same period. Remember this group; it comes back in chapter 12.</p>}
                  </div>
                ))}
              </div>
              <div className="ex-split ex-split-wide-left">
                <div className="ex-tablewrap">
                  <table className="ex-table">
                    <caption>Selected summary statistics, full dataset</caption>
                    <thead><tr><th scope="col">Variable</th><th scope="col">Mean</th><th scope="col">Median</th><th scope="col">Range</th></tr></thead>
                    <tbody>{dataset.summary.map((s) => <tr key={s.variable}><th scope="row">{s.variable}</th><td>{s.mean}</td><td>{s.median}</td><td>{s.range}</td></tr>)}</tbody>
                  </table>
                </div>
                <div>
                  <h3>No empty cells, but plenty of "unknown"</h3>
                  <p>Six text columns use the word "unknown" where information is missing. Credit default is the big one.</p>
                  <ul className="ex-unknowns">
                    {dataset.unknowns.map((u) => <li key={u.column}><span>{u.column}</span><i style={{ width: `${(u.n / dataset.unknowns[0].n) * 100}%` }} /><b>{fmt.int(u.n)}</b></li>)}
                  </ul>
                </div>
              </div>
  </>),
  eda: () => (<>
              <EdaExplorer />
  </>),
  prep: () => (<>
              <ol className="ex-rules">
                <li><span className="num">−1</span><div><h3>Dropped call duration</h3><p>It is the strongest predictor in the file, and it is only known after the call ends. Every zero-second call is a no. A model that decides before dialling cannot use it. That would be leakage.</p></div></li>
                <li><span className="num">999</span><div><h3>Replaced a code with a flag</h3><p>pdays uses 999 for "never contacted before" in {fmt.int(dataset.pdays999)} rows. As a number it would look like a very long wait, so it became a yes or no column: contacted before.</p></div></li>
                <li><span className="num">{dataset.duplicates}</span><div><h3>Removed exact duplicates</h3><p>{fmt.int(dataset.rows)} rows became {fmt.int(dataset.rowsAfterCleaning)}.</p></div></li>
                <li><span className="num">?</span><div><h3>Kept "unknown" as its own category</h3><p>Clients whose default status is unknown subscribe 5.2% of the time against 12.9% for "no". Not knowing is itself a signal, so we did not paper over it.</p></div></li>
              </ol>
              <div className="ex-splitbar" role="img" aria-label={`80/20 stratified split: ${fmt.int(dataset.train)} training clients and ${fmt.int(dataset.test)} test clients`}>
                <div className="ex-splitbar-train"><b>{fmt.int(dataset.train)}</b> training clients: every chart, comparison and setting</div>
                <div className="ex-splitbar-test"><b>{fmt.int(dataset.test)}</b> test, opened once</div>
              </div>
              <p className="soft ex-fine">An 80/20 split, stratified so both parts keep the 11.3% subscription rate.</p>
  </>),
  features: () => (<>
              <div className="ex-split ex-split-wide-left">
                <SelectionChart />
                <div>
                  <h3>Nothing to gain, so we kept everything</h3>
                  <p>Two different methods agree. With a strong lasso penalty, five inputs survive and already score 0.773. SelectKBest reaches 0.790 with 15 inputs, against 0.791 with all 62.</p>
                  <p>The inputs that survive are mostly about the period (employment, Euribor), earlier contact and contact type.</p>
                  <h3>Two preprocessing choices we tested</h3>
                  <div className="ex-tablewrap">
                    <table className="ex-table">
                      <caption>5-fold CV ROC AUC, training set</caption>
                      <thead><tr><th scope="col">Variant</th><th scope="col">Logistic</th><th scope="col">kNN (k = 25)</th></tr></thead>
                      <tbody>{preprocessingTests.map((p) => <tr key={p.variant}><th scope="row">{p.variant}</th><td>{p.logistic?.toFixed(3) ?? 'not run'}</td><td>{p.knn.toFixed(3)}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <p className="soft ex-fine">Imputing "unknown" and skipping the scaler both make kNN worse, so we kept our pipeline.</p>
                </div>
              </div>
  </>),
  method: () => (<>
              <Pipeline />
              <div className="ex-callout">
                <span className="num">5<small>folds</small></span>
                <p>The scaler, the encoder and the samplers are refit inside every cross-validation fold, so no validation row ever influences training. The test set stays closed until stage seven.</p>
              </div>
  </>),
  metric: () => (<>
              <div className="ex-versus">
                <div><span className="num">{baseline.nullAccuracy}%</span><p>accuracy from predicting "no" for everyone. It finds nobody.</p></div>
                <div><span className="num">{baseline.lrAccuracy.toFixed(1)}%</span><p>accuracy of default logistic regression. Barely better, on a metric that rewards saying no.</p></div>
                <div className="is-pick"><h3>So we score the ranking</h3><p>The bank ranks clients and calls from the top, so we judge the order with <strong>ROC AUC</strong>: the chance that a random subscriber is scored above a random non-subscriber. It needs no cut-off.</p>
                  <p>Numbers to beat: <strong>{baseline.nullAuc.toFixed(3)}</strong> for the null model and <strong>{baseline.lrAuc.toFixed(3)} ± {baseline.lrAucStd.toFixed(3)}</strong> for default logistic regression.</p></div>
              </div>
  </>),
  models: () => (<>
              <ModelCompare />
              <div className="ex-split">
                <div>
                  <h3>Also tried</h3>
                  <ul className="ex-also">{otherModels.map((m) => <li key={m.name}><b>{m.auc.toFixed(3)}</b><span><strong>{m.name}</strong> {m.note}</span></li>)}</ul>
                  <p className="soft ex-fine">Gradient boosting's lead over the forest (0.004) is inside the fold-to-fold noise (0.010). Five very different models land in the same place.</p>
                </div>
                <div>
                  <h3>Four ideas from class that did not improve the ranking</h3>
                  <dl className="ex-nohelp">{didNotHelp.map((d) => <div key={d.idea}><dt>{d.idea}<b>{d.figure}</b></dt><dd>{d.detail}</dd></div>)}</dl>
                </div>
              </div>
              <div className="ex-tablewrap">
                <table className="ex-table">
                  <caption>Class-imbalance fixes with logistic regression, 5-fold CV on the training set. They trade precision for recall; the ranking does not move.</caption>
                  <thead><tr><th scope="col">Method</th><th scope="col">ROC AUC</th><th scope="col">Balanced accuracy</th><th scope="col">Recall</th><th scope="col">Precision</th></tr></thead>
                  <tbody>{imbalance.map((r) => <tr key={r.method}><th scope="row">{r.method}</th><td>{r.auc.toFixed(3)}</td><td>{r.balAcc.toFixed(3)}</td><td>{r.recall.toFixed(3)}</td><td>{r.precision.toFixed(3)}</td></tr>)}</tbody>
                </table>
              </div>
  </>),
  final: () => (<>
              <div className="ex-stats">
                <Stat value={fmt.auc(testResult.auc)} tone="yes">ROC AUC on the held-out test set</Stat>
                <Stat value={fmt.auc(testResult.cvAuc)}>promised by 5-fold cross-validation, so it was honest</Stat>
                <Stat value={fmt.auc(testResult.trainAuc)}>on the training data itself: overfitting is mild</Stat>
              </div>
              <div className="ex-split ex-split-wide-left">
                <RocChart />
                <div className="ex-stack">
                  <BootstrapStrip />
                  <p>Is boosting really better than logistic regression? Slightly. It is ahead in {testResult.bootstrap.gbAhead} paired refits, but by less than one AUC point. Hold on to that small gap; it matters in chapter 12.</p>
                </div>
              </div>
  </>),
  decision: () => (<>
              <div className="ex-split ex-split-wide-left">
                <ProfitCurve />
                <div>
                  <div className="ex-formula"><span>Call if</span><b>P(yes) <span className="ex-x">×</span> {threshold.saleValue} &gt; {threshold.callCost}</b><span>so the analytic threshold is {threshold.analytic.toFixed(2)}</span></div>
                  <p>Tuning the threshold by cross-validation gives {threshold.tuned.toFixed(2)}, so the arithmetic and the search agree. Profit per client is {threshold.profitTuned} there, {threshold.profitDefault} at the default 0.50, and {threshold.profitCallAll} for calling everyone.</p>
                  <p>The curve is flat near its peak. Anything from {threshold.flatFrom.toFixed(2)} to {threshold.flatTo.toFixed(2)} is within 5% of the best, so the exact value is not critical.</p>
                </div>
              </div>
              <h3 className="ex-sub">Move the threshold yourself</h3>
              <ThresholdLab />
  </>),
  business: () => (<>
              <CampaignBars />
              <div className="ex-stats ex-stats-4">
                <Stat value={`−${fmt.int(campaign.callsSaved)}`}>calls, and about {campaign.hoursSaved} fewer hours on the phone</Stat>
                <Stat value={`${campaign.kept}%`} tone="yes">of subscriptions kept, at a hit rate of {campaign.model.hit}% instead of {campaign.all.hit}%</Stat>
                <Stat value={<>{campaign.lift}<span className="ex-x">×</span></>} tone="yes">as many subscribers as the same number of random calls</Stat>
                <Stat value={campaign.missed} tone="miss">subscribers missed. That is the honest cost.</Stat>
              </div>
              <div className="ex-split">
                <GainsChart />
                <Sensitivity />
              </div>
              <div className="ex-split ex-split-photo ex-split-flip">
                <Photo src="/assets/img/ledger.webp" ratio="4 / 3" alt="A hand holding a pen over printed columns of figures, beside a desk calculator." />
                <div>
                  <h3>Was a subscription really worth ten calls?</h3>
                  <p>We could not find this bank's call costs or deposit margins. The European Central Bank does publish what Portuguese banks paid households on new term deposits, and it moved a lot.</p>
                  <p>In May 2008 banks paid {ecb.may2008.deposit}% against a Euribor of {ecb.may2008.euribor}%: deposits were cheaper than borrowing from other banks. By November 2010 they paid {ecb.nov2010.deposit}% against {ecb.nov2010.euribor}%: deposits had become the dearer funding, which suggests banks wanted them badly.</p>
                  <p className="ex-aside">So one fixed subscription value is a simplification, and our results are in call-costs, not euros.</p>
                </div>
              </div>
              <DepositChart />
  </>),
  challenge: () => (<>
              <div className="ex-split ex-split-wide-left">
                <div>
                  <ImportanceBars />
                  <p className="plate-note">Permutation importance: drop in test ROC AUC when one column is shuffled, 10 repeats; the white tick is plus or minus one standard deviation. Top 10 of 19 columns. Age, job, marital status, education and loans each matter less than 0.001.</p>
                </div>
                <div>
                  <p>The yellow bars are economy and calendar columns. They are identical for everyone called in the same weeks, so they cannot separate two clients on today's list.</p>
                  <p>Correlated columns also share importance: shuffle one and the model reads the period from the others, so each bar understates the group.</p>
                  <p>Which made us ask a harder question: does this model survive into the future?</p>
                </div>
              </div>
              <h3 className="ex-sub">Train on the past, score the future: the ranking of models flips</h3>
              <div className="ex-split ex-split-wide-left">
                <div>
                  <TimeSplit />
                  <p className="plate-note">ROC AUC. Models refit on the earliest 80% of rows with their tuned settings and scored on the latest 20%. The axis starts at 0.5. The settings were tuned on a random split that includes later rows, so this is a diagnostic, not a clean future test.</p>
                </div>
                <div>
                  <p>In the earlier rows {timeSplit.earlier.yesRate.toFixed(0)}% subscribe and the Euribor runs from {timeSplit.earlier.euribor}. In the later rows {timeSplit.later.yesRate.toFixed(0)}% subscribe and it runs from {timeSplit.later.euribor}: lower than anything in training.</p>
                  <p>Trees split on cut-offs they have seen and cannot reach beyond them. Logistic regression extends its line, and holds {timeSplit.models[2].later.toFixed(3)} while boosting collapses to {timeSplit.models[0].later.toFixed(3)}.</p>
                  <p>Dropping month and the economy columns does not rescue it: {timeSplit.withoutPeriodColumns.random.toFixed(3)} on the random split and {timeSplit.withoutPeriodColumns.later.toFixed(3)} on later calls.</p>
                  <p className="ex-verdict">We measured it. We could not fix it.</p>
                </div>
              </div>
  </>),
  advice: () => (<>
              <ol className="ex-recs">
                {recommendations.map((r, i) => <li key={r.title}><span className="num">{i + 1}</span><div><h3>{r.title}</h3><p>{r.detail}</p></div></li>)}
              </ol>
              <div className="ex-limitwrap">
                <h3>Limitations</h3>
                <ul className="ex-limits">{limitations.map((l) => <li key={l}>{l}</li>)}</ul>
                <p className="ex-aside">Choosing logistic regression for deployment is a judgment from the time check, not from the test set. Gradient boosting still has the best test score.</p>
              </div>
              <div className="ex-next">
                <div><h3>Preparing for questions?</h3><p>Plain-language explanations, concept demos and likely professor questions.</p><Link className="btn btn-ghost" to="/learn">Learn the project</Link></div>
                <div><h3>Ready to present?</h3><p>Our original slides, with optional narration on every slide.</p><a className="btn btn-primary" href="/present">Start presentation</a></div>
              </div>
  </>),
  calendar: () => (<>
                <CalendarChart />
                <p className="plate-note">Each point is a block of 2,000 consecutive rows of the original file; training rows only. Move over the chart to read a block.</p>
                <div className="ex-pair">
                  <div><span className="num">under 8%</span><p>say yes in the first 24,000 or so rows, while the Euribor sits near 5%.</p></div>
                  <div><span className="num yes">about 50%</span><p>say yes in the last blocks, after rates collapse to about 1%.</p></div>
                  <div><p><strong>We cannot say why.</strong> Low rates may have made deposits more attractive, the bank may have changed whom it called, or both. What we can say is that a model trained on one period may not carry to the next.</p></div>
                </div>
  </>),
}

function Rail() {
  const [active, setActive] = useState<string>('problem')
  useEffect(() => {
    const els = CHAPTERS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
    }, { rootMargin: '-30% 0px -60% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <nav className="ex-rail" aria-label="Chapters">
      <ol>
        {CHAPTERS.map(([id, name], i) => (
          <li key={id}><a href={`#${id}`} aria-current={active === id ? 'true' : undefined}><span>{String(i + 1).padStart(2, '0')}</span>{name}</a></li>
        ))}
      </ol>
    </nav>
  )
}

function Chapter({ id, title, lede, band = false, children }: { id: string; title: ReactNode; lede?: ReactNode; band?: boolean; children: ReactNode }) {
  const n = CHAPTERS.findIndex(([c]) => c === id) + 1
  return (
    <section id={id} className={`ex-ch ${band ? 'ex-band on-ink' : ''}`} aria-labelledby={`${id}-h`}>
      <div className="ex-ch-in">
        <header className="ex-ch-head">
          <span className="ex-ch-n" aria-hidden="true">{String(n).padStart(2, '0')}</span>
          <h2 id={`${id}-h`}>{title}</h2>
          {lede && <p className="ex-lede">{lede}</p>}
        </header>
        {children}
      </div>
    </section>
  )
}

export default function Classic() {
  return (
    <div className="explore">
      <SiteNav />
      <main id="main">
        <header className="ex-hero page">
          <p className="ex-hero-kicker">Explore the project</p>
          <h1>From 41,188 phone calls to a shorter call list</h1>
          <p className="ex-lede">Thirteen short chapters, in the order we did the work: the problem, the data, the models, the decision, and the part we could not fix. Every chart is drawn from our own notebook results, and most of them respond when you touch them.</p>
        </header>

        <div className="ex-layout">
          <Rail />
          <div className="ex-body">

            <Chapter id="problem" title="Nine calls in ten ended in a no"
              lede="A Portuguese bank sold term deposits by phone, one call at a time. Most of the call centre's hours went to people who were never going to subscribe.">
              {bodies.problem()}
            </Chapter>

            <Chapter id="dataset" title="One bank, three campaign years, and a financial crisis in the middle"
              lede={`We use the ${dataset.name} dataset documented by ${dataset.citation}: real calls from one Portuguese bank, ${dataset.period}, with five economic indicators added from Banco de Portugal.`}>
              {bodies.dataset()}
            </Chapter>

            <Chapter id="eda" title="What the training data shows before any model"
              lede={`We set the test set aside first, so everything here uses the ${fmt.int(dataset.train)} training clients only.`}>
              {bodies.eda()}
            </Chapter>

            <section className="ex-ch ex-band on-ink" aria-labelledby="calendar-h">
              <div className="ex-ch-in">
                <header className="ex-ch-head">
                  <h2 id="calendar-h">The strongest pattern is the calendar, not the client</h2>
                  <p className="ex-lede">The file is in date order, so the row number works as a rough clock. This is the chart that shaped the project.</p>
                </header>
                {bodies.calendar()}
              </div>
            </section>

            <Chapter id="prep" title="Four cleaning rules, none of which learn from the data"
              lede="Each rule looks at one row at a time, so applying them before the split cannot leak anything from test to train.">
              {bodies.prep()}
            </Chapter>

            <Chapter id="features" title="Nineteen columns become sixty-two inputs, and most are optional"
              lede={`Numeric columns are scaled, categories are one-hot encoded, and the flag passes through: ${dataset.encodedInputs} model inputs. Then we asked whether the models need all of them.`}>
              {bodies.features()}
            </Chapter>

            <Chapter id="method" title="One pipeline from raw rows to a call decision"
              lede="We followed the end-to-end workflow from class. Select a stage to see what happens there.">
              {bodies.method()}
            </Chapter>

            <Chapter id="metric" title="Accuracy would have fooled us"
              lede="Before comparing any models we had to choose what to compare them on.">
              {bodies.metric()}
            </Chapter>

            <Chapter id="models" title="Which methods worked best"
              lede="Seven models, the same preprocessing and the same five folds. With default settings the decision tree and kNN overfit badly.">
              {bodies.models()}
            </Chapter>

            <Chapter id="final" title="The test set, opened once"
              lede="We chose gradient boosting on cross-validation alone, fixed the threshold, and only then read the held-out clients.">
              {bodies.final()}
            </Chapter>

            <Chapter id="decision" title="A ranking is not a decision"
              lede={`The bank needs a cut-off: call this client or skip them. We do not have the bank's figures, so we assume a call costs 1 and a subscription is worth ${threshold.saleValue} calls.`}>
              {bodies.decision()}
            </Chapter>

            <Chapter id="business" title="What it could have meant for the bank"
              lede={`We replay the ${fmt.int(dataset.test)} test clients as if they were one campaign list, and compare three plans.`}>
              {bodies.business()}
            </Chapter>

            <Chapter id="challenge" band title="The model learned when to call more than whom to call"
              lede="We shuffled each column on the test set, one at a time, and measured how far the AUC falls. A big drop means the model leans on that column.">
              {bodies.challenge()}
            </Chapter>

            <Chapter id="advice" title="What we would tell the bank"
              lede="Three recommendations, in the order we would act on them, and the limits that come attached.">
              {bodies.advice()}
            </Chapter>

          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
