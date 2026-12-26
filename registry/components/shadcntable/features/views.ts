import { createLocaleSection } from '../lib/locale'

export const viewsLocale = createLocaleSection('views', {
  views: 'Views',
  /** How the table is at first. */
  defaultView: 'Default view',
  name: 'View name',
  save: 'Save view',
  /** Instead of `save` when a view has the name already. */
  replace: 'Replace view',
  deleteView: (name: string) => `Delete ${name}`,
  applied: (name: string) => `${name} is on`,
  saved: (name: string) => `${name} saved`,
  deleted: (name: string) => `${name} deleted`,
  loading: 'Loading views…',
  loadFailed: 'Your views didn’t load. Open this again to retry.',
  saveFailed: 'That wasn’t saved. Try again.',
})
