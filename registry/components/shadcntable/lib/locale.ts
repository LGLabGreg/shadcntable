'use client'

import { pageLocale } from '@ui-sdk/core'
import { createContext, useContext, useSyncExternalStore } from 'react'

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

const subscribe = () => () => {}

/**
 * The language of the page, for numbers and dates. The server doesn't know it, so
 * the first render is in English, on both sides.
 */
export const usePageLocale = () =>
  useSyncExternalStore(
    subscribe,
    () => pageLocale(),
    () => 'en-US',
  )

/** A number in one of the English texts. A translation writes its own. */
export const inEnglish = (value: number) => value.toLocaleString('en-US')

export const tableLocale = createLocaleSection('table', {
  noResults: 'No results.',
  /** In place of the rows, when a search or a filter hides them all. */
  clearFilters: 'Clear filters',
  loadFailed: 'Could not load the rows.',
  retry: 'Try again',
  /** What a screen reader calls the spinner over the rows. */
  loading: 'Loading',
  loadingMore: 'Loading more rows...',
  loadMoreFailed: 'Could not load more rows.',
  /** Heard after more rows load. `total` is there when the server counts them. */
  rowsLoaded: (count: number, total?: number) =>
    total === undefined
      ? `${inEnglish(count)} rows loaded`
      : `${inEnglish(count)} of ${inEnglish(total)} rows loaded`,
})
