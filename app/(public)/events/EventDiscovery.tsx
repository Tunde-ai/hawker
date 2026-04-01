'use client'

import { useState } from 'react'
import { liteClient as algoliasearch } from 'algoliasearch/lite'
import { InstantSearchNext } from 'react-instantsearch-nextjs'
import EventSearchBox from './EventSearchBox'
import NearMeButton from './NearMeButton'
import EventMap from './EventMap'
import EventFilters from './EventFilters'
import SavedSearchForm from './SavedSearchForm'

const searchClient = algoliasearch(
  process.env.NEXT_PUBLIC_ALGOLIA_APP_ID!,
  process.env.NEXT_PUBLIC_ALGOLIA_SEARCH_KEY!,
)

export default function EventDiscovery() {
  const [numericFilters, setNumericFilters] = useState<string[]>([])
  const [selectedDistance, setSelectedDistance] = useState<number | 'all' | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  return (
    <InstantSearchNext
      indexName={process.env.NEXT_PUBLIC_ALGOLIA_EVENTS_INDEX!}
      searchClient={searchClient}
    >
      <div className="flex flex-col h-screen">
        {/* Top bar: search + actions */}
        <div className="flex items-center gap-4 p-4 bg-white shadow-sm z-10">
          {/* Mobile filter toggle */}
          <button
            className="md:hidden flex items-center gap-1 text-sm text-gray-600 border border-gray-300 rounded px-2 py-1"
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Toggle filters"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z"
              />
            </svg>
            Filters
          </button>
          <EventSearchBox />
          <NearMeButton />
          <SavedSearchForm />
        </div>

        {/* Main content: sidebar + map */}
        <div className="flex flex-1 min-h-0">
          {/* Filter sidebar: always visible on md+, toggle on mobile */}
          <div
            className={`${
              showFilters ? 'block' : 'hidden'
            } md:block flex-shrink-0`}
          >
            <EventFilters
              numericFilters={numericFilters}
              onNumericFiltersChange={setNumericFilters}
              selectedDistance={selectedDistance}
              onDistanceChange={setSelectedDistance}
            />
          </div>

          {/* Map area */}
          <div className="flex-1 relative">
            <EventMap />
          </div>
        </div>
      </div>
    </InstantSearchNext>
  )
}
