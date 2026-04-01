import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireOrganizer } from '../../../actions'
import { db, events, applications, vendors, eq, sql } from '@hawker/db'

// ---------------------------------------------------------------------------
// Aggregate query helpers
// ---------------------------------------------------------------------------

type StatusCount = { status: string; count: number }
type CategoryCount = { category: string; count: number }

async function getApplicationFunnel(eventId: string): Promise<StatusCount[]> {
  const rows = await db
    .select({
      status: applications.status,
      count: sql<number>`COUNT(*)::int`,
    })
    .from(applications)
    .where(eq(applications.eventId, eventId))
    .groupBy(applications.status)

  return rows.map((r) => ({ status: r.status, count: r.count }))
}

async function getTopCategories(eventId: string): Promise<CategoryCount[]> {
  const rows = await db.execute<{ category: string; count: number }>(
    sql`
      SELECT
        UNNEST(${vendors.productCategories}) AS category,
        COUNT(*)::int AS count
      FROM ${applications}
      INNER JOIN ${vendors} ON ${vendors.id} = ${applications.vendorId}
      WHERE ${applications.eventId} = ${eventId}
        AND ${applications.status} = 'accepted'
      GROUP BY category
      ORDER BY count DESC
      LIMIT 10
    `,
  )

  return rows as unknown as CategoryCount[]
}

// ---------------------------------------------------------------------------
// Analytics page
// ---------------------------------------------------------------------------

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  const { user } = await requireOrganizer()

  // Verify event ownership
  const [event] = await db
    .select({
      id: events.id,
      name: events.name,
      organizerUserId: events.organizerUserId,
      boothFeeMin: events.boothFeeMin,
      boothFeeMax: events.boothFeeMax,
    })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) notFound()
  if (event.organizerUserId !== user.id) notFound()

  // Run aggregate queries
  const [funnel, topCategories] = await Promise.all([
    getApplicationFunnel(eventId),
    getTopCategories(eventId),
  ])

  // Derived metrics
  const totalApplications = funnel.reduce((sum, r) => sum + r.count, 0)
  const acceptedCount = funnel.find((r) => r.status === 'accepted')?.count ?? 0
  const appliedCount = funnel
    .filter((r) => !['draft', 'withdrawn'].includes(r.status))
    .reduce((sum, r) => sum + r.count, 0)
  const acceptanceRate = appliedCount > 0 ? Math.round((acceptedCount / appliedCount) * 100) : 0

  const topCategory = topCategories[0]?.category ?? 'N/A'

  const boothFeeMin = event.boothFeeMin ? parseFloat(String(event.boothFeeMin)) : 0
  const boothFeeMax = event.boothFeeMax ? parseFloat(String(event.boothFeeMax)) : boothFeeMin
  const revenuePotentialMin = Math.round(boothFeeMin * acceptedCount)
  const revenuePotentialMax = Math.round(boothFeeMax * acceptedCount)

  // Status display order + colors for bar chart
  const statusOrder = ['applied', 'under_review', 'accepted', 'waitlisted', 'rejected', 'withdrawn', 'draft']
  const statusColors: Record<string, string> = {
    applied: 'bg-blue-500',
    under_review: 'bg-yellow-500',
    accepted: 'bg-green-500',
    waitlisted: 'bg-orange-400',
    rejected: 'bg-red-500',
    withdrawn: 'bg-gray-300',
    draft: 'bg-gray-200',
  }

  const funnelByStatus = Object.fromEntries(funnel.map((r) => [r.status, r.count]))

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      {/* Breadcrumb */}
      <div className="mb-4 text-sm text-gray-500">
        <Link href={`/organizer/events/${eventId}`} className="hover:text-gray-700">
          {event.name}
        </Link>
        <span className="mx-2 text-gray-300">/</span>
        <span className="text-gray-900 font-medium">Analytics</span>
      </div>

      <h1 className="text-2xl font-bold text-gray-900 mb-8">Market Analytics</h1>

      {/* ── Four metric cards ── */}
      <div className="grid grid-cols-2 gap-4 mb-10 sm:grid-cols-4">
        <MetricCard label="Total Applications" value={String(totalApplications)} />
        <MetricCard label="Acceptance Rate" value={`${acceptanceRate}%`} />
        <MetricCard label="Top Category" value={topCategory} small />
        <MetricCard
          label="Revenue Potential (est.)"
          value={
            revenuePotentialMin === revenuePotentialMax
              ? `$${revenuePotentialMin.toLocaleString()}`
              : `$${revenuePotentialMin.toLocaleString()}–$${revenuePotentialMax.toLocaleString()}`
          }
          small
        />
      </div>

      {/* ── Applications by Status (CSS bar chart) ── */}
      <section className="mb-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Applications by Status</h2>
        {totalApplications === 0 ? (
          <p className="text-sm text-gray-400">No applications yet.</p>
        ) : (
          <div className="space-y-3">
            {statusOrder.map((status) => {
              const cnt = funnelByStatus[status] ?? 0
              if (cnt === 0) return null
              const pct = Math.round((cnt / totalApplications) * 100)
              return (
                <div key={status}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-gray-600 capitalize">{status.replace(/_/g, ' ')}</span>
                    <span className="text-sm font-medium text-gray-800">{cnt} <span className="text-gray-400 font-normal">({pct}%)</span></span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-2.5 rounded-full ${statusColors[status] ?? 'bg-gray-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* ── Top Vendor Categories ── */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Top Vendor Categories (Accepted)
        </h2>
        {topCategories.length === 0 ? (
          <p className="text-sm text-gray-400">No accepted vendors yet.</p>
        ) : (
          <ol className="space-y-2">
            {topCategories.map((cat, idx) => (
              <li key={cat.category} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-gray-400 w-5 text-right">{idx + 1}</span>
                  <span className="text-sm text-gray-800 capitalize">{cat.category.replace(/_/g, ' ')}</span>
                </div>
                <span className="text-sm font-semibold text-gray-900">{cat.count}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// MetricCard — simple stat card
// ---------------------------------------------------------------------------

function MetricCard({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs text-gray-400 uppercase tracking-wide">{label}</span>
      <span className={`font-bold text-gray-900 leading-tight ${small ? 'text-lg' : 'text-2xl'}`}>
        {value}
      </span>
    </div>
  )
}
