import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { requireOrganizer, publishEvent, createOrganizerEvent } from '../../actions'
import { db, events, eq } from '@hawker/db'

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  const { user } = await requireOrganizer()

  // Load event
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) notFound()

  // Verify ownership
  if (event.organizerUserId !== user.id) notFound()

  async function handlePublish() {
    'use server'
    await publishEvent(eventId)
    redirect(`/organizer/events/${eventId}`)
  }

  async function handleUpdate(formData: FormData) {
    'use server'
    // Re-use createOrganizerEvent to update — for now update is not in scope (Phase 6 plan 01)
    // This placeholder prevents the form from breaking
    redirect(`/organizer/events/${eventId}`)
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{event.name}</h1>
        {event.isPublished ? (
          <span className="bg-green-100 text-green-700 text-xs font-medium px-3 py-1 rounded-full">
            Published
          </span>
        ) : (
          <form action={handlePublish}>
            <button
              type="submit"
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              Publish
            </button>
          </form>
        )}
      </div>

      {/* Event details */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <dl className="space-y-3 text-sm">
          <div className="flex gap-4">
            <dt className="w-32 text-gray-500 shrink-0">Address</dt>
            <dd className="text-gray-900">
              {[event.address, event.city, event.state].filter(Boolean).join(', ') || '—'}
            </dd>
          </div>
          <div className="flex gap-4">
            <dt className="w-32 text-gray-500 shrink-0">Dates</dt>
            <dd className="text-gray-900">
              {event.startDate ?? '—'}
              {event.endDate ? ` → ${event.endDate}` : ''}
            </dd>
          </div>
          <div className="flex gap-4">
            <dt className="w-32 text-gray-500 shrink-0">Booth Fee</dt>
            <dd className="text-gray-900">
              {event.boothFeeMin || event.boothFeeMax
                ? `$${event.boothFeeMin ?? '?'} – $${event.boothFeeMax ?? '?'}`
                : '—'}
            </dd>
          </div>
          {event.description && (
            <div className="flex gap-4">
              <dt className="w-32 text-gray-500 shrink-0">Description</dt>
              <dd className="text-gray-900">{event.description}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Quick links to sub-pages (Plans 02/03 will implement these) */}
      <div className="flex gap-3">
        <Link
          href={`/organizer/events/${eventId}/applications`}
          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
        >
          Applications
        </Link>
        <span className="text-gray-300">|</span>
        <Link
          href={`/organizer/events/${eventId}/booths`}
          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
        >
          Booth Layout
        </Link>
      </div>
    </div>
  )
}
