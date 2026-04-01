'use server'

import { revalidatePath } from 'next/cache'
import { db, applications, events, eq, and, gt, sql } from '@hawker/db'
import { requireOrganizer } from '../../../actions'

// ---------------------------------------------------------------------------
// reviewApplication — apply an organizer status transition to one application
// ---------------------------------------------------------------------------

export async function reviewApplication(
  applicationId: string,
  targetStatus: 'under_review' | 'accepted' | 'waitlisted' | 'rejected',
  eventId: string,
): Promise<{ success: true } | { success: false; error: string }> {
  const { user } = await requireOrganizer()

  // Load the application
  const [application] = await db
    .select({
      id: applications.id,
      status: applications.status,
      eventId: applications.eventId,
      waitlistPosition: applications.waitlistPosition,
    })
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1)

  if (!application) {
    return { success: false, error: 'Application not found' }
  }

  // Verify the organizer owns the event this application belongs to
  const [event] = await db
    .select({ id: events.id, organizerUserId: events.organizerUserId })
    .from(events)
    .where(eq(events.id, application.eventId))
    .limit(1)

  if (!event) {
    return { success: false, error: 'Event not found' }
  }

  if (event.organizerUserId !== user.id) {
    return { success: false, error: 'You do not own this event' }
  }

  // Delegate status transition to the FSM PATCH endpoint
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const res = await fetch(`${apiUrl}/api/applications/${applicationId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: targetStatus,
      actorClerkUserId: user.clerkUserId,
      actorRole: 'organizer',
    }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    return { success: false, error: body.error ?? `FSM returned HTTP ${res.status}` }
  }

  // If promoting from waitlisted → accepted, close the position gap
  if (targetStatus === 'accepted' && application.status === 'waitlisted' && application.waitlistPosition != null) {
    const promotedPosition = application.waitlistPosition

    // Decrement waitlistPosition for all remaining waitlisted applications on the same event
    // that have a position greater than the promoted application's position
    await db
      .update(applications)
      .set({
        waitlistPosition: sql`${applications.waitlistPosition} - 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(applications.eventId, application.eventId),
          eq(applications.status, 'waitlisted'),
          gt(applications.waitlistPosition, promotedPosition),
        ),
      )
  }

  revalidatePath(`/organizer/events/${eventId}/applications`)
  return { success: true }
}

// ---------------------------------------------------------------------------
// reorderWaitlist — bulk-update waitlistPosition integers in a transaction
// ---------------------------------------------------------------------------

export async function reorderWaitlist(
  eventId: string,
  orderedApplicationIds: string[],
): Promise<{ success: true } | { success: false; error: string }> {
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

  // Bulk UPDATE in a transaction — set each application's waitlistPosition to its index + 1
  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedApplicationIds.length; i++) {
      await tx
        .update(applications)
        .set({ waitlistPosition: i + 1, updatedAt: new Date() })
        .where(eq(applications.id, orderedApplicationIds[i]))
    }
  })

  revalidatePath(`/organizer/events/${eventId}/applications`)
  return { success: true }
}
