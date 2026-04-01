'use client'

import { useTransition, useState } from 'react'
import {
  submitApplication,
  withdrawApplication,
  type ApplicationCountResult,
} from '@/app/(auth)/vendor/applications/actions'
import type { Application } from '@hawker/db'

// ---------------------------------------------------------------------------
// Status badge helpers
// ---------------------------------------------------------------------------

type AppStatus = Application['status']

const STATUS_LABELS: Record<AppStatus, string> = {
  draft: 'Draft',
  applied: 'Applied',
  under_review: 'Under Review',
  accepted: 'Accepted',
  waitlisted: 'Waitlisted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

const STATUS_COLORS: Record<AppStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  applied: 'bg-blue-100 text-blue-800',
  under_review: 'bg-yellow-100 text-yellow-800',
  accepted: 'bg-green-100 text-green-800',
  waitlisted: 'bg-orange-100 text-orange-800',
  rejected: 'bg-red-100 text-red-800',
  withdrawn: 'bg-gray-100 text-gray-500',
}

const WITHDRAWABLE: AppStatus[] = ['draft', 'applied', 'waitlisted']

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  eventId: string
  existingApplication: Application | null
  hasProfile: boolean
  businessName: string
  applicationCount: ApplicationCountResult
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ApplyButton({
  eventId,
  existingApplication,
  hasProfile,
  businessName,
  applicationCount,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [showExternalForm, setShowExternalForm] = useState(false)
  const [externalUrl, setExternalUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // --- Existing application view ---
  if (existingApplication) {
    const status = existingApplication.status as AppStatus
    const canWithdraw = WITHDRAWABLE.includes(status)

    const handleWithdraw = () => {
      setError(null)
      startTransition(async () => {
        const result = await withdrawApplication(existingApplication.id)
        if (!result.success) {
          setError(result.error)
        }
      })
    }

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Status:</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? 'bg-gray-100 text-gray-700'}`}
          >
            {STATUS_LABELS[status] ?? status}
          </span>
        </div>

        {existingApplication.applicationType === 'external_link' && existingApplication.externalUrl && (
          <a
            href={existingApplication.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm text-blue-600 hover:underline truncate"
          >
            View external application &rarr;
          </a>
        )}

        {canWithdraw && (
          <button
            onClick={handleWithdraw}
            disabled={isPending}
            className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {isPending ? 'Withdrawing...' : 'Withdraw Application'}
          </button>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    )
  }

  // --- Limit reached view ---
  if (applicationCount.count >= applicationCount.limit) {
    return (
      <div className="space-y-3">
        <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          <p className="font-medium">Monthly limit reached</p>
          <p className="mt-1">
            You&apos;ve used all {applicationCount.limit} free applications this month.
          </p>
          <p className="mt-1 text-xs text-amber-600">
            {applicationCount.count} of {applicationCount.limit} used
          </p>
        </div>
        <a
          href="/pricing"
          className="block w-full rounded-md bg-blue-600 text-white text-center px-4 py-2 text-sm font-medium hover:bg-blue-700"
        >
          Upgrade to Pro for unlimited applications
        </a>
      </div>
    )
  }

  // --- Can apply view ---
  const handleInAppApply = () => {
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const result = await submitApplication(eventId, 'in_app')
      if (!result.success) {
        if (result.limitReached) {
          setError('You have reached your 3 application limit for this month.')
        } else {
          setError(result.error)
        }
      } else {
        setSuccess('Application submitted!')
      }
    })
  }

  const handleExternalSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const result = await submitApplication(eventId, 'external_link', externalUrl)
      if (!result.success) {
        if (result.limitReached) {
          setError('You have reached your 3 application limit for this month.')
        } else {
          setError(result.error)
        }
      } else {
        setSuccess('External application tracked!')
        setShowExternalForm(false)
        setExternalUrl('')
      }
    })
  }

  return (
    <div className="space-y-3">
      {/* Usage counter */}
      <p className="text-xs text-gray-500">
        {applicationCount.remaining} of {applicationCount.limit} applications remaining this month
      </p>

      {/* Profile auto-fill note */}
      <p className="text-xs text-gray-500">
        Applying as <span className="font-medium text-gray-700">{businessName}</span>
      </p>

      {/* In-app apply */}
      <button
        onClick={handleInAppApply}
        disabled={isPending}
        className="w-full rounded-md bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {isPending && !showExternalForm ? (
          <>
            <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Submitting...
          </>
        ) : (
          'Apply Now'
        )}
      </button>

      {/* External link toggle */}
      {!showExternalForm ? (
        <button
          onClick={() => setShowExternalForm(true)}
          disabled={isPending}
          className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Track External Application
        </button>
      ) : (
        <form onSubmit={handleExternalSubmit} className="space-y-2">
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://organizer-site.com/apply"
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending || !externalUrl}
              className="flex-1 rounded-md bg-gray-800 text-white px-4 py-2 text-sm font-medium hover:bg-gray-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isPending && showExternalForm ? (
                <>
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                'Track Application'
              )}
            </button>
            <button
              type="button"
              onClick={() => { setShowExternalForm(false); setExternalUrl('') }}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-green-600">{success}</p>}
    </div>
  )
}
