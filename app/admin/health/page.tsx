// Admin pipeline health dashboard — /admin/health
// Server component. Fetches from GET /api/admin/pipeline/health and renders status tables.
// Protected by Clerk middleware (not in publicRoutes).

interface ScraperRun {
  id: string
  source: string
  status: 'running' | 'completed' | 'failed'
  started_at: string
  completed_at: string | null
  records_ingested: number | null
  records_failed: number | null
  error_message: string | null
}

interface QueueCounts {
  active: number
  waiting: number
  failed: number
  completed: number
}

interface PipelineHealthData {
  lastRuns: ScraperRun[]
  queueCounts: {
    usda: QueueCounts | null
    google: QueueCounts | null
    state: QueueCounts | null
    normalize: QueueCounts | null
  }
  timestamp: string
}

async function getPipelineHealth(): Promise<PipelineHealthData | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const adminKey = process.env.ADMIN_API_KEY

  try {
    const res = await fetch(`${apiUrl}/admin/pipeline/health`, {
      headers: {
        'x-admin-key': adminKey ?? '',
      },
      // Revalidate every 30 seconds for near-real-time monitoring
      next: { revalidate: 30 },
    })

    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    completed: 'bg-green-100 text-green-800',
    running: 'bg-yellow-100 text-yellow-800',
    failed: 'bg-red-100 text-red-800',
  }
  const classes = colorMap[status] ?? 'bg-gray-100 text-gray-800'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {status}
    </span>
  )
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

export default async function AdminHealthPage() {
  const data = await getPipelineHealth()

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Pipeline Health</h1>
          {data?.timestamp && (
            <p className="text-sm text-gray-500">
              Last updated: {formatDate(data.timestamp)}
            </p>
          )}
        </div>

        {!data && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
            Failed to load pipeline health data. Check API connectivity and ADMIN_API_KEY.
          </div>
        )}

        {/* Scraper Runs table */}
        {data && (
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
              Last Scraper Runs (per source)
            </h2>
            {data.lastRuns.length === 0 ? (
              <p className="text-sm text-gray-500">No scraper runs recorded yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Source</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
                      <th className="px-4 py-3 text-right font-medium text-gray-600">Ingested</th>
                      <th className="px-4 py-3 text-right font-medium text-gray-600">Failed</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Completed</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.lastRuns.map((run) => (
                      <tr key={run.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">{run.source}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={run.status} />
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">
                          {run.records_ingested ?? 0}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">
                          {run.records_failed ?? 0}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{formatDate(run.completed_at)}</td>
                        <td className="px-4 py-3 text-red-600 max-w-xs truncate">
                          {run.error_message ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Queue Depths table */}
        {data && (
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
              Queue Depths
            </h2>
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Queue</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600">Active</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600">Waiting</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600">Failed</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(
                    [
                      ['USDA Scraper', data.queueCounts.usda],
                      ['Google Places', data.queueCounts.google],
                      ['State Scraper', data.queueCounts.state],
                      ['Normalize', data.queueCounts.normalize],
                    ] as [string, QueueCounts | null][]
                  ).map(([name, counts]) => (
                    <tr key={name} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{name}</td>
                      {counts ? (
                        <>
                          <td className="px-4 py-3 text-right text-gray-700">{counts.active}</td>
                          <td className="px-4 py-3 text-right text-gray-700">{counts.waiting}</td>
                          <td className="px-4 py-3 text-right text-red-600">{counts.failed}</td>
                          <td className="px-4 py-3 text-right text-gray-700">{counts.completed}</td>
                        </>
                      ) : (
                        <td colSpan={4} className="px-4 py-3 text-center text-gray-400 text-xs">
                          Not yet implemented
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
