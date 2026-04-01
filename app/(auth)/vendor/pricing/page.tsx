import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { db, users, vendorSubscriptions, eq } from '@hawker/db'
import { createVendorCheckoutSession } from './actions'

// ---------------------------------------------------------------------------
// Pricing tier metadata
// ---------------------------------------------------------------------------

const tiers = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '$0',
    period: '/mo',
    description: 'Get started finding and applying to markets.',
    features: [
      'Up to 3 applications/month',
      'Event discovery',
      'Vendor profile',
    ],
    highlighted: false,
    cta: null, // no upgrade button for free tier
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: '$19',
    period: '/mo',
    description: 'For vendors growing their market presence.',
    features: [
      'Unlimited applications',
      'Revenue tracker',
      'Route planner',
    ],
    highlighted: true,
    cta: 'Upgrade to Pro',
  },
  {
    id: 'elite' as const,
    name: 'Elite',
    price: '$49',
    period: '/mo',
    description: 'Maximum tools for professional market vendors.',
    features: [
      'All Pro features',
      'Priority support',
      'Advanced analytics',
    ],
    highlighted: false,
    cta: 'Upgrade to Elite',
  },
]

// ---------------------------------------------------------------------------
// VendorPricingPage — Server Component
// ---------------------------------------------------------------------------

export default async function VendorPricingPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  // Load current vendor tier for highlighting
  let currentTier: 'free' | 'pro' | 'elite' = 'free'
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (user) {
    const [sub] = await db
      .select({ tier: vendorSubscriptions.tier })
      .from(vendorSubscriptions)
      .where(eq(vendorSubscriptions.userId, user.id))
      .limit(1)
    if (sub?.tier) currentTier = sub.tier
  }

  return (
    <div className="max-w-6xl mx-auto py-16 px-4">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Vendor Plans
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Find markets, grow your business, and manage your bookings.
          Choose the plan that fits where you are.
        </p>
      </div>

      {/* Tier cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
        {tiers.map((tier) => {
          const isCurrent = tier.id === currentTier

          return (
            <div
              key={tier.id}
              className={[
                'flex flex-col rounded-2xl border p-8',
                tier.highlighted
                  ? 'border-indigo-500 ring-2 ring-indigo-500 bg-white shadow-lg'
                  : 'border-gray-200 bg-white shadow-sm',
                isCurrent ? 'ring-2 ring-green-500 border-green-500' : '',
              ].join(' ')}
            >
              {/* Current plan badge */}
              {isCurrent && (
                <div className="mb-4">
                  <span className="inline-block bg-green-600 text-white text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide">
                    Current Plan
                  </span>
                </div>
              )}

              {/* Most Popular badge */}
              {tier.highlighted && !isCurrent && (
                <div className="mb-4">
                  <span className="inline-block bg-indigo-600 text-white text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide">
                    Most Popular
                  </span>
                </div>
              )}

              {/* Tier name + price */}
              <h2 className="text-xl font-bold text-gray-900 mb-1">{tier.name}</h2>
              <p className="text-sm text-gray-500 mb-4">{tier.description}</p>
              <div className="flex items-baseline mb-6">
                <span className="text-4xl font-extrabold text-gray-900">{tier.price}</span>
                <span className="ml-1 text-gray-500 text-sm">{tier.period}</span>
              </div>

              {/* Features list */}
              <ul className="space-y-3 flex-1 mb-8">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-gray-700">
                    <svg
                      className="mt-0.5 h-4 w-4 flex-shrink-0 text-indigo-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              {/* CTA */}
              {tier.cta && !isCurrent ? (
                <form
                  action={async () => {
                    'use server'
                    const result = await createVendorCheckoutSession(tier.id as 'pro' | 'elite')
                    if ('url' in result) {
                      redirect(result.url)
                    }
                  }}
                >
                  <button
                    type="submit"
                    className={[
                      'w-full py-3 px-6 rounded-lg font-semibold text-sm transition-colors',
                      tier.highlighted
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'bg-gray-900 text-white hover:bg-gray-700',
                    ].join(' ')}
                  >
                    {tier.cta}
                  </button>
                </form>
              ) : (
                <div
                  className={[
                    'w-full py-3 px-6 rounded-lg font-semibold text-sm text-center',
                    isCurrent
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-gray-100 text-gray-400',
                  ].join(' ')}
                >
                  {isCurrent ? 'Current Plan' : 'Free'}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Footer note */}
      <p className="text-center text-sm text-gray-400 mt-10">
        Paid plans billed monthly. Cancel anytime from your billing page.
      </p>
    </div>
  )
}
