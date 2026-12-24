// What a table asks a server for, and what it gets back. This file imports
// nothing, so a server can import the types.

export interface ServerSort<TColumnId extends string = string> {
  id: TColumnId
  desc: boolean
}

export interface ServerFilter<TColumnId extends string = string> {
  id: TColumnId
  /** How to compare, such as `contains` or `between`. It is always there. */
  rule: string
  /** Plain JSON. A date is an ISO string, and an open end of a number range is `null`. */
  value: unknown
}

export interface ServerQuery<TColumnId extends string = string> {
  /** The first column to sort by comes first. */
  sort: ServerSort<TColumnId>[]
  /** A row has to match all of them. */
  filters: ServerFilter<TColumnId>[]
  /** Empty without a search. */
  search: string
  pageSize: number
}

/** Asks for a page by its number. */
export interface ServerPageRequest<
  TColumnId extends string = string,
> extends ServerQuery<TColumnId> {
  /** Starts at 1. */
  page: number
}

/** Asks for the rows after a cursor. */
export interface ServerCursorRequest<
  TColumnId extends string = string,
> extends ServerQuery<TColumnId> {
  /** The `nextCursor` of the page before, or `null` for the first page. */
  cursor: string | null
}

export interface ServerResponse<TData> {
  rows: TData[]
  /** All rows that match, not only these. Leave it out when counting is slow. */
  rowCount?: number
  /** For paging with a cursor. `null` or left out on the last page. */
  nextCursor?: string | null
}
