import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { db, users, vendors, eq } from '@hawker/db'
import { getDocuments } from './actions'
import ComplianceUpload from './ComplianceUpload'

// Compliance Wallet — vendor uploads and manages insurance/permit PDFs
// Docs are scoped to the authenticated vendor's profile.
// Organizers will use these in Phase 5-6 application review.

export default async function CompliancePage() {
  const { userId } = await auth()
  if (!userId) return null

  // Resolve authenticated vendor
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  let vendor = null
  if (user) {
    const [v] = await db
      .select({ id: vendors.id, businessName: vendors.businessName })
      .from(vendors)
      .where(eq(vendors.userId, user.id))
      .limit(1)

    vendor = v ?? null
  }

  if (!vendor) {
    return (
      <div className="p-8 max-w-2xl">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Compliance Wallet</h1>
        <p className="text-gray-600 mb-4">
          You need a vendor profile before you can upload compliance documents.
        </p>
        <Link
          href="/vendor/profile"
          className="inline-block bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700"
        >
          Create your vendor profile
        </Link>
      </div>
    )
  }

  const documents = await getDocuments()

  return (
    <div className="p-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Compliance Wallet</h1>
        <p className="text-gray-500 mt-1">
          Upload insurance certificates and permits for {vendor.businessName}. Organizers can
          verify these when reviewing your applications.
        </p>
      </div>

      <ComplianceUpload documents={documents} vendorId={vendor.id} />
    </div>
  )
}
