import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { getVendorSubscription, createBillingPortalSession, getBillingHistory } from './actions'

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatDate(date: Date | null): string {
  if (!date) return '—'
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function tierLabel(tier: string): string {
  switch (tier) {
    case 'pro': return 'Vendor Pro'
    case 'elite': return 'Vendor Elite'
    default: return 'Free'
  }
}

// ---------------------------------------------------------------------------
// VendorBillingPage — Server Component
// ---------------------------------------------------------------------------

export default async function VendorBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const params = await searchParams
  const justUpgraded = params.upgraded === 'true'

  const sub = await getVendorSubscription(userId)
  const invoices = await getBillingHistory(userId)
  const tier = sub?.tier ?? 'free'
  const cancelAtPeriodEnd = sub?.cancelAtPeriodEnd === 'true'
  const periodEnd = sub?.stripeCurrentPeriodEnd ?? null
  const hasBillingAccount = !!sub?.stripeCustomerId

  return (
    <div className="max-w-2xl mx-auto py-16 px-4">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Billing</h1>

      {/* Upgrade success banner */}
      {justUpgraded && (
        <div className="mb-6 rounded-lg bg-green-50 border border-green-200 px-5 py-4">
          <p className="text-green-800 font-medium">
            Subscription activated — welcome to {tierLabel(tier)}!
          </p>
          <p className="text-green-700 text-sm mt-1">
            Your new features are available immediately.
          </p>
        </div>
      )}

      {/* Subscription status card */}
      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-8 mb-6">
        {tier === 'free' || !sub ? (
          <div>
            <p className="text-gray-700 text-lg mb-2">
              You&apos;re on the <span className="font-semibold">Free plan</span>.
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Upgrade to unlock unlimited applications, revenue tracking, and route planning.
            </p>
            <a
              href="/vendor/pricing"
              className="inline-block bg-indigo-600 text-white py-2 px-5 rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors"
            >
              View Plans
            </a>
          </div>
        ) : (
          <div>
            {/* Current plan */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-sm text-gray-500 uppercase tracking-wide font-medium mb-1">
                  Current Plan
                </p>
                <p className="text-2xl font-bold text-gray-900">{tierLabel(tier)}</p>
              </div>
              <span
                className={[
                  'text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide',
                  cancelAtPeriodEnd
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-green-100 text-green-700',
                ].join(' ')}
              >
                {cancelAtPeriodEnd ? 'Cancelling' : 'Active'}
              </span>
            </div>

            {/* Renewal / cancellation date */}
            <div className="border-t border-gray-100 pt-4 mb-6">
              {cancelAtPeriodEnd ? (
                <div>
                  <p className="text-sm text-gray-500">Access ends on</p>
                  <p className="text-base font-medium text-gray-900">{formatDate(periodEnd)}</p>
                  <p className="text-xs text-yellow-600 mt-1">
                    Your subscription will not renew. You can resubscribe any time from the billing portal.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-gray-500">Renews on</p>
                  <p className="text-base font-medium text-gray-900">{formatDate(periodEnd)}</p>
                </div>
              )}
            </div>

            {/* Manage Billing button */}
            {hasBillingAccount && (
              <form action={createBillingPortalSession}>
                <button
                  type="submit"
                  className="w-full py-3 px-6 rounded-lg font-semibold text-sm bg-gray-900 text-white hover:bg-gray-700 transition-colors"
                >
                  Manage Billing
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Billing history */}
      {invoices.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-8 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Billing History</h2>
          <div className="divide-y divide-gray-100">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{inv.date}</p>
                  <p className="text-xs text-gray-500 capitalize">{inv.status}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-900">{inv.amount}</span>
                  {inv.pdf && (
                    <a
                      href={inv.pdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-indigo-600 hover:text-indigo-700 underline"
                    >
                      PDF
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Plan link for paid subscribers */}
      {tier !== 'free' && (
        <p className="text-center text-sm text-gray-400">
          <a href="/vendor/pricing" className="underline hover:text-gray-600">
            View all plans
          </a>
        </p>
      )}
    </div>
  )
}
