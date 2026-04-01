import { notFound } from 'next/navigation'
import { requireOrganizer } from '../../../actions'
import { createBoothGrid, assignVendorToBooth } from './actions'
import BoothMap from '../../../../../../components/organizer/BoothMap'
import type { BoothData, UnassignedVendor } from '../../../../../../components/organizer/BoothMap'

interface BoothRow {
  id: string
  eventId: string
  label: string
  row: number
  col: number
  vendorId: string | null
  status: string
  createdAt: string
  updatedAt: string
  vendorBusinessName: string | null
  vendorLogoUrl: string | null
}

interface AcceptedApplication {
  id: string
  vendorId: string
  status: string
  businessName: string
  logoUrl: string | null
}

export default async function BoothsPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  const { user } = await requireOrganizer()

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

  // Fetch booths for this event
  const boothsRes = await fetch(`${apiUrl}/api/booths/${eventId}`, {
    cache: 'no-store',
  })

  if (!boothsRes.ok) {
    // If API is unreachable (dev), show an empty state rather than crashing
    if (boothsRes.status === 400) notFound()
  }

  const boothsData = boothsRes.ok
    ? (await boothsRes.json() as { booths: BoothRow[] })
    : { booths: [] }

  const fetchedBooths: BoothRow[] = boothsData.booths

  // Fetch accepted applications to get accepted vendor list
  const appsRes = await fetch(
    `${apiUrl}/api/applications/event/${eventId}?status=accepted`,
    { cache: 'no-store' },
  )

  const acceptedApps: AcceptedApplication[] = appsRes.ok
    ? (await appsRes.json() as { applications: AcceptedApplication[] }).applications
    : []

  // Compute unassigned vendors — those not yet assigned to any booth
  const assignedVendorIds = new Set(
    fetchedBooths.filter((b) => b.vendorId !== null).map((b) => b.vendorId as string),
  )

  const unassignedVendors: UnassignedVendor[] = acceptedApps
    .filter((app) => !assignedVendorIds.has(app.vendorId))
    .map((app) => ({
      id: app.vendorId,
      businessName: app.businessName,
      logoUrl: app.logoUrl,
    }))

  const boothMapData: BoothData[] = fetchedBooths.map((b) => ({
    id: b.id,
    label: b.label,
    row: b.row,
    col: b.col,
    vendorId: b.vendorId,
    status: b.status,
    vendorBusinessName: b.vendorBusinessName,
    vendorLogoUrl: b.vendorLogoUrl,
  }))

  const hasBooths = fetchedBooths.length > 0

  // Server Actions bound with eventId
  async function handleCreateGrid(formData: FormData) {
    'use server'
    const rows = Number(formData.get('rows'))
    const cols = Number(formData.get('cols'))
    await createBoothGrid(eventId, rows, cols)
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Booth Layout</h1>
        <a
          href={`/organizer/events/${eventId}`}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          ← Back to event
        </a>
      </div>

      {!hasBooths ? (
        /* Grid creation form */
        <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-md">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Create Booth Grid</h2>
          <p className="text-sm text-gray-500 mb-6">
            Set the number of rows and columns to generate a labeled booth grid.
          </p>
          <form action={handleCreateGrid} className="space-y-4">
            <div>
              <label htmlFor="rows" className="block text-sm font-medium text-gray-700 mb-1">
                Rows (1–20)
              </label>
              <input
                id="rows"
                name="rows"
                type="number"
                min={1}
                max={20}
                defaultValue={5}
                required
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="cols" className="block text-sm font-medium text-gray-700 mb-1">
                Columns (1–20)
              </label>
              <input
                id="cols"
                name="cols"
                type="number"
                min={1}
                max={20}
                defaultValue={5}
                required
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              Create Grid
            </button>
          </form>
        </div>
      ) : (
        /* Booth assignment map */
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500">
              {fetchedBooths.length} booths total ·{' '}
              {fetchedBooths.filter((b) => b.vendorId !== null).length} assigned ·{' '}
              {fetchedBooths.filter((b) => b.vendorId === null).length} available
            </p>
          </div>
          <BoothMap
            booths={boothMapData}
            unassignedVendors={unassignedVendors}
            onAssign={async (vendorId: string, boothId: string) => {
              'use server'
              await assignVendorToBooth(boothId, vendorId, eventId)
            }}
            onUnassign={async (boothId: string) => {
              'use server'
              await assignVendorToBooth(boothId, null, eventId)
            }}
          />
        </div>
      )}
    </div>
  )
}
