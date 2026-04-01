import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireOrganizer } from '../../../actions'
import { db, events, eq } from '@hawker/db'
import { ApplicationsClient } from './ApplicationsClient'
import { reviewApplication, reorderWaitlist } from './actions'
import { awardVerificationBadge } from '../actions'

// Fetch all applications for an event from the internal API
async function fetchApplications(eventId: string) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const res = await fetch(`${apiUrl}/api/applications/event/${eventId}`, {
    cache: 'no-store',
  })
  if (!res.ok) return []
  const data = await res.json() as { applications: ApplicationFromAPI[] }
  return data.applications
}

export interface ApplicationFromAPI {
  id: string
  vendorId: string
  status: string
  submittedAt: string | null
  waitlistPosition: number | null
  notes: string | null
  businessName: string
  description: string | null
  badges: string[]
  logoUrl: string | null
}

export default async function ApplicationsPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  const { user } = await requireOrganizer()

  // Verify event ownership
  const [event] = await db
    .select({ id: events.id, name: events.name, organizerUserId: events.organizerUserId })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) notFound()
  if (event.organizerUserId !== user.id) notFound()

  // Fetch all applications
  const allApplications = await fetchApplications(eventId)

  // Group by status
  const grouped = {
    applied: allApplications.filter((a) => a.status === 'applied'),
    under_review: allApplications.filter((a) => a.status === 'under_review'),
    accepted: allApplications.filter((a) => a.status === 'accepted'),
    waitlisted: allApplications.filter((a) => a.status === 'waitlisted'),
    rejected: allApplications.filter((a) => a.status === 'rejected'),
  }

  return (
    <div className="max-w-3xl mx-auto">
      {/* Breadcrumb */}
      <div className="mb-4 text-sm text-gray-500">
        <Link href={`/organizer/events/${eventId}`} className="hover:text-gray-700">
          {event.name}
        </Link>
        <span className="mx-2 text-gray-300">/</span>
        <span className="text-gray-900 font-medium">Applications</span>
      </div>

      <h1 className="text-2xl font-bold text-gray-900 mb-6">Applications</h1>

      <ApplicationsClient
        eventId={eventId}
        grouped={grouped}
        reviewApplication={reviewApplication}
        reorderWaitlist={reorderWaitlist}
        awardVerificationBadge={awardVerificationBadge}
      />
    </div>
  )
}
