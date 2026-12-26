import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import nextConfig from '../next.config'

const files = globSync('{app,components,hooks,lib}/**/*.{ts,tsx}').map((file) => ({
  file,
  text: readFileSync(file, 'utf8'),
}))
const filesWith = (pattern: RegExp) =>
  files.filter(({ text }) => pattern.test(text)).map(({ file }) => file)

// Every request that a server answers costs money, and so does every prefetch.
describe('the website is static', () => {
  it('is exported as files', () => {
    expect(nextConfig.output).toBe('export')
  })

  it('has no code that runs before a request', () => {
    expect(globSync('{,src/}{middleware,proxy}.{ts,tsx,js,mjs}')).toEqual([])
  })

  it('has only route handlers that run in the build', () => {
    const handlers = files.filter(({ file }) =>
      /\/(route|sitemap|robots|manifest)\.tsx?$/.test(file),
    )
    expect(handlers.length).toBeGreaterThan(0)
    const others = handlers.filter(
      ({ text }) => !text.includes("export const dynamic = 'force-static'"),
    )
    expect(others.map(({ file }) => file)).toEqual([])
  })

  it('never prefetches', () => {
    expect(filesWith(/from 'next\/link'/)).toEqual(['components/link.tsx'])
    expect(filesWith(/\bprefetch\b/)).toEqual(['components/link.tsx'])
    expect(readFileSync('components/link.tsx', 'utf8')).toContain('prefetch={false}')
  })
})

describe('the sidebar', () => {
  it('has every page of the docs, once', () => {
    const readPages = (folder: string): string[] =>
      JSON.parse(readFileSync(`content/docs/${folder}/meta.json`, 'utf8')).pages
    const links = readPages('.').flatMap((section) =>
      readPages(section)
        .filter((page) => !page.startsWith('external:'))
        .map((page) => `content/docs/${section}/${page}.mdx`),
    )
    expect(links.toSorted()).toEqual(globSync('content/docs/**/*.mdx').toSorted())
  })
})

it('lists every component and hook of the table in the reference', () => {
  const reference = readFileSync('content/docs/components/data-table.mdx', 'utf8')
  const names = globSync('registry/components/shadcntable/*.{ts,tsx}').flatMap((file) =>
    [
      ...readFileSync(file, 'utf8').matchAll(/^export function (DataTable\w*|use\w+)/gm),
    ].map(([, name]) => name),
  )
  expect(names).toContain('useDataTable')
  expect(names.filter((name) => !reference.includes(`\`${name}\``))).toEqual([])
})
