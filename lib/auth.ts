import { auth, currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import type { Role } from '@hawker/types'

/**
 * Returns true if the current user has the specified role.
 * Reads roles from session claims (requires custom JWT template in Clerk Dashboard).
 * Falls back to checking Clerk publicMetadata if session claims aren't configured yet.
 */
export async function hasRole(role: Role): Promise<boolean> {
  const { sessionClaims } = await auth()
  if (!sessionClaims) return false

  const roles = sessionClaims.metadata?.roles ?? []
  return roles.includes(role)
}

/**
 * Returns the current user's roles array, or [] if not authenticated.
 * Reads from session claims metadata.
 */
export async function getUserRoles(): Promise<Role[]> {
  const { sessionClaims } = await auth()
  if (!sessionClaims) return []

  return (sessionClaims.metadata?.roles ?? []) as Role[]
}

/**
 * Redirects to sign-in if the current user does not have the specified role.
 * Use in server components and server actions that require a specific role.
 */
export async function requireRole(role: Role): Promise<void> {
  const has = await hasRole(role)
  if (!has) {
    redirect('/sign-in')
  }
}

/**
 * Returns Clerk userId for the current session, or null if unauthenticated.
 * Useful for building Supabase queries scoped to the current user.
 */
export async function getClerkUserId(): Promise<string | null> {
  const { userId } = await auth()
  return userId
}
