export interface Order {
  id: string
  customer: string
  region: string
  status: string
  amount: number
  note: string
}

export const orders: Order[] = [
  {
    id: 'A-101',
    customer: 'Ada',
    region: 'Europe',
    status: 'Paid',
    amount: 120,
    note: 'Leave it with the neighbor on the second floor.',
  },
  {
    id: 'A-102',
    customer: 'Grace',
    region: 'Americas',
    status: 'Open',
    amount: 80,
    note: 'Deliver after 5 pm.',
  },
  {
    id: 'A-103',
    customer: 'Alan',
    region: 'Europe',
    status: 'Open',
    amount: 45,
    note: 'A gift. Leave the price out.',
  },
  {
    id: 'A-104',
    customer: 'Margaret',
    region: 'Americas',
    status: 'Paid',
    amount: 210,
    note: 'Call before you deliver.',
  },
  {
    id: 'A-105',
    customer: 'Edsger',
    region: 'Europe',
    status: 'Paid',
    amount: 95,
    note: 'No note from the customer.',
  },
]

export const getOrderId = (order: Order) => order.id
