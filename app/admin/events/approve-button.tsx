'use client'

import { useTransition } from 'react'
import { approveEvent } from '../../submit-event/actions'
import { useRouter } from 'next/navigation'

// ApproveButton — calls the approveEvent Server Action directly.
// On success, refreshes the page to remove the approved event from the list.

export function ApproveButton({ eventId }: { eventId: string }) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleApprove() {
    startTransition(async () => {
      const result = await approveEvent(eventId)
      if (result.success) {
        router.refresh()
      } else {
        alert(`Approval failed: ${'error' in result ? result.error : 'Unknown error'}`)
      }
    })
  }

  return (
    <button
      onClick={handleApprove}
      disabled={isPending}
      className="inline-flex items-center rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {isPending ? 'Approving...' : 'Approve'}
    </button>
  )
}
