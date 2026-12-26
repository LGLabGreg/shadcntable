import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { type PropsTableId, propsTables } from './props-table-data'
import { ScrollArea } from './scroll-area'

export interface PropDefinition {
  name: string
  type: string
  default?: string
  description: string
}

interface PropsTableProps {
  id: PropsTableId
}

export function PropsTable({ id }: PropsTableProps) {
  const data: PropDefinition[] = propsTables[id]
  return (
    <ScrollArea className='my-6 rounded-lg border'>
      <table className='w-full text-sm'>
        <TableHeader>
          <TableRow className='bg-muted/50'>
            <TableHead className='font-semibold'>Prop</TableHead>
            <TableHead className='font-semibold'>Type</TableHead>
            <TableHead className='font-semibold'>Default</TableHead>
            <TableHead className='font-semibold'>Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((prop) => (
            <TableRow key={prop.name}>
              <TableCell className='font-mono text-sm font-medium'>{prop.name}</TableCell>
              <TableCell className='font-mono text-sm text-muted-foreground'>
                {prop.type}
              </TableCell>
              <TableCell className='font-mono text-sm'>
                {prop.default ?? <span className='text-muted-foreground'>-</span>}
              </TableCell>
              <TableCell className='text-sm'>{prop.description}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </table>
    </ScrollArea>
  )
}
