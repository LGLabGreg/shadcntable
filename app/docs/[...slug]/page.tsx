import { notFound } from 'next/navigation'

import { createMdxComponents } from '@/components/mdx/mdx-components'
import { DashboardTableOfContents } from '@/components/toc'

import { siteConfig } from '@/lib/config'
import { source } from '@/lib/source'

const mdxComponents = createMdxComponents()

// Every page is built in advance, so an unknown address is a 404 without a function.
export const dynamicParams = false

export const generateStaticParams = () => source.generateParams()

export async function generateMetadata(props: { params: Promise<{ slug: string[] }> }) {
  const page = source.getPage((await props.params).slug)

  if (!page) {
    return {}
  }

  const { title, description } = page.data

  return {
    title,
    description,
    alternates: {
      canonical: page.url,
      types: { 'text/markdown': `${page.url}.md` },
    },
    openGraph: {
      title,
      description,
      type: 'article',
      url: page.url,
      images: [
        {
          url: siteConfig.ogImage,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [
        {
          url: siteConfig.ogImage,
        },
      ],
      creator: siteConfig.creator,
    },
  }
}

export default async function DocPage(props: { params: Promise<{ slug: string[] }> }) {
  const page = source.getPage((await props.params).slug)

  if (!page) {
    notFound()
  }

  const { title, description } = page.data
  const { body: Content, toc } = await page.data.load()

  return (
    <div className='flex min-w-0 w-full gap-10 xl:gap-14 p-6 lg:p-8'>
      <div className='min-w-0 flex-1'>
        <div className='mb-6 space-y-2'>
          <h1 className='scroll-m-20 text-4xl font-semibold tracking-tight sm:text-3xl xl:text-4xl'>
            {title}
          </h1>
          {description && <p className='text-lg text-muted-foreground'>{description}</p>}
          <p className='text-sm'>
            <a
              className='text-muted-foreground underline underline-offset-4 hover:text-foreground'
              href={`${page.url}.md`}
            >
              View as Markdown
            </a>
          </p>
        </div>
        <Content components={mdxComponents} />
      </div>
      <div className='hidden xl:block w-64 shrink-0'>
        <div className='sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pb-8'>
          <DashboardTableOfContents toc={toc} />
        </div>
      </div>
    </div>
  )
}
