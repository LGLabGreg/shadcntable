import { SquareSlash } from 'lucide-react'

import Link from '@/components/link'

import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <Link href='/' className={cn('flex items-center gap-1 text-xl font-bold', className)}>
      <SquareSlash />
      shadcn/table
    </Link>
  )
}
