import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Home from './pages/Home'

const Explore = lazy(() => import('./pages/Explore'))
const Learn = lazy(() => import('./pages/Learn'))
const Credits = lazy(() => import('./pages/Credits'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

/* The presentation is a separate static page (public/deck) so it never depends on this bundle.
   Production rewrites /present to it; this covers the dev server. */
function ToDeck() {
  useEffect(() => { const n = location.pathname.split('/')[2]; location.replace('/deck/index.html' + (n ? '#' + n : '')) }, [])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="route-loading on-ink" role="status">Loading…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/present/*" element={<ToDeck />} />
          <Route path="/credits" element={<Credits />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </>
  )
}
