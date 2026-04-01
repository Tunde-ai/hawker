'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import {
  db,
  applications,
  vendors,
  users,
  events,
  vendorSubscriptions,
  eq,
  and,
  gte,
  notInArray,
  count,
  desc,
} from '@hawker/db'
import { revalidatePath } from 'next/cache'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SubmitApplicationResult =
  | { success: true; application: typeof applications.$inferSelect }
  | { success: false; error: string; limitReached?: boolean; upgradeUrl?: string }

export type WithdrawApplicationResult =
  | { success: true }
  | { success: false; error: string }

export type UpdateExternalStatusResult =
  | { success: true }
  | { success: false; error: string }

export type ApplicationCountResult = {
  count: number
  limit: 3
  remaining: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const WITHDRAWABLE_STATUSES = ['draft', 'applied', 'waitlisted'] as const

async function getAuthenticatedVendor() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return { error: 'Authentication required' as const, vendor: null, user: null }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1)

  if (!user) return { error: 'User not found' as const, vendor: null, user: null }

  const [vendor] = await db
    .select()
    .from(vendors)
    .where(eq(vendors.userId, user.id))
    .limit(1)

  if (!vendor) return { error: 'Vendor profile not found' as const, vendor: null, user }

  return { error: null, vendor, user }
}

async function getMonthlySubmittedCount(vendorId: string): Promise<number> {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const [row] = await db
    .select({ value: count() })
    .from(applications)
    .where(
      and(
        eq(applications.vendorId, vendorId),
        gte(applications.createdAt, monthStart),
        notInArray(applications.status, ['draft', 'withdrawn']),
      ),
    )
  return row?.value ?? 0
}

async function getVendorTier(userId: string): Promise<'free' | 'pro' | 'elite'> {
  const [sub] = await db
    .select({ tier: vendorSubscriptions.tier })
    .from(vendorSubscriptions)
    .where(eq(vendorSubscriptions.userId, userId))
    .limit(1)
  return (sub?.tier ?? 'free') as 'free' | 'pro' | 'elite'
}

// ---------------------------------------------------------------------------
// submitApplication — in-app or external link submission with free-tier check
// ---------------------------------------------------------------------------

const ExternalUrlSchema = z.string().url({ message: 'Must be a valid URL' })

export async function submitApplication(
  eventId: string,
  applicationType: 'in_app' | 'external_link',
  externalUrl?: string,
): Promise<SubmitApplicationResult> {
  const { error, vendor, user } = await getAuthenticatedVendor()
  if (error || !vendor || !user) {
    return { success: false, error: error ?? 'Vendor profile not found' }
  }

  // Tier-aware free-tier limit check
  const submittedCount = await getMonthlySubmittedCount(vendor.id)
  const tier = await getVendorTier(user.id)
  if (tier === 'free' && submittedCount >= 3) {
    return {
      success: false,
      error: 'free_tier_limit',
      limitReached: true,
      upgradeUrl: '/vendor/pricing',
    }
  }

  // Validate external URL if needed
  if (applicationType === 'external_link') {
    if (!externalUrl) {
      return { success: false, error: 'External URL is required for external link applications' }
    }
    const urlResult = ExternalUrlSchema.safeParse(externalUrl)
    if (!urlResult.success) {
      return { success: false, error: urlResult.error.issues[0]?.message ?? 'Invalid URL' }
    }
  }

  // Upsert application
  const [application] = await db
    .insert(applications)
    .values({
      vendorId: vendor.id,
      eventId,
      status: 'applied',
      applicationType,
      externalUrl: externalUrl ?? null,
      submittedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [applications.vendorId, applications.eventId],
      set: {
        status: 'applied',
        applicationType,
        externalUrl: externalUrl ?? null,
        submittedAt: new Date(),
        updatedAt: new Date(),
      },
    })
    .returning()

  revalidatePath('/vendor/applications')

  return { success: true, application }
}

// ---------------------------------------------------------------------------
// withdrawApplication — vendor withdraws their own application
// ---------------------------------------------------------------------------

export async function withdrawApplication(applicationId: string): Promise<WithdrawApplicationResult> {
  const { error, vendor } = await getAuthenticatedVendor()
  if (error || !vendor) {
    return { success: false, error: error ?? 'Vendor profile not found' }
  }

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1)

  if (!application) {
    return { success: false, error: 'Application not found' }
  }

  if (application.vendorId !== vendor.id) {
    return { success: false, error: 'Not authorized to modify this application' }
  }

  if (!WITHDRAWABLE_STATUSES.includes(application.status as typeof WITHDRAWABLE_STATUSES[number])) {
    return {
      success: false,
      error: `Cannot withdraw application in status: ${application.status}`,
    }
  }

  await db
    .update(applications)
    .set({ status: 'withdrawn', updatedAt: new Date() })
    .where(eq(applications.id, applicationId))

  revalidatePath('/vendor/applications')

  return { success: true }
}

// ---------------------------------------------------------------------------
// updateExternalStatus — vendor self-reports status of external application
// ---------------------------------------------------------------------------

const TERMINAL_STATUSES = ['accepted', 'waitlisted', 'rejected'] as const
type ExternalReportedStatus = 'under_review' | 'accepted' | 'waitlisted' | 'rejected'

export async function updateExternalStatus(
  applicationId: string,
  newStatus: ExternalReportedStatus,
): Promise<UpdateExternalStatusResult> {
  const { error, vendor } = await getAuthenticatedVendor()
  if (error || !vendor) {
    return { success: false, error: error ?? 'Vendor profile not found' }
  }

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1)

  if (!application) {
    return { success: false, error: 'Application not found' }
  }

  if (application.vendorId !== vendor.id) {
    return { success: false, error: 'Not authorized to modify this application' }
  }

  if (application.applicationType !== 'external_link') {
    return { success: false, error: 'Status updates are only allowed for external link applications' }
  }

  const isTerminal = TERMINAL_STATUSES.includes(newStatus as typeof TERMINAL_STATUSES[number])

  await db
    .update(applications)
    .set({
      status: newStatus,
      respondedAt: isTerminal ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(applications.id, applicationId))

  revalidatePath('/vendor/applications')

  return { success: true }
}

// ---------------------------------------------------------------------------
// getVendorApplications — list all vendor applications with event data
// ---------------------------------------------------------------------------

export type VendorApplicationWithEvent = {
  id: string
  vendorId: string
  eventId: string
  status: string
  applicationType: string
  externalUrl: string | null
  submittedAt: Date | null
  respondedAt: Date | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
  eventName: string
  eventStartDate: string | null
  eventCity: string | null
  eventState: string | null
}

export async function getVendorApplications(): Promise<VendorApplicationWithEvent[]> {
  const { error, vendor } = await getAuthenticatedVendor()
  if (error || !vendor) return []

  const rows = await db
    .select({
      id: applications.id,
      vendorId: applications.vendorId,
      eventId: applications.eventId,
      status: applications.status,
      applicationType: applications.applicationType,
      externalUrl: applications.externalUrl,
      submittedAt: applications.submittedAt,
      respondedAt: applications.respondedAt,
      notes: applications.notes,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      eventName: events.name,
      eventStartDate: events.startDate,
      eventCity: events.city,
      eventState: events.state,
    })
    .from(applications)
    .innerJoin(events, eq(applications.eventId, events.id))
    .where(eq(applications.vendorId, vendor.id))
    .orderBy(desc(applications.createdAt))

  return rows
}

// ---------------------------------------------------------------------------
// getApplicationCount — monthly submitted count vs free-tier limit
// ---------------------------------------------------------------------------

export async function getApplicationCount(): Promise<ApplicationCountResult> {
  const { error, vendor } = await getAuthenticatedVendor()
  if (error || !vendor) return { count: 0, limit: 3, remaining: 3 }

  const submittedCount = await getMonthlySubmittedCount(vendor.id)
  return {
    count: submittedCount,
    limit: 3,
    remaining: Math.max(0, 3 - submittedCount),
  }
}
