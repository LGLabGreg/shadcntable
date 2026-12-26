export interface Sale {
  id: string
  region: string
  city: string
  date: Date
  total: number
}

const REGIONS = [
  { region: 'Europe', cities: ['Lisbon', 'Oslo', 'Ghent'] },
  { region: 'Africa', cities: ['Nairobi', 'Accra'] },
  { region: 'Asia', cities: ['Osaka', 'Hanoi', 'Busan'] },
]

export const sales: Sale[] = REGIONS.flatMap(({ region, cities }) =>
  cities.map((city, index) => ({
    id: city,
    region,
    city,
    date: new Date(2026, index, 5 + city.length),
    total: city.length * 187.5 - index * 1200,
  })),
)

export const getSaleId = (sale: Sale) => sale.id
