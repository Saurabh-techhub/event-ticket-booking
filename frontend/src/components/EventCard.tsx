import { formatDateTime, formatPrice } from '../format'
import type { EventItem } from '../types'

const categoryStyles: Record<string, string> = {
  concert: 'bg-pink-100 text-pink-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
}

interface EventCardProps {
  event: EventItem
  onBook: (event: EventItem) => void
}

export default function EventCard({ event, onBook }: EventCardProps) {
  const started = new Date(event.dateTime).getTime() <= Date.now()
  const soldOut = event.seatsAvailable === 0
  const disabled = started || soldOut
  const label = started ? 'Event started' : soldOut ? 'Sold out' : 'Book'

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
            categoryStyles[event.category.toLowerCase()] ?? 'bg-slate-100 text-slate-700'
          }`}
        >
          {event.category}
        </span>
      </div>

      <dl className="mt-3 space-y-1 text-sm text-slate-600">
        <div>📍 {event.venue}</div>
        <div>🗓️ {formatDateTime(event.dateTime)}</div>
        <div className="text-xs text-slate-400">Code: {event.code}</div>
      </dl>

      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-2xl font-bold text-indigo-600">{formatPrice(event.price)}</div>
          <div
            className={`text-sm ${
              soldOut ? 'font-semibold text-red-600' : event.seatsAvailable <= 10 ? 'text-amber-600' : 'text-slate-500'
            }`}
          >
            {soldOut ? 'No seats left' : `${event.seatsAvailable} seats left`}
          </div>
        </div>
        <button
          onClick={() => onBook(event)}
          disabled={disabled}
          className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          {label}
        </button>
      </div>
    </article>
  )
}