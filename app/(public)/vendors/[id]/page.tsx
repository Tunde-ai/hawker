import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { db, vendors, applications, events, eq, and, desc } from '@hawker/db'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params

  const rows = await db.select().from(vendors).where(eq(vendors.id, id)).limit(1)
  const vendor = rows[0]

  if (!vendor || !vendor.isPublic) {
    return { title: 'Vendor Not Found | HAWKER' }
  }

  const title = `${vendor.businessName} | HAWKER`
  const description =
    vendor.description ??
    `Discover ${vendor.businessName} at local farmers markets and events on HAWKER.`

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: vendor.logoUrl ? [{ url: vendor.logoUrl }] : [],
    },
  }
}

export default async function VendorPage({ params }: Props) {
  const { id } = await params

  const rows = await db.select().from(vendors).where(eq(vendors.id, id)).limit(1)
  const vendor = rows[0]

  if (!vendor || !vendor.isPublic) {
    notFound()
  }

  const marketHistory = await db
    .select({
      eventId: applications.eventId,
      eventName: events.name,
      eventCity: events.city,
      eventState: events.state,
      startDate: events.startDate,
      status: applications.status,
    })
    .from(applications)
    .innerJoin(events, eq(applications.eventId, events.id))
    .where(and(eq(applications.vendorId, id), eq(applications.status, 'accepted')))
    .orderBy(desc(events.startDate))
    .limit(20)

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">

        {/* Back link */}
        <Link
          href="/vendors"
          className="inline-flex items-center text-sm text-purple-600 hover:text-purple-800 font-medium"
        >
          &larr; Back to Vendor Directory
        </Link>

        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border p-6 flex items-start gap-5">
          {vendor.logoUrl && (
            <div className="flex-shrink-0">
              <Image
                src={vendor.logoUrl}
                alt={`${vendor.businessName} logo`}
                width={96}
                height={96}
                unoptimized
                className="rounded-lg object-contain border"
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{vendor.businessName}</h1>
            {vendor.badges && vendor.badges.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {vendor.badges.map((badge) => (
                  <span
                    key={badge}
                    className="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-semibold rounded-full"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* About */}
        <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">About</h2>

          {vendor.description && (
            <p className="text-gray-700 leading-relaxed">{vendor.description}</p>
          )}

          {vendor.productCategories && vendor.productCategories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {vendor.productCategories.map((cat) => (
                <span
                  key={cat}
                  className="px-3 py-1 bg-purple-100 text-purple-700 text-xs font-medium rounded-full"
                >
                  {cat}
                </span>
              ))}
            </div>
          )}

          <p className="text-sm text-gray-500">
            Travels up to {vendor.travelRangeMiles} miles from home base
          </p>
        </div>

        {/* Instagram */}
        {vendor.instagramUrl && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">Social</h2>
            <a
              href={vendor.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-pink-600 hover:text-pink-800 font-medium text-sm"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              Follow on Instagram
            </a>
          </div>
        )}

        {/* Market History */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Market History</h2>
          {marketHistory.length === 0 ? (
            <p className="text-gray-500 text-sm">No market history yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {marketHistory.map((entry) => (
                <li key={entry.eventId} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-medium text-gray-800 text-sm">{entry.eventName}</span>
                    {(entry.eventCity || entry.eventState) && (
                      <span className="text-gray-500 text-xs ml-2">
                        {[entry.eventCity, entry.eventState].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </div>
                  {entry.startDate && (
                    <span className="text-xs text-gray-400 flex-shrink-0">
                      {new Date(entry.startDate).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Organizer Reviews — placeholder */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Organizer Reviews</h2>
          <p className="text-sm text-gray-400 italic">Organizer reviews coming soon.</p>
        </div>

      </div>
    </main>
  )
}
