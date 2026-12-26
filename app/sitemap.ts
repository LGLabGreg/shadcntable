import { type MetadataRoute } from 'next'

import { siteConfig } from '@/lib/config'
import { source } from '@/lib/source'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteConfig.url, changeFrequency: 'daily', priority: 1 },
    ...source.getPages().map((page) => ({
      url: `${siteConfig.url}${page.url}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
