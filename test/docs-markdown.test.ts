import { describe, expect, it } from 'vitest'

import { getAllDocs } from '@/lib/docs'

import { getMarkdownFiles } from '../scripts/docs-markdown.mjs'

const files = getMarkdownFiles()
const docs = getAllDocs()
const CODE_BLOCK = /^```[\s\S]*?^```$/gm

describe('the docs as Markdown', () => {
  it.each(docs.map((doc) => [doc.slug, doc] as const))('has %s', (slug, doc) => {
    const text = files.get(`docs/${slug}.md`) ?? ''
    expect(text).toContain(`# ${doc.title}\n`)
    expect(text.match(CODE_BLOCK)).toEqual(doc.content.match(CODE_BLOCK))
    // No component of the website is left, and no link that works only on it.
    const prose = text.replaceAll(CODE_BLOCK, '').replaceAll(/`[^`\n]*`/g, '')
    expect(prose).not.toMatch(/<\/?[a-z]/i)
    expect(prose).not.toContain('](/')
  })

  it('lists every page in llms.txt, once', () => {
    const links = files.get('llms.txt')?.match(/^- \[.+?\]\(\S+\.md\): .+$/gm)
    expect(links).toHaveLength(docs.length)
    for (const { slug } of docs) {
      expect(files.get('llms.txt')).toContain(`(https://shadcntable.com/docs/${slug}.md)`)
    }
  })

  it('has every page in llms-full.txt', () => {
    for (const { slug } of docs) {
      expect(files.get('llms-full.txt')).toContain(files.get(`docs/${slug}.md`))
    }
  })
})
