import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import BookModal from '../components/BookModal'
import EventCard from '../components/EventCard'
import { formatPrice } from '../format'
import type { Booking, EventItem } from '../types'

interface Filters {
  name: string
  venue: string
  category: string
  from: string
  to: string
  minPrice: string
  maxPrice: string
}

const emptyFilters: Filters = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' }

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200'

/** Filters ko search URL ke query me badalta hai. Khaali filters chhod diye jaate hain. */
function toQuery(f: Filters): string {
  const params = new URLSearchParams()
  if (f.name.trim()) params.set('name', f.name.trim())
  if (f.venue.trim()) params.set('venue', f.venue.trim())
  if (f.category) params.set('category', f.category)
  // Date input sirf din deta hai, isliye din ki shuruaat aur ant lagate hain
  if (f.from) params.set('from', new Date(`${f.from}T00:00:00`).toISOString())
  if (f.to) params.set('to', new Date(`${f.to}T23:59:59`).toISOString())
  if (f.minPrice) params.set('minPrice', f.minPrice)
  if (f.maxPrice) params.set('maxPrice', f.maxPrice)
  return params.toString()
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [booking, setBooking] = useState<EventItem | null>(null)

  const load = useCallback(async (f: Filters) => {
    setLoading(true)
    setError('')
    try {
      const query = toQuery(f)
      setEvents(await api<EventItem[]>(`/events/search${query ? `?${query}` : ''}`))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events')
    } finally {
      setLoading(false)
    }
  }, [])

  // Page khulte hi saare upcoming events laao
  useEffect(() => {
    void load(emptyFilters)
  }, [load])

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    setNotice('')
    void load(filters)
  }

  function handleReset() {
    setFilters(emptyFilters)
    setNotice('')
    void load(emptyFilters)
  }

  function handleBooked(b: Booking) {
    const event = booking
    setBooking(null)
    setNotice(
      `Booked ${b.tickets} ticket${b.tickets > 1 ? 's' : ''}${event ? ` for ${event.name}` : ''}. Total ${formatPrice(b.totalPrice)}.`,
    )
    void load(filters) // seats ghat gayi hongi, list refresh karo
  }

  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">Upcoming events</h1>
      <p className="mt-1 text-slate-500">Find something you love and grab your tickets.</p>

      <form onSubmit={handleSearch} className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input className={inputClass} placeholder="Event name" value={filters.name} onChange={set('name')} aria-label="Event name" />
          <input className={inputClass} placeholder="Venue" value={filters.venue} onChange={set('venue')} aria-label="Venue" />
          <select className={inputClass} value={filters.category} onChange={set('category')} aria-label="Category">
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <div className="flex gap-2">
            <input className={inputClass} type="number" min={0} placeholder="Min ₹" value={filters.minPrice} onChange={set('minPrice')} aria-label="Minimum price" />
            <input className={inputClass} type="number" min={0} placeholder="Max ₹" value={filters.maxPrice} onChange={set('maxPrice')} aria-label="Maximum price" />
          </div>
          <label className="text-xs font-medium text-slate-500">
            From date
            <input className={`${inputClass} mt-1`} type="date" value={filters.from} onChange={set('from')} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            To date
            <input className={`${inputClass} mt-1`} type="date" value={filters.to} onChange={set('to')} />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2">
            <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              Search
            </button>
            <button type="button" onClick={handleReset} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Reset
            </button>
          </div>
        </div>
      </form>

      {notice && (
        <p role="status" className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          ✅ {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-10 text-center text-slate-500">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 py-16 text-center text-slate-500">
          No upcoming events found.
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setBooking} />
          ))}
        </div>
      )}

      {booking && <BookModal event={booking} onClose={() => setBooking(null)} onBooked={handleBooked} />}
    </div>
  )
}