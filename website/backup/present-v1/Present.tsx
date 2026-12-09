/* Presentation mode. Independent of the rest of the site: no WebGL, no scroll libraries.
   One <audio> element plays one slide's narration at a time, so narration can never overlap.
   Manual mode: arrows step through builds and slides; narration plays only when asked.
   Automatic mode: narration plays, builds follow its cues, and the deck advances by itself
   through the main slides (the appendix never auto-plays). */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import manifestJson from './narration.manifest.json'
import { mainCount, slides } from './slides'
import './present.css'

type Cue = { start: number; end: number; step: number; text: string }
type Narration = { id: string; appendix: boolean; audio: string; duration: number; transition: number; script: string; cues: Cue[] }
const manifest = manifestJson as { voice: string; totals: { narrationSeconds: number; transitionSeconds: number; totalSeconds: number }; slides: Narration[] }
const narr = new Map(manifest.slides.map((s) => [s.id, s]))
const STAGE_W = 1280, STAGE_H = 720
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
const slugOf = (i: number) => (i < mainCount ? String(i + 1) : `a${i - mainCount + 1}`)
function indexOf(slug: string | undefined) {
  if (!slug) return 0
  const a = /^a(\d+)$/i.exec(slug)
  if (a) return Math.min(slides.length - 1, mainCount + Math.max(1, +a[1]) - 1)
  if (/^\d+$/.test(slug)) return Math.min(mainCount - 1, Math.max(0, +slug - 1))
  const byId = slides.findIndex((s) => s.id === slug)
  return byId >= 0 ? byId : 0
}
/* planned seconds from the start of slide i to the end of the main deck */
const plannedFrom = (i: number) => slides.slice(i, mainCount).reduce((t, s, k, arr) => t + (narr.get(s.id)?.duration ?? 0) + (k < arr.length - 1 ? narr.get(s.id)?.transition ?? 0 : 0), 0)

export default function Present() {
  const params = useParams()
  const navigate = useNavigate()
  const index = indexOf(params.slide)
  const slide = slides[index]
  const n = narr.get(slide.id)!
  const isAppendix = index >= mainCount

  const [step, setStep] = useState(0)
  const [auto, setAuto] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [volume, setVolume] = useState(1)
  const [captions, setCaptions] = useState(true)
  const [notes, setNotes] = useState(false)
  const [overview, setOverview] = useState(false)
  const [help, setHelp] = useState(false)
  const [startScreen, setStartScreen] = useState(!params.slide)
  const [hidden, setHidden] = useState(false)   // H: hide the interface until H again
  const [idle, setIdle] = useState(false)
  const [finished, setFinished] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [audioFailed, setAudioFailed] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [scale, setScale] = useState(1)
  const [isFs, setIsFs] = useState(false)

  const audio = useRef<HTMLAudioElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const stageWrap = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const startedAt = useRef<number | null>(null)
  const autoRef = useRef(auto); autoRef.current = auto
  const indexRef = useRef(index); indexRef.current = index
  const speechRun = useRef(0)

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }
  const startClock = () => { if (startedAt.current == null) startedAt.current = performance.now() }

  const go = useCallback((i: number, opts: { built?: boolean } = {}) => {
    const next = Math.min(slides.length - 1, Math.max(0, i))
    startClock()
    setFinished(false)
    pendingBuilt.current = !!opts.built
    navigate(`/present/${slugOf(next)}`, { replace: true })
  }, [navigate])
  const pendingBuilt = useRef(false)

  /* ---------- narration ---------- */
  const stopSpeech = () => { speechRun.current++; try { window.speechSynthesis?.cancel() } catch { /* not available */ } }
  const halt = useCallback(() => {
    clearTimers(); stopSpeech()
    const a = audio.current
    if (a) { a.pause(); try { a.currentTime = 0 } catch { /* not loaded yet */ } }
    setPlaying(false); setTime(0)
  }, [])

  const onEnded = useCallback(() => {
    setPlaying(false)
    setStep(slides[indexRef.current].builds - 1)
    if (!autoRef.current) return
    const i = indexRef.current
    if (i >= mainCount - 1) { setAuto(false); setFinished(true); return }
    later(() => go(i + 1), 600)   // hold, then advance; the next slide waits another second before speaking
  }, [go])

  /* Fallback if the recorded audio cannot load: browser speech, or a silent timer. */
  const fallback = useCallback(() => {
    const cues = narr.get(slides[indexRef.current].id)!.cues
    const run = ++speechRun.current
    setPlaying(true)
    const synth = window.speechSynthesis
    if (!synth) { later(onEnded, narr.get(slides[indexRef.current].id)!.duration * 1000); return }
    const say = (k: number) => {
      if (run !== speechRun.current) return
      if (k >= cues.length) { onEnded(); return }
      setStep((s) => Math.max(s, cues[k].step)); setTime(cues[k].start)
      const u = new SpeechSynthesisUtterance(cues[k].text)
      u.lang = 'en-US'; u.rate = 0.95; u.volume = volume
      u.onend = () => say(k + 1); u.onerror = () => say(k + 1)
      synth.speak(u)
    }
    say(0)
  }, [onEnded, volume])

  const play = useCallback((fromStart = false) => {
    startClock(); clearTimers()
    const a = audio.current
    if (!a) return
    if (audioFailed) { stopSpeech(); setStep(0); fallback(); return }
    if (fromStart || a.ended) { try { a.currentTime = 0 } catch { /* ignore */ } setStep(0) }
    a.play().then(() => { setPlaying(true); setBlocked(false) }).catch((e: DOMException) => {
      if (e.name === 'NotAllowedError') setBlocked(true)
      else if (e.name !== 'AbortError') { setAudioFailed(true); fallback() }
    })
  }, [audioFailed, fallback])
  const pause = useCallback(() => { clearTimers(); audio.current?.pause(); if (audioFailed) stopSpeech(); setPlaying(false) }, [audioFailed])
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play])

  /* slide change: stop whatever was playing, reset, and in automatic mode start the new narration */
  useEffect(() => {
    halt(); setAudioFailed(false)
    setStep(pendingBuilt.current ? slide.builds - 1 : 0); pendingBuilt.current = false
    if (autoRef.current && !isAppendix) later(() => play(true), 1000)
    if (isAppendix && autoRef.current) setAuto(false)
    const nextId = slides[index + 1]?.id
    if (nextId) { const pre = new Audio(); pre.preload = 'auto'; pre.src = narr.get(nextId)!.audio }
    return clearTimers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => { if (audio.current) audio.current.volume = volume }, [volume, index])
  useEffect(() => () => { clearTimers(); stopSpeech() }, [])

  const onTime = () => {
    const a = audio.current
    if (!a) return
    setTime(a.currentTime)
    let s = 0
    for (const c of n.cues) if (a.currentTime >= c.start - 0.05) s = c.step
    setStep((prev) => Math.max(prev, s))
  }
  const cue = useMemo(() => (playing || time > 0 ? [...n.cues].reverse().find((c) => time >= c.start - 0.05) ?? null : null), [n, time, playing])

  /* ---------- navigation ---------- */
  const next = useCallback(() => {
    if (!autoRef.current && !playing && step < slide.builds - 1) { startClock(); setStep(step + 1); return }
    if (index < slides.length - 1) go(index + 1)
  }, [playing, step, slide, index, go])
  const prev = useCallback(() => { if (index > 0) go(index - 1, { built: true }) }, [index, go])
  const restart = useCallback(() => { halt(); startedAt.current = null; setElapsed(0); setFinished(false); setAuto(false); setStartScreen(true); navigate('/present/1', { replace: true }) }, [halt, navigate])
  const beginAuto = useCallback(() => {
    setStartScreen(false); setFinished(false); setAuto(true); autoRef.current = true
    startedAt.current = performance.now(); setElapsed(0)
    if (indexRef.current >= mainCount) { go(0); return }
    setStep(0); play(true)
  }, [go, play])
  const setMode = useCallback((a: boolean) => {
    setAuto(a); autoRef.current = a
    if (a) { if (isAppendix) go(0); else if (!playing) play(time === 0) } else clearTimers()
  }, [isAppendix, playing, play, time, go])
  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else root.current?.requestFullscreen?.().catch(() => { /* not permitted */ })
  }, [])

  /* ---------- clock, scaling, idle, keyboard ---------- */
  useEffect(() => {
    const id = window.setInterval(() => { if (startedAt.current != null) setElapsed((performance.now() - startedAt.current) / 1000) }, 250)
    return () => clearInterval(id)
  }, [])
  useLayoutEffect(() => {
    const el = stageWrap.current!
    const fit = () => setScale(Math.min(el.clientWidth / STAGE_W, el.clientHeight / STAGE_H))
    const ro = new ResizeObserver(fit); ro.observe(el); fit()
    const fs = () => setIsFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fs)
    return () => { ro.disconnect(); document.removeEventListener('fullscreenchange', fs) }
  }, [])
  useEffect(() => {
    let t = 0
    const wake = () => { setIdle(false); clearTimeout(t); t = window.setTimeout(() => setIdle(true), 3200) }
    wake()
    window.addEventListener('pointermove', wake); window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake)
    return () => { clearTimeout(t); window.removeEventListener('pointermove', wake); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake) }
  }, [])
  useEffect(() => {
    // keep the projector awake while presenting
    let lock: { release: () => Promise<void> } | null = null
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    if (auto && wl) wl.request('screen').then((l) => { lock = l }).catch(() => { /* optional */ })
    return () => { lock?.release().catch(() => { /* ignore */ }) }
  }, [auto])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement)?.tagName
      const k = e.key
      // a focused slider keeps its own arrow keys; every other shortcut still works
      if (tag === 'INPUT' && (k.startsWith('Arrow') || k === 'Home' || k === 'End' || k.startsWith('Page'))) return
      if (k === 'Escape') { setOverview(false); setHelp(false); return }
      if (startScreen) { if (k === 'Enter' || k === 'ArrowRight' || k === ' ') { e.preventDefault(); setStartScreen(false); startClock() } else if (k.toLowerCase() === 'a') beginAuto(); return }
      if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); next() }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev() }
      else if (k === ' ') { e.preventDefault(); if (tag !== 'BUTTON') toggle() }
      else if (k === 'Home') { e.preventDefault(); go(0) }
      else if (k === 'End') { e.preventDefault(); go(mainCount - 1) }
      else switch (k.toLowerCase()) {
        case 'r': play(true); break
        case 's': halt(); break
        case 'f': fullscreen(); break
        case 'n': setNotes((v) => !v); break
        case 'c': setCaptions((v) => !v); break
        case 'o': setOverview((v) => !v); break
        case 'h': setHidden((v) => !v); break
        case 'a': setMode(!autoRef.current); break
        case '?': setHelp((v) => !v); break
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [next, prev, toggle, play, halt, fullscreen, setMode, go, startScreen, beginAuto])

  useEffect(() => { document.title = `${isAppendix ? 'Appendix' : `Slide ${index + 1}`}: ${slide.title} · Who should the bank call?` }, [index, slide, isAppendix])

  const chromeOff = hidden || (idle && (playing || isFs) && !overview && !notes && !startScreen && !help)
  const left = isAppendix ? 0 : plannedFrom(index) - Math.min(time, n.duration)
  const total = manifest.totals.totalSeconds
  const deckProgress = isAppendix ? 1 : (total - left) / total
  const label = isAppendix ? `Appendix ${index - mainCount + 1} of ${slides.length - mainCount}` : `${index + 1} / ${mainCount}`

  return (
    <div className={`present ${chromeOff ? 'chrome-off' : ''} ${notes ? 'with-notes' : ''}`} ref={root}>
      <audio ref={audio} src={n.audio} preload="auto" onTimeUpdate={onTime} onEnded={onEnded}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => { setAudioFailed(true); if (autoRef.current) { setStep(0); fallback() } }} />

      <div className="p-main">
        <div className="p-stagewrap" ref={stageWrap}>
          <main id="main" className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }} aria-roledescription="slide" aria-label={`${label}. ${slide.title}`}>
            <div className="stage-in" key={slide.id}>{slide.render(step)}</div>
            <div className="s-number" aria-hidden="true">{isAppendix ? `A${index - mainCount + 1}` : String(index + 1).padStart(2, '0')}</div>
          </main>
          <button className="p-zone p-zone-prev" onClick={prev} aria-label="Previous slide" tabIndex={-1} />
          <button className="p-zone p-zone-next" onClick={next} aria-label="Next" tabIndex={-1} />
        </div>

        {captions && (auto || playing || time > 0) && <div className="p-captionbar" aria-live="off"><p>{cue?.text ?? ''}</p></div>}

        <div className="p-deckbar" role="progressbar" aria-label="Presentation progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(deckProgress * 100)}>
          <i style={{ width: `${deckProgress * 100}%` }} />
        </div>

        <div className="p-controls" role="toolbar" aria-label="Presentation controls"
          onPointerUp={(e) => { const b = (e.target as HTMLElement).closest('button'); if (b) window.setTimeout(() => b.blur(), 0) }}>
          <div className="p-group">
            <button onClick={prev} disabled={index === 0} aria-label="Previous slide" title="Previous (←)"><Icon d="M15 5l-7 7 7 7" /></button>
            <span className="p-count" aria-live="polite">{label}</span>
            <button onClick={next} disabled={index === slides.length - 1 && step >= slide.builds - 1} aria-label="Next slide or build" title="Next (→)"><Icon d="M9 5l7 7-7 7" /></button>
          </div>

          <div className="p-group p-audio">
            <button onClick={toggle} aria-label={playing ? 'Pause narration' : 'Play narration'} title="Play or pause narration (Space)" className="p-play">
              {playing ? <Icon d="M8 5v14M16 5v14" /> : <Icon d="M7 4l13 8-13 8z" fill />}
            </button>
            <button onClick={() => play(true)} aria-label="Replay this slide's narration" title="Replay (R)"><Icon d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" /></button>
            <button onClick={halt} aria-label="Stop narration" title="Stop (S)"><Icon d="M6 6h12v12H6z" fill /></button>
            <input className="p-seek" type="range" min={0} max={n.duration} step={0.1} value={Math.min(time, n.duration)} aria-label="Narration position"
              style={{ ['--p' as string]: `${(Math.min(time, n.duration) / n.duration) * 100}%` }}
              onPointerUp={(e) => e.currentTarget.blur()}
              onChange={(e) => { const a = audio.current; if (a && !audioFailed) { a.currentTime = +e.target.value; setTime(+e.target.value) } }} />
            <span className="p-time">{clock(time)} / {clock(n.duration)}</span>
            <label className="p-vol" title="Volume"><Icon d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6" /><span className="sr-only">Volume</span>
              <input type="range" min={0} max={1} step={0.05} value={volume} onPointerUp={(e) => e.currentTarget.blur()} onChange={(e) => setVolume(+e.target.value)} /></label>
          </div>

          <div className="p-group p-clock" title="Elapsed since you started · planned time left in the main deck">
            <span>Elapsed <b>{clock(elapsed)}</b></span>
            <span className={elapsed + left > 600 ? 'is-over' : ''}>Left <b>{clock(left)}</b></span>
          </div>

          <div className="p-group">
            <div className="p-mode" role="group" aria-label="Presentation mode">
              <button aria-pressed={!auto} onClick={() => setMode(false)} title="Manual: you advance the slides (A)">Manual</button>
              <button aria-pressed={auto} onClick={() => setMode(true)} title="Automatic: narration plays and slides advance (A)">Automatic</button>
            </div>
            <button aria-pressed={captions} onClick={() => setCaptions(!captions)} title="Captions (C)">Captions</button>
            <button aria-pressed={notes} onClick={() => setNotes(!notes)} title="Presenter notes and transcript (N)">Notes</button>
            <button onClick={() => setOverview(true)} title="Slide overview (O)">Slides</button>
            <button onClick={restart} title="Restart from the first slide">Restart</button>
            <button onClick={fullscreen} aria-label={isFs ? 'Exit full screen' : 'Full screen'} title="Full screen (F)"><Icon d={isFs ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} /></button>
            <button onClick={() => setHidden(true)} title="Hide these controls (H to show again)">Hide</button>
            <button onClick={() => setHelp(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">?</button>
            <Link to="/" className="p-exit" title="Leave the presentation">Exit</Link>
          </div>
        </div>
      </div>

      {notes && (
        <aside className="p-notes" aria-label="Presenter notes and transcript">
          <h2>{slide.title}</h2>
          <p className="p-notes-meta">{label} · planned {clock(n.duration)}{slide.rubric ? ` · covers: ${slide.rubric}` : ''}</p>
          <h3>Memory aids</h3>
          <ul>{slide.notes.map((x) => <li key={x}>{x}</li>)}</ul>
          <h3>Narration transcript</h3>
          <ol className="p-transcript">
            {n.cues.map((c, i) => (
              <li key={i} className={cue === c ? 'is-now' : ''}>
                <button onClick={() => { const a = audio.current; if (a && !audioFailed) { a.currentTime = c.start; setTime(c.start); setStep((s) => Math.max(s, c.step)) } }}>{c.text}</button>
              </li>
            ))}
          </ol>
        </aside>
      )}

      {hidden && <button className="p-unhide" onClick={() => setHidden(false)} aria-label="Show controls">Show controls (H)</button>}

      {blocked && (
        <div className="p-toast" role="alert"><p>Your browser blocked sound until you interact with the page.</p><button className="btn btn-primary btn-small" onClick={() => play()}>Turn on narration</button></div>
      )}
      {audioFailed && playing && <div className="p-toast p-toast-quiet" role="status"><p>Recorded narration could not load. Using your browser's voice instead.</p></div>}

      {startScreen && (
        <div className="p-overlay p-start" role="dialog" aria-modal="true" aria-label="Start the presentation">
          <div className="p-start-in">
            <p className="p-start-kicker">{mainCount} slides, {clock(total)} with narration, appendix slides for questions</p>
            <h2>Who should the bank call?</h2>
            <div className="p-start-actions">
              <button className="btn btn-primary" onClick={() => { setStartScreen(false); startClock() }} autoFocus>Present manually</button>
              <button className="btn btn-ghost" onClick={beginAuto}>Play automatically with narration</button>
            </div>
            <p className="p-start-hint">Arrow keys move through the deck. Space plays or pauses narration. F is full screen, N is notes, H hides the controls, ? lists every shortcut.</p>
            <Link to="/">Back to the site</Link>
          </div>
        </div>
      )}

      {finished && !startScreen && (
        <div className="p-toast p-done" role="status">
          <p>End of the main presentation. Elapsed {clock(elapsed)}.</p>
          <button className="btn btn-ghost btn-small" onClick={() => { setFinished(false); setOverview(true) }}>Open the appendix</button>
          <button className="btn btn-ghost btn-small" onClick={restart}>Restart</button>
        </div>
      )}

      {overview && (
        <div className="p-overlay" role="dialog" aria-modal="true" aria-label="Slide overview" onClick={(e) => { if (e.target === e.currentTarget) setOverview(false) }}>
          <div className="p-overview">
            <header><h2>Slides</h2><button onClick={() => setOverview(false)} autoFocus>Close (Esc)</button></header>
            <ol className="p-grid">
              {slides.slice(0, mainCount).map((s, i) => (
                <li key={s.id}><button aria-current={i === index} onClick={() => { setOverview(false); go(i) }}>
                  <span className="num">{String(i + 1).padStart(2, '0')}</span><span className="p-grid-sec">{s.section}</span><b>{s.title}</b><small>{clock(narr.get(s.id)!.duration)}</small></button></li>
              ))}
            </ol>
            <h3>Appendix, for questions</h3>
            <ol className="p-grid">
              {slides.slice(mainCount).map((s, k) => (
                <li key={s.id}><button aria-current={mainCount + k === index} onClick={() => { setOverview(false); go(mainCount + k) }}>
                  <span className="num">A{k + 1}</span><b>{s.title}</b><small>{clock(narr.get(s.id)!.duration)}</small></button></li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {help && (
        <div className="p-overlay" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(e) => { if (e.target === e.currentTarget) setHelp(false) }}>
          <div className="p-overview p-help">
            <header><h2>Keyboard shortcuts</h2><button onClick={() => setHelp(false)} autoFocus>Close (Esc)</button></header>
            <dl>
              {[['→ or Page Down', 'Next build, then next slide'], ['← or Page Up', 'Previous slide'], ['Space', 'Play or pause narration'], ['R', 'Replay this slide’s narration'], ['S', 'Stop narration'],
                ['A', 'Switch between manual and automatic'], ['C', 'Captions on or off'], ['N', 'Presenter notes and transcript'], ['O', 'Slide overview'], ['F', 'Full screen'], ['H', 'Hide or show the controls'], ['Home / End', 'First slide / last main slide']]
                .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p>Direct links: add the slide number to the address, for example <code>/present/12</code>, or <code>/present/a2</code> for the second appendix slide.</p>
          </div>
        </div>
      )}
    </div>
  )
}

function Icon({ d, fill = false }: { d: string; fill?: boolean }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 0 : 2.2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
}
