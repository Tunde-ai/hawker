'use server'

import Stripe from 'stripe'
import { auth } from '@clerk/nextjs/server'
import { db, users, vendorSubscriptions, eq } from '@hawker/db'
import { redirect } from 'next/navigation'
import type { VendorSubscription } from '@hawker/db'

// ---------------------------------------------------------------------------
// Stripe client
// ---------------------------------------------------------------------------

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

// ---------------------------------------------------------------------------
// getVendorSubscription
// Returns the subscription row for a given Clerk user ID, or null if none.
// ---------------------------------------------------------------------------

export async function getVendorSubscription(
  clerkUserId: string,
): Promise<VendorSubscription | null> {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1)

  if (!user) return null

  const [sub] = await db
    .select()
    .from(vendorSubscriptions)
    .where(eq(vendorSubscriptions.userId, user.id))
    .limit(1)

  return sub ?? null
}

// ---------------------------------------------------------------------------
// getBillingHistory
// Returns the 10 most recent invoices for the vendor's Stripe customer.
// ---------------------------------------------------------------------------

export async function getBillingHistory(clerkUserId: string) {
  const sub = await getVendorSubscription(clerkUserId)
  if (!sub?.stripeCustomerId) return []

  const invoices = await stripe.invoices.list({
    customer: sub.stripeCustomerId,
    limit: 10,
  })

  return invoices.data.map((inv) => ({
    id: inv.id,
    date: inv.created ? new Date(inv.created * 1000).toLocaleDateString() : null,
    amount: inv.amount_paid != null ? `$${(inv.amount_paid / 100).toFixed(2)}` : null,
    status: inv.status,
    pdf: inv.invoice_pdf,
  }))
}

// ---------------------------------------------------------------------------
// createBillingPortalSession
// Server Action — redirects vendor to the Stripe-hosted billing portal.
// Exits via redirect(), never returns a value on success.
// ---------------------------------------------------------------------------

export async function createBillingPortalSession(): Promise<void> {
  const { userId } = await auth()
  if (!userId) {
    redirect('/sign-in')
  }

  const sub = await getVendorSubscription(userId)

  if (!sub?.stripeCustomerId) {
    console.error('[vendor-billing] No billing account found for user:', userId)
    redirect('/vendor/pricing')
  }

  const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: `${baseUrl}/vendor/billing`,
  })

  redirect(portalSession.url)
}
