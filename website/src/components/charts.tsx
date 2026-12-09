/* Chart primitives. Every chart sits on a blue plate (see tokens.css) and uses the same
   colour meaning everywhere: yellow = subscribed / the model, sky = everything else, coral = missed. */
import { type ReactNode, useId, useMemo, useState } from 'react'
import { scaleLinear } from 'd3-scale'
import { line as d3line, area as d3area, curveMonotoneX, curveLinear } from 'd3-shape'
import './charts.css'

export const C = { yes: 'var(--yellow)', no: 'var(--sky)', miss: 'var(--coral)', dim: 'var(--ink-3)', text: 'var(--on-ink)' }

export function Plate({ title, note, tag, children, className = '' }: { title?: ReactNode; note?: ReactNode; tag?: 'real' | 'illustrative'; children: ReactNode; className?: string }) {
  return (
    <figure className={`plate ${className}`} style={{ margin: 0 }}>
      {(title || tag) && (
        <figcaption className="plate-head">
          {title && <span className="plate-title">{title}</span>}
          {tag === 'illustrative' && <span className="tag tag-illustrative">Illustration, not project data</span>}
          {tag === 'real' && <span className="tag tag-real">Project result</span>}
        </figcaption>
      )}
      {children}
      {note && <p className="plate-note">{note}</p>}
    </figure>
  )
}

/* ---------- Horizontal bars (HTML, wraps well on phones) ---------- */
export type BarRow = { label: string; value: number; color?: string; strong?: boolean; display?: string; sd?: number }
export function HBars({ rows, max, min = 0, show = true, format = (v: number) => String(v), labelWidth = '15rem', stagger = 60 }: {
  rows: BarRow[]; max: number; min?: number; show?: boolean; format?: (v: number) => string; labelWidth?: string; stagger?: number
}) {
  return (
    <div className="hbars" data-on={show} style={{ ['--label-w' as string]: labelWidth }} role="list">
      {rows.map((r, i) => {
        const w = Math.max(0, ((r.value - min) / (max - min)) * 100)
        return (
          <div className={`hbar ${r.strong ? 'is-strong' : ''}`} key={r.label} role="listitem" aria-label={`${r.label}: ${r.display ?? format(r.value)}`}>
            <span className="hbar-label">{r.label}</span>
            <span className="hbar-track">
              <span className="hbar-fill" style={{ width: `${w}%`, background: r.color ?? C.no, transitionDelay: `${i * stagger}ms` }} />
              {r.sd != null && <span className="hbar-sd" style={{ left: `${((r.value - r.sd - min) / (max - min)) * 100}%`, width: `${((2 * r.sd) / (max - min)) * 100}%` }} />}
              <span className="hbar-value" style={{ left: `${w}%`, transitionDelay: `${i * stagger + 200}ms` }}>{r.display ?? format(r.value)}</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ---------- Dumbbell rows: before → after on one shared axis ---------- */
export type Dumbbell = { label: string; a: number; b: number; sub?: string }
export function Dumbbells({ rows, domain, ticks, aLabel, bLabel, showB = true, show = true, format = (v: number) => v.toFixed(3), bColor = C.yes, worse = false }: {
  rows: Dumbbell[]; domain: [number, number]; ticks: number[]; aLabel: string; bLabel: string; showB?: boolean; show?: boolean; format?: (v: number) => string; bColor?: string; worse?: boolean
}) {
  const pos = (v: number) => ((v - domain[0]) / (domain[1] - domain[0])) * 100
  return (
    <div className="dumb" data-on={show} data-b={showB}>
      <div className="dumb-legend">
        <span><i className="dot" style={{ background: C.no }} />{aLabel}</span>
        <span><i className="dot" style={{ background: bColor }} />{bLabel}</span>
      </div>
      {rows.map((r, i) => (
        <div className="dumb-row" key={r.label} aria-label={`${r.label}: ${aLabel} ${format(r.a)}, ${bLabel} ${format(r.b)}`}>
          <span className="dumb-label">{r.label}{r.sub && <small>{r.sub}</small>}</span>
          <span className="dumb-track">
            {ticks.map((t) => <i className="dumb-tick" key={t} style={{ left: `${pos(t)}%` }} />)}
            <i className="dumb-link" style={{ left: `${pos(Math.min(r.a, r.b))}%`, width: `${Math.abs(pos(r.b) - pos(r.a))}%`, background: worse ? C.miss : bColor, transitionDelay: `${i * 90}ms` }} />
            <i className="dumb-a" style={{ left: `${pos(r.a)}%` }}><b style={{ [r.a <= r.b ? 'right' : 'left']: '1.1em' } as object}>{format(r.a)}</b></i>
            <i className="dumb-b" style={{ left: `${pos(r.b)}%`, background: bColor, transitionDelay: `${i * 90 + 250}ms` }}><b style={{ [r.a <= r.b ? 'left' : 'right']: '1.1em', color: bColor } as object}>{format(r.b)}</b></i>
          </span>
        </div>
      ))}
      <div className="dumb-row dumb-axis" aria-hidden="true">
        <span className="dumb-label" />
        <span className="dumb-track">{ticks.map((t) => <b key={t} style={{ left: `${pos(t)}%` }}>{t}</b>)}</span>
      </div>
    </div>
  )
}

/* ---------- Line chart (SVG) ---------- */
type Axis = { domain: [number, number]; ticks?: number[]; format?: (v: number) => string; label?: string }
export type Series = { id: string; points: [number, number][]; color?: string; width?: number; dashed?: boolean; axis?: 'y' | 'y2'; area?: boolean; show?: boolean; smooth?: boolean; label?: string; delay?: number }
export type Mark = { x: number; label?: string; color?: string; show?: boolean; align?: 'start' | 'end' }
export type Dot = { x: number; y: number; label?: string; color?: string; show?: boolean; axis?: 'y' | 'y2'; dx?: number; dy?: number; anchor?: 'start' | 'end' | 'middle' }

export function LineChart({ x, y, y2, series, marks = [], dots = [], bands = [], width = 860, height = 440, hover = false, hoverFormat, ariaLabel, children }: {
  x: Axis; y: Axis; y2?: Axis; series: Series[]; marks?: Mark[]; dots?: Dot[]; bands?: { from: number; to: number; label?: string; show?: boolean }[]
  width?: number; height?: number; hover?: boolean; hoverFormat?: (x: number, ys: (number | null)[]) => string; ariaLabel: string
  children?: (s: { sx: (v: number) => number; sy: (v: number) => number; sy2: (v: number) => number; iw: number; ih: number }) => ReactNode
}) {
  const m = { t: y.label || y2?.label ? 40 : 22, r: y2 ? 64 : 24, b: 52, l: 64 }
  const iw = width - m.l - m.r, ih = height - m.t - m.b
  const sx = useMemo(() => scaleLinear().domain(x.domain).range([0, iw]), [x.domain[0], x.domain[1], iw])
  const sy = useMemo(() => scaleLinear().domain(y.domain).range([ih, 0]), [y.domain[0], y.domain[1], ih])
  const sy2 = useMemo(() => scaleLinear().domain(y2?.domain ?? y.domain).range([ih, 0]), [y2?.domain[0], y2?.domain[1], ih])
  const [hx, setHx] = useState<number | null>(null)
  const clip = useId()
  const xt = x.ticks ?? sx.ticks(6), yt = y.ticks ?? sy.ticks(5), y2t = y2 ? y2.ticks ?? sy2.ticks(5) : []
  const fx = x.format ?? String, fy = y.format ?? String, fy2 = y2?.format ?? String

  const nearest = (s: Series, xv: number) => {
    let best: [number, number] | null = null
    for (const p of s.points) if (!best || Math.abs(p[0] - xv) < Math.abs(best[0] - xv)) best = p
    return best
  }
  return (
    <svg className="chart linechart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}
      onPointerMove={hover ? (e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const px = ((e.clientX - r.left) / r.width) * width - m.l
        setHx(px >= 0 && px <= iw ? sx.invert(px) : null)
      } : undefined}
      onPointerLeave={hover ? () => setHx(null) : undefined}>
      <defs><clipPath id={clip}><rect x={0} y={-10} width={iw} height={ih + 20} /></clipPath></defs>
      <g transform={`translate(${m.l},${m.t})`}>
        <g className="grid">{yt.map((t) => <line key={t} x1={0} x2={iw} y1={sy(t)} y2={sy(t)} />)}</g>
        <g className="axis">
          <line x1={0} x2={iw} y1={ih} y2={ih} />
          {xt.map((t) => <text key={t} x={sx(t)} y={ih + 22} textAnchor="middle">{fx(t)}</text>)}
          {yt.map((t) => <text key={t} x={-12} y={sy(t)} dy="0.32em" textAnchor="end">{fy(t)}</text>)}
          {y2t.map((t) => <text key={t} x={iw + 12} y={sy2(t)} dy="0.32em" textAnchor="start">{fy2(t)}</text>)}
          {x.label && <text x={iw / 2} y={ih + 46} textAnchor="middle">{x.label}</text>}
          {y.label && <text x={-m.l + 4} y={-22} textAnchor="start">{y.label}</text>}
          {y2?.label && <text x={iw + m.r - 4} y={-22} textAnchor="end">{y2.label}</text>}
        </g>
        {bands.map((b, i) => (
          <g key={i} className="band" data-on={b.show !== false}>
            <rect x={sx(b.from)} y={0} width={sx(b.to) - sx(b.from)} height={ih} />
            {b.label && <text x={(sx(b.from) + sx(b.to)) / 2} y={ih - 12} textAnchor="middle">{b.label}</text>}
          </g>
        ))}
        <g clipPath={`url(#${clip})`}>
          {series.map((s) => {
            const yy = s.axis === 'y2' ? sy2 : sy
            const curve = s.smooth ? curveMonotoneX : curveLinear
            const d = d3line<[number, number]>().x((p) => sx(p[0])).y((p) => yy(p[1])).curve(curve)(s.points) ?? ''
            const a = s.area ? d3area<[number, number]>().x((p) => sx(p[0])).y0(ih).y1((p) => yy(p[1])).curve(curve)(s.points) ?? '' : null
            return (
              <g key={s.id} className="series" data-on={s.show !== false} style={{ ['--delay' as string]: `${s.delay ?? 0}ms` }}>
                {a && <path className="series-area" d={a} fill={s.color ?? C.yes} />}
                <path className="series-line" d={d} pathLength={1} fill="none" stroke={s.color ?? C.yes} strokeWidth={s.width ?? 3} strokeDasharray={s.dashed ? undefined : 1} data-dashed={s.dashed || undefined} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            )
          })}
        </g>
        {marks.map((mk, i) => (
          <g key={i} className="mark" data-on={mk.show !== false} transform={`translate(${sx(mk.x)},0)`}>
            <line y1={0} y2={ih} stroke={mk.color ?? C.text} />
            {mk.label && <text y={12} x={mk.align === 'end' ? -8 : 8} textAnchor={mk.align === 'end' ? 'end' : 'start'} className="label-strong" style={{ fill: mk.color ?? C.text }}>{mk.label}</text>}
          </g>
        ))}
        {dots.map((d, i) => {
          const yy = d.axis === 'y2' ? sy2 : sy
          return (
            <g key={i} className="dotmark" data-on={d.show !== false} transform={`translate(${sx(d.x)},${yy(d.y)})`}>
              <circle r={6.5} fill={d.color ?? C.yes} stroke="var(--ink)" strokeWidth={2.5} />
              {d.label && <text x={d.dx ?? 12} y={d.dy ?? -12} textAnchor={d.anchor ?? 'start'} className="label-strong" style={{ fill: d.color ?? C.yes }}>{d.label}</text>}
            </g>
          )
        })}
        {children?.({ sx, sy, sy2, iw, ih })}
        {hover && hx != null && (() => {
          const vals = series.filter((s) => s.show !== false && s.points.length > 2).map((s) => ({ s, p: nearest(s, hx) }))
          const px = vals[0]?.p ? sx(vals[0].p[0]) : sx(hx)
          const txt = hoverFormat ? hoverFormat(vals[0]?.p?.[0] ?? hx, vals.map((v) => v.p?.[1] ?? null)) : ''
          const right = px > iw * 0.62
          return (
            <g className="hoverline" pointerEvents="none">
              <line x1={px} x2={px} y1={0} y2={ih} />
              {vals.map(({ s, p }) => p && <circle key={s.id} cx={sx(p[0])} cy={(s.axis === 'y2' ? sy2 : sy)(p[1])} r={5} fill={s.color ?? C.yes} stroke="var(--ink)" strokeWidth={2} />)}
              {txt && <text x={px + (right ? -10 : 10)} y={ih - 12} textAnchor={right ? 'end' : 'start'} className="label-strong">{txt}</text>}
            </g>
          )
        })()}
      </g>
    </svg>
  )
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((i) => <span key={i.label}><i className={i.dashed ? 'swatch dashed' : 'swatch'} style={{ color: i.color }} />{i.label}</span>)}
    </div>
  )
}

/* ---------- Confusion matrix with proportional cells ---------- */
export function Confusion({ tp, fp, fn, tn, show = true }: { tp: number; fp: number; fn: number; tn: number; show?: boolean }) {
  const f = (n: number) => n.toLocaleString('en-US')
  return (
    <div className="confusion" data-on={show} role="img"
      aria-label={`Confusion matrix on the test set: ${f(tp)} subscribers reached, ${f(fn)} subscribers missed, ${f(fp)} wasted calls, ${f(tn)} calls avoided.`}>
      <span className="cf-corner" />
      <span className="cf-col">Model says call</span><span className="cf-col">Model says skip</span>
      <span className="cf-row">Would subscribe</span>
      <span className="cf-cell cf-tp"><b>{f(tp)}</b><small>subscribers reached</small></span>
      <span className="cf-cell cf-fn"><b>{f(fn)}</b><small>subscribers missed</small></span>
      <span className="cf-row">Would not</span>
      <span className="cf-cell cf-fp"><b>{f(fp)}</b><small>wasted calls</small></span>
      <span className="cf-cell cf-tn"><b>{f(tn)}</b><small>calls avoided</small></span>
    </div>
  )
}
