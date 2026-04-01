import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db, events, applications, vendors, users, eq, and } from '@hawker/db'
import { auth } from '@clerk/nextjs/server'
import { getVendorProfile } from '@/app/(auth)/vendor/profile/actions'
import { getApplicationCount } from '@/app/(auth)/vendor/applications/actions'
import ApplyButton from './ApplyButton'
import type { Application } from '@hawker/db'

export const metadata = {
  title: 'Event Details | HAWKER',
}

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function EventDetailPage({ params }: PageProps) {
  const { id } = await params

  // Load event
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, id))
    .limit(1)

  if (!event) notFound()

  // Load vendor profile
  const vendorProfile = await getVendorProfile()
  const applicationCount = await getApplicationCount()

  // Load existing application for this event (if vendor exists)
  let existingApplication: Application | null = null
  if (vendorProfile) {
    const { userId: clerkUserId } = await auth()
    if (clerkUserId) {
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.clerkUserId, clerkUserId))
        .limit(1)

      if (user) {
        const [vendor] = await db
          .select({ id: vendors.id })
          .from(vendors)
          .where(eq(vendors.userId, user.id))
          .limit(1)

        if (vendor) {
          const [app] = await db
            .select()
            .from(applications)
            .where(
              and(
                eq(applications.vendorId, vendor.id),
                eq(applications.eventId, id),
              ),
            )
            .limit(1)
          existingApplication = app ?? null
        }
      }
    }
  }

  const formatDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : null

  const formatFee = (min: string | null, max: string | null) => {
    if (!min && !max) return null
    if (min && max && min !== max) return `$${Number(min).toFixed(0)} – $${Number(max).toFixed(0)}`
    return `$${Number(min ?? max).toFixed(0)}`
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      {/* Back link */}
      <Link href="/events" className="text-sm text-blue-600 hover:underline mb-4 inline-block">
        &larr; Back to events
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">{event.name}</h1>
          {event.eventType && (
            <span className="shrink-0 rounded-full bg-blue-100 text-blue-800 px-3 py-1 text-xs font-medium capitalize">
              {event.eventType.replace(/_/g, ' ')}
            </span>
          )}
        </div>
        {event.verificationStatus === 'manually_verified' && (
          <span className="mt-1 inline-block rounded-full bg-green-100 text-green-800 px-2 py-0.5 text-xs font-medium">
            Verified
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Main info */}
        <div className="md:col-span-2 space-y-6">
          {/* Dates & Times */}
          <section className="rounded-lg border p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Date &amp; Time</h2>
            <div className="space-y-1 text-sm text-gray-700">
              {event.startDate && (
                <p><span className="font-medium">Start:</span> {formatDate(event.startDate)}</p>
              )}
              {event.endDate && event.endDate !== event.startDate && (
                <p><span className="font-medium">End:</span> {formatDate(event.endDate)}</p>
              )}
              {event.startTime && (
                <p>
                  <span className="font-medium">Time:</span>{' '}
                  {event.startTime}{event.endTime ? ` – ${event.endTime}` : ''}
                </p>
              )}
              {event.scheduleType && (
                <p>
                  <span className="font-medium">Schedule:</span>{' '}
                  <span className="capitalize">{event.scheduleType.replace(/_/g, ' ')}</span>
                </p>
              )}
              {event.applicationDeadline && (
                <p className="text-orange-600">
                  <span className="font-medium">Application deadline:</span> {formatDate(event.applicationDeadline)}
                </p>
              )}
            </div>
          </section>

          {/* Location */}
          <section className="rounded-lg border p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Location</h2>
            <div className="space-y-1 text-sm text-gray-700">
              {event.address && <p>{event.address}</p>}
              {(event.city || event.state) && (
                <p>{[event.city, event.state].filter(Boolean).join(', ')}</p>
              )}
              {event.zipCode && <p>{event.zipCode}</p>}
            </div>
          </section>

          {/* Description */}
          {event.description && (
            <section className="rounded-lg border p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">About</h2>
              <p className="text-sm text-gray-700 whitespace-pre-line">{event.description}</p>
            </section>
          )}

          {/* Amenities */}
          {event.amenities && event.amenities.length > 0 && (
            <section className="rounded-lg border p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Amenities</h2>
              <div className="flex flex-wrap gap-2">
                {event.amenities.map((a) => (
                  <span key={a} className="rounded-full bg-gray-100 text-gray-700 px-2 py-0.5 text-xs capitalize">
                    {a.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Booth fee */}
          {(event.boothFeeMin || event.boothFeeMax) && (
            <div className="rounded-lg border p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Booth Fee</p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {formatFee(event.boothFeeMin, event.boothFeeMax)}
              </p>
            </div>
          )}

          {/* Organizer */}
          {event.organizerName && (
            <div className="rounded-lg border p-4 shadow-sm text-sm">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Organizer</p>
              <p className="font-medium text-gray-900">{event.organizerName}</p>
              {event.organizerEmail && (
                <a href={`mailto:${event.organizerEmail}`} className="text-blue-600 hover:underline block mt-1">
                  {event.organizerEmail}
                </a>
              )}
              {event.organizerPhone && (
                <a href={`tel:${event.organizerPhone}`} className="text-blue-600 hover:underline block mt-1">
                  {event.organizerPhone}
                </a>
              )}
            </div>
          )}

          {/* Apply section */}
          <div className="rounded-lg border p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Apply to this event</h2>
            {!vendorProfile ? (
              <div className="text-sm text-gray-600">
                <p className="mb-2">You need a vendor profile to apply.</p>
                <Link
                  href="/vendor/profile"
                  className="inline-block rounded-md bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700"
                >
                  Create vendor profile
                </Link>
              </div>
            ) : (
              <ApplyButton
                eventId={event.id}
                existingApplication={existingApplication}
                hasProfile={true}
                businessName={vendorProfile.businessName}
                applicationCount={applicationCount}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
