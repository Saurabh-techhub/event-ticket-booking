import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { formatDateTime, formatPrice } from '../format'
import type { Booking } from '../types'

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // Jis booking ke cancel ka confirmation poocha ja raha hai
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      setBookings(await api<Booking[]>('/bookings/me'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your bookings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCancel(booking: Booking) {
    setError('')
    setNotice('')
    try {
      await api(`/bookings/${booking.id}/cancel`, { method: 'POST' })
      setConfirmId(null)
      setNotice(`Cancelled your booking for ${booking.eventName}. The tickets were returned.`)
      void load()
    } catch (err) {
      setConfirmId(null)
      setError(err instanceof Error ? err.message : 'Could not cancel the booking')
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900">My bookings</h1>
      <p className="mt-1 text-slate-500">All the tickets you have booked, newest first.</p>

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
        <p className="mt-10 text-center text-slate-500">Loading your bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 py-16 text-center text-slate-500">
          You have not booked anything yet. Head to the Events tab to find something.
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {bookings.map((b) => {
            const started = b.eventDateTime ? new Date(b.eventDateTime).getTime() <= Date.now() : false
            const cancelled = b.status === 'cancelled'
            const canCancel = !cancelled && !started

            return (
              <li key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{b.eventName}</h3>
                    <p className="text-sm text-slate-500">
                      📍 {b.eventVenue} · 🗓️ {b.eventDateTime ? formatDateTime(b.eventDateTime) : ''}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      cancelled ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div className="text-sm text-slate-600">
                    <div>
                      {b.tickets} ticket{b.tickets > 1 ? 's' : ''} ·{' '}
                      <span className="font-semibold text-slate-900">{formatPrice(b.totalPrice)}</span>
                    </div>
                    <div className="text-xs text-slate-400">Booked on {formatDateTime(b.bookedAt)}</div>
                  </div>

                  {canCancel &&
                    (confirmId === b.id ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-sm text-slate-600">Cancel this booking?</span>
                        <button onClick={() => handleCancel(b)} className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700">
                          Yes, cancel
                        </button>
                        <button onClick={() => setConfirmId(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                          Keep it
                        </button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirmId(b.id)} className="rounded-lg border border-red-200 px-4 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">
                        Cancel
                      </button>
                    ))}
                  {!cancelled && started && <span className="text-sm text-slate-400">Event started, cannot cancel</span>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}