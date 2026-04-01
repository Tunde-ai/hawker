'use client'

import { useTransition, useState } from 'react'
import Link from 'next/link'
import { withdrawApplication, updateExternalStatus, type VendorApplicationWithEvent } from './actions'

// ---------------------------------------------------------------------------
// Status badge helpers
// ---------------------------------------------------------------------------

type AppStatus = VendorApplicationWithEvent['status']

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  applied: 'Applied',
  under_review: 'Under Review',
  accepted: 'Accepted',
  waitlisted: 'Waitlisted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  applied: 'bg-blue-100 text-blue-800',
  under_review: 'bg-yellow-100 text-yellow-800',
  accepted: 'bg-green-100 text-green-800',
  waitlisted: 'bg-orange-100 text-orange-800',
  rejected: 'bg-red-100 text-red-800',
  withdrawn: 'bg-gray-100 text-gray-500',
}

const TERMINAL_STATUSES = ['accepted', 'rejected', 'withdrawn']
const WITHDRAWABLE_STATUSES = ['draft', 'applied', 'waitlisted']

type ExternalReportedStatus = 'under_review' | 'accepted' | 'waitlisted' | 'rejected'

const EXTERNAL_STATUS_OPTIONS: { value: ExternalReportedStatus; label: string }[] = [
  { value: 'under_review', label: 'Under Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'waitlisted', label: 'Waitlisted' },
  { value: 'rejected', label: 'Rejected' },
]

// ---------------------------------------------------------------------------
// Props & Component
// ---------------------------------------------------------------------------

type Props = {
  application: VendorApplicationWithEvent
}

export default function ApplicationCard({ application }: Props) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const {
    id,
    status,
    applicationType,
    externalUrl,
    submittedAt,
    respondedAt,
    eventId,
    eventName,
    eventStartDate,
    eventCity,
    eventState,
  } = application

  const isWithdrawable = WITHDRAWABLE_STATUSES.includes(status)
  const isExternalNonTerminal =
    applicationType === 'external_link' && !TERMINAL_STATUSES.includes(status)

  const formatDate = (d: Date | string | null) => {
    if (!d) return null
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const handleWithdraw = () => {
    setError(null)
    startTransition(async () => {
      const result = await withdrawApplication(id)
      if (!result.success) setError(result.error)
    })
  }

  const handleExternalStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as ExternalReportedStatus
    if (!newStatus) return
    setError(null)
    startTransition(async () => {
      const result = await updateExternalStatus(id, newStatus)
      if (!result.success) setError(result.error)
    })
  }

  return (
    <div className="rounded-lg border p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* Event name */}
          <Link
            href={`/events/${eventId}`}
            className="text-base font-semibold text-gray-900 hover:text-blue-600 hover:underline truncate block"
          >
            {eventName}
          </Link>

          {/* Event meta */}
          <p className="mt-0.5 text-sm text-gray-500">
            {[
              eventStartDate ? formatDate(eventStartDate) : null,
              [eventCity, eventState].filter(Boolean).join(', ') || null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        {/* Status badge */}
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
            STATUS_COLORS[status] ?? 'bg-gray-100 text-gray-700'
          }`}
        >
          {STATUS_LABELS[status] ?? status}
        </span>
      </div>

      {/* Type + dates row */}
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-500">
        <span
          className={`rounded-full px-2 py-0.5 font-medium ${
            applicationType === 'in_app'
              ? 'bg-indigo-50 text-indigo-700'
              : 'bg-purple-50 text-purple-700'
          }`}
        >
          {applicationType === 'in_app' ? 'In-App' : 'External'}
        </span>

        {submittedAt && (
          <span>Submitted {formatDate(submittedAt)}</span>
        )}

        {respondedAt && (
          <span>Responded {formatDate(respondedAt)}</span>
        )}
      </div>

      {/* External URL */}
      {applicationType === 'external_link' && externalUrl && (
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 block text-xs text-blue-600 hover:underline truncate"
        >
          {externalUrl}
        </a>
      )}

      {/* Actions */}
      {(isWithdrawable || isExternalNonTerminal) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* In-app withdraw */}
          {isWithdrawable && (
            <button
              onClick={handleWithdraw}
              disabled={isPending}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isPending ? (
                <>
                  <span className="h-3 w-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                  Withdrawing...
                </>
              ) : (
                'Withdraw'
              )}
            </button>
          )}

          {/* External status update */}
          {isExternalNonTerminal && (
            <select
              onChange={handleExternalStatusChange}
              defaultValue=""
              disabled={isPending}
              className="rounded-md border border-gray-300 px-2 py-1.5 text-xs text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
            >
              <option value="" disabled>
                Update status...
              </option>
              {EXTERNAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
