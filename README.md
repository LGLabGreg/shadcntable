# shadcntable

![Beta](https://img.shields.io/badge/status-beta-yellow) [![codecov](https://codecov.io/gh/LGLabGreg/shadcntable/branch/main/graph/badge.svg)](https://codecov.io/gh/LGLabGreg/shadcntable)

> ⚠️ **Beta Notice:** shadcntable is currently in beta. APIs may change between releases. We encourage you to try it out and [share feedback](https://github.com/LGLabGreg/shadcntable/issues)!

A powerful, accessible, and fully customizable data table component for your React application. Open source and ready to drop into your project.

![hero](public/opengraph-image.png)

## Installation

shadcntable needs shadcn/ui on its UI SDK base:

```bash
pnpm dlx shadcn@latest init --base ui-sdk
pnpm dlx shadcn@latest add https://shadcntable.com/r/data-table-full.json
```

`init` asks which look you want. In a script, or when a coding agent runs it, choose one:

```bash
npx shadcn@latest init --base ui-sdk --preset vega --yes
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-full.json
```

That installs every `DataTable` feature. The grid, cell selection, editing, pivot tables, server data, links, views, column memory, export, the filter drawer, cards, menus for rows and cells, bulk actions and the agent are separate. To install only the ones you need, start with `data-table.json` and see the [installation guide](https://shadcntable.com/docs/getting-started/installation).

## Coding agents

The [skill](skills/shadcntable) teaches a coding agent to install and use shadcntable:

```bash
npx skills add LGLabGreg/shadcntable
```

## Documentation

Visit the [documentation](https://shadcntable.com/docs/getting-started/installation) to get started.

## Contributing

Please read the [contributing guide](/CONTRIBUTING.md).

## License

Licensed under the [MIT license](https://github.com/LGLabGreg/shadcntable/blob/main/LICENSE.md).
