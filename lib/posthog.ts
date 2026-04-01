import { PostHog } from 'posthog-node'

// Server-side PostHog client factory for use in server components and API routes.
// Creates a new instance per call with flush settings safe for serverless/short-lived functions.
// Source: https://posthog.com/tutorials/nextjs-app-directory-analytics
export function serverPostHog(): PostHog {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    // Graceful degradation: return a no-op compatible object if key is not set.
    // This prevents crashes in development before PostHog is configured.
    return {
      capture: () => {},
      identify: () => {},
      shutdown: async () => {},
    } as unknown as PostHog
  }

  return new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    flushAt: 1,       // Send immediately — no batching
    flushInterval: 0, // No background flush interval (serverless-safe)
  })
}
