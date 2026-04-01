'use client'

import { useState, useTransition, useOptimistic } from 'react'
import { ApplicationCard } from '../../../../../../components/organizer/ApplicationCard'
import { WaitlistManager } from '../../../../../../components/organizer/WaitlistManager'
import type { ApplicationFromAPI } from './page'

type TabKey = 'applied' | 'under_review' | 'accepted' | 'waitlisted' | 'rejected'

interface GroupedApplications {
  applied: ApplicationFromAPI[]
  under_review: ApplicationFromAPI[]
  accepted: ApplicationFromAPI[]
  waitlisted: ApplicationFromAPI[]
  rejected: ApplicationFromAPI[]
}

interface ApplicationsClientProps {
  eventId: string
  grouped: GroupedApplications
  reviewApplication: (
    applicationId: string,
    targetStatus: 'under_review' | 'accepted' | 'waitlisted' | 'rejected',
    eventId: string,
  ) => Promise<{ success: true } | { success: false; error: string }>
  reorderWaitlist: (
    eventId: string,
    orderedApplicationIds: string[],
  ) => Promise<{ success: true } | { success: false; error: string }>
  awardVerificationBadge?: (
    vendorId: string,
    eventId: string,
  ) => Promise<{ success: true } | { success: false; error: string }>
}

const TAB_LABELS: Record<TabKey, string> = {
  applied: 'Applied',
  under_review: 'Under Review',
  accepted: 'Accepted',
  waitlisted: 'Waitlisted',
  rejected: 'Rejected',
}

export function ApplicationsClient({
  eventId,
  grouped,
  reviewApplication,
  reorderWaitlist,
  awardVerificationBadge,
}: ApplicationsClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('applied')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // Optimistic state for waitlist ordering
  const [optimisticWaitlist, setOptimisticWaitlist] = useOptimistic(
    grouped.waitlisted,
    (_current: ApplicationFromAPI[], newOrder: ApplicationFromAPI[]) => newOrder,
  )

  function handleAction(applicationId: string, targetStatus: 'under_review' | 'accepted' | 'waitlisted' | 'rejected') {
    setError(null)
    startTransition(async () => {
      const result = await reviewApplication(applicationId, targetStatus, eventId)
      if (!result.success) {
        setError(result.error)
      }
    })
  }

  function handleAwardBadge(vendorId: string) {
    if (!awardVerificationBadge) return
    setError(null)
    startTransition(async () => {
      const result = await awardVerificationBadge(vendorId, eventId)
      if (!result.success) {
        setError(result.error)
      }
    })
  }

  function handleReorder(orderedIds: string[]) {
    // Build reordered array for optimistic update
    const idToApp = new Map(grouped.waitlisted.map((a) => [a.id, a]))
    const reordered = orderedIds.map((id) => idToApp.get(id)).filter((a): a is ApplicationFromAPI => !!a)

    startTransition(async () => {
      setOptimisticWaitlist(reordered)
      const result = await reorderWaitlist(eventId, orderedIds)
      if (!result.success) {
        setError(result.error)
      }
    })
  }

  const tabs: TabKey[] = ['applied', 'under_review', 'accepted', 'waitlisted', 'rejected']
  const currentApps = activeTab === 'waitlisted' ? optimisticWaitlist : grouped[activeTab]

  return (
    <div>
      {/* Error banner */}
      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Status tabs */}
      <div className="flex border-b border-gray-200 mb-6 overflow-x-auto">
        {tabs.map((tab) => {
          const count = tab === 'waitlisted' ? optimisticWaitlist.length : grouped[tab].length
          const isActive = activeTab === tab

          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`shrink-0 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {TAB_LABELS[tab]}
              {count > 0 && (
                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-medium ${
                  isActive
                    ? 'bg-indigo-100 text-indigo-600'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <div className={isPending ? 'opacity-60 pointer-events-none' : ''}>
        {activeTab === 'waitlisted' ? (
          <WaitlistManager
            applications={optimisticWaitlist}
            onReorder={handleReorder}
          />
        ) : currentApps.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">
            No {TAB_LABELS[activeTab].toLowerCase()} applications
          </p>
        ) : (
          <div className="space-y-3">
            {currentApps.map((app) => (
              <ApplicationCard
                key={app.id}
                application={{
                  ...app,
                  badges: app.badges ?? [],
                }}
                onAction={handleAction}
                onAwardBadge={activeTab === 'accepted' ? handleAwardBadge : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
