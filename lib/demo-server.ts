import type {
  ServerCursorRequest,
  ServerFilter,
  ServerPageRequest,
  ServerResponse,
} from '@/registry/components/shadcntable/lib/server-request'

// The website has no server, so this one runs in the browser. It gets the same
// request and answers after a pause.

export interface User {
  id: string
  name: string
  email: string
  status: 'active' | 'invited' | 'suspended'
  createdAt: string
}

const DELAY = 500
const DAY = 24 * 60 * 60 * 1000
const FIRST = ['Ada', 'Grace', 'Alan', 'Margaret', 'Katherine', 'Donald', 'Barbara']
const LAST = ['Stone', 'Okafor', 'Silva', 'Hansen', 'Tanaka', 'Moreau', 'Novak', 'Reyes']
const LAST_DAY = Date.UTC(2026, 5, 30, 9)

// The two lists have no common factor, so 56 names come before one repeats.
const users = Array.from({ length: 240 }, (_, index): User => {
  const first = FIRST[index % FIRST.length]
  const last = LAST[index % LAST.length]
  return {
    id: `user-${index + 1}`,
    name: `${first} ${last}`,
    email: `${first}.${last}${index + 1}@example.com`.toLowerCase(),
    status: index % 5 === 0 ? 'invited' : index % 11 === 0 ? 'suspended' : 'active',
    createdAt: new Date(LAST_DAY - index * DAY).toISOString(),
  }
})

let isDown = false

/** Makes every request fail, to show the errors. */
export function setServerDown(value: boolean) {
  isDown = value
}

const includes = (text: string, part: string) =>
  text.toLowerCase().includes(part.toLowerCase())

function matches(user: User, { id, value }: ServerFilter) {
  if (id === 'name') return includes(user.name, String(value))
  if (id === 'status') return Array.isArray(value) && value.includes(user.status)
  const { from, to } = value as { from?: string; to?: string }
  return (!from || user.createdAt >= from) && (!to || user.createdAt <= to)
}

function findUsers({
  sort: [sort],
  filters,
  search,
}: ServerPageRequest | ServerCursorRequest) {
  const found = users.filter(
    (user) =>
      filters.every((filter) => matches(user, filter)) &&
      (includes(user.name, search) || includes(user.email, search)),
  )
  if (!sort) return found
  const id = sort.id as keyof User
  return found.sort((a, b) => a[id].localeCompare(b[id]) * (sort.desc ? -1 : 1))
}

async function respond() {
  await new Promise((resolve) => setTimeout(resolve, DELAY))
  if (isDown) throw new Error('The server is down')
}

export async function fetchUsers(
  request: ServerPageRequest,
): Promise<ServerResponse<User> & { rowCount: number }> {
  await respond()
  const found = findUsers(request)
  const start = (request.page - 1) * request.pageSize
  return { rows: found.slice(start, start + request.pageSize), rowCount: found.length }
}

/** Answers with where the next page starts, and doesn't count. */
export async function fetchUsersAfter(
  request: ServerCursorRequest,
): Promise<ServerResponse<User>> {
  await respond()
  const found = findUsers(request)
  const start = found.findIndex(({ id }) => id === request.cursor) + 1
  const rows = found.slice(start, start + request.pageSize)
  const hasMore = start + request.pageSize < found.length
  return { rows, nextCursor: hasMore ? rows.at(-1)?.id : null }
}
