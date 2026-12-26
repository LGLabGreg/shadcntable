import { loader } from 'fumadocs-core/source'
import { defineDocs } from 'fumadocs-mdx/macro'

const docs = defineDocs({ dir: 'content/docs' })

const toTitleCase = (title: string) =>
  title.replaceAll(/\b(?!from\b)[a-z]/g, (letter) => letter.toUpperCase())

/** The pages of the docs. The `meta.json` files in `content/docs` have their order. */
export const source = loader(docs.toFumadocsSource(), {
  baseUrl: '/docs',
  pageTree: {
    // The tree is in the HTML of every page, so it has only what the sidebar shows.
    noRef: true,
    transformers: [
      {
        file(node) {
          delete node.description
          // A page has its title in sentence case, and the sidebar in title case.
          if (!node.external && typeof node.name === 'string') {
            node.name = toTitleCase(node.name)
          }
          return node
        },
      },
    ],
  },
})
