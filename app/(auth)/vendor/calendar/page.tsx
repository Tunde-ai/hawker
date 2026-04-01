import Link from 'next/link'
import { getCalendarEvents } from './actions'
import CalendarCard from './CalendarCard'

export default async function VendorCalendarPage() {
  const calendarEvents = await getCalendarEvents()

  // Compute today's date server-side for upcoming/past grouping
  const today = new Date().toISOString().split('T')[0]

  const upcoming = calendarEvents.filter(
    (e) => e.startDate !== null && e.startDate >= today,
  )
  const past = calendarEvents.filter(
    (e) => e.startDate === null || e.startDate < today,
  )

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Calendar</h1>
        <p className="mt-1 text-sm text-gray-500">Markets you&apos;ve been accepted to.</p>
      </div>

      {calendarEvents.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center">
          <p className="text-gray-500">No accepted events yet.</p>
          <p className="mt-1 text-sm text-gray-400">
            Check your{' '}
            <Link href="/vendor/applications" className="text-indigo-600 hover:underline">
              applications
            </Link>{' '}
            for pending responses.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {upcoming.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Upcoming
              </h2>
              <div className="space-y-3">
                {upcoming.map((event) => (
                  <CalendarCard key={event.applicationId} event={event} isPast={false} />
                ))}
              </div>
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Past Markets
              </h2>
              <div className="space-y-3">
                {past.map((event) => (
                  <CalendarCard key={event.applicationId} event={event} isPast={true} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
