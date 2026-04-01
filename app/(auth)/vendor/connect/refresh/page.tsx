import { createConnectAccountLink } from '../actions'

// ---------------------------------------------------------------------------
// VendorConnectRefreshPage — Server Component
// Stripe redirects here when an account link expires or has already been used.
// Immediately generates a fresh account link and redirects the vendor.
// No visible UI on the happy path — the Server Action exits via redirect().
// ---------------------------------------------------------------------------

export default async function VendorConnectRefreshPage() {
  const result = await createConnectAccountLink()

  // If createConnectAccountLink returns (instead of redirecting), it returned an error.
  // This only happens when CONNECT_ENABLED is false.
  if (result && 'error' in result) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <p className="text-gray-700 mb-4">{result.error}</p>
        <a
          href="/vendor/connect"
          className="text-indigo-600 underline hover:text-indigo-800"
        >
          Back to Connect
        </a>
      </div>
    )
  }

  // Should never reach here — createConnectAccountLink always redirects or returns error
  return null
}
