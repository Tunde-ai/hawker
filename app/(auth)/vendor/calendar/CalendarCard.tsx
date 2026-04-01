'use client'

import Link from 'next/link'
import type { CalendarEvent } from './actions'

const EVENT_TYPE_LABELS: Record<string, string> = {
  farmers_market: 'Farmers Market',
  food_festival: 'Food Festival',
  craft_fair: 'Craft Fair',
  popup: 'Pop-up',
  community_event: 'Community Event',
  other: 'Other',
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return ''
  // dateStr is a date string from DB e.g. "2024-04-12"
  // Parse as UTC to avoid timezone shift
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function formatDateRange(startDate: string | null, endDate: string | null): string {
  if (!startDate) return ''
  const start = formatDate(startDate)
  if (!endDate || endDate === startDate) return start
  const end = formatDate(endDate)
  return `${start} – ${end}`
}

interface CalendarCardProps {
  event: CalendarEvent
  isPast?: boolean
}

export default function CalendarCard({ event, isPast = false }: CalendarCardProps) {
  const dateRange = formatDateRange(event.startDate, event.endDate)
  const acceptedDate = formatDate(
    event.respondedAt ? event.respondedAt.toISOString().split('T')[0] : null,
  )

  const hasBoothFee = event.boothFeeMin !== null || event.boothFeeMax !== null
  let boothFeeText = ''
  if (event.boothFeeMin && event.boothFeeMax) {
    boothFeeText = `Booth fee: $${Number(event.boothFeeMin).toFixed(0)} – $${Number(event.boothFeeMax).toFixed(0)}`
  } else if (event.boothFeeMin) {
    boothFeeText = `Booth fee: $${Number(event.boothFeeMin).toFixed(0)}`
  }

  const locationParts = [event.address, event.city, event.state].filter(Boolean)
  const location = locationParts.join(', ')

  const eventTypeLabel = event.eventType ? (EVENT_TYPE_LABELS[event.eventType] ?? event.eventType) : null

  return (
    <div
      className={`rounded-lg border p-4 shadow-sm hover:shadow-md transition-shadow ${
        isPast ? 'opacity-75 bg-gray-50' : 'bg-white'
      }`}
    >
      {/* Date — displayed prominently */}
      {dateRange && (
        <p className="text-lg font-semibold text-gray-900 mb-1">{dateRange}</p>
      )}

      {/* Event name */}
      <Link
        href={`/events/${event.eventId}`}
        className="text-base font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
      >
        {event.eventName}
      </Link>

      {/* Event type badge */}
      {eventTypeLabel && (
        <span className="ml-2 inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">
          {eventTypeLabel}
        </span>
      )}

      <div className="mt-2 space-y-1 text-sm text-gray-600">
        {/* Time */}
        {event.startTime && (
          <p>
            {event.startTime}
            {event.endTime ? ` – ${event.endTime}` : ''}
          </p>
        )}

        {/* Location */}
        {location && <p>{location}</p>}

        {/* Booth fee */}
        {hasBoothFee && boothFeeText && <p>{boothFeeText}</p>}

        {/* Accepted on */}
        {acceptedDate && (
          <p className="text-gray-400 text-xs">Accepted on {acceptedDate}</p>
        )}
      </div>
    </div>
  )
}
