'use client'

import { createContext, useContext } from 'react'

export interface LocaleOverrides {
  name: string
  strings: object
}

export interface LocaleSection<TStrings extends object> {
  name: string
  defaults: TStrings
  /** Overrides some strings, for the `sections` of `DataTableLocaleProvider`. */
  with: (strings: Partial<TStrings>) => LocaleOverrides
}

/** Defines the strings of one feature. `name` must be unique. */
export function createLocaleSection<TStrings extends object>(
  name: string,
  defaults: TStrings,
): LocaleSection<TStrings> {
  return { name, defaults, with: (strings) => ({ name, strings }) }
}

export const LocaleContext = createContext<Readonly<Record<string, object>>>({})

/** Reads the strings of a section: the defaults plus any overrides. */
export function useLocale<TStrings extends object>(
  section: LocaleSection<TStrings>,
): TStrings {
  return { ...section.defaults, ...useContext(LocaleContext)[section.name] }
}

export const tableLocale = createLocaleSection('table', {
  noResults: 'No results.',
  /** In place of the rows, when a search or a filter hides them all. */
  clearFilters: 'Clear filters',
  loadFailed: 'Could not load the rows.',
  retry: 'Try again',
  loadingMore: 'Loading more rows...',
  loadMoreFailed: 'Could not load more rows.',
  /** Heard after more rows load. `total` is there when the server counts them. */
  rowsLoaded: (count: number, total?: number) =>
    total === undefined ? `${count} rows loaded` : `${count} of ${total} rows loaded`,
})
