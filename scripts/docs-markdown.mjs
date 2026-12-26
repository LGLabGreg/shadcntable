// Writes the docs as plain Markdown to `public`: a `.md` file for each page, `llms.txt`
// and `llms-full.txt`. `pnpm build` and `pnpm dev` run it first, so git ignores the files.
import { frontmatter } from 'fumadocs-core/content/md/frontmatter'
import { globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { propsTables } from '../components/mdx/props-table-data.ts'
import { siteConfig } from '../lib/config.ts'

const DOCS = path.join(import.meta.dirname, '../content/docs')
const PUBLIC = path.join(import.meta.dirname, '../public')
const SKILL_URL =
  'https://github.com/LGLabGreg/shadcntable/blob/main/skills/shadcntable/SKILL.md'

const SECTIONS = {
  'getting-started': 'Getting started',
  components: 'Components',
  guides: 'Guides',
}

const CODE_BLOCK = /(^```[\s\S]*?^```$)/m

/** Every page as it is written, by its address. `lib/source.ts` needs a bundler to do this. */
export const getDocs = () =>
  globSync('**/*.mdx', { cwd: DOCS })
    .toSorted()
    .map((file) => {
      const { data, content } = frontmatter(readFileSync(path.join(DOCS, file), 'utf8'))
      return { ...data, slug: file.replace(/\.mdx$/, ''), content }
    })

const pageUrl = (slug) => `${siteConfig.url}/docs/${slug}`

function toTable(id) {
  const props = propsTables[id]
  if (!props) throw new Error(`No props table "${id}"`)
  const escape = (text) => text.replaceAll('|', String.raw`\|`)
  const code = (text) => (text ? `\`${escape(text)}\`` : '-')
  return [
    '| Prop | Type | Default | Description |',
    '| --- | --- | --- | --- |',
    ...props.map(
      (prop) =>
        `| ${code(prop.name)} | ${code(prop.type)} | ${prop.default === 'Required' ? 'Required' : code(prop.default)} | ${escape(prop.description)} |`,
    ),
  ].join('\n')
}

/** One page as plain Markdown. The website's own components can't be in it. */
export function toMarkdown({ slug, title, description, content }) {
  const body = content
    .split(CODE_BLOCK)
    .map((part) =>
      part.startsWith('```')
        ? part
        : part
            .replaceAll(
              /<ComponentPreview>[\s\S]*?<\/ComponentPreview>/g,
              `[Live demo](${pageUrl(slug)})`,
            )
            .replaceAll(/<PropsTable id='(\w+)' \/>/g, (_, id) => toTable(id))
            .replaceAll(/<\/?kbd>/g, '')
            .replaceAll(
              /\]\(\/docs\/([^)#]+)(#[^)]+)?\)/g,
              (_, page, hash = '') => `](${pageUrl(page)}.md${hash})`,
            ),
    )
    .join('')
    .trim()
  return [`# ${title}`, description, body].filter(Boolean).join('\n\n') + '\n'
}

/** Every file by its path in `public`. */
export function getMarkdownFiles() {
  const order = Object.keys(SECTIONS)
  const sectionOf = ({ slug }) => slug.split('/')[0]
  const docs = getDocs().sort(
    (a, b) => order.indexOf(sectionOf(a)) - order.indexOf(sectionOf(b)),
  )
  const intro = [
    `# ${siteConfig.name}`,
    '> Data table components for React, installed with the shadcn CLI. Built on TanStack Table v9 and UI SDK.',
    `Every page of the docs is also a Markdown file: add \`.md\` to its address. [llms-full.txt](${siteConfig.url}/llms-full.txt) has all of them. For coding agents there is a [skill](${SKILL_URL}).`,
  ]
  const index = Object.entries(SECTIONS).map(([section, title]) =>
    [
      `## ${title}\n`,
      ...docs
        .filter((doc) => sectionOf(doc) === section)
        .map((doc) => `- [${doc.title}](${pageUrl(doc.slug)}.md): ${doc.description}`),
    ].join('\n'),
  )
  const pages = docs.map((doc) => [`docs/${doc.slug}.md`, toMarkdown(doc)])
  return new Map([
    ...pages,
    ['llms.txt', [...intro, ...index].join('\n\n') + '\n'],
    [
      'llms-full.txt',
      [intro[0], intro[1], ...pages.map(([, text]) => text)].join('\n\n'),
    ],
  ])
}

if (process.argv[1] === import.meta.filename) {
  // So a page that was renamed or removed leaves no file.
  rmSync(path.join(PUBLIC, 'docs'), { recursive: true, force: true })
  const files = getMarkdownFiles()
  for (const [name, text] of files) {
    const file = path.join(PUBLIC, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  console.log(`Wrote ${files.size} Markdown files to public.`)
}
