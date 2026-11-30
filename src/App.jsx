import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Home from './Home'
import NotFound from './NotFound'
import { loadEventRoute } from './utils/event-loader'

const Event = lazy(loadEventRoute)
const Timeline = lazy(() => import('./components/Timeline'))
const Catalog = lazy(() => import('./components/Catalog'))
const PeriodScenes = lazy(() => import('./components/PeriodScenes'))

const PageLoader = () => (
	<div className="flex min-h-screen items-center justify-center text-sm text-slate-400">Loading…</div>
)

function App() {
	return (
		<Suspense fallback={<PageLoader />}>
			<Routes>
				<Route path="/" element={<Home />} />
				<Route path="/:eventId" element={<Event />} />
				<Route path="/timeline" element={<Timeline />} />
				<Route path="/catalog" element={<Catalog />} />
				<Route path="/scenes/:periodId?/:sceneId?" element={<PeriodScenes />} />
				<Route path="*" element={<NotFound />} />
			</Routes>
		</Suspense>
	)
}

export default App
