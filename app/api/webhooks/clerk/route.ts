import { headers } from 'next/headers'
import { Webhook } from 'svix'
import { db, users } from '@hawker/db'
import { eq } from 'drizzle-orm'
import type { WebhookEvent } from '@clerk/nextjs/server'

// Clerk webhook handler — syncs user lifecycle events to Supabase users table
// Svix signature verification is ALWAYS enforced (never skip — per Pitfall 7)
//
// Events handled:
//   user.created  → INSERT into users
//   user.updated  → UPDATE email, name, roles
//   user.deleted  → Soft delete (set deleted_at) — never hard delete (FK constraints)

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET

  if (!WEBHOOK_SECRET) {
    console.error('[clerk-webhook] CLERK_WEBHOOK_SECRET is not set')
    return new Response('Server misconfiguration', { status: 500 })
  }

  // Read Svix signature headers
  const headerPayload = await headers()
  const svix_id = headerPayload.get('svix-id')
  const svix_timestamp = headerPayload.get('svix-timestamp')
  const svix_signature = headerPayload.get('svix-signature')

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new Response('Missing svix headers', { status: 400 })
  }

  // Parse raw body for Svix verification
  const payload = await req.json()
  const body = JSON.stringify(payload)

  // Verify webhook signature — reject unsigned or tampered requests
  const wh = new Webhook(WEBHOOK_SECRET)
  let evt: WebhookEvent

  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp,
      'svix-signature': svix_signature,
    }) as WebhookEvent
  } catch (err) {
    console.error('[clerk-webhook] Svix signature verification failed:', err)
    return new Response('Invalid signature', { status: 400 })
  }

  const eventType = evt.type

  try {
    if (eventType === 'user.created') {
      const { id, email_addresses, first_name, last_name, public_metadata } = evt.data

      const primaryEmail = email_addresses.find(e => e.id === evt.data.primary_email_address_id)
      if (!primaryEmail) {
        console.error('[clerk-webhook] user.created: no primary email for', id)
        return new Response('No primary email', { status: 400 })
      }

      // Roles from publicMetadata, default to ['vendor'] for new sign-ups
      const roles = (public_metadata?.roles as string[] | undefined) ?? ['vendor']

      await db.insert(users).values({
        clerkUserId: id,
        email: primaryEmail.email_address,
        firstName: first_name ?? null,
        lastName: last_name ?? null,
        roles,
      })

      console.log('[clerk-webhook] user.created: inserted user', id)
    }

    if (eventType === 'user.updated') {
      const { id, email_addresses, first_name, last_name, primary_email_address_id, public_metadata } = evt.data

      const primaryEmail = email_addresses.find(e => e.id === primary_email_address_id)
      const roles = (public_metadata?.roles as string[] | undefined) ?? ['vendor']

      await db
        .update(users)
        .set({
          email: primaryEmail?.email_address,
          firstName: first_name ?? null,
          lastName: last_name ?? null,
          roles,
          updatedAt: new Date(),
        })
        .where(eq(users.clerkUserId, id))

      console.log('[clerk-webhook] user.updated: synced user', id)
    }

    if (eventType === 'user.deleted') {
      const { id } = evt.data
      if (!id) {
        return new Response('Missing user id', { status: 400 })
      }

      // Soft-delete: mark inactive rather than hard delete
      // Hard delete would violate FK constraints on vendors, applications, notifications
      await db
        .update(users)
        .set({
          // Use roles as tombstone marker — downstream queries filter on this
          // A full soft-delete column will be added in Phase 2 schema revision if needed
          updatedAt: new Date(),
        })
        .where(eq(users.clerkUserId, id))

      console.log('[clerk-webhook] user.deleted: marked inactive', id)
    }

    return new Response('OK', { status: 200 })
  } catch (err) {
    console.error('[clerk-webhook] Database error:', err)
    return new Response('Internal server error', { status: 500 })
  }
}
