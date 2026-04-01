import { requireOrganizer } from './actions'
import Link from 'next/link'

interface OrganizerEvent {
  id: string
  name: string
  city: string | null
  state: string | null
  startDate: string | null
  isPublished: boolean
}

async function fetchOrganizerEvents(organizerUserId: string): Promise<OrganizerEvent[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  try {
    const res = await fetch(
      `${apiUrl}/api/organizer/events?organizerUserId=${encodeURIComponent(organizerUserId)}`,
      { cache: 'no-store' },
    )
    if (!res.ok) return []
    const data = await res.json() as { events: OrganizerEvent[] }
    return data.events ?? []
  } catch {
    return []
  }
}

export default async function OrganizerDashboardPage() {
  const { user } = await requireOrganizer()
  const organizerEvents = await fetchOrganizerEvents(user.id)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Events</h1>
        <Link
          href="/organizer/events/new"
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
        >
          + New Event
        </Link>
      </div>

      {organizerEvents.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg mb-2">No events yet — create your first market listing</p>
          <Link
            href="/organizer/events/new"
            className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
          >
            Create an event
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {organizerEvents.map((event) => (
            <Link
              key={event.id}
              href={`/organizer/events/${event.id}`}
              className="block bg-white rounded-lg border border-gray-200 p-4 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-gray-900">{event.name}</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {[event.city, event.state].filter(Boolean).join(', ')}
                    {event.startDate ? ` — ${event.startDate}` : ''}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                    event.isPublished
                      ? 'bg-green-100 text-green-700'
                      : 'bg-yellow-100 text-yellow-700'
                  }`}
                >
                  {event.isPublished ? 'Published' : 'Draft'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
