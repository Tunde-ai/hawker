'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { db, events, vendors, sql, eq } from '@hawker/db'
import { revalidatePath } from 'next/cache'

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const EventSubmissionSchema = z.object({
  name: z.string().min(3).max(200),
  description: z.string().optional(),
  eventType: z.enum([
    'farmers_market',
    'food_festival',
    'craft_fair',
    'popup',
    'community_event',
    'other',
  ]),
  address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().length(2),
  zipCode: z.string().optional(),
  scheduleType: z.enum(['one_time', 'weekly', 'biweekly', 'monthly', 'seasonal']),
  startDate: z.string().min(1),
  endDate: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  organizerName: z.string().optional(),
  organizerEmail: z.string().email().optional().or(z.literal('')),
  organizerPhone: z.string().optional(),
  boothFeeMin: z.coerce.number().optional(),
  boothFeeMax: z.coerce.number().optional(),
  amenities: z.array(z.string()).optional(),
})

export type EventSubmissionInput = z.infer<typeof EventSubmissionSchema>

export type SubmitEventResult =
  | { success: true; eventId: string }
  | { success: false; errors: Record<string, string[]> | string }

// ---------------------------------------------------------------------------
// submitEvent — vendor-facing Server Action
// ---------------------------------------------------------------------------

export async function submitEvent(formData: FormData): Promise<SubmitEventResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, errors: 'Authentication required' }
  }

  // Collect raw values
  const raw: Record<string, unknown> = {}
  for (const [key, value] of formData.entries()) {
    if (key === 'amenities') {
      // amenities may appear multiple times
      if (!raw.amenities) raw.amenities = []
      ;(raw.amenities as string[]).push(value as string)
    } else {
      raw[key] = value
    }
  }

  const result = EventSubmissionSchema.safeParse(raw)
  if (!result.success) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join('.')
      if (!fieldErrors[path]) fieldErrors[path] = []
      fieldErrors[path].push(issue.message)
    }
    return { success: false, errors: fieldErrors }
  }

  const data = result.data

  // TODO: integrate real geocoding (e.g. Nominatim or Mapbox) before production launch
  // Placeholder coordinates until geocoding is wired up — Phase 6 or Phase 9 task
  const lat = 0
  const lng = 0

  const [inserted] = await db
    .insert(events)
    .values({
      name: data.name,
      description: data.description ?? null,
      eventType: data.eventType,
      // PostGIS point: ST_SetSRID(ST_MakePoint(lng, lat), 4326)
      location: sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)`,
      address: data.address,
      city: data.city,
      state: data.state,
      zipCode: data.zipCode ?? null,
      scheduleType: data.scheduleType,
      startDate: data.startDate,
      endDate: data.endDate ?? null,
      startTime: data.startTime ?? null,
      endTime: data.endTime ?? null,
      organizerName: data.organizerName ?? null,
      organizerEmail: data.organizerEmail || null,
      organizerPhone: data.organizerPhone ?? null,
      boothFeeMin: data.boothFeeMin != null ? String(data.boothFeeMin) : null,
      boothFeeMax: data.boothFeeMax != null ? String(data.boothFeeMax) : null,
      amenities: data.amenities ?? [],
      sourceType: 'vendor_submission',
      sourceId: `vendor-${userId}-${Date.now()}`,
      verificationStatus: 'unverified',
      confidenceScore: '0.5',
    })
    .returning({ id: events.id })

  // Trigger normalization via Fastify API (Server Actions can't access BullMQ directly)
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
  fetch(`${apiUrl}/api/normalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceType: 'vendor_submission', eventId: inserted.id }),
  }).catch(() => {
    // Non-blocking — event is saved, normalization will catch it on next scheduled run
  })

  return { success: true, eventId: inserted.id }
}

// ---------------------------------------------------------------------------
// approveEvent — admin Server Action
// ---------------------------------------------------------------------------

export type ApproveEventResult =
  | { success: true }
  | { success: false; error: string }

export async function approveEvent(eventId: string): Promise<ApproveEventResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, error: 'Authentication required' }
  }

  // TODO: replace with proper Clerk org/role check in Phase 6 organizer portal
  // For now, check ADMIN_USER_IDS env var (comma-separated list of Clerk user IDs)
  const adminIds = (process.env.ADMIN_USER_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!adminIds.includes(userId)) {
    return { success: false, error: 'Admin access required' }
  }

  // Fetch the event to get the sourceId so we can identify the submitting vendor
  const [event] = await db
    .select({ sourceId: events.sourceId, verificationStatus: events.verificationStatus })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) {
    return { success: false, error: 'Event not found' }
  }

  // Update event to manually_verified with full confidence
  await db
    .update(events)
    .set({
      verificationStatus: 'manually_verified',
      confidenceScore: '1.0',
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId))

  // Award Pioneer badge to the submitting vendor
  // sourceId format: vendor-{userId}-{timestamp}
  if (event.sourceId?.startsWith('vendor-')) {
    const parts = event.sourceId.split('-')
    // Format: vendor-{userId}-{timestamp} where userId may contain hyphens
    // The last segment is the timestamp (all digits), everything between first and last is userId
    if (parts.length >= 3) {
      const submittingUserId = parts.slice(1, -1).join('-')

      const [vendor] = await db
        .select({ id: vendors.id, badges: vendors.badges })
        .from(vendors)
        .where(eq(vendors.userId, submittingUserId))
        .limit(1)

      if (vendor) {
        const currentBadges: string[] = Array.isArray(vendor.badges) ? vendor.badges : []
        if (!currentBadges.includes('pioneer')) {
          await db
            .update(vendors)
            .set({
              badges: sql`badges || '["pioneer"]'::jsonb`,
              updatedAt: new Date(),
            })
            .where(eq(vendors.id, vendor.id))
        }
      }
    }
  }

  revalidatePath('/admin/events')
  return { success: true }
}
