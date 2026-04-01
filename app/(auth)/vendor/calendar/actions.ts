'use server'

import { auth } from '@clerk/nextjs/server'
import { db, applications, events, vendors, users, eq, and, inArray, desc } from '@hawker/db'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CalendarEvent = {
  applicationId: string
  applicationStatus: string
  submittedAt: Date | null
  respondedAt: Date | null
  eventId: string
  eventName: string
  startDate: string | null
  endDate: string | null
  startTime: string | null
  endTime: string | null
  address: string | null
  city: string | null
  state: string | null
  boothFeeMin: string | null
  boothFeeMax: string | null
  eventType: string | null
}

// ---------------------------------------------------------------------------
// getCalendarEvents — accepted applications joined with events
// ---------------------------------------------------------------------------

export async function getCalendarEvents(): Promise<CalendarEvent[]> {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return []

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1)

  if (!user) return []

  const [vendor] = await db
    .select({ id: vendors.id })
    .from(vendors)
    .where(eq(vendors.userId, user.id))
    .limit(1)

  if (!vendor) return []

  const rows = await db
    .select({
      applicationId: applications.id,
      applicationStatus: applications.status,
      submittedAt: applications.submittedAt,
      respondedAt: applications.respondedAt,
      eventId: events.id,
      eventName: events.name,
      startDate: events.startDate,
      endDate: events.endDate,
      startTime: events.startTime,
      endTime: events.endTime,
      address: events.address,
      city: events.city,
      state: events.state,
      boothFeeMin: events.boothFeeMin,
      boothFeeMax: events.boothFeeMax,
      eventType: events.eventType,
    })
    .from(applications)
    .innerJoin(events, eq(applications.eventId, events.id))
    .where(
      and(
        eq(applications.vendorId, vendor.id),
        inArray(applications.status, ['accepted']),
      ),
    )
    .orderBy(desc(events.startDate))

  return rows
}
