// Events discovery page — public surface, no auth required.
// Renders the client component which contains InstantSearchNext.
// force-dynamic prevents stale static caching of search results.
export const dynamic = 'force-dynamic'

export { default } from './EventDiscovery'
