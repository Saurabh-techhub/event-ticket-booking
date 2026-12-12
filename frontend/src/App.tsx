import { useState } from 'react'
import { AuthProvider, useAuth } from './auth'
import Navbar, { type Page } from './components/Navbar'
import AuthPage from './pages/AuthPage'
import EventsPage from './pages/EventsPage'
import AdminPage from './pages/AdminPage'
import BookingsPage from './pages/BookingsPage'

function Shell() {
  const { user } = useAuth()
  const [page, setPage] = useState<Page>('events')

  if (!user) return <AuthPage />

  // Normal user admin page par na pahunch sake
  const current: Page = page === 'admin' && user.role !== 'admin' ? 'events' : page

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar page={current} onNavigate={setPage} />
      <main className="mx-auto max-w-6xl px-4 py-8">
                       {current === 'events' && <EventsPage />}
        {current === 'admin' && <AdminPage />}
                {current === 'bookings' && <BookingsPage />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}