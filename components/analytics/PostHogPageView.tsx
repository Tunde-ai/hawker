'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { usePostHog } from 'posthog-js/react'

// PostHogPageView: manually captures $pageview events on every navigation.
// Required because we set capture_pageview: false in PostHog init to avoid
// double-firing — Next.js App Router SPA navigation doesn't trigger the
// default pageview capture correctly.
// Source: https://posthog.com/tutorials/nextjs-app-directory-analytics
export function PostHogPageView() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const posthog = usePostHog()

  useEffect(() => {
    if (!pathname || !posthog) return

    let url = window.location.origin + pathname
    if (searchParams?.toString()) {
      url += `?${searchParams.toString()}`
    }

    posthog.capture('$pageview', { $current_url: url })
  }, [pathname, searchParams, posthog])

  return null
}
