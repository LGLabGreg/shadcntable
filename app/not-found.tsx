import type { Metadata } from 'next'

import Link from '@/components/link'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <main
      id='content'
      className='flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center'
    >
      <h1 className='text-3xl font-semibold tracking-tight'>Page not found</h1>
      <p className='text-muted-foreground'>This page moved, or it never existed.</p>
      <p className='flex gap-6'>
        <Link className='underline underline-offset-4' href='/'>
          Home
        </Link>
        <Link
          className='underline underline-offset-4'
          href='/docs/getting-started/installation'
        >
          Docs
        </Link>
      </p>
    </main>
  )
}
