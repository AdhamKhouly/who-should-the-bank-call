/* Small shared pieces for the Learn lab. */
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../lib/hooks'

export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/* A number that glides to its target, so a change reads as a change. Jumps under reduced motion. */
export function useTween(target: number, ms = 600) {
  const reduced = usePrefersReducedMotion()
  const [v, setV] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (reduced) { setV(target); from.current = target; return }
    const a = from.current, t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / ms)), e = 1 - Math.pow(1 - k, 3)
      const cur = a + (target - a) * e
      from.current = cur; setV(cur)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms, reduced])
  return v
}
export function Count({ to, format = (v: number) => Math.round(v).toLocaleString('en-US'), ms }: { to: number; format?: (v: number) => string; ms?: number }) {
  const v = useTween(to, ms)
  return <>{format(v)}</>
}

/* True while the element is near the viewport (used to mount heavy things late and unmount them after). */
export function useNear<T extends Element>(margin = '500px') {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [margin])
  return [ref, near] as const
}

/* One station of the lab: a numbered ink stage with what it shows, and what it meant for us. */
export function Station({ id, n, title, kind, lead, project, note, children }: {
  id: string; n: number; title: string; kind: 'real' | 'illustration'; lead: ReactNode; project: ReactNode; note?: ReactNode; children: ReactNode
}) {
  return (
    <section id={id} className="st" aria-labelledby={`${id}-h`}>
      <header className="st-head">
        <span className="st-n num" aria-hidden="true">{n}</span>
        <div>
          <h3 id={`${id}-h`}>{title}</h3>
          <p className="st-lead">{lead}</p>
        </div>
      </header>
      <div className="st-stage plate">
        <p className="st-tag">{kind === 'real'
          ? <span className="tag tag-real">Project result</span>
          : <span className="tag tag-illustrative">Illustration, not project data</span>}</p>
        {children}
        {note && <p className="plate-note">{note}</p>}
      </div>
      <p className="st-project"><strong>In our project.</strong> {project}</p>
    </section>
  )
}
