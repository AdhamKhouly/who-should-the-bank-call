/* The deck. Each slide is designed on a 1280 x 720 stage (16:9) that the engine scales to fit.
   `step` is the build currently revealed: it follows the narration cue in automatic mode and
   the arrow keys in manual mode. Every number comes from src/data/project.ts. */
import type { ReactNode } from 'react'
import { CallField } from '../components/CallField'
import { C, Confusion, Dumbbells, HBars, Legend, LineChart } from '../components/charts'
import {
  atThreshold, baseline, campaign, dataset, didNotHelp, ecb, edaHeadline, fmt, importance, limitations, methodsApplied,
  methodsSkipped, models, otherModels, recommendations, results, sensitivity, sources, team, testResult, threshold, timeSplit,
} from '../data/project'

export type SlideDef = {
  id: string
  section: string
  title: string          // shown in the overview and as the accessible slide name
  builds: number         // number of steps (0 .. builds-1)
  notes: string[]        // memory aids for the presenter, not a script
  rubric?: string        // which required point of the brief this slide covers
  render: (step: number) => ReactNode
}

const on = (step: number, n: number) => (step >= n ? 'b is-on' : 'b')
const Head = ({ section, children }: { section: string; children: ReactNode }) => (
  <header className="s-head"><p className="s-section">{section}</p><h2>{children}</h2></header>
)
const Foot = ({ children }: { children: ReactNode }) => <p className="s-foot">{children}</p>
const Big = ({ n, label, tone = '' }: { n: string; label: ReactNode; tone?: string }) => (
  <div className={`big ${tone}`}><span className="num">{n}</span><span className="big-label">{label}</span></div>
)

const op09 = atThreshold(0.09), op50 = atThreshold(0.5)
const rocPoint = (o: typeof op09) => ({ x: o.fp / (o.fp + o.tn), y: o.recall })
const bootPairs = results.bootstrap.gb.map((g, i) => ({ g, l: results.bootstrap.lr[i] }))

export const slides: SlideDef[] = [
  /* 1 */
  {
    id: 'title', section: 'Opening', title: 'Who should the bank call?', builds: 2, rubric: 'State the problem',
    notes: ['One bank, one call at a time', 'Our question: whom to call, before anyone dials'],
    render: (s) => (
      <div className="slide s-title">
        <img className="s-photo" src="/assets/img/phone-desk.webp" alt="" />
        <div className="s-title-copy">
          <p className="s-section">{team.course} · {team.id}</p>
          <h1>Who should<br />the bank call?</h1>
          <p className={`s-lede ${on(s, 1)}`}>Predicting term-deposit subscriptions before the phone is picked up.</p>
          <p className="s-names">{team.members.join('   ·   ')}</p>
        </div>
      </div>
    ),
  },
  /* 2 */
  {
    id: 'problem', section: 'The problem', title: '89% of calls ended without a subscription', builds: 4, rubric: 'State the problem · Who cares and why',
    notes: ['9 in 10 calls end in no', 'Who cares: campaign manager, fixed agents', 'We predict yes/no before the call, rank by P(yes)', 'Prediction, not causation'],
    render: (s) => (
      <div className="slide s-problem">
        <div className="s-problem-left">
          <p className="s-section">The problem</p>
          <div className="num s-89">89%</div>
          <p className="s-89-label">of calls ended without a subscription.</p>
          <div className={`s-pair ${on(s, 2)}`}><h3>Who cares</h3><p>The campaign manager: a fixed number of agents, and a decision about whom they call.</p></div>
          <div className={`s-pair ${on(s, 3)}`}><h3>What we predict</h3><p>Before the call: will this client subscribe? We rank clients by P(yes) and call from the top.</p></div>
        </div>
        <div className={`s-problem-field ${on(s, 1)}`}>
          <CallField reveal={s >= 1} />
          <p className="s-foot">Each dot is one of the 8,236 calls in our test set, in the order dialled. <span className="yes">Yellow</span> ended in a subscription.</p>
        </div>
      </div>
    ),
  },
  /* 3 */
  {
    id: 'data', section: 'The data', title: 'One bank, three campaign years, a financial crisis in the middle', builds: 4, rubric: 'Describe your data',
    notes: ['UCI Bank Marketing, Moro, Cortez & Rita (2014)', '41,188 calls, May 2008 to Nov 2010, 11.3% yes', 'Four groups of columns; economy is the same for everyone in a period', 'Dropped duration: leakage'],
    render: (s) => (
      <div className="slide s-data">
        <img className="s-side-photo" src="/assets/img/lisbon-bank.webp" alt="" />
        <div className="s-data-body">
          <Head section="The data">One bank, three campaign years, and a financial crisis in the middle</Head>
          <div className={`s-bigrow ${on(s, 1)}`}>
            <Big n={fmt.int(dataset.rows)} label="calls, one row per client" />
            <Big n={String(dataset.inputsUsed)} label="inputs known before dialling" />
            <Big n="11.3%" label="subscribed" tone="yes" />
          </div>
          <div className={`s-groups ${on(s, 2)}`}>
            {dataset.groups.map((g) => (
              <div key={g.name} className={g.name === 'Economy' ? 'is-economy' : ''}>
                <h3>{g.name}</h3><p>{g.columns.join(', ')}</p>
              </div>
            ))}
          </div>
          <p className={`s-dropped ${on(s, 3)}`}><s>call duration</s> Dropped: it is only known after the call, so using it would be leakage.</p>
          <Foot>Source: Moro, Cortez &amp; Rita (2014), UCI Bank Marketing dataset. Portugal, May 2008 to November 2010.</Foot>
        </div>
      </div>
    ),
  },
  /* 4 */
  {
    id: 'groups', section: 'What the data shows', title: 'A few groups say yes far more often, but they are small', builds: 4, rubric: 'Descriptive analyses',
    notes: ['Earlier subscribers: 65% vs 11.3% overall', 'Mobile beats landline; repeat calls do worse', 'Small groups: 1,109 of 32,940', 'Age is U-shaped: reason to try trees'],
    render: (s) => (
      <div className="slide">
        <Head section="What the data shows">A few groups say yes far more often, but they are small</Head>
        <div className="s-split s-split-wide">
          <HBars show={s >= 1} max={70} labelWidth="19rem" format={(v) => `${v.toFixed(1)}%`}
            rows={edaHeadline.map((r) => ({ label: r.group, value: r.rate, strong: r.baseline, color: r.baseline ? 'var(--on-ink)' : r.rate > 11.3 ? C.yes : C.no }))} />
          <aside className="s-callouts">
            <div className={on(s, 2)}><span className="num">1,109</span><p>of 32,940 training clients had subscribed before. Strong signal, few people.</p></div>
            <div className={on(s, 3)}><span className="num">U-shape</span><p>The youngest and oldest subscribe most. A straight line in age misses that.</p></div>
          </aside>
        </div>
        <Foot>Subscription rate by group, training set only (32,940 clients). These are associations, not causes.</Foot>
      </div>
    ),
  },
  /* 5 */
  {
    id: 'calendar', section: 'What the data shows', title: 'The strongest pattern is the calendar, not the client', builds: 5, rubric: 'Descriptive analyses',
    notes: ['File is in date order', 'First ~24,000 rows: under 8% yes, Euribor near 5%', 'Crisis: Euribor falls to about 1%', 'Yes-rate climbs to about half', 'We cannot say why; economy columns will dominate'],
    render: (s) => (
      <div className="slide">
        <Head section="What the data shows">The strongest pattern is the calendar, not the client</Head>
        <div className="s-split">
          <div>
            <Legend items={[{ label: 'Subscription rate (left axis)', color: C.yes }, { label: '3-month Euribor (right axis)', color: C.no }]} />
            <LineChart ariaLabel="Subscription rate and Euribor through the file" width={800} height={450}
              x={{ domain: [0, 41000], ticks: [0, 8000, 16000, 24000, 32000, 40000], format: (v) => fmt.int(v), label: 'Row number in the original file (date order, May 2008 to Nov 2010)' }}
              y={{ domain: [0, 60], ticks: [0, 20, 40, 60], format: (v) => `${v}%` }}
              y2={{ domain: [0, 6], ticks: [0, 2, 4, 6], format: (v) => `${v}%` }}
              series={[
                { id: 'eur', points: results.byBlock.map((b) => [b[0], b[2]] as [number, number]), color: C.no, axis: 'y2', show: s >= 2, width: 3 },
                { id: 'rate', points: results.byBlock.map((b) => [b[0], b[1]] as [number, number]), color: C.yes, show: s >= 1, width: 4.5, area: true },
              ]}
              marks={[{ x: 24000, label: 'Rates start to fall', show: s >= 2, color: 'var(--on-ink-soft)' }]} />
          </div>
          <aside className="s-callouts">
            <div className={on(s, 1)}><span className="num">&lt; 8%</span><p>say yes in the first 24,000 rows, while Euribor sits near 5%.</p></div>
            <div className={on(s, 3)}><span className="num yes">≈ 50%</span><p>in the last blocks, after rates collapse to about 1%.</p></div>
            <div className={on(s, 4)}><p className="s-quiet">We cannot say why. We can say a model trained on one period may not carry to the next.</p></div>
          </aside>
        </div>
        <Foot>Each point is 2,000 consecutive rows; training rows only.</Foot>
      </div>
    ),
  },
  /* 6 */
  {
    id: 'pipeline', section: 'How we worked', title: 'One pipeline from raw rows to a call decision', builds: 4, rubric: 'Methods',
    notes: ['Clean with row-by-row rules, hold out 20%', 'Everything that learns is inside the pipeline: refit per fold', '7 models, tuned, threshold from costs', 'Test set opened once'],
    render: (s) => {
      const stages = [
        ['Clean', 'Row-by-row rules only'], ['Split', '80 / 20, stratified'], ['Preprocess', 'Scale and one-hot encode'], ['Compare', '7 models, 5-fold CV'],
        ['Tune', 'Grid, random, halving search'], ['Decide', 'Threshold from call costs'], ['Test', 'Once, at the end'],
      ]
      const lit = (i: number) => (s === 1 ? i <= 1 : s === 2 ? i <= 2 : true)
      return (
        <div className="slide">
          <Head section="How we worked">One pipeline from raw rows to a call decision; the test set is opened once</Head>
          <ol className="s-pipe">
            {stages.map(([name, sub], i) => (
              <li key={name} className={`${lit(i) ? 'is-lit' : ''} ${i === 6 ? 'is-test' : ''}`}>
                <span className="num">{i + 1}</span><h3>{name}</h3><p>{sub}</p>
              </li>
            ))}
          </ol>
          <div className={`s-fold ${on(s, 2)}`}>
            <span className="s-fold-bracket" />
            <p>Scaler, encoder and samplers are refit inside every cross-validation fold, so no validation row ever influences training.</p>
          </div>
          <Foot>Training set 32,940 clients; test set 8,236 clients, both at the 11.3% subscription rate.</Foot>
        </div>
      )
    },
  },
  /* 7 */
  {
    id: 'metric', section: 'How we worked', title: 'Accuracy would have fooled us', builds: 4, rubric: 'Methods',
    notes: ['"No" for everyone = 88.7% accurate, finds nobody', 'Logistic regression: 90.0%', 'Bank ranks clients, so score the ranking: ROC AUC', 'To beat: 0.500 and 0.791'],
    render: (s) => (
      <div className="slide">
        <Head section="How we worked">Before comparing models: accuracy would have fooled us</Head>
        <div className="s-fill"><div className="s-metric">
          <div className={on(s, 1)}><Big n="88.7%" label={<>accuracy from predicting “no” for everyone.<br />It finds nobody.</>} /></div>
          <div className={on(s, 2)}><Big n="90.0%" label={<>accuracy of default logistic regression. Barely better, on a metric that rewards saying no.</>} /></div>
          <div className={`s-metric-auc ${on(s, 3)}`}>
            <p className="s-section">So we score the ranking</p>
            <span className="num yes">ROC AUC</span>
            <dl><div><dt>Random ranking</dt><dd>{fmt.auc(baseline.nullAuc)}</dd></div><div><dt>Default logistic regression</dt><dd>{fmt.auc(baseline.lrAuc)} ± {baseline.lrAucStd}</dd></div></dl>
            <p>Those are the numbers to beat.</p>
          </div>
        </div></div>
        <Foot>Accuracy and AUC are 5-fold cross-validated on the training set.</Foot>
      </div>
    ),
  },
  /* 8 */
  {
    id: 'models', section: 'Which methods worked best', title: 'Tuning rescued the models that overfit; the top five finish within 0.02', builds: 4, rubric: 'Which methods worked best',
    notes: ['Default: tree 0.630 and kNN 0.732 overfit', 'Tuned: depth 8; k = 600. Five models within 0.02', 'Boosting 0.805, lead over forest inside fold noise (std 0.010)', 'Naive Bayes, SVMs, voting did not beat it'],
    render: (s) => (
      <div className="slide">
        <Head section="Which methods worked best">Tuning rescued the models that overfit; the top five finish within 0.02</Head>
        <div className="s-split">
          <Dumbbells rows={models.map((m) => ({ label: m.name, a: m.def, b: m.tuned }))} domain={[0.5, 0.85]} ticks={[0.5, 0.6, 0.7, 0.8]} aLabel="Default settings" bLabel="Tuned" showB={s >= 1} />
          <aside className="s-callouts">
            <div className={on(s, 2)}><span className="num yes">0.805</span><p>Gradient boosting, best on the random split. Fold std 0.010: its lead over the forest is inside the noise.</p></div>
            <div className={on(s, 3)}><h3>Also tried</h3><ul className="s-also">{otherModels.map((m) => <li key={m.name}><span>{m.name}</span><b>{fmt.auc(m.auc)}</b></li>)}</ul></div>
          </aside>
        </div>
        <Foot>5-fold cross-validated ROC AUC on the training set. The axis starts at 0.5, the score of a random ranking. RBF SVM on a 6,000-row sample.</Foot>
      </div>
    ),
  },
  /* 9 */
  {
    id: 'nohelp', section: 'Which methods worked best', title: 'Four ideas from class that did not improve the ranking', builds: 5, rubric: 'Which methods worked best',
    notes: ['Imbalance fixes: AUC 0.789 to 0.792; trade precision for recall', 'Feature selection: 15 inputs = 62 inputs', 'Imputing "unknown": kNN worse', 'Kernel SVM: slower and worse'],
    render: (s) => (
      <div className="slide">
        <Head section="Which methods worked best">Four ideas from class that did not improve the ranking, and why</Head>
        <div className="s-fill"><div className="s-nohelp">
          {didNotHelp.map((d, i) => (
            <div key={d.idea} className={on(s, i + 1)}>
              <h3>{d.idea}</h3><span className="num">{d.figure}</span><p>{d.detail}</p>
            </div>
          ))}
        </div></div>
        <Foot>All figures are 5-fold cross-validated ROC AUC on the training set.</Foot>
      </div>
    ),
  },
  /* 10 */
  {
    id: 'threshold', section: 'From score to decision', title: 'Call when P(yes) is above 0.09, not 0.50', builds: 5, rubric: 'Main results',
    notes: ['Assumption: call costs 1, subscription worth 10 → 0.10', 'CV-tuned threshold 0.09: agrees', 'Profit per client 0.531 vs 0.241 at 0.50', '0.08 to 0.20 within 5% of best'],
    render: (s) => (
      <div className="slide">
        <Head section="From score to decision">Call when P(yes) is above 0.09, not 0.50</Head>
        <div className="s-split">
          <LineChart ariaLabel="Cross-validated profit per client by threshold" width={800} height={460}
            x={{ domain: [0, 0.6], ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], format: (v) => v.toFixed(1), label: 'Threshold: call when P(yes) is at least this' }}
            y={{ domain: [0, 0.6], ticks: [0, 0.2, 0.4, 0.6], format: (v) => v.toFixed(1), label: 'Profit per client, in call-costs' }}
            series={[{ id: 'p', points: results.cvProfit.filter((p) => p[0] <= 0.6), color: C.yes, width: 4.5, area: true }]}
            bands={[{ from: threshold.flatFrom, to: threshold.flatTo, label: 'within 5% of the best', show: s >= 4 }]}
            marks={[{ x: 0.09, label: '0.09 tuned', color: C.yes, show: s >= 2 }, { x: 0.5, label: '0.50 default', color: 'var(--on-ink-soft)', show: s >= 3, align: 'end' }]}
            dots={[{ x: 0.09, y: threshold.profitTuned, show: s >= 2, label: '' }, { x: 0.5, y: threshold.profitDefault, color: C.no, show: s >= 3, label: '' }]} />
          <aside className="s-callouts">
            <div className={`s-assume ${on(s, 1)}`}><h3>Our assumption</h3><p>A call costs 1. A subscription is worth 10 calls.<br />So call if P(yes) × 10 &gt; 1, which is 0.10.</p></div>
            <div className={on(s, 3)}>
              <ul className="s-also s-profit">
                <li><span>Threshold 0.09</span><b className="yes">{threshold.profitTuned.toFixed(3)}</b></li>
                <li><span>Threshold 0.50</span><b>{threshold.profitDefault.toFixed(3)}</b></li>
                <li><span>Call everyone</span><b>{threshold.profitCallAll.toFixed(3)}</b></li>
              </ul>
            </div>
          </aside>
        </div>
        <Foot>Profit per client, 5-fold cross-validation on training data only. The 10-to-1 value is an assumption; a later slide varies it.</Foot>
      </div>
    ),
  },
  /* 11 */
  {
    id: 'test', section: 'Main result', title: '0.802 ROC AUC on the held-out test set', builds: 3, rubric: 'Main results',
    notes: ['First look at the test set; model and threshold fixed', 'Test 0.802 vs CV 0.805: CV was honest. Train 0.840: mild overfit', 'Bootstrap, 20 refits: boosting ahead by 0.006 (0.003 to 0.011)'],
    render: (s) => {
      const lo = 0.786, hi = 0.802, pos = (v: number) => ((v - lo) / (hi - lo)) * 100
      return (
        <div className="slide s-test">
          <div className="s-test-left">
            <p className="s-section">Main result</p>
            <div className="num s-802">0.802</div>
            <p className="s-802-label">ROC AUC on the held-out test set</p>
            <dl className={`s-trio ${on(s, 1)}`}>
              <div><dt>5-fold CV</dt><dd>{fmt.auc(testResult.cvAuc)}</dd></div>
              <div><dt>Training data</dt><dd>{fmt.auc(testResult.trainAuc)}</dd></div>
              <div><dt>Random ranking</dt><dd>{fmt.auc(testResult.nullAuc)}</dd></div>
            </dl>
          </div>
          <div className="s-test-right">
            <div className={on(s, 1)}>
              <LineChart ariaLabel="ROC curve on the test set" width={560} height={330}
                x={{ domain: [0, 1], ticks: [0, 0.5, 1], format: (v) => v.toFixed(1), label: 'False positive rate' }}
                y={{ domain: [0, 1], ticks: [0, 0.5, 1], format: (v) => v.toFixed(1), label: 'True positive rate' }}
                series={[{ id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, width: 2, show: s >= 1 }, { id: 'roc', points: results.roc, color: C.yes, width: 4.5, area: true, show: s >= 1 }]}
                dots={[{ ...rocPoint(op09), label: 'threshold 0.09', show: s >= 1, dx: 14, dy: 18 }]} />
            </div>
            <div className={`s-boot ${on(s, 2)}`}>
              <h3>Bootstrap, 20 paired refits</h3>
              <div className="s-boot-strip" aria-hidden="true">
                {bootPairs.map((p, i) => <i key={`l${i}`} className="lr" style={{ left: `${pos(p.l)}%`, top: '68%' }} />)}
                {bootPairs.map((p, i) => <i key={`g${i}`} className="gb" style={{ left: `${pos(p.g)}%`, top: '28%' }} />)}
                {[0.788, 0.792, 0.796, 0.8].map((t) => <b key={t} style={{ left: `${pos(t)}%` }}>{t.toFixed(3)}</b>)}
                <span className="lab" style={{ top: '28%' }}>Boosting</span><span className="lab" style={{ top: '68%' }}>Logistic</span>
              </div>
              <p>Boosting beats logistic regression in all 20, by 0.006 AUC on average (middle 95%: 0.003 to 0.011). Consistent, but small.</p>
            </div>
          </div>
        </div>
      )
    },
  },
  /* 12 */
  {
    id: 'replay', section: 'What it could have meant for the bank', title: 'A quarter of the calls, two thirds of the subscribers', builds: 5, rubric: 'Main results · Implications',
    notes: ['Bank: 8,236 calls, 928 subscriptions, 11.3%', 'Model: 1,942 calls, 624 kept, hit rate 32.1%, about 441 hours saved', 'Cost: 304 missed', 'Not just fewer calls: random 1,942 reaches 218 (2.9x)'],
    render: (s) => (
      <div className="slide s-replay">
        <Head section="What it could have meant for the bank">Replaying the test clients: a quarter of the calls, two thirds of the subscribers</Head>
        <div className="s-replay-body">
          <div className="s-replay-field">
            <CallField sorted={s >= 2 && s < 4} reveal called={s >= 2 ? campaign.model.calls : null} randomPick={s >= 4} />
            <p className="s-field-cap">
              {s < 2 && <>All 8,236 test clients in the order dialled. <span className="yes">Yellow</span> subscribed.</>}
              {(s === 2 || s === 3) && <>Sorted by model score, best first. The dashed line is the 0.09 threshold: 1,942 calls.{s === 3 && <> <span className="miss">Coral</span>: subscribers missed.</>}</>}
              {s >= 4 && <>The same 1,942 calls, to clients picked at random.</>}
            </p>
          </div>
          <div className="s-plans">
            <div className={`s-plan ${on(s, 1)} ${s >= 2 ? 'is-dim' : ''}`}>
              <h3>Call everyone, as the bank did</h3>
              <p><b>{fmt.int(campaign.all.calls)}</b> calls · <b>{campaign.all.subs}</b> subscribers</p><p>hit rate {campaign.all.hit}% · {campaign.all.hours} hours on the phone</p>
            </div>
            <div className={`s-plan is-model ${on(s, 2)}`}>
              <h3>Model, threshold 0.09</h3>
              <p><b>{fmt.int(campaign.model.calls)}</b> calls · <b>{campaign.model.subs}</b> subscribers</p><p>hit rate {campaign.model.hit}% · {campaign.model.hours} hours on the phone</p>
              <p className={`s-missed ${on(s, 3)}`}>but <b>{campaign.missed}</b> subscribers missed</p>
            </div>
            <div className={`s-plan ${on(s, 4)}`}>
              <h3>Random clients, same number of calls</h3>
              <p><b>{fmt.int(campaign.random.calls)}</b> calls · <b>{campaign.random.subs}</b> subscribers</p><p>The model finds {campaign.lift}× as many.</p>
            </div>
          </div>
        </div>
        <Foot>8,236 test clients from a random split (a date-ordered split is weaker, as a later slide shows). Talk time from the real call durations.</Foot>
      </div>
    ),
  },
  /* 13 */
  {
    id: 'worth', section: 'What it could have meant for the bank', title: 'The model matters most when calls are expensive', builds: 5, rubric: 'Implications',
    notes: ['Top 10% of scores holds 44.6% of subscribers', 'Payoff depends on assumed value of a subscription', 'Worth 3 to 5: calling everyone loses money', 'Worth 10: about 4x. Worth 40: call everyone'],
    render: (s) => {
      const rowOn = (w: number) => (w <= 5 ? s >= 2 : s >= 3)
      return (
        <div className="slide">
          <Head section="What it could have meant for the bank">The model matters most when calls are expensive</Head>
          <div className="s-split s-split-even">
            <div>
              <LineChart ariaLabel="Cumulative gains on the test set" width={600} height={450}
                x={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Share of the list called, best scores first' }}
                y={{ domain: [0, 1], ticks: [0, 0.5, 1], format: (v) => `${Math.round(v * 100)}%`, label: 'Subscribers reached' }}
                series={[{ id: 'rand', points: [[0, 0], [1, 1]], color: C.no, dashed: true, width: 2 }, { id: 'g', points: results.gains, color: C.yes, width: 4.5, area: true }]}
                dots={[{ x: 0.1, y: 0.446, label: '44.6% in the top 10%', dx: 14, dy: 6 }]} />
            </div>
            <div className={on(s, 1)}>
              <table className="s-table">
                <caption>If a subscription is worth this many call-costs</caption>
                <thead><tr><th>Worth</th><th>List called</th><th>Profit, model</th><th>Profit, call all</th></tr></thead>
                <tbody>
                  {sensitivity.map((r) => (
                    <tr key={r.worth} className={`${rowOn(r.worth) ? 'is-on' : ''} ${r.worth === 10 ? 'is-base' : ''}`}>
                      <td>{r.worth}</td><td>{Math.round(r.called)}%</td><td className="yes">{fmt.int(r.model)}</td><td className={r.all < 0 ? 'miss' : ''}>{r.all < 0 ? `−${fmt.int(-r.all)}` : fmt.int(r.all)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={`s-quiet ${on(s, 4)}`}>Our base case is 10. At 40 the model calls almost everyone and adds nothing.</p>
            </div>
          </div>
          <Foot>Test set, 8,236 clients. Profit in call-costs; the value of a subscription is an assumption, varied here.</Foot>
        </div>
      )
    },
  },
  /* 14 */
  {
    id: 'importance', section: 'Our biggest challenge', title: 'The model learned when to call more than whom to call', builds: 5, rubric: 'Biggest challenge',
    notes: ['Permutation importance on the test set', 'Economy and calendar columns dominate', 'Same value for everyone called that week', 'Age, job, education: under 0.001 each'],
    render: (s) => (
      <div className="slide">
        <Head section="Our biggest challenge">The model learned when to call more than whom to call</Head>
        <div className="s-split s-split-wide">
          <HBars show={s >= 1} max={0.055} labelWidth="19rem" format={(v) => v.toFixed(3)} stagger={45}
            rows={importance.map((r) => ({ label: r.col, value: r.v, color: r.period && s >= 2 ? C.yes : C.no }))} />
          <aside className="s-callouts">
            <div className={on(s, 2)}><h3><span className="yes">Yellow</span> = the period</h3><p>Economy and month columns. They are identical for everyone called in the same weeks{s >= 3 ? ', so they cannot separate two clients on today’s list.' : '.'}</p></div>
            <div className={on(s, 4)}><span className="num">&lt; 0.001</span><p>each for age, job, marital status, education and loans.</p></div>
          </aside>
        </div>
        <Foot>Permutation importance: drop in test ROC AUC when one column is shuffled (10 repeats). Top 10 of 19 columns.</Foot>
      </div>
    ),
  },
  /* 15 */
  {
    id: 'time', section: 'Our biggest challenge', title: 'Train on the past, score the future: the model ranking flips', builds: 4, rubric: 'Biggest challenge',
    notes: ['Split by date: first 80% train, last 20% score', 'Boosting 0.805 → 0.629; logistic 0.791 → 0.748', 'Later Euribor below anything in training; trees cannot extrapolate', 'Dropping economy columns: 0.681. Measured, not fixed'],
    render: (s) => (
      <div className="slide">
        <Head section="Our biggest challenge">Train on the past, score the future: the model ranking flips</Head>
        <div className="s-split">
          <Dumbbells rows={timeSplit.models.map((m) => ({ label: m.name, a: m.random, b: m.later }))} domain={[0.5, 0.85]} ticks={[0.5, 0.6, 0.7, 0.8]}
            aLabel="Random-split CV" bLabel="Later 20% of calls" showB={s >= 1} bColor={C.miss} worse />
          <aside className="s-callouts">
            <div className={on(s, 2)}><h3>Why</h3><p>The yes-rate jumps from 6% to 31%, and Euribor falls below anything in the training rows ({timeSplit.later.euribor} against {timeSplit.earlier.euribor}). Trees cannot split beyond values they have seen.</p></div>
            <div className={on(s, 3)}><p>Without the economy columns boosting scores {timeSplit.withoutPeriodColumns.later} on later calls: better, still below logistic regression.</p><p className="s-verdict">We measured it. We could not fix it.</p></div>
          </aside>
        </div>
        <Foot>ROC AUC. Models refit on the earliest 80% of rows with their tuned settings, scored on the latest 20%. A diagnostic, not a clean future test.</Foot>
      </div>
    ),
  },
  /* 16 */
  {
    id: 'advice', section: 'What we would tell the bank', title: 'Order the list, start simple, keep retraining', builds: 5, rubric: 'Conclusion · Limitations',
    notes: ['1. Rank, call from the top', '2. Logistic regression first: under one AUC point, travels better, explainable', '3. Retrain often, watch the hit rate', 'Limits: one bank, one crisis, assumed costs, prediction not causation'],
    render: (s) => (
      <div className="slide">
        <Head section="What we would tell the bank">Use the score to order the list, start simple, and keep retraining</Head>
        <div className="s-fill"><ol className="s-recs">
          {recommendations.map((r, i) => (
            <li key={r.title} className={on(s, i + 1)}><span className="num">{i + 1}</span><div><h3>{r.title}</h3><p>{r.detail}</p></div></li>
          ))}
        </ol>
        <div className={`s-limits ${on(s, 4)}`}>
          <h3>Limitations</h3>
          <ul><li>One bank, 2008 to 2010, during a crisis</li><li>Call cost and subscription value are assumptions</li><li>Only clients the bank chose to call</li><li>A random split overstates future performance</li><li>Prediction, not causation</li></ul>
        </div></div>
      </div>
    ),
  },
  /* 17 */
  {
    id: 'close', section: 'Closing', title: 'Call fewer people. Reach most of the yeses.', builds: 2, rubric: 'Conclusion',
    notes: ['Call fewer, reach most yeses, check the calendar', 'Notebook link is on this slide', 'Invite questions'],
    render: (s) => (
      <div className="slide s-title s-close">
        <img className="s-photo" src="/assets/img/azulejo.webp" alt="" />
        <div className="s-title-copy">
          <p className="s-section">{team.course} · {team.id}</p>
          <h1>Call fewer people.<br />Reach most of the yeses.</h1>
          <p className="s-lede">And check the calendar before trusting the model.</p>
          <p className="s-link">Notebook <a href={team.notebookUrl} target="_blank" rel="noreferrer">{team.notebookUrl.replace('https://', '')}</a></p>
          <p className={`s-thanks ${on(s, 1)}`}>Thank you. Questions?</p>
        </div>
      </div>
    ),
  },

  /* ---------------- Appendix: never auto-plays ---------------- */
  {
    id: 'a-methods', section: 'Appendix', title: 'Methods from class: applied, and left out with reasons', builds: 1,
    notes: ['Backup for "why didn\'t you try X?"'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Methods from class">What we applied, and what we left out and why</Head>
        <div className="s-two">
          <table className="s-table s-table-tight"><caption>Applied</caption><tbody>{methodsApplied.map((m) => <tr key={m.m} className="is-on"><td>{m.m}</td><td className="soft">{m.where}</td></tr>)}</tbody></table>
          <table className="s-table s-table-tight"><caption>Not applied</caption><tbody>{methodsSkipped.map((m) => <tr key={m.m} className="is-on"><td>{m.m}</td><td className="soft">{m.why}</td></tr>)}</tbody></table>
        </div>
        <Foot>Section numbers refer to the notebook.</Foot>
      </div>
    ),
  },
  {
    id: 'a-confusion', section: 'Appendix', title: 'Confusion matrices at 0.50 and 0.09', builds: 1,
    notes: ['0.50: flags 372, finds 231, precision 0.621, recall 0.249', '0.09: flags 1,942, finds 624, precision 0.321, recall 0.672', 'Accuracy falls to 0.803, below the null model: wrong yardstick'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Test set">The same scores at two thresholds</Head>
        <div className="s-two">
          {[['Threshold 0.50 (default)', op50, testResult.at050], ['Threshold 0.09 (tuned from costs)', op09, testResult.at009]].map(([t, o, r]) => {
            const op = o as typeof op09, res = r as typeof testResult.at050
            return (
              <div key={t as string}>
                <h3 className="s-cf-title">{t as string}</h3>
                <Confusion tp={op.tp} fp={op.fp} fn={op.fn} tn={op.tn} />
                <p className="s-cf-stats">precision {res.precision.toFixed(3)} · recall {res.recall.toFixed(3)} · accuracy {res.accuracy.toFixed(3)} · balanced accuracy {res.balAcc.toFixed(3)}</p>
              </div>
            )
          })}
        </div>
        <Foot>Gradient boosting on the 8,236 test clients. Accuracy drops below the null model (0.887) at 0.09 because we accept wasted calls to find more subscribers.</Foot>
      </div>
    ),
  },
  {
    id: 'a-settings', section: 'Appendix', title: 'Tuned settings for each model', builds: 1,
    notes: ['All chosen by 5-fold CV on training data', 'No value on the edge of its range'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Tuning">Tuned settings, chosen by 5-fold cross-validation</Head>
        <table className="s-table s-table-tight s-table-full">
          <thead><tr><th>Model</th><th>Default AUC</th><th>Tuned AUC</th><th>Fold std</th><th>Chosen settings</th></tr></thead>
          <tbody>{models.map((m) => <tr key={m.name} className="is-on"><td>{m.name}</td><td>{fmt.auc(m.def)}</td><td className="yes">{fmt.auc(m.tuned)}</td><td>{m.tunedStd.toFixed(3)}</td><td className="soft">{m.settings}</td></tr>)}</tbody>
        </table>
        <Foot>Grid search for logistic regression, kNN and the tree; randomized search for the forest and boosting; halving search for the RBF SVM on a 6,000-row sample.</Foot>
      </div>
    ),
  },
  {
    id: 'a-ecb', section: 'Appendix', title: 'What Portuguese banks paid on new deposits, 2008 to 2010', builds: 1,
    notes: ['May 2008: 4.19% vs Euribor 4.86%', 'May 2010: low of 1.13%', 'Nov 2010: 2.45% vs Euribor 1.03%', 'So a subscription\'s value moved; one fixed value is a simplification'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Real 2008 to 2010 context">The value of a subscription moved during the campaign</Head>
        <div className="s-split">
          <LineChart ariaLabel="Interest rate on new Portuguese household deposits, monthly" width={800} height={400}
            x={{ domain: [0, 35], ticks: [0, 12, 24, 35], format: (v) => ['Jan 2008', '', '', '', '', '', '', '', '', '', '', '', 'Jan 2009'][v] ?? (v === 24 ? 'Jan 2010' : 'Dec 2010') }}
            y={{ domain: [0, 5], ticks: [0, 1, 2, 3, 4, 5], format: (v) => `${v}%`, label: 'Rate on new household deposits up to one year' }}
            series={[{ id: 'd', points: results.depositRate.map((v, i) => [i, v] as [number, number]), color: C.yes, width: 4.5 }]}
            dots={[{ x: 4, y: ecb.may2008.deposit, label: '4.19%', dy: -16, dx: -22 }, { x: 28, y: ecb.may2010.deposit, label: '1.13%', dy: 30, anchor: 'middle', dx: 0 }, { x: 34, y: ecb.nov2010.deposit, label: '2.45%', anchor: 'end', dx: -8, dy: -14 }]} />
          <aside className="s-callouts">
            <div className="b is-on"><h3>May 2008</h3><p>Deposits at 4.19% against a Euribor of 4.86%: cheaper for the bank than borrowing from other banks.</p></div>
            <div className="b is-on"><h3>November 2010</h3><p>Deposits at 2.45% against a Euribor of 1.03%: banks paid above the interbank rate.</p></div>
          </aside>
        </div>
        <Foot>Source: European Central Bank, MFI interest-rate statistics, Portugal. We could not find this bank's own call costs or margins.</Foot>
      </div>
    ),
  },
  {
    id: 'a-questions', section: 'Appendix', title: 'Short answers to likely questions', builds: 1,
    notes: ['Full list is on the Learn page'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Questions">Short answers to the questions we expect</Head>
        <dl className="s-qa">
          <div><dt>Why drop call duration?</dt><dd>It is only known after the call, and every 0-second call is a “no”. Using it would be leakage.</dd></div>
          <div><dt>Why ROC AUC, not accuracy?</dt><dd>The bank ranks and calls from the top. “No” for everyone already scores 88.7% accuracy.</dd></div>
          <div><dt>Why did SMOTE not help?</dt><dd>It leaves the ranking unchanged (AUC 0.789 to 0.792) and trades precision for recall, as a lower threshold does.</dd></div>
          <div><dt>Is the 10-to-1 value real?</dt><dd>No, it is an assumption. Analytic 0.10 and tuned 0.09 agree, and 0.08 to 0.20 is within 5% of the best.</dd></div>
          <div><dt>Why does boosting collapse on later calls?</dt><dd>Later Euribor (0.63 to 1.30) is below anything in training (1.30 to 5.05). Trees cannot extrapolate.</dd></div>
          <div><dt>Is the time test clean?</dt><dd>No. Settings were tuned on a random split that includes later rows. It is a diagnostic.</dd></div>
        </dl>
      </div>
    ),
  },
  {
    id: 'a-sources', section: 'Appendix', title: 'Sources', builds: 1,
    notes: ['Paper, dataset, ECB series, course labs'],
    render: () => (
      <div className="slide s-appendix">
        <Head section="Appendix · Sources">Sources</Head>
        <ul className="s-sources">{sources.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="s-link">Notebook <a href={team.notebookUrl} target="_blank" rel="noreferrer">{team.notebookUrl.replace('https://', '')}</a></p>
        <Foot>Narration voice: Kokoro v1.0, an open-source speech model run locally. Photo and 3D credits are on the site's credits page.</Foot>
      </div>
    ),
  },
]

export const mainCount = slides.filter((s) => !s.id.startsWith('a-')).length
