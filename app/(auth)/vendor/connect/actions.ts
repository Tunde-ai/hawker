'use server'

import Stripe from 'stripe'
import { auth } from '@clerk/nextjs/server'
import { db, vendorConnect, users, eq } from '@hawker/db'
import { redirect } from 'next/navigation'

// ---------------------------------------------------------------------------
// Stripe client
// ---------------------------------------------------------------------------

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

// ---------------------------------------------------------------------------
// ConnectStatus — returned by getConnectStatus
// ---------------------------------------------------------------------------

export type ConnectStatus = {
  status: 'not_started' | 'pending' | 'active'
  stripeAccountId?: string
  chargesEnabled: boolean
  payoutsEnabled: boolean
  onboardingComplete: boolean
}

// ---------------------------------------------------------------------------
// getConnectStatus
// Returns Connect state for the currently authenticated vendor.
// ---------------------------------------------------------------------------

export async function getConnectStatus(): Promise<ConnectStatus | null> {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null

  // Resolve internal user id
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1)

  if (!user) return null

  const [row] = await db
    .select()
    .from(vendorConnect)
    .where(eq(vendorConnect.userId, user.id))
    .limit(1)

  if (!row) {
    return {
      status: 'not_started',
      chargesEnabled: false,
      payoutsEnabled: false,
      onboardingComplete: false,
    }
  }

  const status = row.onboardingComplete ? 'active' : 'pending'

  return {
    status,
    stripeAccountId: row.stripeAccountId,
    chargesEnabled: row.chargesEnabled,
    payoutsEnabled: row.payoutsEnabled,
    onboardingComplete: row.onboardingComplete,
  }
}

// ---------------------------------------------------------------------------
// createConnectAccountLink
// Creates (or resumes) a Stripe Connect Express onboarding link.
// Gated behind CONNECT_ENABLED env var for 1099-K compliance.
// Returns { error } when the gate is closed; redirects on success.
// Used by the refresh page (which checks the error return).
// ---------------------------------------------------------------------------

export async function createConnectAccountLink(): Promise<{ error: string } | void> {
  // 1099-K compliance gate — do not activate until legal review is complete
  if (!process.env.CONNECT_ENABLED) {
    return { error: 'Connect payouts are not yet available. Check back soon.' }
  }

  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) {
    redirect('/sign-in')
  }

  // Resolve internal user id
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1)

  if (!user) {
    redirect('/sign-in')
  }

  // Check for existing Connect row
  const [existing] = await db
    .select()
    .from(vendorConnect)
    .where(eq(vendorConnect.userId, user.id))
    .limit(1)

  let stripeAccountId: string

  if (existing) {
    // Resume existing account — do NOT prefill KYC data on existing Express accounts
    stripeAccountId = existing.stripeAccountId
  } else {
    // First time — create Express account; may prefill email only on initial creation
    const account = await stripe.accounts.create({
      type: 'express',
      email: user.email,
    })
    stripeAccountId = account.id

    await db.insert(vendorConnect).values({
      userId: user.id,
      stripeAccountId,
      chargesEnabled: false,
      payoutsEnabled: false,
      onboardingComplete: false,
    })
  }

  const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'

  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${baseUrl}/vendor/connect/refresh`,
    return_url: `${baseUrl}/vendor/connect?onboarded=true`,
    type: 'account_onboarding',
  })

  redirect(accountLink.url)
}

// ---------------------------------------------------------------------------
// startConnectOnboarding
// Void-returning wrapper around createConnectAccountLink for use as a form action.
// When CONNECT_ENABLED is false, redirects to /vendor/connect (shows coming soon).
// ---------------------------------------------------------------------------

export async function startConnectOnboarding(): Promise<void> {
  const result = await createConnectAccountLink()
  // If we get here, the gate was closed — redirect back to status page
  if (result && 'error' in result) {
    redirect('/vendor/connect')
  }
}
