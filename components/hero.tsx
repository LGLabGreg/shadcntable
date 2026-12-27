import { FaArrowRight } from 'react-icons/fa6'

import Link from '@/components/link'
import { Button } from '@/components/ui/button'

export function Hero() {
  return (
    <section className='flex flex-col items-center gap-8 py-8 text-center md:py-16'>
      <div className='flex flex-col items-center gap-4'>
        <Link
          href='/docs/guides/ui-sdk-data-table'
          className='mx-auto mb-3 inline-flex items-center gap-3 rounded-full border py-1 pr-2 pl-4 text-sm'
        >
          The missing data table for UI SDK
          <span className='bg-muted flex size-7 items-center justify-center rounded-full'>
            <FaArrowRight />
          </span>
        </Link>
        <h1 className='text-primary leading-tighter text-4xl font-semibold tracking-tight text-balance lg:leading-[1.1] lg:font-semibold xl:text-5xl xl:tracking-tighter max-w-4xl'>
          Shadcn data table and data grid, built on UI SDK
        </h1>
        <p className='text-foreground max-w-3xl text-base text-balance sm:text-lg'>
          Free table components for React, on top of TanStack Table v9. Install them with
          the shadcn CLI, pick the features you need, and own the code.
        </p>
      </div>
      <div className='flex gap-4'>
        <Button
          size='lg'
          className='px-6'
          render={<Link href='/docs/getting-started/installation' />}
        >
          Get started
        </Button>
        <Button
          variant='outline'
          size='lg'
          className='px-6'
          render={<Link href='/docs/components/data-table' />}
        >
          Components
        </Button>
      </div>
    </section>
  )
}
