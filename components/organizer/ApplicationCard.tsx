'use client'

import Image from 'next/image'

export interface ApplicationCardApplication {
  id: string
  vendorId: string
  status: string
  submittedAt: Date | string | null
  waitlistPosition: number | null
  notes: string | null
  businessName: string
  description: string | null
  badges: string[]
  logoUrl: string | null
}

interface ApplicationCardProps {
  application: ApplicationCardApplication
  onAction: (applicationId: string, status: 'under_review' | 'accepted' | 'waitlisted' | 'rejected') => void
  /** Called with vendorId when organizer clicks "Award Badge" — only shown for accepted vendors without badge */
  onAwardBadge?: (vendorId: string) => void
}

export function ApplicationCard({ application, onAction, onAwardBadge }: ApplicationCardProps) {
  const {
    id,
    status,
    submittedAt,
    businessName,
    description,
    badges,
    logoUrl,
    vendorId,
  } = application

  const submittedDate = submittedAt
    ? new Date(submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null

  const truncatedDescription = description && description.length > 100
    ? description.slice(0, 100) + '...'
    : description

  const hasVerifiedBadge = badges.includes('verified_by_organizer')

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 flex gap-4">
      {/* Vendor logo */}
      <div className="shrink-0 w-14 h-14 rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
        {logoUrl ? (
          <Image
            src={logoUrl}
            alt={`${businessName} logo`}
            width={56}
            height={56}
            unoptimized
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-xl font-bold text-gray-400">
            {businessName.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-medium text-gray-900 text-sm">{businessName}</h3>
            {truncatedDescription && (
              <p className="text-xs text-gray-500 mt-0.5">{truncatedDescription}</p>
            )}
          </div>
          {/* Status badge */}
          <span className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass(status)}`}>
            {formatStatus(status)}
          </span>
        </div>

        {/* Vendor badges */}
        {badges && badges.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {badges.map((badge) => (
              <span
                key={badge}
                className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700 font-medium"
              >
                {formatBadge(badge)}
              </span>
            ))}
          </div>
        )}

        {/* Metadata */}
        {submittedDate && (
          <p className="text-xs text-gray-400 mt-1">Submitted {submittedDate}</p>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2 mt-3">
          <ActionButtons status={status} applicationId={id} onAction={onAction} />
          {/* Award Badge button — only for accepted vendors without the badge */}
          {status === 'accepted' && !hasVerifiedBadge && onAwardBadge && (
            <button
              onClick={() => onAwardBadge(vendorId)}
              className="text-xs px-3 py-1 rounded-md bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100 transition-colors border border-indigo-200"
            >
              Award Verified Badge
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Action Buttons ──────────────────────────────────────────────────────────

interface ActionButtonsProps {
  status: string
  applicationId: string
  onAction: (applicationId: string, status: 'under_review' | 'accepted' | 'waitlisted' | 'rejected') => void
}

function ActionButtons({ status, applicationId, onAction }: ActionButtonsProps) {
  if (status === 'applied') {
    return (
      <>
        <button
          onClick={() => onAction(applicationId, 'under_review')}
          className="text-xs px-3 py-1 rounded-md bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100 transition-colors"
        >
          Review
        </button>
        <button
          onClick={() => onAction(applicationId, 'rejected')}
          className="text-xs px-3 py-1 rounded-md bg-red-50 text-red-700 font-medium hover:bg-red-100 transition-colors"
        >
          Reject
        </button>
      </>
    )
  }

  if (status === 'under_review') {
    return (
      <>
        <button
          onClick={() => onAction(applicationId, 'accepted')}
          className="text-xs px-3 py-1 rounded-md bg-green-50 text-green-700 font-medium hover:bg-green-100 transition-colors"
        >
          Accept
        </button>
        <button
          onClick={() => onAction(applicationId, 'waitlisted')}
          className="text-xs px-3 py-1 rounded-md bg-yellow-50 text-yellow-700 font-medium hover:bg-yellow-100 transition-colors"
        >
          Waitlist
        </button>
        <button
          onClick={() => onAction(applicationId, 'rejected')}
          className="text-xs px-3 py-1 rounded-md bg-red-50 text-red-700 font-medium hover:bg-red-100 transition-colors"
        >
          Reject
        </button>
      </>
    )
  }

  if (status === 'waitlisted') {
    return (
      <>
        <button
          onClick={() => onAction(applicationId, 'accepted')}
          className="text-xs px-3 py-1 rounded-md bg-green-50 text-green-700 font-medium hover:bg-green-100 transition-colors"
        >
          Promote to Accepted
        </button>
        <button
          onClick={() => onAction(applicationId, 'rejected')}
          className="text-xs px-3 py-1 rounded-md bg-red-50 text-red-700 font-medium hover:bg-red-100 transition-colors"
        >
          Reject
        </button>
      </>
    )
  }

  // accepted / rejected — terminal states from organizer perspective (badge button handled separately)
  return null
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatStatus(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatBadge(badge: string): string {
  switch (badge) {
    case 'verified_by_organizer': return 'Organizer Verified'
    case 'pioneer': return 'Pioneer'
    default: return badge.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'applied': return 'bg-blue-50 text-blue-700'
    case 'under_review': return 'bg-yellow-50 text-yellow-700'
    case 'accepted': return 'bg-green-50 text-green-700'
    case 'waitlisted': return 'bg-orange-50 text-orange-700'
    case 'rejected': return 'bg-red-50 text-red-700'
    case 'withdrawn': return 'bg-gray-100 text-gray-500'
    default: return 'bg-gray-100 text-gray-600'
  }
}
