import people from './demo-people.json'

export type Person = {
  firstName: string
  lastName: string
  age: number
  dob: Date
  email: string
  progress: number
  status: 'relationship' | 'complicated' | 'single'
  salary: number
}

// Fixed rows, so the server and the browser render the same table on any day.
// Noon in UTC is the same day in nearly every time zone, for the date filter.
export const demoPeople = people.map((person): Person => ({
  ...person,
  dob: new Date(`${person.dob}T12:00:00Z`),
  status: person.status as Person['status'],
}))
