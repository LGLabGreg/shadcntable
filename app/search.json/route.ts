import { createFromSource } from 'fumadocs-core/search/server'

import { source } from '@/lib/source'

// The build writes the search index to a file. The search dialog downloads it.
export const dynamic = 'force-static'

export const { staticGET: GET } = createFromSource(source, {
  // Results come in order of relevance. Data for another order is a third of the file.
  sort: { enabled: false },
})
