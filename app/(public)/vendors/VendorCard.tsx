"use client"

import Link from 'next/link'
import Image from 'next/image'

// Mirrors AlgoliaVendor from apps/api/src/lib/algolia.ts.
// Kept local to avoid cross-app imports — update both if vendor shape changes.
interface VendorHit {
  objectID: string
  businessName: string
  description?: string | null
  productCategories: string[]
  logoUrl?: string | null
  travelRangeMiles: number
  badges: string[]
}

interface VendorCardProps {
  hit: VendorHit
}

export default function VendorCard({ hit }: VendorCardProps) {
  const { objectID, businessName, description, productCategories, logoUrl, badges, travelRangeMiles } = hit

  return (
    <Link
      href={`/vendors/${objectID}`}
      className="block bg-white rounded-lg shadow-sm border p-4 hover:shadow-md transition-shadow"
    >
      {logoUrl && (
        <div className="mb-3 flex items-center justify-center h-16">
          <Image
            src={logoUrl}
            alt={`${businessName} logo`}
            width={64}
            height={64}
            className="object-contain rounded"
          />
        </div>
      )}

      <h3 className="font-bold text-gray-900 text-lg mb-1 line-clamp-1">{businessName}</h3>

      {description && (
        <p className="text-gray-600 text-sm mb-3 line-clamp-2">{description}</p>
      )}

      {productCategories.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {productCategories.map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full"
            >
              {cat}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-gray-500 mt-2">
        <span>Travels up to {travelRangeMiles} miles</span>
        {badges.length > 0 && (
          <span className="text-amber-600 font-medium">{badges.join(', ')}</span>
        )}
      </div>
    </Link>
  )
}
