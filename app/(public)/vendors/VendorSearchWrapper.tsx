'use client'

import { liteClient as algoliasearch } from 'algoliasearch/lite'
import { InstantSearchNext } from 'react-instantsearch-nextjs'
import VendorSearch from './VendorSearch'

const searchClient = algoliasearch(
  process.env.NEXT_PUBLIC_ALGOLIA_APP_ID!,
  process.env.NEXT_PUBLIC_ALGOLIA_SEARCH_KEY!,
)

export default function VendorSearchWrapper() {
  return (
    <InstantSearchNext
      indexName={process.env.NEXT_PUBLIC_ALGOLIA_VENDORS_INDEX!}
      searchClient={searchClient}
    >
      <VendorSearch />
    </InstantSearchNext>
  )
}
