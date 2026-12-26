import { narrowFeatures } from './features'

export type Density = 'compact' | 'normal' | 'roomy'

/** The room above and below the text of a row, and the pixels it adds to a grid's row. */
const ROOM: Record<Density, { padding: string; height: number }> = {
  compact: { padding: '0.25rem', height: -8 },
  normal: { padding: '0.5rem', height: 0 },
  roomy: { padding: '1rem', height: 12 },
}

export const DENSITIES = Object.keys(ROOM) as Density[]

/** How much room the rows have. Only the `density` feature changes it. */
export const getDensity = (table: object): Density =>
  narrowFeatures<{ state: { density?: Density } }>(table).state.density ?? 'normal'

export const getRowRoom = (table: object) => ROOM[getDensity(table)]
