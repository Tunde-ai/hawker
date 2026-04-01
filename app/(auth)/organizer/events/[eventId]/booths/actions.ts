'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { db, booths, events, eq } from '@hawker/db'
import { requireOrganizer } from '../../../actions'

// ─── createBoothGrid ─────────────────────────────────────────────────────────

const createBoothGridSchema = z.object({
  rows: z.number().int().min(1).max(20),
  cols: z.number().int().min(1).max(20),
})

export type CreateBoothGridResult =
  | { success: true }
  | { success: false; error: string }

export async function createBoothGrid(
  eventId: string,
  rows: number,
  cols: number,
): Promise<CreateBoothGridResult> {
  const { user } = await requireOrganizer()

  // Validate grid dimensions
  const parseResult = createBoothGridSchema.safeParse({ rows, cols })
  if (!parseResult.success) {
    return { success: false, error: 'Rows and columns must each be between 1 and 20' }
  }

  // Verify the organizer owns this event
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

  // Generate all booth cells
  // Row labels are letters (A=0, B=1...), col labels are 1-indexed numbers
  // label = `${String.fromCharCode(65 + row)}${col + 1}` for row 0-indexed, col 0-indexed
  const newBooths = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const label = `${String.fromCharCode(65 + row)}${col + 1}`
      newBooths.push({
        eventId,
        label,
        row,
        col,
        status: 'available' as const,
      })
    }
  }

  // Insert all booths in a single query
  await db.insert(booths).values(newBooths)

  revalidatePath(`/organizer/events/${eventId}/booths`)
  return { success: true }
}

// ─── assignVendorToBooth ──────────────────────────────────────────────────────

export type AssignVendorToBoothResult =
  | { success: true }
  | { success: false; error: string }

export async function assignVendorToBooth(
  boothId: string,
  vendorId: string | null,
  eventId: string,
): Promise<AssignVendorToBoothResult> {
  const { user } = await requireOrganizer()

  // Verify organizer owns the event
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

  // Delegate to the Fastify booth assign endpoint
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const res = await fetch(`${apiUrl}/api/booths/${boothId}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vendorId }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    return { success: false, error: body.error ?? `API returned HTTP ${res.status}` }
  }

  revalidatePath(`/organizer/events/${eventId}/booths`)
  return { success: true }
}
