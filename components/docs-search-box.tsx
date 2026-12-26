import type { SearchResult, SearchResultRecord } from 'fumadocs-core/search/client'
import { useStaticSearch } from 'fumadocs-core/search/client/orama-static'
import { FileText, Hash } from 'lucide-react'
import { useState } from 'react'

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'

/** The input and the results. `DocsSearch` downloads this file when it opens. */
export default function DocsSearchBox({
  onSelect,
  onClose,
}: {
  onSelect: (url: string) => void
  onClose: () => void
}) {
  const { search, onSearchChange, isLoading, data, error } = useStaticSearch({
    from: '/search.json',
    // Searching for nothing downloads the index before the first letter.
    allowEmpty: true,
    // The search runs in the browser, so there is no request to wait for.
    delayMs: 0,
    search: {
      // A result has every word, unless nothing has.
      threshold: 0,
      groupBy: { properties: ['page_id'], maxResult: 5 },
    },
  })
  const pages = search && data ? groupByPage(data) : []

  // `Command` keeps the highlight on a result that is still there. Move it to the
  // best one, which Enter opens.
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const [lastData, setLastData] = useState(data)
  if (data !== lastData) {
    setLastData(data)
    setHighlighted(pages[0]?.page.id ?? null)
  }

  // Enter right after a letter would open a result of the text before it.
  const select = (url: string) => {
    if (!isLoading) onSelect(url)
  }

  let message = `Nothing found for “${search}”.`
  if (error) message = 'The search didn’t load. Reload the page to try again.'
  else if (search === '') message = 'Type to find a page or a heading.'
  else if (isLoading) message = 'Loading…'

  return (
    <Command
      query={search}
      onQueryChange={(query, { reason }) => {
        // `Command` empties the input on the first Escape. Close the dialog instead.
        if (reason === 'escape-key') onClose()
        else onSearchChange(query)
      }}
      value={highlighted}
      onValueChange={setHighlighted}
      filter={false}
      status={isLoading ? 'loading' : error ? 'error' : 'idle'}
    >
      {/* The dialog can't focus the input itself when this file arrives after it opened. */}
      {/* oxlint-disable-next-line jsx-a11y/no-autofocus */}
      <CommandInput autoFocus placeholder='Search the docs' />
      <CommandList className='max-h-[60vh]'>
        {pages.map(({ page, hits }) => (
          <CommandGroup key={page.id} aria-label={toText(page.hastContent)}>
            <CommandItem value={page.id} onSelect={() => select(page.url)}>
              <FileText />
              <span className='font-medium'>{toText(page.hastContent)}</span>
            </CommandItem>
            {hits.map((hit) => (
              <CommandItem key={hit.id} value={hit.id} onSelect={() => select(hit.url)}>
                <span className='ml-6 line-clamp-2'>
                  {hit.type === 'heading' && (
                    <Hash aria-hidden className='mr-1.5 inline align-[-0.15em]' />
                  )}
                  {toText(hit.hastContent)}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
      <CommandEmpty>{message}</CommandEmpty>
    </Command>
  )
}

/** Each page with what was found in it. Pages with the words in their title are first. */
function groupByPage({ query, items }: SearchResult) {
  const groups: Array<{ page: SearchResultRecord; hits: SearchResultRecord[] }> = []
  for (const item of items) {
    // A page always comes before its hits.
    if (item.type === 'page') groups.push({ page: item, hits: [] })
    else groups.at(-1)?.hits.push(...(item.type === 'table' ? item.rows : [item]))
  }
  const words = query.toLowerCase().trim().split(/\s+/)
  const [inTitle, others] = [true, false].map((isIn) =>
    groups.filter(
      ({ page }) =>
        words.every((word) => page.content.toLowerCase().includes(word)) === isIn,
    ),
  )
  return [...inTitle, ...others]
}

type Content =
  | SearchResultRecord['hastContent']
  | SearchResultRecord['hastContent']['children'][number]

function toText(node: Content): string {
  if ('value' in node) return node.value
  if (!('children' in node)) return ''
  const texts = node.children.map(toText)
  if (node.type !== 'element') return texts.join('')
  // A row of a table comes with the header of the table.
  if (node.tagName === 'thead') return ''
  if (node.tagName !== 'tr') return texts.join('')
  return texts.filter((text) => text.trim()).join(' · ')
}
