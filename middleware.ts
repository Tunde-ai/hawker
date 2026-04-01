import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

// Public routes accessible without authentication
// All other routes are protected by default
const isPublicRoute = createRouteMatcher([
  '/events(.*)',
  '/vendors/(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)',
  '/organizer/pricing',
  '/',
])

// Organizer-only routes — require 'organizer' role in session claims
const isOrganizerRoute = createRouteMatcher(['/organizer(.*)'])

export default clerkMiddleware(async (auth, request) => {
  // Organizer routes: require 'organizer' role (pricing page is public)
  if (isOrganizerRoute(request)) {
    if (isPublicRoute(request)) return
    const { sessionClaims } = await auth()
    const roles = (sessionClaims?.metadata as { roles?: string[] } | undefined)?.roles ?? []
    if (!roles.includes('organizer')) {
      const pricingUrl = new URL('/organizer/pricing', request.url)
      return NextResponse.redirect(pricingUrl)
    }
    return
  }

  if (!isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}
