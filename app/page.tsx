import type { Metadata } from 'next'

import { AgentDemo } from '@/components/agent-demo'
import { FeatureList } from '@/components/feature-list'
import { Hero } from '@/components/hero'
import { JsonLd } from '@/components/json-ld'
import Link from '@/components/link'
import { Navbar } from '@/components/navbar'
import { TableDemo } from '@/components/table-demo'

import { siteConfig } from '@/lib/config'

export const metadata: Metadata = { alternates: { canonical: '/' } }

const { name, url, description, github } = siteConfig

export default function Home() {
  return (
    <div className='container mx-auto px-5 flex flex-col min-h-svh pb-16'>
      <JsonLd
        data={[
          { '@type': 'WebSite', name, url, description },
          {
            '@type': 'SoftwareSourceCode',
            name,
            url,
            description,
            codeRepository: github,
            programmingLanguage: 'TypeScript',
            runtimePlatform: 'React',
            license: `${github}/blob/main/LICENSE.md`,
            isAccessibleForFree: true,
          },
        ]}
      />
      <Navbar />
      <main id='content' tabIndex={-1} className='flex-1 outline-none'>
        <Hero />
        <TableDemo />
        <FeatureList />
        <section className='mx-auto max-w-4xl pt-16 md:pt-24'>
          <h2 className='text-center text-2xl font-semibold tracking-tight md:text-3xl'>
            Your agent can use the table too
          </h2>
          <p className='mx-auto mt-3 mb-8 max-w-2xl text-center text-balance text-muted-foreground'>
            Press Play to see it answer a question. The steps are saved, so no model runs
            here.{' '}
            <Link
              className='text-foreground underline underline-offset-4'
              href='/docs/components/agent'
            >
              How it works
            </Link>
          </p>
          <AgentDemo />
        </section>
      </main>
    </div>
  )
}
