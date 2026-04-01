'use client'

import { ClerkProvider } from '@clerk/nextjs'
import posthog from 'posthog-js'
import { PostHogProvider } from 'posthog-js/react'
import { useEffect, Suspense } from 'react'
import { PostHogPageView } from '../components/analytics/PostHogPageView'

// Initialize PostHog on the client side.
// capture_pageview: false — we manually capture via PostHogPageView to avoid double-firing
// on Next.js App Router SPA navigation.
// Source: https://posthog.com/tutorials/nextjs-app-directory-analytics
function PHProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Graceful degradation: only init if PostHog key is configured
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return

    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      capture_pageview: false, // Manually captured via PostHogPageView
      capture_pageleave: true,
    })
  }, [])

  return (
    <PostHogProvider client={posthog}>
      {children}
    </PostHogProvider>
  )
}

// Providers wraps the app with all global context providers:
// - ClerkProvider: authentication
// - PHProvider: PostHog analytics with manual pageview tracking
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <PHProvider>
        {/* Suspense required by Next.js 15: useSearchParams() in PostHogPageView needs a boundary */}
        <Suspense fallback={null}>
          <PostHogPageView />
        </Suspense>
        {children}
      </PHProvider>
    </ClerkProvider>
  )
}
