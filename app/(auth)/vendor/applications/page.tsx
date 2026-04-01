import Link from 'next/link'
import { getVendorApplications, getApplicationCount } from './actions'
import ApplicationCard from './ApplicationCard'

export const metadata = {
  title: 'My Applications | HAWKER',
}

export default async function ApplicationsPage() {
  const [applicationList, applicationCount] = await Promise.all([
    getVendorApplications(),
    getApplicationCount(),
  ])

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Applications</h1>
        <span className="text-sm text-gray-500">
          {applicationCount.count} of {applicationCount.limit} applications used this month
        </span>
      </div>

      {/* Usage bar */}
      <div className="mb-6">
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-2 bg-blue-500 rounded-full transition-all"
            style={{ width: `${Math.min(100, (applicationCount.count / applicationCount.limit) * 100)}%` }}
          />
        </div>
        {applicationCount.remaining === 0 ? (
          <p className="mt-1 text-xs text-orange-600">
            Monthly limit reached.{' '}
            <Link href="/pricing" className="underline hover:text-orange-700">
              Upgrade to Pro
            </Link>{' '}
            for unlimited applications.
          </p>
        ) : (
          <p className="mt-1 text-xs text-gray-500">
            {applicationCount.remaining} application{applicationCount.remaining !== 1 ? 's' : ''} remaining this month
          </p>
        )}
      </div>

      {/* Empty state */}
      {applicationList.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="text-gray-500 mb-2">No applications yet.</p>
          <p className="text-sm text-gray-400 mb-4">Find markets to apply to!</p>
          <Link
            href="/events"
            className="inline-block rounded-md bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {applicationList.map((app) => (
            <ApplicationCard key={app.id} application={app} />
          ))}
        </div>
      )}
    </div>
  )
}
