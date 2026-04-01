import { redirect } from 'next/navigation'
import { createOrganizerCheckoutSession } from './actions'

// ---------------------------------------------------------------------------
// Pricing tier metadata
// ---------------------------------------------------------------------------

const tiers = [
  {
    id: 'starter' as const,
    name: 'Starter',
    price: '$99',
    period: '/mo',
    description: 'Perfect for organizers running a single market.',
    features: [
      '1 active event',
      'Up to 50 booth slots',
      'Vendor application intake',
      'Booth layout editor',
      'Email support',
    ],
    highlighted: false,
    cta: 'Get Started',
  },
  {
    id: 'growth' as const,
    name: 'Growth',
    price: '$199',
    period: '/mo',
    description: 'For organizers scaling across multiple markets.',
    features: [
      '5 active events',
      'Up to 200 booth slots per event',
      'Vendor application intake',
      'Booth layout editor',
      'Market analytics dashboard',
      'Priority support',
    ],
    highlighted: true,
    cta: 'Get Started',
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: '$299',
    period: '/mo',
    description: 'Unlimited scale for professional event operators.',
    features: [
      'Unlimited active events',
      'Unlimited booth slots',
      'Vendor application intake',
      'Booth layout editor',
      'Advanced analytics',
      'Custom branding',
      'Dedicated support',
    ],
    highlighted: false,
    cta: 'Get Started',
  },
]

// ---------------------------------------------------------------------------
// PricingPage — Server Component
// No auth guard — non-organizers must reach this page to upgrade
// ---------------------------------------------------------------------------

export default function OrganizerPricingPage() {
  async function handleCheckout(tier: 'starter' | 'growth' | 'pro') {
    'use server'
    const result = await createOrganizerCheckoutSession(tier)
    if ('url' in result) {
      redirect(result.url)
    }
    // On error, stay on pricing page (result.error logged server-side)
  }

  return (
    <div className="max-w-6xl mx-auto py-16 px-4">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Organizer Plans
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          List your market, manage vendor applications, and assign booth layouts.
          Choose the plan that fits your operation.
        </p>
      </div>

      {/* Tier cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
        {tiers.map((tier) => (
          <div
            key={tier.id}
            className={[
              'flex flex-col rounded-2xl border p-8',
              tier.highlighted
                ? 'border-indigo-500 ring-2 ring-indigo-500 bg-white shadow-lg'
                : 'border-gray-200 bg-white shadow-sm',
            ].join(' ')}
          >
            {/* Most Popular badge */}
            {tier.highlighted && (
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

            {/* CTA form */}
            <form
              action={async () => {
                'use server'
                await handleCheckout(tier.id)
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
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="text-center text-sm text-gray-400 mt-10">
        All plans include a 14-day free trial. Cancel anytime.
      </p>
    </div>
  )
}
