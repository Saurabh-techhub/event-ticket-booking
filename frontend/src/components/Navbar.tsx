import { useAuth } from '../auth'

export type Page = 'events' | 'bookings' | 'admin'

interface NavbarProps {
  page: Page
  onNavigate: (page: Page) => void
}

export default function Navbar({ page, onNavigate }: NavbarProps) {
  const { user, logout } = useAuth()

  const tabs: { id: Page; label: string }[] = [
    { id: 'events', label: 'Events' },
    { id: 'bookings', label: 'My Bookings' },
    ...(user?.role === 'admin' ? [{ id: 'admin' as Page, label: 'Admin' }] : []),
  ]

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <span className="text-xl font-bold text-indigo-600">🎟️ EventHub</span>
          <nav className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  page === tab.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">
            {user?.name}
            {user?.role === 'admin' && (
              <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                admin
              </span>
            )}
          </span>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  )
}