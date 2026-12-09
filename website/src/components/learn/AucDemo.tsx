import { C } from '../charts'
import { results } from '../../data/project'

const W = 600, H = 300, M = { l: 16, r: 16, t: 18, b: 46 }

export function Histogram({ t }: { t: number }) {
  const { edges, yes, no } = results.hist
  const ny = yes.reduce((a, b) => a + b, 0), nn = no.reduce((a, b) => a + b, 0)
  const iw = W - M.l - M.r, half = (H - M.t - M.b) / 2, mid = M.t + half
  const maxY = Math.max(...yes) / ny, maxN = Math.max(...no) / nn
  const hgt = (share: number, max: number) => Math.sqrt(share / max) * (half - 22)
  const bw = iw / yes.length
  const x = (v: number) => M.l + v * iw
  return (
    <svg className="chart ln-hist" viewBox={`0 0 ${W} ${H}`} role="img" style={{ width: '100%', height: 'auto' }}
      aria-label="Distribution of model scores for test clients who subscribed, drawn upward, and who did not, drawn downward. Most non-subscribers have very low scores; subscribers are spread across higher scores.">
      {yes.map((v, i) => {
        const on = edges[i] >= t - 1e-9
        const hy = hgt(v / ny, maxY), hn = hgt(no[i] / nn, maxN)
        return (
          <g key={i} opacity={on ? 1 : 0.35}>
            <rect x={M.l + i * bw + 1} y={mid - hy} width={bw - 2} height={hy} fill={C.yes} />
            <rect x={M.l + i * bw + 1} y={mid} width={bw - 2} height={hn} fill={C.no} />
          </g>
        )
      })}
      <line x1={M.l} x2={M.l + iw} y1={mid} y2={mid} stroke="var(--line-ink)" />
      <text x={M.l + iw} y={M.t + 6} textAnchor="end" style={{ fill: 'var(--yellow)' }}>Subscribed ({ny})</text>
      <text x={M.l + iw} y={H - M.b - 6} textAnchor="end" style={{ fill: 'var(--sky)' }}>Did not subscribe ({nn.toLocaleString('en-US')})</text>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y={H - M.b + 20} textAnchor="middle">{v.toFixed(2)}</text>)}
      <text x={M.l + iw / 2} y={H - 4} textAnchor="middle">Model score, P(yes)</text>
      <g transform={`translate(${x(t)},0)`}>
        <line y1={M.t} y2={H - M.b} stroke={C.text} strokeWidth={1.5} strokeDasharray="5 4" />
      </g>
    </svg>
  )
}

