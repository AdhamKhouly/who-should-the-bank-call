/* Outcomes of the 8,236 test-set calls in the order "dialled" (the same seeded shuffle the call field uses). */
import { results } from '../../data/project'
const N = results.test.n
function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export const dialled: Uint8Array = (() => {
  const a = Uint16Array.from({ length: N }, (_, i) => i); const r = mulberry(810)
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t }
  const out = new Uint8Array(N)
  for (let rank = 0; rank < N; rank++) out[a[rank]] = results.rankBits[rank] === '1' ? 1 : 0
  return out
})()
