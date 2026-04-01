'use server'

import Stripe from 'stripe'
import { auth } from '@clerk/nextjs/server'
import { db, users, vendorSubscriptions, eq } from '@hawker/db'
import { redirect } from 'next/navigation'

// ---------------------------------------------------------------------------
// Stripe client
// ---------------------------------------------------------------------------

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

// ---------------------------------------------------------------------------
// Vendor tier price mapping (Stripe Price IDs from env)
// ---------------------------------------------------------------------------

const VENDOR_TIER_PRICES: Record<'pro' | 'elite', string> = {
  pro: process.env.STRIPE_VENDOR_PRICE_PRO!,
  elite: process.env.STRIPE_VENDOR_PRICE_ELITE!,
}

// ---------------------------------------------------------------------------
// createVendorCheckoutSession
// ---------------------------------------------------------------------------

export type CheckoutSessionResult =
  | { url: string }
  | { error: string }

export async function createVendorCheckoutSession(
  tier: 'pro' | 'elite',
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

  // Check for existing Stripe customer ID — reuse if present
  const [existingSub] = await db
    .select({ stripeCustomerId: vendorSubscriptions.stripeCustomerId })
    .from(vendorSubscriptions)
    .where(eq(vendorSubscriptions.userId, user.id))
    .limit(1)

  let stripeCustomerId: string | null = existingSub?.stripeCustomerId ?? null

  if (!stripeCustomerId) {
    // Create a new Stripe customer (DB write is deferred to webhook — authoritative)
    const customer = await stripe.customers.create({
      metadata: { userId: user.id },
    })
    stripeCustomerId = customer.id
  }

  const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      customer: stripeCustomerId,
      line_items: [
        {
          price: VENDOR_TIER_PRICES[tier],
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/vendor/billing?upgraded=true`,
      cancel_url: `${baseUrl}/vendor/pricing`,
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
  } catch (err) {
    console.error('[vendor-checkout] Failed to create Stripe session:', err)
    return { error: 'Failed to create checkout session' }
  }
}
