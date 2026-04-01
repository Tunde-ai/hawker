import { headers } from 'next/headers'
import Stripe from 'stripe'
import { db, vendorSubscriptions, vendorConnect, users, eq } from '@hawker/db'
import { clerkClient } from '@clerk/nextjs/server'

// ---------------------------------------------------------------------------
// Stripe client
// ---------------------------------------------------------------------------

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

// ---------------------------------------------------------------------------
// Vendor tier price → tier name mapping
// ---------------------------------------------------------------------------

const VENDOR_PRICE_TIER_MAP: Record<string, 'pro' | 'elite'> = {
  [process.env.STRIPE_VENDOR_PRICE_PRO!]: 'pro',
  [process.env.STRIPE_VENDOR_PRICE_ELITE!]: 'elite',
}

function getTierFromPriceId(priceId?: string): 'pro' | 'elite' | undefined {
  return priceId ? VENDOR_PRICE_TIER_MAP[priceId] : undefined
}

// ---------------------------------------------------------------------------
// handleCheckoutComplete
// Authoritative write — upserts vendor_subscriptions on successful checkout.
// Best-effort Clerk metadata sync (DB is authoritative, never Clerk).
// ---------------------------------------------------------------------------

async function handleCheckoutComplete(session: Stripe.Checkout.Session) {
  if (session.mode !== 'subscription') return

  const userId = session.client_reference_id
  const tier = session.metadata?.tier as 'pro' | 'elite' | undefined

  if (!userId || !tier) {
    console.error('[stripe-webhook] checkout.session.completed: missing userId or tier', {
      userId,
      tier,
      sessionId: session.id,
    })
    return
  }

  const subscription = await stripe.subscriptions.retrieve(session.subscription as string)

  // In Stripe API 2026-03-25.dahlia, current_period_end moved to SubscriptionItem
  const periodEnd = subscription.items.data[0]?.current_period_end
  const periodEndDate = periodEnd ? new Date(periodEnd * 1000) : null

  await db
    .insert(vendorSubscriptions)
    .values({
      userId,
      tier,
      stripeCustomerId: session.customer as string,
      stripeSubscriptionId: subscription.id,
      stripeCurrentPeriodEnd: periodEndDate,
      cancelAtPeriodEnd: String(subscription.cancel_at_period_end),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: vendorSubscriptions.userId,
      set: {
        tier,
        stripeCustomerId: session.customer as string,
        stripeSubscriptionId: subscription.id,
        stripeCurrentPeriodEnd: periodEndDate,
        cancelAtPeriodEnd: String(subscription.cancel_at_period_end),
        updatedAt: new Date(),
      },
    })

  console.log('[stripe-webhook] checkout.session.completed: upserted vendor_subscriptions', {
    userId,
    tier,
    subscriptionId: subscription.id,
  })

  // Best-effort Clerk metadata update — never throw on failure
  try {
    const [user] = await db
      .select({ clerkUserId: users.clerkUserId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)

    if (user) {
      const clerk = await clerkClient()
      await clerk.users.updateUserMetadata(user.clerkUserId, {
        publicMetadata: { vendorTier: tier },
      })
    }
  } catch (err) {
    console.error('[stripe-webhook] Clerk metadata update failed (non-fatal):', err)
  }
}

// ---------------------------------------------------------------------------
// handleSubscriptionUpdated
// Fires on plan changes, renewal, and cancellation toggle.
// Stores cancelAtPeriodEnd='true' but does NOT downgrade tier yet.
// ---------------------------------------------------------------------------

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const priceId = subscription.items.data[0]?.price.id
  const tier = getTierFromPriceId(priceId) ?? 'free'

  // In Stripe API 2026-03-25.dahlia, current_period_end moved to SubscriptionItem
  const periodEnd = subscription.items.data[0]?.current_period_end
  const periodEndDate = periodEnd ? new Date(periodEnd * 1000) : null

  await db
    .update(vendorSubscriptions)
    .set({
      tier,
      stripeCurrentPeriodEnd: periodEndDate,
      cancelAtPeriodEnd: String(subscription.cancel_at_period_end),
      updatedAt: new Date(),
    })
    .where(eq(vendorSubscriptions.stripeCustomerId, subscription.customer as string))

  console.log('[stripe-webhook] customer.subscription.updated:', {
    customerId: subscription.customer,
    tier,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  })
}

// ---------------------------------------------------------------------------
// handleSubscriptionDeleted
// Fires when subscription actually ends (cancel_at_period_end becomes deletion).
// Resets tier to 'free' — this is the definitive downgrade signal.
// ---------------------------------------------------------------------------

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  await db
    .update(vendorSubscriptions)
    .set({
      tier: 'free',
      stripeSubscriptionId: null,
      stripeCurrentPeriodEnd: null,
      cancelAtPeriodEnd: 'false',
      updatedAt: new Date(),
    })
    .where(eq(vendorSubscriptions.stripeCustomerId, subscription.customer as string))

  console.log('[stripe-webhook] customer.subscription.deleted: reset tier to free', {
    customerId: subscription.customer,
  })

  // Best-effort Clerk metadata update — never throw on failure
  try {
    const [sub] = await db
      .select({ userId: vendorSubscriptions.userId })
      .from(vendorSubscriptions)
      .where(eq(vendorSubscriptions.stripeCustomerId, subscription.customer as string))
      .limit(1)

    if (sub) {
      const [user] = await db
        .select({ clerkUserId: users.clerkUserId })
        .from(users)
        .where(eq(users.id, sub.userId))
        .limit(1)

      if (user) {
        const clerk = await clerkClient()
        await clerk.users.updateUserMetadata(user.clerkUserId, {
          publicMetadata: { vendorTier: 'free' },
        })
      }
    }
  } catch (err) {
    console.error('[stripe-webhook] Clerk metadata update failed (non-fatal):', err)
  }
}

// ---------------------------------------------------------------------------
// handlePaymentFailed
// Log only — Stripe Smart Retries handles dunning.
// No DB change on first failure.
// ---------------------------------------------------------------------------

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  console.warn('[stripe-webhook] Payment failed for customer:', invoice.customer)
}

// ---------------------------------------------------------------------------
// handleConnectAccountUpdated
// Fires on account.updated events from connected accounts.
// Writes chargesEnabled, payoutsEnabled, onboardingComplete to vendor_connect.
// ---------------------------------------------------------------------------

async function handleConnectAccountUpdated(account: Stripe.Account) {
  await db
    .update(vendorConnect)
    .set({
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      onboardingComplete: account.charges_enabled && account.payouts_enabled,
      updatedAt: new Date(),
    })
    .where(eq(vendorConnect.stripeAccountId, account.id))
}

// ---------------------------------------------------------------------------
// POST — main webhook handler
// Uses req.text() NOT req.json() — body must be raw for Stripe sig verification.
// ---------------------------------------------------------------------------

export async function POST(req: Request) {
  const body = await req.text()

  const headerPayload = await headers()
  const sig = headerPayload.get('stripe-signature')

  if (!sig) {
    return new Response('Missing stripe-signature header', { status: 400 })
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('[stripe-webhook] STRIPE_WEBHOOK_SECRET is not set')
    return new Response('Server misconfiguration', { status: 500 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err) {
    console.error('[stripe-webhook] Signature verification failed:', err)
    return new Response('Invalid signature', { status: 400 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutComplete(event.data.object as Stripe.Checkout.Session)
        break

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice)
        break

      case 'account.updated':
        await handleConnectAccountUpdated(event.data.object as Stripe.Account)
        break

      default:
        console.log('[stripe-webhook] Unhandled event type:', event.type)
    }
  } catch (err) {
    console.error('[stripe-webhook] Handler error for event', event.type, ':', err)
    return new Response('Internal server error', { status: 500 })
  }

  return new Response('OK', { status: 200 })
}
