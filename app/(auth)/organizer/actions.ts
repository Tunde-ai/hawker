'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { db, users, events, organizerProfiles, eq, sql, count } from '@hawker/db'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

// ---------------------------------------------------------------------------
// requireOrganizer — verify current user is an organizer
// ---------------------------------------------------------------------------

export async function requireOrganizer() {
  const { userId, sessionClaims } = await auth()
  if (!userId) {
    redirect('/sign-in')
  }

  const roles = (sessionClaims?.metadata as { roles?: string[] } | undefined)?.roles ?? []
  if (!roles.includes('organizer')) {
    redirect('/organizer/pricing')
  }

  // Look up internal user record
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) {
    throw new Error('User not found')
  }

  // Look up or create organizer profile
  let [profile] = await db
    .select()
    .from(organizerProfiles)
    .where(eq(organizerProfiles.userId, user.id))
    .limit(1)

  if (!profile) {
    const [created] = await db
      .insert(organizerProfiles)
      .values({ userId: user.id })
      .returning()
    profile = created
  }

  return { user, profile }
}

// ---------------------------------------------------------------------------
// Validation schema for event form
// ---------------------------------------------------------------------------

const OrganizerEventSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  address: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().optional(),
  boothFeeMin: z.coerce.number().optional(),
  boothFeeMax: z.coerce.number().optional(),
  description: z.string().optional(),
})

export type OrganizerEventInput = z.infer<typeof OrganizerEventSchema>
export type CreateOrganizerEventResult =
  | { success: true; eventId: string }
  | { success: false; errors: Record<string, string[]> | string }

// ---------------------------------------------------------------------------
// geocodeAddress — Mapbox REST geocoding
// ---------------------------------------------------------------------------

async function geocodeAddress(
  address: string,
  city: string,
  state: string,
): Promise<{ lng: number; lat: number }> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (!token) {
    console.warn('[OrganizerActions] NEXT_PUBLIC_MAPBOX_TOKEN not set — using fallback coordinates')
    return { lng: 0, lat: 0 }
  }

  const query = encodeURIComponent(`${address} ${city} ${state}`)
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${token}&limit=1`

  try {
    const response = await fetch(url)
    if (!response.ok) {
      console.warn(`[OrganizerActions] Mapbox geocoding HTTP ${response.status} — using fallback`)
      return { lng: 0, lat: 0 }
    }
    const data = await response.json() as { features?: Array<{ center: [number, number] }> }
    const center = data.features?.[0]?.center
    if (!center) {
      console.warn('[OrganizerActions] Mapbox returned no features — using fallback coordinates')
      return { lng: 0, lat: 0 }
    }
    return { lng: center[0], lat: center[1] }
  } catch (err) {
    console.warn('[OrganizerActions] Mapbox geocoding failed — using fallback coordinates', err)
    return { lng: 0, lat: 0 }
  }
}

// ---------------------------------------------------------------------------
// createOrganizerEvent — create a draft event
// ---------------------------------------------------------------------------

// Tier event limits — inline constant (do NOT import from pricing/actions.ts to avoid cross-SA imports)
const TIER_LIMITS: Record<'starter' | 'growth' | 'pro', number> = {
  starter: 1,
  growth: 5,
  pro: Infinity,
}

export async function createOrganizerEvent(
  formData: FormData,
): Promise<CreateOrganizerEventResult> {
  const { user, profile } = await requireOrganizer()

  // Tier enforcement — count current published events for this organizer
  const tier = (profile.tier ?? 'starter') as 'starter' | 'growth' | 'pro'
  const limit = TIER_LIMITS[tier]
  if (limit !== Infinity) {
    const [{ value: publishedCount }] = await db
      .select({ value: count() })
      .from(events)
      .where(sql`${events.organizerUserId} = ${user.id} AND ${events.isPublished} = true`)
    if (publishedCount >= limit) {
      return {
        success: false,
        errors: `Event limit reached for your plan. Upgrade to create more events.`,
      }
    }
  }

  // Parse and validate form data
  const raw: Record<string, unknown> = {}
  for (const [key, value] of formData.entries()) {
    raw[key] = value
  }

  const result = OrganizerEventSchema.safeParse(raw)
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
  const { lng, lat } = await geocodeAddress(data.address, data.city, data.state)

  const [event] = await db
    .insert(events)
    .values({
      name: data.name,
      description: data.description ?? null,
      address: data.address,
      city: data.city,
      state: data.state,
      startDate: data.startDate,
      endDate: data.endDate ?? null,
      boothFeeMin: data.boothFeeMin != null ? String(data.boothFeeMin) : null,
      boothFeeMax: data.boothFeeMax != null ? String(data.boothFeeMax) : null,
      sourceType: 'organizer',
      organizerUserId: user.id,
      isPublished: false,
      verificationStatus: 'manually_verified',
      confidenceScore: '1.0',
      location: sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)`,
    })
    .returning({ id: events.id })

  revalidatePath('/organizer')
  return { success: true, eventId: event.id }
}

// ---------------------------------------------------------------------------
// publishEvent — set isPublished=true and trigger normalize worker
// ---------------------------------------------------------------------------

export type PublishEventResult =
  | { success: true }
  | { success: false; error: string }

export async function publishEvent(eventId: string): Promise<PublishEventResult> {
  const { user } = await requireOrganizer()

  // Verify ownership
  const [event] = await db
    .select({ id: events.id, organizerUserId: events.organizerUserId })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) {
    return { success: false, error: 'Event not found' }
  }

  if (event.organizerUserId !== user.id) {
    return { success: false, error: 'You do not own this event' }
  }

  // Publish
  await db
    .update(events)
    .set({ isPublished: true, updatedAt: new Date() })
    .where(eq(events.id, eventId))

  // Non-blocking normalize trigger (same pattern as submit-event/actions.ts)
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  fetch(`${apiUrl}/api/normalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceType: 'organizer', eventId }),
  }).catch(() => {
    // Non-blocking — ignore errors
  })

  revalidatePath('/organizer')
  revalidatePath('/events')
  return { success: true }
}
