import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { formatDateTime, formatPrice } from '../format'
import type { Booking, EventItem } from '../types'

interface BookModalProps {
  event: EventItem
  onClose: () => void
  onBooked: (booking: Booking) => void
}

export default function BookModal({ event, onClose, onBooked }: BookModalProps) {
  const [tickets, setTickets] = useState(1)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Escape dabane par popup band ho jaye
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.seatsAvailable

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!valid) {
      setError(`Choose a whole number between 1 and ${event.seatsAvailable}`)
      return
    }
    setError('')
    setLoading(true)
    try {
      const booking = await api<Booking>(`/events/${event.id}/book`, { method: 'POST', body: { tickets } })
      onBooked(booking)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-slate-900/60 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Book tickets for ${event.name}`}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold text-slate-900">Book tickets</h2>
        <p className="mt-1 text-slate-700">{event.name}</p>
        <p className="text-sm text-slate-500">
          {event.venue} · {formatDateTime(event.dateTime)}
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <label htmlFor="tickets" className="mb-1 block text-sm font-medium text-slate-700">
            Number of tickets ({event.seatsAvailable} left)
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTickets((t) => Math.max(1, t - 1))}
              className="h-10 w-10 rounded-lg border border-slate-300 text-lg font-semibold text-slate-700 hover:bg-slate-100"
              aria-label="Decrease tickets"
            >
              −
            </button>
            <input
              id="tickets"
              type="number"
              min={1}
              max={event.seatsAvailable}
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="h-10 w-20 rounded-lg border border-slate-300 text-center text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
            <button
              type="button"
              onClick={() => setTickets((t) => Math.min(event.seatsAvailable, t + 1))}
              className="h-10 w-10 rounded-lg border border-slate-300 text-lg font-semibold text-slate-700 hover:bg-slate-100"
              aria-label="Increase tickets"
            >
              +
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
            <span className="text-slate-600">Total</span>
            <span className="text-lg font-bold text-slate-900">
              {formatPrice(valid ? event.price * tickets : 0)}
            </span>
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Booking…' : 'Confirm booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}