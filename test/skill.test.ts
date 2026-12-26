import { frontmatter } from 'fumadocs-core/content/md/frontmatter'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import packageJson from '../package.json'
import { getDocs } from '../scripts/docs-markdown.mjs'

import registry from '@/registry.json'

const SKILL = path.resolve(import.meta.dirname, '../skills/shadcntable')
const SOURCE = path.resolve(import.meta.dirname, '../registry/components/shadcntable')

const references = fs.readdirSync(path.join(SKILL, 'references'))
const files = ['SKILL.md', ...references.map((name) => `references/${name}`)]
const read = (file: string) => fs.readFileSync(path.join(SKILL, file), 'utf8')

const items = new Set(registry.items.map(({ name }) => name))
/** The files people get, by the path they import, such as `lib/filter`. */
const installed = new Map(
  registry.items
    .flatMap((item) => item.files)
    .map(({ target }) => target.replace('@components/shadcntable/', ''))
    .map((file) => [file.replace(/\.tsx?$/, ''), file]),
)

function getExports(file: string) {
  const code = fs.readFileSync(path.join(SOURCE, installed.get(file)!), 'utf8')
  const declared = code.matchAll(
    /^export (?:async )?(?:const|function|interface|type) (\w+)/gm,
  )
  const lists = code.matchAll(/^export (?:type )?\{([^}]+)\}/gm)
  return new Set([
    ...[...declared].map(([, name]) => name),
    ...[...lists].flatMap(([, names]) => names.split(',').map((name) => name.trim())),
  ])
}

/** What `names` from `file` has that isn't there. */
function findMissing(names: string[], file: string) {
  if (!installed.has(file)) return [file]
  const exported = getExports(file)
  return names.filter((name) => !exported.has(name)).map((name) => `${name} in ${file}`)
}

describe('the skill', () => {
  it('has a valid name and description', () => {
    const { content, ...matter } = frontmatter(read('SKILL.md'))
    const data = matter.data as Record<string, string>
    expect(data.name).toBe(path.basename(SKILL))
    expect(data.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(data.description.length).toBeLessThanOrEqual(1024)
    // The specification asks for less, so that agents can load all of it.
    expect(content.split('\n').length).toBeLessThan(500)
  })

  it('links every reference, and only files that exist', () => {
    const links = [...read('SKILL.md').matchAll(/\]\((references\/[^)]+)\)/g)]
    expect(new Set(links.map(([, file]) => file))).toEqual(new Set(files.slice(1)))
  })

  it('names the version of UI SDK that the items install', () => {
    const versions = read('SKILL.md').match(/\d+\.\d+\.\d+-beta\.\d+/g)
    expect(new Set(versions)).toEqual(new Set([packageJson.dependencies['@ui-sdk/core']]))
  })

  it('names every item', () => {
    const text = read('references/items.md')
    expect([...items].filter((name) => !text.includes(`\`${name}\``))).toEqual([])
  })

  it('names the item, feature and imports of each row in the list of items', () => {
    const rows = read('references/items.md').matchAll(/^\| `(data-table[\w-]*)`.*$/gm)
    const missing = [...rows].flatMap(([row, item]) => [
      ...(items.has(item) ? [] : [item]),
      // `a`, `b` from `file`
      ...[...row.matchAll(/((?:`\w+`(?:, )?)+) from `([\w/-]+)`/g)].flatMap(
        ([, names, file]) => findMissing(names.match(/\w+/g) ?? [], file),
      ),
    ])
    expect(missing).toEqual([])
  })

  describe.each(files)('%s', (file) => {
    const text = read(file)

    it('has only items and pages that exist', () => {
      const addresses = [...text.matchAll(/shadcntable\.com\/r\/([\w-]+)\.json/g)]
      expect(addresses.filter(([, name]) => !items.has(name))).toEqual([])
      // In a sentence, a name is an item or a file.
      const names = [...text.matchAll(/`(data-table[\w-]*)`/g)].map(([, name]) => name)
      expect(names.filter((name) => !items.has(name) && !installed.has(name))).toEqual([])

      const pages = new Set(getDocs().map(({ slug }) => slug))
      const links = [...text.matchAll(/shadcntable\.com\/docs\/([\w/-]+)/g)]
      expect(links.filter(([, slug]) => !pages.has(slug))).toEqual([])
    })

    it('imports only what the installed files export', () => {
      const code = [...text.matchAll(/^```tsx?\n([\s\S]*?)^```$/gm)]
        .map(([, block]) => block)
        .join('\n')
      const imports = code.matchAll(
        /^import (?:type )?\{([^}]+)\} from '@\/components\/shadcntable\/([^']+)'/gm,
      )
      const missing = [...imports].flatMap(([, names, from]) =>
        findMissing(
          names
            .split(',')
            .map((name) => name.trim().replace(/^type /, ''))
            .filter(Boolean),
          from,
        ),
      )
      expect(missing).toEqual([])
      // Every import has the form that this test reads.
      const all = code.match(/@\/components\/shadcntable\//g) ?? []
      const checked = code.match(
        /^import (?:type )?\{[^}]+\} from '@\/components\/shadcntable\//gm,
      )
      expect(checked ?? []).toHaveLength(all.length)
    })
  })
})
