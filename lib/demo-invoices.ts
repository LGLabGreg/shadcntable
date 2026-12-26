export interface Invoice {
  id: string
  customer: string
  status: string
  total: string
}

export const invoices: Invoice[] = [
  { id: 'INV-101', customer: 'Northwind', status: 'Paid', total: '$1,200' },
  { id: 'INV-102', customer: 'Globex', status: 'Sent', total: '$640' },
  { id: 'INV-103', customer: 'Initech', status: 'Late', total: '$2,150' },
  { id: 'INV-104', customer: 'Umbrella', status: 'Paid', total: '$90' },
  { id: 'INV-105', customer: 'Hooli', status: 'Sent', total: '$3,400' },
]

export const getInvoiceId = (invoice: Invoice) => invoice.id
