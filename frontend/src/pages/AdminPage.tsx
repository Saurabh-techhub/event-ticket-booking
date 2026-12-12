import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import EventForm from '../components/EventForm'
import { formatDateTime, formatPrice } from '../format'
import type { EventItem } from '../types'

/** Ek event me seats badhane ka chhota box. */
function SeatsAdder({ eventId, onAdded }: { eventId: number; onAdded: () => void }) {
  const [seats, setSeats] = useState('')
  const [error, setError] = useState('')

  async function add() {
    setError('')
    try {
      await api(`/events/${eventId}/add-seats`, { method: 'POST', body: { seats: Number(seats) } })
      setSeats('')
      onAdded()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add seats')
    }
  }

  return (
    <div>
      <div className="flex gap-1">
        <input
          type="number"
          min={1}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          placeholder="+ seats"
          aria-label="Seats to add"
          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm outline-none focus:border-indigo-500"
        />
        <button onClick={add} className="rounded-lg bg-slate-800 px-3 py-1 text-sm font-medium text-white hover:bg-slate-900">
          Add
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

export default function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // 'new' = naya event ka form, EventItem = us event ka edit form, null = form band
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setEvents(await api<EventItem[]>('/events'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleDelete(event: EventItem) {
    setError('')
    try {
      await api(`/events/${event.id}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      setNotice(`Deleted "${event.name}".`)
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the event')
    }
  }

  function handleSaved() {
    setNotice(editing === 'new' ? 'Event created.' : 'Event updated.')
    setEditing(null)
    void load()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Admin</h1>
          <p className="mt-1 text-slate-500">Add, update and delete events, or add more seats.</p>
        </div>
        {editing === null && (
          <button onClick={() => { setNotice(''); setEditing('new') }} className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700">
            + Add event
          </button>
        )}
      </div>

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

      {editing !== null && (
        <div className="mt-6">
          <EventForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? undefined : editing}
            onSaved={handleSaved}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {loading ? (
        <p className="mt-10 text-center text-slate-500">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 py-16 text-center text-slate-500">
          No upcoming events yet. Click “Add event” to create the first one.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Add seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{event.name}</div>
                    <div className="text-xs text-slate-500">
                      {event.code} · {event.venue} · <span className="capitalize">{event.category}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatDateTime(event.dateTime)}</td>
                  <td className="px-4 py-3 text-slate-700">{formatPrice(event.price)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{event.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <SeatsAdder eventId={event.id} onAdded={() => { setNotice(`Seats added to "${event.name}".`); void load() }} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {confirmDeleteId === event.id ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-xs text-slate-600">Delete?</span>
                        <button onClick={() => handleDelete(event)} className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700">
                          Yes
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                          No
                        </button>
                      </span>
                    ) : (
                      <span className="inline-flex gap-2">
                        <button onClick={() => { setNotice(''); setEditing(event) }} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                          Edit
                        </button>
                        <button onClick={() => setConfirmDeleteId(event.id)} className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50">
                          Delete
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}