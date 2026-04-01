'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SavedSearch } from '@hawker/db'

interface SavedSearchCardProps {
  search: SavedSearch
}

// Summarize algoliaParams into a human-readable description.
// algoliaParams is the InstantSearch uiState — shape varies but typically has
// a top-level key for the index name with refinements inside.
function summarizeParams(algoliaParams: unknown): string {
  if (!algoliaParams || typeof algoliaParams !== 'object') {
    return 'Custom search filters'
  }

  const parts: string[] = []
  const params = algoliaParams as Record<string, unknown>

  // uiState structure: { [indexName]: { query, refinementList, range, ... } }
  const indexState = Object.values(params)[0]
  if (!indexState || typeof indexState !== 'object') {
    return 'Custom search filters'
  }

  const state = indexState as Record<string, unknown>

  if (state.query && typeof state.query === 'string') {
    parts.push(`"${state.query}"`)
  }

  const refinements = state.refinementList as Record<string, string[]> | undefined
  if (refinements?.eventType?.length) {
    parts.push(refinements.eventType.join(', '))
  }

  const ranges = state.range as Record<string, { min?: number; max?: number }> | undefined
  if (ranges?.boothFeeMinNum) {
    const { min, max } = ranges.boothFeeMinNum
    if (min !== undefined || max !== undefined) {
      parts.push(`$${min ?? 0}–$${max ?? '∞'} booth fee`)
    }
  }

  return parts.length > 0 ? parts.join(' · ') : 'Custom search filters'
}

export default function SavedSearchCard({ search }: SavedSearchCardProps) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async () => {
    if (!confirm(`Delete saved search "${search.name}"?`)) return
    setDeleting(true)
    setError(null)
    try {
      const res = await fetch(`/api/saved-searches?id=${search.id}`, { method: 'DELETE' })
      if (!res.ok) {
        setError('Failed to delete. Please try again.')
      } else {
        router.refresh()
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  const createdDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(search.createdAt))

  const lastNotified = search.lastNotifiedAt
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(search.lastNotifiedAt))
    : 'Never'

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="font-medium text-gray-900 truncate">{search.name}</h3>
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              search.isActive
                ? 'bg-green-100 text-green-700'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            {search.isActive ? 'Active' : 'Paused'}
          </span>
        </div>
        <p className="text-sm text-gray-500 truncate">{summarizeParams(search.algoliaParams)}</p>
        <p className="text-xs text-gray-400 mt-1">
          Saved {createdDate} · Last notified: {lastNotified}
        </p>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>
      <button
        onClick={handleDelete}
        disabled={deleting}
        className="flex-shrink-0 text-sm text-red-600 hover:text-red-800 disabled:opacity-50"
        aria-label={`Delete saved search "${search.name}"`}
      >
        {deleting ? 'Deleting…' : 'Delete'}
      </button>
    </div>
  )
}
