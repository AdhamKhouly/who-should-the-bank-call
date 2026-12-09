/* Formations for the data space: where each of the 8,236 points goes in every chapter.
   Rules of honesty:
   - In test-set formations a point IS one test call (index = rank by model score, colour = real outcome).
   - In proportional pictures (timeline, groups, split) a point stands for a share of something and the
     on-screen legend says so. Pillars and strands are diagrams drawn with the same points.
   Every number comes from src/data/project.ts. */
import { atThreshold, campaign, edaLabels, importance, models, results, timeSplit } from '../../data/project'

export const N = results.test.n
const POS = results.test.pos
export const yes = Uint8Array.from(results.rankBits, (c) => (c === '1' ? 1 : 0))

function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const shuffled = (() => { const a = Uint16Array.from({ length: N }, (_, i) => i); const r = mulberry(810); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t } return a })()
export const jitter = (() => { const r = mulberry(109); return Float32Array.from({ length: N }, () => r()) })()
const yesIdx: number[] = [], noIdx: number[] = []
for (let i = 0; i < N; i++) (yes[i] ? yesIdx : noIdx).push(i)
/* a random plan with the same number of calls as the model: exactly the deck's 218 subscribers in 1,942 calls */
const randomPick = (() => {
  const r = mulberry(42), pick = new Uint8Array(N)
  const take = (pool: number[], k: number) => { const p = pool.slice(); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t } for (let i = 0; i < k; i++) pick[p[i]] = 1 }
  take(yesIdx, campaign.random.subs); take(noIdx, campaign.random.calls - campaign.random.subs)
  return pick
})()

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]
export const COL = { yes: hex('#f5c518'), no: hex('#6f8ce6'), miss: hex('#ff7a59'), dim: hex('#243f96'), white: hex('#f1f4f6'), ghost: hex('#16307e') }

export type Label = { at: [number, number, number]; text: string; sub?: string; tone?: 'yes' | 'miss' | 'soft'; align?: 'left' | 'right' | 'center' }
export type Area3 = { top: [number, number][]; base: number; z: number; color: string; opacity: number }
export type Line3 = { pts: [number, number, number][]; color: string; dashed?: boolean; width?: number }
export type Formation = { pos: Float32Array; col: Float32Array; size: Float32Array; labels: Label[]; lines: Line3[]; areas: Area3[]; floor: number; cam: { pos: [number, number, number]; look: [number, number, number]; fit: [number, number] } }

export type Spec =
  | { key: 'intro' | 'dialled' | 'ribbon' | 'calendar' | 'split' | 'strands' | 'pipeline' | 'allno' | 'roc' | 'calm' }
  | { key: 'groups'; variable: string }
  | { key: 'pillars'; tuned: boolean }
  | { key: 'cut'; t: number; cut: boolean; view: 'list' | 'four' }
  | { key: 'plans'; plan: 'all' | 'model' | 'random' }
  | { key: 'importance' }
  | { key: 'timeflip'; later: boolean }

const COLS = 116, ROWS = 71, G = 0.5   // 116 x 71 = 8,236 exactly
const DOT = 0.36, DOT_YES = 0.52

function blank(): Formation {
  return { pos: new Float32Array(N * 3), col: new Float32Array(N * 3), size: new Float32Array(N), labels: [], lines: [], areas: [], floor: -21, cam: { pos: [0, 2, 80], look: [0, 0, 0], fit: [71, 30] } }
}
const put = (f: Formation, i: number, x: number, y: number, z: number, c: RGB, s: number) => {
  f.pos[i * 3] = x; f.pos[i * 3 + 1] = y; f.pos[i * 3 + 2] = z
  f.col[i * 3] = c[0]; f.col[i * 3 + 1] = c[1]; f.col[i * 3 + 2] = c[2]; f.size[i] = s
}
const gridXY = (slot: number): [number, number] => [(Math.floor(slot / ROWS) - (COLS - 1) / 2) * G, ((ROWS - 1) / 2 - (slot % ROWS)) * G]
/* dust: where unused points wait, far back and tiny, so they read as depth rather than data */
const dust = (f: Formation, i: number) => put(f, i, (jitter[i] - 0.5) * 150, (jitter[(i * 7) % N] - 0.5) * 80, -50 - jitter[(i * 13) % N] * 60, COL.ghost, 0.22)

/* fill a box [w x h] centred at (cx, cy, cz) with `ids`, roughly square packing; returns size used */
function block(f: Formation, ids: number[], cx: number, cy: number, cz: number, pitch: number, color: (i: number) => RGB, size: (i: number) => number, colsWanted?: number) {
  const cols = colsWanted ?? Math.ceil(Math.sqrt(ids.length)), rows = Math.ceil(ids.length / cols)
  ids.forEach((id, k) => put(f, id, cx + ((k % cols) - (cols - 1) / 2) * pitch, cy + ((rows - 1) / 2 - Math.floor(k / cols)) * pitch, cz, color(id), size(id)))
  return { w: cols * pitch, h: rows * pitch }
}
/* a pillar of points standing on y = base: fixed footprint, as many layers as the height needs; spare points become dust */
function pillar(f: Formation, ids: number[], cx: number, base: number, height: number, c: RGB, side = 5, pitch = 0.46) {
  const per = side * side, layers = Math.max(1, Math.round(height / pitch))
  ids.forEach((id, k) => {
    const layer = Math.floor(k / per), within = k % per
    if (layer >= layers) { dust(f, id); return }
    put(f, id, cx + ((within % side) - (side - 1) / 2) * pitch, base + (layer + 0.5) * pitch, (Math.floor(within / side) - (side - 1) / 2) * pitch, c, 0.36)
  })
}
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)

export function build(spec: Spec): Formation {
  const f = blank()
  switch (spec.key) {
    case 'intro':
    case 'dialled': {
      for (let i = 0; i < N; i++) { const [x, y] = gridXY(shuffled[i]); put(f, i, x, y, 0, yes[i] ? COL.yes : COL.no, yes[i] ? DOT_YES : DOT) }
      f.cam = spec.key === 'intro' ? { pos: [-26, -30, 58], look: [4, 0, 0], fit: [40, 18] } : { pos: [30, -8, 70], look: [0, 0, 0], fit: [52, 34] }
      break
    }
    case 'calm': {
      const called = campaign.model.calls
      for (let i = 0; i < N; i++) { const [x, y] = gridXY(i); const made = i < called; put(f, i, x, y, made ? 0 : -5, yes[i] ? (made ? COL.yes : COL.miss) : made ? COL.no : COL.dim, yes[i] ? DOT_YES : made ? DOT : 0.28) }
      f.cam = { pos: [-34, -20, 66], look: [0, 0, 0], fit: [54, 36] }
      break
    }
    case 'cut': {
      const r = atThreshold(spec.t), called = spec.cut ? r.called : N
      if (spec.view === 'list') {
        for (let i = 0; i < N; i++) { const [x, y] = gridXY(i); const made = i < called; put(f, i, x, y, made ? 0 : -7, yes[i] ? (made ? COL.yes : COL.miss) : made ? COL.no : COL.dim, yes[i] ? DOT_YES : made ? DOT : 0.28) }
        if (spec.cut) {
          const x = (called / ROWS - COLS / 2) * G
          f.lines.push({ pts: [[x, -19, 0.5], [x, 19, 0.5]], color: '#f1f4f6', dashed: true })
          f.labels.push({ at: [x, 19.8, 0.5], text: `${r.called.toLocaleString('en-US')} calls`, sub: `threshold ${spec.t.toFixed(2)}`, align: 'center' })
        }
        f.cam = { pos: [15, -6, 72], look: [-7, 1.5, 0], fit: [60, 42] }
      } else {
        const tp: number[] = [], fp: number[] = [], fn: number[] = [], tn: number[] = []
        for (let i = 0; i < N; i++) (i < r.called ? (yes[i] ? tp : fp) : yes[i] ? fn : tn).push(i)
        const p = 0.36
        const a = block(f, tp, -20, 12, 0, p, () => COL.yes, () => 0.46)
        const b = block(f, fp, -20, -7, 0, p, () => COL.no, () => 0.32)
        const c = block(f, fn, 15, 12, 0, p, () => COL.miss, () => 0.46)
        const d = block(f, tn, 15, -7, 0, p, () => COL.dim, () => 0.3)
        const n = (v: number) => v.toLocaleString('en-US')
        f.labels.push(
          { at: [-20 - a.w / 2 - 1, 12, 0], text: n(r.tp), sub: 'subscribers reached', tone: 'yes', align: 'right' },
          { at: [-20 - b.w / 2 - 1, -7, 0], text: n(r.fp), sub: 'wasted calls', align: 'right' },
          { at: [15 + c.w / 2 + 1, 12, 0], text: n(r.fn), sub: 'subscribers missed', tone: 'miss', align: 'left' },
          { at: [15 + d.w / 2 + 1, -7, 0], text: n(r.tn), sub: 'calls avoided', tone: 'soft', align: 'left' },
          { at: [-20, 19.5, 0], text: 'Model says call', tone: 'soft', align: 'center' }, { at: [15, 19.5, 0], text: 'Model says skip', tone: 'soft', align: 'center' },
        )
        f.cam = { pos: [14, -5, 80], look: [-2, 2, 0], fit: [62, 40] }
      }
      break
    }
    case 'plans': {
      const called = campaign.model.calls
      for (let i = 0; i < N; i++) {
        if (spec.plan === 'model') { const [x, y] = gridXY(i); const made = i < called; put(f, i, x, y, made ? 0 : -7, yes[i] ? (made ? COL.yes : COL.miss) : made ? COL.no : COL.dim, yes[i] ? DOT_YES : made ? DOT : 0.28) }
        else { const [x, y] = gridXY(shuffled[i]); const made = spec.plan === 'all' || randomPick[i] === 1; put(f, i, x, y, made ? 0 : -1.5, yes[i] ? (made ? COL.yes : COL.miss) : made ? COL.no : COL.ghost, yes[i] ? (made ? DOT_YES : 0.4) : made ? DOT : 0.24) }
      }
      if (spec.plan === 'model') { const x = (called / ROWS - COLS / 2) * G; f.lines.push({ pts: [[x, -19, 0.5], [x, 19, 0.5]], color: '#f1f4f6', dashed: true }) }
      f.cam = { pos: [14, -6, 72], look: [-7, 0.5, 0], fit: [60, 38] }
      break
    }
    case 'roc': {
      const S = 30; let tp = 0, fp = 0
      for (let i = 0; i < N; i++) { if (yes[i]) tp++; else fp++; put(f, i, (fp / (N - POS)) * S - S / 2, (tp / POS) * S - S / 2, 0, yes[i] ? COL.yes : COL.no, yes[i] ? 0.5 : 0.3) }
      const h = S / 2
      f.lines.push({ pts: [[-h, -h, 0], [h, h, 0]], color: '#9db4ee', dashed: true }, { pts: [[-h, h, 0], [-h, -h, 0], [h, -h, 0]], color: '#9db4ee' })
      const o = atThreshold(0.09)
      f.labels.push(
        { at: [(o.fp / (N - POS)) * S - h + 1.6, o.recall * S - h - 2.2, 0], text: 'Threshold 0.09', sub: '67.2% of subscribers, 18.0% of the others', tone: 'yes', align: 'left' },
        { at: [0, -h - 1.6, 0], text: 'Non-subscribers passed', tone: 'soft', align: 'center' }, { at: [-h - 1, h, 0], text: 'Subscribers found', tone: 'soft', align: 'right' },
        { at: [h * 0.2, -h * 0.35, 0], text: 'Random order: 0.500', tone: 'soft', align: 'left' },
      )
      f.cam = { pos: [20, -5, 62], look: [-2, 0, 0], fit: [42, 34] }
      break
    }
    case 'allno': {
      const a = block(f, noIdx, -9, 0, 0, 0.36, () => COL.no, () => 0.32)
      const b = block(f, yesIdx, a.w / 2 - 9 + 10, 0, 0, 0.36, () => COL.miss, () => 0.46)
      f.labels.push({ at: [-9, a.h / 2 + 1.6, 0], text: '7,308 said no', sub: 'predicting no is right every time', align: 'center' }, { at: [a.w / 2 + 1, b.h / 2 + 1.6, 0], text: '928 said yes', sub: 'and every one is missed', tone: 'miss', align: 'center' })
      f.cam = { pos: [24, -5, 74], look: [0, 1, 0], fit: [46, 36] }
      break
    }
    case 'ribbon':
    case 'calendar': {
      // 21 blocks of 2,000 rows; one point per ~5 rows. Yellow share per block = real training-set rate.
      const rnd = mulberry(7), W = 72, x0 = -W / 2, bw = W / 21, base = -11, HS = 27 / 55
      const yq = yesIdx.slice(), nq = noIdx.slice()
      const lift = spec.key === 'calendar'
      const top: [number, number, number][] = [], eur: [number, number, number][] = []
      results.byBlock.forEach(([, rate, euribor], b) => {
        const count = b < 20 ? 400 : N - 8000, nYes = Math.round((rate / 100) * count), cx = x0 + bw * (b + 0.5)
        const flags = Array.from({ length: count }, (_, k) => k < nYes).sort(() => rnd() - 0.5)
        const H = rate * HS
        for (let k = 0; k < count; k++) {
          const isYes = flags[k], id = (isYes ? yq.pop() : nq.pop()) ?? (yq.pop() ?? nq.pop())!
          const fx = cx + ((k % 8) - 3.5) * 0.36, fz = (Math.floor(k / 8) - 24.5) * 0.52
          if (lift && isYes) put(f, id, cx + (rnd() - 0.5) * bw * 0.8, base + 0.4 + rnd() * H, (rnd() - 0.5) * 12, COL.yes, 0.56)
          else put(f, id, fx, base, fz, isYes ? COL.yes : lift ? COL.dim : COL.no, isYes ? DOT_YES : lift ? 0.26 : DOT)
        }
        top.push([cx, base + H, 0]); eur.push([cx, base + (euribor / 6) * 27, -9])
      })
      f.floor = base - 0.4
      if (lift) {
        f.areas.push({ top: top.map((p) => [p[0], p[1]] as [number, number]), base, z: 0, color: '#f5c518', opacity: 0.2 }, { top: eur.map((p) => [p[0], p[1]] as [number, number]), base, z: -9, color: '#6f8ce6', opacity: 0.1 })
        f.lines.push({ pts: eur, color: '#b9c9f5', width: 3.5 }, { pts: top, color: '#f5c518', width: 2.5 })
        const mark = x0 + bw * 12
        f.lines.push({ pts: [[mark, base, 0], [mark, base + 27, 0]], color: '#f1f4f6', dashed: true })
        f.labels.push(
          { at: [mark, base + 28, 0], text: 'Rates start to fall', sub: 'around row 24,000', align: 'center' },
          { at: [x0 + 4, eur[0][1] + 2.4, -9], text: 'Euribor 4.86%', tone: 'soft', align: 'center' }, { at: [x0 + W - 1, eur[20][1] + 2.6, -9], text: 'Euribor 0.91%', tone: 'soft', align: 'center' },
          { at: [x0 + 3, top[0][1] + 2.2, 0], text: '2.2% say yes', tone: 'yes', align: 'center' }, { at: [x0 + W - 2, top[20][1] + 2.2, 0], text: '51.9% say yes', tone: 'yes', align: 'center' },
        )
        f.cam = { pos: [22, 7, 70], look: [0, 1.5, 0], fit: [70, 31] }
      } else {
        f.labels.push({ at: [x0, base + 1, -14], text: 'May 2008', tone: 'soft', align: 'center' }, { at: [x0 + W, base + 1, -14], text: 'November 2010', tone: 'soft', align: 'center' })
        f.cam = { pos: [-26, 20, 58], look: [2, -10, 0], fit: [58, 18] }
      }
      break
    }
    case 'groups': {
      const rates = results.eda[spec.variable] ?? {}
      const fixed = edaLabels[spec.variable]?.order
      const order = (fixed ? fixed.filter((k) => k in rates).map((k) => [k, rates[k]] as [string, number]) : Object.entries(rates).sort((a, b) => b[1] - a[1])).filter(([k, v]) => !(spec.variable === 'default' && k === 'yes' && v === 0))
      const K = order.length, side = K <= 3 ? 26 : K <= 6 ? 20 : 16, per = side * side, pitch = K <= 3 ? 0.42 : K <= 6 ? 0.36 : 0.3
      const cols = K <= 6 ? K : Math.ceil(K / 2), gap = side * pitch + (K <= 6 ? 2.6 : 2)
      const yq = yesIdx.slice(), nq = noIdx.slice(); const used = new Uint8Array(N)
      order.forEach(([name, rate], g) => {
        const row = K <= 6 ? 0 : Math.floor(g / cols), col = K <= 6 ? g : g % cols
        const cx = (col - (cols - 1) / 2) * gap, cy = K <= 6 ? 0 : (0.5 - row) * (side * pitch + 4.4)
        const nYes = Math.round((rate / 100) * per)
        for (let k = 0; k < per; k++) {
          // yellow fills from the bottom of each block so the share reads as a level
          const isYes = k < nYes, id = (isYes ? yq.pop() : nq.pop()) ?? nq.pop() ?? yq.pop()
          if (id == null) continue
          used[id] = 1
          put(f, id, cx + ((k % side) - (side - 1) / 2) * pitch, cy - (side * pitch) / 2 + (Math.floor(k / side) + 0.5) * pitch, 0, isYes ? COL.yes : COL.no, isYes ? pitch * 1.15 : pitch * 0.82)
        }
        f.labels.push({ at: [cx, cy + (side * pitch) / 2 + 1.5, 0], text: `${rate.toFixed(1)}%`, sub: edaLabels[spec.variable]?.names?.[name] ?? name, tone: rate > 11.3 ? 'yes' : undefined, align: 'center' })
      })
      for (let i = 0; i < N; i++) if (!used[i]) dust(f, i)
      f.cam = { pos: [18, -5, 80], look: [0, 1, 0], fit: [cols * gap - 1, K <= 6 ? side * pitch + 8 : 2 * (side * pitch + 6)] }
      break
    }
    case 'split': {
      const rnd = mulberry(11), nTest = Math.round(N / 5), ids = Array.from({ length: N }, (_, i) => i).sort(() => rnd() - 0.5)
      const test = ids.slice(0, nTest), train = ids.slice(nTest)
      const a = block(f, train, -9, 0, 0, 0.36, (i) => (yes[i] ? COL.yes : COL.no), (i) => (yes[i] ? 0.46 : 0.32))
      const tx = -9 + a.w / 2 + 12
      const b = block(f, test, tx, 0, -6, 0.36, (i) => (yes[i] ? COL.yes : COL.white), (i) => (yes[i] ? 0.46 : 0.3))
      const w = b.w / 2 + 0.8, h = b.h / 2 + 0.8
      f.lines.push({ pts: [[tx - w, -h, -6], [tx + w, -h, -6], [tx + w, h, -6], [tx - w, h, -6], [tx - w, -h, -6]], color: '#f5c518', width: 2 })
      f.labels.push({ at: [-9, a.h / 2 + 1.8, 0], text: '32,940 training clients', sub: 'every chart, comparison and setting', align: 'center' }, { at: [tx, h + 1.6, -6], text: '8,236 test clients', sub: 'sealed until the very end', tone: 'yes', align: 'center' })
      f.cam = { pos: [26, -6, 74], look: [3, 1, 0], fit: [54, 34] }
      break
    }
    case 'strands': {
      const S = 62, per = Math.floor(N / S), W = 62
      for (let i = 0; i < N; i++) {
        const s = Math.floor(i / per), k = i % per
        if (s >= S) { dust(f, i); continue }
        const lit = s < 15
        put(f, i, (s - (S - 1) / 2) * (W / S), (k / per - 0.5) * 30, Math.sin(k * 0.12 + s) * 0.6, lit ? COL.yes : COL.dim, lit ? 0.4 : 0.26)
      }
      f.labels.push({ at: [-31 + 7, 16.6, 0], text: '15 inputs: 0.790', tone: 'yes', align: 'center' }, { at: [10, 16.6, 0], text: 'all 62 inputs: 0.791', tone: 'soft', align: 'center' })
      f.cam = { pos: [-30, -6, 70], look: [0, 1, 0], fit: [58, 35] }
      break
    }
    case 'pipeline': {
      const names = ['Clean', 'Split', 'Preprocess', 'Compare', 'Tune', 'Decide', 'Test'], per = 900, W = 60
      for (let i = 0; i < N; i++) {
        const node = Math.floor(i / per)
        if (node < 7) {
          const k = i % per, r = Math.sqrt((k + 0.5) / per) * 4.1, a = k * 2.39996
          put(f, i, -W / 2 + (W / 6) * node + Math.cos(a) * r, Math.sin(a) * r, 0, node === 6 ? COL.yes : COL.no, node === 6 ? 0.36 : 0.3)
        } else { const u = (i - 6300) / (N - 6300); put(f, i, -W / 2 + u * W, Math.sin(u * Math.PI * 12) * 0.5, -1.5, COL.dim, 0.22) }
      }
      names.forEach((n, k) => f.labels.push({ at: [-W / 2 + (W / 6) * k, -6.4, 0], text: `${k + 1}. ${n}`, tone: k === 6 ? 'yes' : undefined, align: 'center' }))
      f.lines.push({ pts: [[-W / 2 + (W / 6) * 2 - 4.6, 5.6, 0], [-W / 2 + (W / 6) * 2 - 4.6, 7, 0], [-W / 2 + (W / 6) * 4 + 4.6, 7, 0], [-W / 2 + (W / 6) * 4 + 4.6, 5.6, 0]], color: '#f5c518', width: 2 })
      f.labels.push({ at: [-W / 2 + (W / 6) * 3, 8.6, 0], text: 'Refit inside every one of 5 folds', tone: 'yes', align: 'center' })
      f.cam = { pos: [-28, 8, 80], look: [0, 1, 0], fit: [62, 20] }
      break
    }
    case 'pillars': {
      const per = Math.floor(N / 5), base = -12, H = 26, gap = 11
      models.forEach((m, k) => {
        const v = spec.tuned ? m.tuned : m.def, cx = (k - 2) * gap
        pillar(f, range(k * per, (k + 1) * per), cx, base, ((v - 0.5) / 0.35) * H, spec.tuned ? COL.yes : COL.no, 5)
        f.labels.push({ at: [cx, base + ((v - 0.5) / 0.35) * H + 1.6, 0], text: v.toFixed(3), tone: spec.tuned ? 'yes' : undefined, align: 'center' }, { at: [cx, base - 1.8, 0], text: m.short, tone: 'soft', align: 'center' })
      })
      for (let i = 5 * per; i < N; i++) dust(f, i)
      f.floor = base - 0.3
      const yl = base + ((0.791 - 0.5) / 0.35) * H
      f.lines.push({ pts: [[-2.5 * gap, base, 0], [2.5 * gap, base, 0]], color: '#9db4ee' }, { pts: [[-2.5 * gap, yl, 0], [2.5 * gap, yl, 0]], color: '#9db4ee', dashed: true })
      f.labels.push({ at: [-2.5 * gap - 0.6, base, 0], text: '0.500 random', tone: 'soft', align: 'right' }, { at: [-2.5 * gap - 0.6, yl, 0], text: '0.791 to beat', tone: 'soft', align: 'right' })
      f.cam = { pos: [30, 9, 70], look: [-2, 0, 0], fit: [60, 34] }
      break
    }
    case 'importance': {
      const per = Math.floor(N / 10), base = -12, H = 23, gap = 7.2
      const short = ['Number employed', 'Employment rate', 'Contact type', 'Consumer prices', 'Euribor', 'Month', 'Confidence', 'Calls so far', 'Weekday', 'Earlier outcome']
      importance.forEach((r, k) => {
        const cx = (k - 4.5) * gap, h = (r.v / 0.0492) * H
        pillar(f, range(k * per, (k + 1) * per), cx, base, Math.max(h, 0.5), r.period ? COL.yes : COL.no, 4)
        f.labels.push({ at: [cx, base + h + 1.4, 0], text: r.v.toFixed(3), tone: r.period ? 'yes' : undefined, align: 'center' }, { at: [cx, base - (k % 2 ? 3.6 : 1.5), 0], text: short[k], tone: 'soft', align: 'center' })
      })
      for (let i = 10 * per; i < N; i++) dust(f, i)
      f.floor = base - 0.3
      f.lines.push({ pts: [[-5 * gap, base, 0], [5 * gap, base, 0]], color: '#9db4ee' })
      f.cam = { pos: [-13, 10, 70], look: [-6, -1, 0], fit: [80, 32] }
      break
    }
    case 'timeflip': {
      const per = Math.floor(N / 3), base = -12, H = 25, gap = 16
      timeSplit.models.forEach((m, k) => {
        const v = spec.later ? m.later : m.random, cx = (k - 1) * gap, drop = spec.later && k === 0
        pillar(f, range(k * per, (k + 1) * per), cx, base, ((v - 0.5) / 0.35) * H, drop ? COL.miss : spec.later ? COL.no : COL.yes, 7)
        f.labels.push({ at: [cx, base + ((v - 0.5) / 0.35) * H + 1.6, 0], text: v.toFixed(3), tone: drop ? 'miss' : spec.later ? undefined : 'yes', align: 'center' }, { at: [cx, base - 1.8, 0], text: m.name, tone: 'soft', align: 'center' })
      })
      for (let i = 3 * per; i < N; i++) dust(f, i)
      f.floor = base - 0.3
      f.lines.push({ pts: [[-1.7 * gap, base, 0], [1.7 * gap, base, 0]], color: '#9db4ee' })
      f.labels.push({ at: [-1.7 * gap - 0.6, base, 0], text: '0.500 random', tone: 'soft', align: 'right' })
      f.cam = { pos: [28, 9, 70], look: [-2, 0, 0], fit: [52, 34] }
      break
    }
  }
  return f
}

export const specKey = (s: Spec) => JSON.stringify(s)
