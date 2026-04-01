// Vendor search page — public discovery surface for finding vendors by product type
// and location proximity. Powered by Algolia vendors index (SRCH-06).
// No authentication required.
// InstantSearchNext lives inside VendorSearchWrapper (client component) to avoid SSR context issues.

export const dynamic = 'force-dynamic'

export { default } from './VendorSearchWrapper'
