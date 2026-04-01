'use server'

import Stripe from 'stripe'
import { auth } from '@clerk/nextjs/server'
import { db, users, eq } from '@hawker/db'
import { redirect } from 'next/navigation'

// ---------------------------------------------------------------------------
// Stripe client
// ---------------------------------------------------------------------------

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

// ---------------------------------------------------------------------------
// Tier price mapping (Stripe Price IDs from env)
// ---------------------------------------------------------------------------

const TIER_PRICES: Record<'starter' | 'growth' | 'pro', string> = {
  starter: process.env.STRIPE_PRICE_STARTER!,
  growth: process.env.STRIPE_PRICE_GROWTH!,
  pro: process.env.STRIPE_PRICE_PRO!,
}

// Tier limits exported for reuse (e.g. analytics page tier display)
export const TIER_LIMITS: Record<'starter' | 'growth' | 'pro', number> = {
  starter: 1,
  growth: 5,
  pro: Infinity,
}

// ---------------------------------------------------------------------------
// createOrganizerCheckoutSession
// ---------------------------------------------------------------------------

export type CheckoutSessionResult =
  | { url: string }
  | { error: string }

export async function createOrganizerCheckoutSession(
  tier: 'starter' | 'growth' | 'pro',
): Promise<CheckoutSessionResult> {
  const { userId } = await auth()
  if (!userId) {
    redirect('/sign-in')
  }

  // Look up internal user record
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) {
    return { error: 'User not found' }
  }

  const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [
      {
        price: TIER_PRICES[tier],
        quantity: 1,
      },
    ],
    success_url: `${baseUrl}/organizer?upgraded=true`,
    cancel_url: `${baseUrl}/organizer/pricing`,
    client_reference_id: user.id,
    metadata: {
      tier,
      userId: user.id,
    },
  })

  if (!session.url) {
    return { error: 'Failed to create checkout session' }
  }

  return { url: session.url }
}
