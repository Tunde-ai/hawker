"use client"

import { useState } from 'react'
import { useSearchBox, useRefinementList, useHits, Configure } from 'react-instantsearch'
import VendorCard from './VendorCard'

interface VendorHit {
  objectID: string
  businessName: string
  description?: string | null
  productCategories: string[]
  logoUrl?: string | null
  travelRangeMiles: number
  badges: string[]
}

export default function VendorSearch() {
  const [geoLocation, setGeoLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)

  const { query, refine } = useSearchBox()
  const { items: categoryItems, refine: refineCategory } = useRefinementList({ attribute: 'productCategories' })
  const { hits } = useHits<VendorHit>()

  function handleNearMe() {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.')
      return
    }
    setGeoLoading(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLocation({ lat: position.coords.latitude, lng: position.coords.longitude })
        setGeoLoading(false)
      },
      () => {
        setGeoError('Unable to retrieve your location. Please allow location access.')
        setGeoLoading(false)
      }
    )
  }

  function handleClearGeo() {
    setGeoLocation(null)
    setGeoError(null)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Configure geo if location is set */}
      {geoLocation && (
        <Configure
          aroundLatLng={`${geoLocation.lat},${geoLocation.lng}`}
          aroundRadius={80000}
        />
      )}

      {/* Top header */}
      <div className="bg-white border-b px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-3">Find Vendors</h1>
        <div className="flex gap-3 items-center flex-wrap">
          {/* Search box */}
          <input
            type="text"
            value={query}
            onChange={(e) => refine(e.target.value)}
            placeholder="Search vendors by name, product, cuisine..."
            className="flex-1 min-w-64 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />

          {/* Near Me button */}
          {!geoLocation ? (
            <button
              onClick={handleNearMe}
              disabled={geoLoading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {geoLoading ? 'Locating...' : 'Near Me'}
            </button>
          ) : (
            <button
              onClick={handleClearGeo}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors whitespace-nowrap"
            >
              Clear Location
            </button>
          )}
        </div>

        {geoError && (
          <p className="text-red-600 text-sm mt-2">{geoError}</p>
        )}
        {geoLocation && (
          <p className="text-green-600 text-sm mt-2">
            Showing vendors near your location (within 50 miles)
          </p>
        )}
      </div>

      <div className="flex">
        {/* Left sidebar — product category facets */}
        <aside className="w-64 border-r bg-white p-4 min-h-[calc(100vh-120px)]">
          <h2 className="font-semibold text-gray-900 mb-3">Product Categories</h2>
          {categoryItems.length === 0 ? (
            <p className="text-gray-500 text-sm">No categories available</p>
          ) : (
            <ul className="space-y-2">
              {categoryItems.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer w-full">
                    <input
                      type="checkbox"
                      checked={item.isRefined}
                      onChange={() => refineCategory(item.value)}
                      className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                    />
                    <span className="text-sm text-gray-700 flex-1">{item.label}</span>
                    <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
                      {item.count}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Right content — search results */}
        <main className="flex-1 p-4">
          <p className="text-sm text-gray-500 mb-4">
            {hits.length} {hits.length === 1 ? 'vendor' : 'vendors'} found
          </p>

          {hits.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-lg font-medium">No vendors found.</p>
              <p className="text-sm mt-1">Try adjusting your search or filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {hits.map((hit) => (
                <VendorCard key={hit.objectID} hit={hit} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
