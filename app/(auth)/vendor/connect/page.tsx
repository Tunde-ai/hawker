import { getConnectStatus, startConnectOnboarding } from './actions'

// ---------------------------------------------------------------------------
// VendorConnectPage — Server Component
// Shows Stripe Connect Express onboarding status and action buttons.
// ---------------------------------------------------------------------------

export default async function VendorConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ onboarded?: string }>
}) {
  const params = await searchParams
  const justOnboarded = params.onboarded === 'true'

  const connectStatus = await getConnectStatus()
  const connectEnabled = !!process.env.CONNECT_ENABLED

  return (
    <div className="max-w-2xl mx-auto py-16 px-4">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Marketplace Payouts</h1>

      {/* Post-onboarding success banner */}
      {justOnboarded && (
        <div className="mb-6 rounded-lg bg-blue-50 border border-blue-200 px-5 py-4">
          <p className="text-blue-800 font-medium">
            Onboarding submitted! Stripe will verify your information shortly.
          </p>
          <p className="text-blue-700 text-sm mt-1">
            You&apos;ll receive an email from Stripe when verification is complete.
          </p>
        </div>
      )}

      {/* CONNECT_ENABLED gate — payouts not yet live */}
      {!connectEnabled && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 px-6 py-8 text-center">
          <p className="text-gray-700 text-lg font-medium mb-2">
            Marketplace payouts coming soon
          </p>
          <p className="text-sm text-gray-500">
            We&apos;re completing a compliance review before enabling direct payouts.
            Check back soon.
          </p>
        </div>
      )}

      {/* Connect status card — only shown when CONNECT_ENABLED */}
      {connectEnabled && (
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-8">
          {/* not_started */}
          {(!connectStatus || connectStatus.status === 'not_started') && (
            <div>
              <p className="text-gray-700 text-lg mb-2">
                Connect your bank account to receive marketplace payments.
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Hawker uses Stripe Express to securely send payouts directly to your bank account.
                Setup takes about 5 minutes.
              </p>
              <form action={startConnectOnboarding}>
                <button
                  type="submit"
                  className="w-full py-3 px-6 rounded-lg font-semibold text-sm bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                >
                  Start Onboarding
                </button>
              </form>
            </div>
          )}

          {/* pending */}
          {connectStatus?.status === 'pending' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-gray-900 font-semibold text-lg">Onboarding in progress</p>
                <span className="text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide bg-yellow-100 text-yellow-700">
                  Pending
                </span>
              </div>
              <p className="text-sm text-gray-500 mb-6">
                Please complete your Stripe verification to activate payouts.
              </p>
              <form action={startConnectOnboarding}>
                <button
                  type="submit"
                  className="w-full py-3 px-6 rounded-lg font-semibold text-sm bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                >
                  Continue Onboarding
                </button>
              </form>
            </div>
          )}

          {/* active */}
          {connectStatus?.status === 'active' && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <p className="text-gray-900 font-semibold text-lg">Payouts active</p>
                <span className="text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide bg-green-100 text-green-700">
                  Active
                </span>
              </div>

              <div className="space-y-3">
                {/* chargesEnabled */}
                <div className="flex items-center justify-between py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Charges enabled</span>
                  {connectStatus.chargesEnabled ? (
                    <span className="text-sm font-medium text-green-600">Confirmed</span>
                  ) : (
                    <span className="text-sm font-medium text-red-500">Not enabled</span>
                  )}
                </div>

                {/* payoutsEnabled */}
                <div className="flex items-center justify-between py-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Payouts enabled</span>
                  {connectStatus.payoutsEnabled ? (
                    <span className="text-sm font-medium text-green-600">Confirmed</span>
                  ) : (
                    <span className="text-sm font-medium text-red-500">Not enabled</span>
                  )}
                </div>
              </div>

              <p className="text-xs text-gray-400 mt-4">
                Manage your payout settings at{' '}
                <a
                  href="https://connect.stripe.com/express_login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-600"
                >
                  Stripe Express Dashboard
                </a>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
