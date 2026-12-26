export interface ShopOrder {
  id: string
  customer: string
  city: string
  status: string
  total: number
  date: Date
  isPaid: boolean
}

export const shopOrders: ShopOrder[] = [
  ['Ada Lovelace', 'Lisbon', 'Shipped', 129, '2026-01-08', true],
  ['Grace Hopper', 'Oslo', 'Pending', 49, '2026-01-15', false],
  ['Alan Turing', 'Nairobi', 'Shipped', 310, '2026-02-02', true],
  ['Margaret Hamilton', 'Lisbon', 'Cancelled', 75, '2026-02-11', false],
  ['Katherine Johnson', 'Osaka', 'Shipped', 540, '2026-03-04', true],
  ['Donald Knuth', 'Oslo', 'Pending', 99, '2026-03-21', true],
].map(([customer, city, status, total, date, isPaid], index) => ({
  id: `ORD-${index + 1}`,
  customer: String(customer),
  city: String(city),
  status: String(status),
  total: Number(total),
  date: new Date(`${date}T12:00:00`),
  isPaid: isPaid === true,
}))

export const getShopOrderId = (order: ShopOrder) => order.id
