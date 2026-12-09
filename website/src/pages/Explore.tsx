/* Explore: a 3D scroll journey through the research ("the data space"), with the stacked classic
   page as the fallback for small screens, reduced motion, or no WebGL. Both use the same content. */
import { lazy, Suspense, useEffect, useState } from 'react'
import Classic from '../components/explore/Classic'
import { hasWebGL, usePrefersReducedMotion } from '../lib/hooks'
import './explore.css'

const Journey = lazy(() => import('../components/explore/Journey'))

export default function Explore() {
  const reduced = usePrefersReducedMotion()
  const [mode, setMode] = useState<'pending' | 'journey' | 'classic'>('pending')
  useEffect(() => {
    // the journey needs a landscape screen wide enough for a copy column beside the stage
    const roomy = () => window.innerWidth >= 1024 && window.innerWidth / window.innerHeight >= 1.2
    const decide = () => setMode((m) => (m === 'classic' && roomy() && !reduced ? m : !reduced && roomy() && hasWebGL() ? 'journey' : 'classic'))
    decide()
  }, [reduced])
  if (mode === 'pending') return <div className="route-loading on-ink" role="status">Loading…</div>
  if (mode === 'classic') return <Classic />
  return (
    <Suspense fallback={<div className="route-loading on-ink" role="status">Loading…</div>}>
      <Journey onFail={() => setMode('classic')} />
    </Suspense>
  )
}
