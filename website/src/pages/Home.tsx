import { Component, lazy, type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CallField } from '../components/CallField'
import { SiteFooter, SiteNav } from '../components/SiteNav'
import { dialled } from '../components/home/calls'
import type { Plan } from '../components/home/World'
import { atThreshold, campaign, dataset, fmt, team, testResult, threshold, timeSplit } from '../data/project'
import { deck } from '../data/deck'
import { hasWebGL, usePrefersReducedMotion } from '../lib/hooks'
import './home.css'

gsap.registerPlugin(ScrollTrigger)
const World = lazy(() => import('../components/home/World'))

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.warn('3D tour unavailable, showing the 2D version', e); this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

type Mode = 'all' | 'model' | 'random'
const pct = (n: number) => `${(n * 100).toFixed(1)}%`

/* Scroll windows of the pinned tour: [start, end] in progress 0..1. */
const BEATS = { title: [0, 0.1], floor: [0.15, 0.27], tiles: [0.33, 0.43], rank: [0.47, 0.585], cut: [0.62, 0.705], run: [0.735, 0.885], catch: [0.915, 1.2] } as const
type BeatId = keyof typeof BEATS

function useCampaign() {
  const [mode, setMode] = useState<Mode>('model')
  const [t, setT] = useState(threshold.tuned)
  const at = atThreshold(t)
  const out = mode === 'all'
    ? { calls: campaign.all.calls, subs: campaign.all.subs, missed: 0, hit: campaign.all.hit / 100 }
    : mode === 'random'
      ? { calls: campaign.random.calls, subs: campaign.random.subs, missed: campaign.all.subs - campaign.random.subs, hit: campaign.random.hit / 100 }
      : { calls: at.called, subs: at.tp, missed: at.fn, hit: at.precision }
  const plan: Plan = mode === 'all' ? { sorted: true, called: null, random: false } : mode === 'random' ? { sorted: false, called: campaign.random.calls, random: true } : { sorted: true, called: at.called, random: false }
  return { mode, setMode, t, setT, out, plan }
}

function CampaignPanel({ c }: { c: ReturnType<typeof useCampaign> }) {
  const { mode, setMode, t, setT, out } = c
  return (
    <div className="run">
      <div className="run-modes" role="group" aria-label="Targeting strategy">
        <button aria-pressed={mode === 'all'} onClick={() => setMode('all')}>Call everyone</button>
        <button aria-pressed={mode === 'model'} onClick={() => setMode('model')}>Call the model's top</button>
        <button aria-pressed={mode === 'random'} onClick={() => setMode('random')}>Same number, at random</button>
      </div>
      <label className={`run-slider ${mode === 'model' ? '' : 'is-off'}`}>
        <span>Call a client when the model's score is at least <b>{t.toFixed(2)}</b>{Math.abs(t - threshold.tuned) < 0.001 && <em> our threshold</em>}</span>
        <input type="range" min={0.02} max={0.6} step={0.01} value={t} disabled={mode !== 'model'} onChange={(e) => setT(+e.target.value)} />
      </label>
      <dl className="run-out" aria-live="polite">
        <div><dt>Calls made</dt><dd>{fmt.int(out.calls)}</dd></div>
        <div><dt>Subscribers reached</dt><dd className="yes">{fmt.int(out.subs)}</dd></div>
        <div><dt>Subscribers missed</dt><dd className="miss">{fmt.int(out.missed)}</dd></div>
        <div><dt>Hit rate</dt><dd>{pct(out.hit)}</dd></div>
      </dl>
      <p className="run-note">Real results on the {fmt.int(campaign.all.calls)} held-out test calls. The 0.09 threshold assumes a subscription is worth 10 calls; that value is our assumption, not the bank's figure.</p>
    </div>
  )
}

function Answer({ n }: { n: number }) {
  if (n === 0) return null
  const said = dialled.slice(0, n), yeses = said.reduce((a, b) => a + b, 0), last = said[n - 1]
  return (
    <p className="answer" aria-live="polite">
      <b className={last ? 'yes' : ''}>{last ? '“Yes, sign me up.”' : '“No, thank you.”'}</b>
      <span>{n} {n === 1 ? 'call' : 'calls'} answered, {yeses} said yes. In the full dataset {fmt.pct(100 - dataset.yesRate, 0)} said no.</span>
    </p>
  )
}

function Doors() {
  const m = Math.floor(deck.totalSeconds / 60), s = Math.round(deck.totalSeconds % 60)
  return (
    <section className="doors page" id="doors" aria-label="Where to go next">
      <Link to="/explore" className="door"><span className="door-title">Explore the project</span><span className="door-text">The research as a journey: the data, the calendar that shaped everything, seven models, the threshold and the challenge we could not fix.</span></Link>
      <a href="/present" className="door"><span className="door-title">Start presentation</span><span className="door-text">Our {deck.slides} original slides, about {m} minutes {s} seconds with optional narration on every slide, captions and an automatic mode.</span></a>
      <Link to="/learn" className="door"><span className="door-title">Learn the project</span><span className="door-text">A study guide for the team: every decision in plain words, hands-on demonstrations and the questions a professor is likely to ask.</span></Link>
    </section>
  )
}
function Team() {
  return (
    <section className="team page">
      <h2>The team</h2>
      <ul>{team.members.map((m) => <li key={m}>{m}</li>)}</ul>
      <p className="soft">{team.id}, {team.course}, {team.school}, {team.term}. Data from Moro, Cortez and Rita (2014), UCI Bank Marketing. This is prediction, not causation: nothing here says what makes a client subscribe.</p>
    </section>
  )
}
const Buttons = () => (
  <div className="hero-actions">
    <Link className="btn btn-primary" to="/explore">Explore the project</Link>
    <a className="btn btn-ghost" href="/present">Start presentation</a>
    <Link className="btn btn-ghost" to="/learn">Learn the project</Link>
  </div>
)
const catchCopy = (
  <>
    <h2>The catch</h2>
    <p>The model learned <em>when</em> to call more than <em>whom</em>. Trained on earlier calls and scored on later ones, gradient boosting falls from {fmt.auc(timeSplit.models[0].random)} to <b className="miss">{fmt.auc(timeSplit.models[0].later)}</b>, while logistic regression holds {fmt.auc(timeSplit.models[2].later)}.</p>
    <p>So we would start with logistic regression, and keep retraining.</p>
  </>
)

/* ---------- 3D tour ---------- */
function Tour({ onFail }: { onFail: () => void }) {
  const tour = useRef<HTMLDivElement>(null)
  const progress = useRef(0)
  const beats = useRef<Partial<Record<BeatId, HTMLElement | null>>>({})
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState(true)
  const [running, setRunning] = useState(false)   // campaign act on screen
  const [answered, setAnswered] = useState(0)
  const c = useCampaign()

  useEffect(() => {
    const el = tour.current!
    const apply = (p: number) => {
      progress.current = p
      for (const id of Object.keys(BEATS) as BeatId[]) {
        const node = beats.current[id]; if (!node) continue
        const [a, b] = BEATS[id]
        const o = Math.min(1, Math.max(0, (p - a) / 0.025 + (a === 0 ? 1 : 0))) * Math.min(1, Math.max(0, (b - p) / 0.025))
        node.style.opacity = String(o)
        node.style.transform = `translateY(${(1 - o) * 18}px)`
        node.style.visibility = o > 0.01 ? 'visible' : 'hidden'
      }
      setRunning(p > 0.71 && p < 0.9)
    }
    apply(0)
    const st = ScrollTrigger.create({ trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.7, onUpdate: (s) => apply(s.progress) })
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    return () => { st.kill(); io.disconnect() }
  }, [])

  const ref = (id: BeatId) => (n: HTMLElement | null) => { beats.current[id] = n }
  const cut = campaign.model
  return (
    <div className="tour" ref={tour}>
      <div className="tour-stage on-ink">
        <div className={`tour-canvas ${ready ? 'is-ready' : ''}`}>
          <Guard onFail={onFail}>
            <Suspense fallback={null}>
              <World progress={progress} plan={running ? c.plan : null} ringing={answered === 0} onAnswer={() => setAnswered((n) => n + 1)} active={active} onFail={onFail} />
              <Ready on={() => setReady(true)} />
            </Suspense>
          </Guard>
        </div>
        <div className={`tour-poster ${ready ? 'is-gone' : ''}`} aria-hidden={ready}>
          <img src="/assets/img/phone-desk.webp" alt="" />
          <p role="status">{ready ? '' : 'Switching on the call centre…'}</p>
        </div>

        <section className="beat beat-title" ref={ref('title')}>
          <p className="hero-course">{team.course}, {team.id}. {team.school}.</p>
          <h1>Who should<br />the bank call?</h1>
          <p className="hero-lede">A Portuguese bank phoned {fmt.int(dataset.rows)} clients to sell term deposits. We built a model that ranks them before anyone dials.</p>
          <Buttons />
          <p className="hero-names">{team.members.join(', ')}</p>
          <div className="hero-ring">
            <button className="ring-btn" onClick={() => setAnswered((n) => n + 1)}>{answered === 0 ? 'The phone is ringing. Answer it' : 'Make the next call'}</button>
            <Answer n={answered} />
          </div>
          <p className="scroll-cue" aria-hidden="true">Scroll to walk through the campaign</p>
        </section>

        <section className="beat beat-left" ref={ref('floor')}>
          <h2>{fmt.int(dataset.rows)} calls,<br />one at a time</h2>
          <p>Between May 2008 and November 2010 the call centre rang every client on the list. <b>{fmt.pct(100 - dataset.yesRate, 0)}</b> of those calls ended without a subscription.</p>
        </section>

        <section className="beat beat-top" ref={ref('tiles')}>
          <h2>Every call becomes a tile</h2>
          <p>These are the {fmt.int(campaign.all.calls)} calls we held back to test the model, in the order the bank dialled. The <span className="yes">{campaign.all.subs} yellow</span> ones ended in a subscription.</p>
        </section>

        <section className="beat beat-top" ref={ref('rank')}>
          <h2>The model ranks them</h2>
          <p>Each client gets a score before the call. Sort by it, best first, and the yeses gather at the front. Test ROC AUC: <b>{fmt.auc(testResult.auc)}</b>, against 0.500 for a random order.</p>
        </section>

        <section className="beat beat-right" ref={ref('cut')}>
          <h2>Call only the top</h2>
          <dl className="cut-stats">
            <div><dt>calls instead of {fmt.int(campaign.all.calls)}</dt><dd>{fmt.int(cut.calls)}</dd></div>
            <div><dt>subscribers reached</dt><dd className="yes">{cut.subs}</dd></div>
            <div><dt>subscribers missed</dt><dd className="miss">{campaign.missed}</dd></div>
          </dl>
          <p>The hit rate rises from {campaign.all.hit}% to <b>{cut.hit}%</b>, and {fmt.int(campaign.callsSaved)} calls are never made.</p>
        </section>

        <section className="beat beat-run" ref={ref('run')}>
          <h2>Now you run the campaign</h2>
          <CampaignPanel c={c} />
        </section>

        <section className="beat beat-left beat-catch" ref={ref('catch')}>{catchCopy}<p className="catch-key">Pillars show ROC AUC above 0.500, the score of a random ranking. Outlines: 5-fold cross-validation on a random split. Solid: refit on the earliest 80% of calls, scored on the latest 20%. A diagnostic, not a clean future test.</p></section>

        <div className="pillar-labels" aria-hidden="true">
          {timeSplit.models.map((m) => <div className="pillar-label" key={m.name}><b>{m.name}</b><span>{fmt.auc(m.random)} on a random split</span><strong>{fmt.auc(m.random)}</strong><span>on later calls</span></div>)}
        </div>
        <a className="tour-skip" href="#doors">Skip the tour</a>
      </div>
    </div>
  )
}
function Ready({ on }: { on: () => void }) { useEffect(() => { const t = setTimeout(on, 350); return () => clearTimeout(t) }, [on]); return null }

/* ---------- 2D version: no WebGL, reduced motion, small screens ---------- */
function Story() {
  const c = useCampaign()
  const [answered, setAnswered] = useState(0)
  const cut = campaign.model
  return (
    <>
      <section className="s-hero on-ink">
        <img className="s-hero-photo" src="/assets/img/phone-desk.webp" alt="A cream push-button desk telephone with a coiled cord on a dark desk." width="1600" height="1067" />
        <div className="page s-hero-copy">
          <p className="hero-course">{team.course}, {team.id}. {team.school}.</p>
          <h1>Who should<br />the bank call?</h1>
          <p className="hero-lede">A Portuguese bank phoned {fmt.int(dataset.rows)} clients to sell term deposits. We built a model that ranks them before anyone dials.</p>
          <Buttons />
          <p className="hero-names">{team.members.join(', ')}</p>
          <div className="hero-ring">
            <button className="ring-btn" onClick={() => setAnswered((n) => n + 1)}>{answered === 0 ? 'The phone is ringing. Answer it' : 'Make the next call'}</button>
            <Answer n={answered} />
          </div>
        </div>
      </section>
      <div className="s-steps on-ink">
        <section className="page s-step">
          <div><h2>{fmt.int(dataset.rows)} calls, one at a time</h2><p>Between May 2008 and November 2010 the call centre rang every client on the list. <b>{fmt.pct(100 - dataset.yesRate, 0)}</b> of those calls ended without a subscription.</p></div>
          <img className="s-photo" src="/assets/img/callcentre-alt.webp" alt="An empty call centre from the 2000s: rows of grey cubicles with CRT monitors under fluorescent lights." loading="lazy" width="2000" height="1497" />
        </section>
        <section className="page s-step">
          <div><h2>Every call becomes a tile</h2><p>The {fmt.int(campaign.all.calls)} calls we held back to test the model, in the order the bank dialled. The <span className="yes">{campaign.all.subs} yellow</span> ones ended in a subscription.</p></div>
          <CallField />
        </section>
        <section className="page s-step">
          <div><h2>The model ranks them</h2><p>Sort by the model's score, best first, and the yeses gather at the front. Test ROC AUC: <b>{fmt.auc(testResult.auc)}</b>, against 0.500 for a random order.</p></div>
          <CallField sorted />
        </section>
        <section className="page s-step">
          <div><h2>Call only the top</h2><p><b>{fmt.int(cut.calls)}</b> calls instead of {fmt.int(campaign.all.calls)} reach <b className="yes">{cut.subs}</b> subscribers and miss <b className="miss">{campaign.missed}</b>. The hit rate rises from {campaign.all.hit}% to {cut.hit}%.</p></div>
          <CallField sorted called={cut.calls} />
        </section>
        <section className="page s-step s-step-run">
          <div><h2>Now you run the campaign</h2><CampaignPanel c={c} /></div>
          <CallField sorted={c.plan.sorted} called={c.plan.called} randomPick={c.plan.random} />
        </section>
        <section className="page s-step s-catch"><div>{catchCopy}</div></section>
      </div>
    </>
  )
}

export default function Home() {
  const reduced = usePrefersReducedMotion()
  const [use3d, setUse3d] = useState<boolean | null>(null)
  useEffect(() => {
    const decide = () => setUse3d((prev) => (prev === false && !reduced ? prev : !reduced && hasWebGL() && window.innerWidth >= 820))
    setUse3d(!reduced && hasWebGL() && window.innerWidth >= 820)
    window.addEventListener('resize', decide)
    return () => window.removeEventListener('resize', decide)
  }, [reduced])
  const fail = useMemo(() => () => setUse3d(false), [])
  return (
    <>
      <SiteNav onInk />
      <main id="main" className="home">
        {use3d === null ? <div className="tour-boot on-ink" /> : use3d ? <Tour onFail={fail} /> : <Story />}
        <Doors />
        <Team />
      </main>
      <SiteFooter />
    </>
  )
}
