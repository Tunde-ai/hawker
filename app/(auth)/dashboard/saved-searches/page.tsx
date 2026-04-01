import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { db, savedSearches, eq } from '@hawker/db'
import type { SavedSearch } from '@hawker/db'
import SavedSearchCard from './SavedSearchCard'

// Dashboard: Saved Searches
// Server component — fetches saved searches for the current user and renders cards.
// Protected by Clerk middleware (AUTH-01); redirect happens before this renders.

export default async function SavedSearchesPage() {
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  const searches: SavedSearch[] = await db
    .select()
    .from(savedSearches)
    .where(eq(savedSearches.userId, userId))
    .orderBy(savedSearches.createdAt)

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Saved Searches</h1>
          <p className="text-gray-500 text-sm mt-1">
            Get notified when new events match your saved filters.
          </p>
        </div>
        <a
          href="/events"
          className="text-sm bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Browse Events
        </a>
      </div>

      {searches.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-lg">
          <p className="text-gray-500 text-sm">
            No saved searches yet. Find events and save your search to get notified!
          </p>
          <a
            href="/events"
            className="mt-4 inline-block text-sm text-blue-600 hover:underline"
          >
            Search for events
          </a>
        </div>
      ) : (
        <ul className="space-y-4">
          {searches.map((search) => (
            <li key={search.id}>
              <SavedSearchCard search={search} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
