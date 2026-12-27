import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { siteConfig } from '@/lib/config'

import { getDocs } from '../scripts/docs-markdown.mjs'

const docs: { slug: string; seoTitle?: string; description?: string }[] = getDocs()

describe('search engines', () => {
  it('get the address that does not redirect', () => {
    expect(siteConfig.url).toBe('https://www.shadcntable.com')
    const pages = [
      'README.md',
      ...globSync('{content,skills,components,app}/**/*.{md,mdx,ts,tsx}'),
    ]
    const redirected = pages.filter((file) =>
      /https:\/\/shadcntable\.com(?!\/r\/)/.test(readFileSync(file, 'utf8')),
    )
    expect(redirected).toEqual([])
  })

  it.each(docs)('get a title and description that fit for $slug', (doc) => {
    expect(doc.seoTitle?.length).toBeGreaterThan(0)
    expect(doc.seoTitle?.length).toBeLessThanOrEqual(46)
    expect(doc.description?.length).toBeGreaterThan(50)
    expect(doc.description?.length).toBeLessThanOrEqual(160)
  })

  it('get a different title and description for each page', () => {
    expect(new Set(docs.map((doc) => doc.seoTitle)).size).toBe(docs.length)
    expect(new Set(docs.map((doc) => doc.description)).size).toBe(docs.length)
  })
})
