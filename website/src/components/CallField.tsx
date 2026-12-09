/* The call field: every one of the 8,236 test-set calls as one dot.
   142 columns x 58 rows = 8,236 exactly. Yellow dots ended in a subscription (928).
   `sorted` moves each call from the order the bank dialled (shuffled here) to the model's
   ranking, best score first, filling columns left to right. `called` draws the cut-off:
   calls after it are skipped. All positions come from the real test-set ranking. */
import { useEffect, useRef } from 'react'
import { results } from '../data/project'
import { usePrefersReducedMotion } from '../lib/hooks'

export const FIELD_COLS = 142
export const FIELD_ROWS = 58
const N = results.test.n

function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/* rank r -> shuffled slot (the "as dialled" order) */
const shuffled = (() => {
  const a = Uint16Array.from({ length: N }, (_, i) => i)
  const rnd = mulberry(810)
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t }
  return a
})()
const jitter = (() => { const rnd = mulberry(109); return Float32Array.from({ length: N }, () => rnd()) })()
const isYes = Uint8Array.from(results.rankBits, (c) => (c === '1' ? 1 : 0))

export type FieldState = {
  sorted?: boolean      // false: as dialled; true: ranked by model score
  reveal?: boolean      // colour the calls that ended in a subscription
  called?: number | null// cut-off in number of calls (ranked order); null = no cut-off
  randomPick?: boolean  // with `called`, highlight the same number of random calls instead of top-ranked
}

export function CallField({ sorted = false, reveal = true, called = null, randomPick = false, className = '', label }: FieldState & { className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()
  const target = useRef({ sort: sorted ? 1 : 0, reveal: reveal ? 1 : 0, cut: called == null ? 0 : 1, called: called ?? N, random: randomPick ? 1 : 0 })
  const cur = useRef({ ...target.current })
  target.current = { sort: sorted ? 1 : 0, reveal: reveal ? 1 : 0, cut: called == null ? 0 : 1, called: called ?? cur.current.called, random: randomPick ? 1 : 0 }

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0, w = 0, h = 0, running = true, visible = true
    const css = getComputedStyle(document.documentElement)
    const col = (n: string) => css.getPropertyValue(n).trim()
    const YES = col('--yellow') || '#f5c518', NO = '#5f7bd0', MISS = col('--coral') || '#ff7a59', LINE = col('--on-ink') || '#fff'

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = r.width; h = r.height
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    }
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

    function draw() {
      const c = cur.current
      ctx.clearRect(0, 0, w, h)
      const cw = w / FIELD_COLS, ch = h / FIELD_ROWS
      const d = Math.max(1.2, Math.min(cw, ch) * 0.62)
      const cutCol = c.called / FIELD_ROWS
      for (let pass = 0; pass < 2; pass++) {
        // pass 0: non-subscribers, pass 1: subscribers on top
        for (let r = 0; r < N; r++) {
          const yes = isYes[r]
          if ((yes === 1) !== (pass === 1)) continue
          const s = shuffled[r]
          // staggered travel so the sort reads as motion, not a cross-fade
          const local = ease(Math.min(1, Math.max(0, c.sort * 1.6 - jitter[r] * 0.6)))
          const sx = Math.floor(s / FIELD_ROWS), sy = s % FIELD_ROWS
          const rx = Math.floor(r / FIELD_ROWS), ry = r % FIELD_ROWS
          const x = (sx + (rx - sx) * local + 0.5) * cw, y = (sy + (ry - sy) * local + 0.5) * ch
          // is this call "made" under the current plan?
          const inTop = r < c.called
          const inRandom = s < c.called
          const made = c.random > 0.5 ? inRandom : inTop
          const keep = 1 - c.cut * (made ? 0 : 1)
          if (yes && c.reveal > 0.01) {
            const missed = c.cut > 0.01 && !made
            ctx.globalAlpha = missed ? 0.35 + 0.65 * (1 - c.cut) + 0.4 * c.cut : 1
            ctx.fillStyle = missed && c.cut > 0.5 ? MISS : YES
            const dd = d * (1 + 0.55 * c.reveal)
            ctx.fillRect(x - dd / 2, y - dd / 2, dd, dd)
          } else {
            ctx.globalAlpha = 0.16 + 0.5 * keep
            ctx.fillStyle = NO
            ctx.fillRect(x - d / 2, y - d / 2, d, d)
          }
        }
      }
      ctx.globalAlpha = 1
      if (c.cut > 0.01 && c.random < 0.5 && c.sort > 0.9) {
        const x = cutCol * cw
        ctx.globalAlpha = c.cut
        ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.setLineDash([6, 5])
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); ctx.setLineDash([])
        ctx.globalAlpha = 1
      }
    }

    function tick() {
      if (!running) return
      const c = cur.current, t = target.current
      let moving = false
      const step = (k: 'sort' | 'reveal' | 'cut' | 'random', speed: number) => {
        const diff = t[k] - c[k]
        if (Math.abs(diff) > 0.001) { c[k] += Math.sign(diff) * Math.min(Math.abs(diff), speed); moving = true } else c[k] = t[k]
      }
      if (reduced) { Object.assign(c, t) } else {
        step('sort', 0.011); step('reveal', 0.03); step('cut', 0.035); step('random', 0.08)
        const dc = t.called - c.called
        if (Math.abs(dc) > 1) { c.called += dc * 0.12; moving = true } else c.called = t.called
      }
      if (visible) draw()
      raf = moving ? requestAnimationFrame(tick) : 0
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
    ;(canvas as HTMLCanvasElement & { __kick?: () => void }).__kick = kick

    const ro = new ResizeObserver(resize); ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { draw(); kick() } })
    io.observe(canvas)
    resize(); kick()
    return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [reduced])

  useEffect(() => { (ref.current as (HTMLCanvasElement & { __kick?: () => void }) | null)?.__kick?.() })

  return <canvas ref={ref} className={`callfield ${className}`} role="img"
    aria-label={label ?? `Each dot is one of ${N.toLocaleString('en-US')} test-set calls. Yellow dots ended in a subscription.`}
    style={{ width: '100%', aspectRatio: `${FIELD_COLS} / ${FIELD_ROWS}` }} />
}
