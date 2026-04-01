// Admin events page — /admin/events
// Lists unverified vendor-submitted events and allows approval.
// Protected by Clerk middleware (not in publicRoutes).

import { ApproveButton } from './approve-button'

interface UnverifiedEvent {
  id: string
  name: string
  sourceType: string | null
  city: string | null
  state: string | null
  verificationStatus: string
  createdAt: string
}

async function getUnverifiedEvents(): Promise<UnverifiedEvent[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const adminKey = process.env.ADMIN_API_KEY

  try {
    const res = await fetch(`${apiUrl}/admin/events`, {
      headers: {
        'x-admin-key': adminKey ?? '',
      },
      // Always fresh — admin review requires up-to-date data
      cache: 'no-store',
    })

    if (!res.ok) return []
    return res.json()
  } catch {
    return []
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default async function AdminEventsPage() {
  const eventsData = await getUnverifiedEvents()

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pending Events</h1>
            <p className="text-sm text-gray-500 mt-1">
              {eventsData.length} unverified vendor submission{eventsData.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {eventsData.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 px-6 py-12 text-center">
            <p className="text-gray-500 text-sm">No unverified events to review.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Event Name</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Type</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Location</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Submitted</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {eventsData.map((event) => (
                  <tr key={event.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 max-w-xs truncate">
                      {event.name}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {event.sourceType?.replace(/_/g, ' ') ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {event.city && event.state ? `${event.city}, ${event.state}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(event.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-800">
                        {event.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ApproveButton eventId={event.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
