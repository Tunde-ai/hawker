'use server'

import { revalidatePath } from 'next/cache'
import { db, vendors, applications, events, eq, and, sql } from '@hawker/db'
import { requireOrganizer } from '../../actions'

// ---------------------------------------------------------------------------
// awardVerificationBadge — append 'verified_by_organizer' to vendor badges (idempotent)
// ---------------------------------------------------------------------------

export type AwardBadgeResult =
  | { success: true }
  | { success: false; error: string }

export async function awardVerificationBadge(
  vendorId: string,
  eventId: string,
): Promise<AwardBadgeResult> {
  const { user } = await requireOrganizer()

  // Verify event ownership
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

  // Verify vendor has an accepted application for this event
  const [acceptedApp] = await db
    .select({ id: applications.id })
    .from(applications)
    .where(
      and(
        eq(applications.vendorId, vendorId),
        eq(applications.eventId, eventId),
        eq(applications.status, 'accepted'),
      ),
    )
    .limit(1)

  if (!acceptedApp) {
    return { success: false, error: 'Vendor does not have an accepted application for this event' }
  }

  // Idempotent JSONB append: only add badge if not already present
  await db
    .update(vendors)
    .set({
      badges: sql`${vendors.badges} || '["verified_by_organizer"]'::jsonb`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(vendors.id, vendorId),
        sql`NOT (${vendors.badges} @> '["verified_by_organizer"]'::jsonb)`,
      ),
    )

  // Non-blocking in-app notification dispatch
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  fetch(`${apiUrl}/api/notifications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      vendorId,
      title: 'New Badge',
      body: 'An organizer has verified your vendor profile.',
      channel: 'in_app',
    }),
  }).catch(() => {
    // Non-blocking — ignore errors
  })

  revalidatePath(`/organizer/events/${eventId}/applications`)
  return { success: true }
}
