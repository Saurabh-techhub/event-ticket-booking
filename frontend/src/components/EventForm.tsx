import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { EventItem } from '../types'

interface EventFormProps {
  /** Diya ho to edit mode, nahi to naya event. */
  initial?: EventItem
  onSaved: () => void
  onCancel: () => void
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200'

/** ISO date ko datetime-local input ke format (YYYY-MM-DDTHH:mm) me badalta hai. */
function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function EventForm({ initial, onSaved, onCancel }: EventFormProps) {
  const [code, setCode] = useState(initial?.code ?? '')
  const [name, setName] = useState(initial?.name ?? '')
  const [venue, setVenue] = useState(initial?.venue ?? '')
  const [category, setCategory] = useState(initial?.category ?? 'concert')
  const [dateTime, setDateTime] = useState(initial ? toLocalInput(initial.dateTime) : '')
  const [price, setPrice] = useState(initial ? String(initial.price) : '')
  const [seats, setSeats] = useState(initial ? String(initial.seatsAvailable) : '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!dateTime) {
      setError('Please choose the date and time')
      return
    }
    const body = {
      code,
      name,
      venue,
      category,
      dateTime: new Date(dateTime).toISOString(),
      price: price === '' ? NaN : Number(price),
      seatsAvailable: seats === '' ? NaN : Number(seats),
    }
    setLoading(true)
    try {
      if (initial) await api(`/events/${initial.id}`, { method: 'PUT', body })
      else await api('/events', { method: 'POST', body })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the event')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">{initial ? `Edit "${initial.name}"` : 'Add a new event'}</h2>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-medium text-slate-500">
          Event code (unique)
          <input className={`${inputClass} mt-1`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ROCK-2026" required />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Name
          <input className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rock Night" required />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Venue
          <input className={`${inputClass} mt-1`} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="City Arena" required />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Category
          <select className={`${inputClass} mt-1`} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Date and time
          <input className={`${inputClass} mt-1`} type="datetime-local" value={dateTime} onChange={(e) => setDateTime(e.target.value)} required />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Ticket price (₹)
          <input className={`${inputClass} mt-1`} type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="500" required />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Seats available
          <input className={`${inputClass} mt-1`} type="number" min={0} step={1} value={seats} onChange={(e) => setSeats(e.target.value)} placeholder="100" required />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-5 flex gap-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Saving…' : initial ? 'Save changes' : 'Create event'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  )
}