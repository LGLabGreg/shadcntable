import { defineConfig } from 'fumadocs-mdx/config'

export default defineConfig({
  mdxOptions: {
    // `CodeBlock` highlights the code, and has the copy button.
    rehypeCodeOptions: false,
    remarkStructureOptions: {
      // The search finds the text of a page, not the names of the components in it.
      mdxTypes: () => false,
      filterElement: () => false,
    },
  },
})
