# Contributing

Thanks for your interest in contributing to shadcntable. We're happy to have you here.

Please take a moment to review this document before submitting your first pull request. We also strongly recommend that you check for open issues and pull requests to see if someone else is working on something similar.

## About this repository

- We use [pnpm](https://pnpm.io) for development.
- The website is a [Next.js](https://nextjs.org) app, and the components ship as a [shadcn registry](https://ui.shadcn.com/docs/registry).
- [TanStack Table](https://tanstack.com/table) v9 handles the data. UI SDK (`@ui-sdk/react` and `@ui-sdk/core`) handles interaction. We don't use Radix or Base UI.
- We use [changesets](https://github.com/changesets/changesets) for managing releases.

## Structure

This repository is structured as follows:

```
app
components
  └── ui
content
  └── docs
public
  └── r
registry
  └── components
      └── shadcntable
          ├── features
          ├── filters
          ├── grid
          └── lib
scripts
  ├── grid
  ├── site
  └── test-install
skills
  └── shadcntable
test
```

| Path                                   | Description                                                   |
| -------------------------------------- | ------------------------------------------------------------- |
| `app`                                  | The Next.js routes for the website.                           |
| `components`                           | The React components for the website. `ui` comes from shadcn. |
| `content/docs`                         | The documentation pages, in MDX.                              |
| `public/r`                             | The built registry. `pnpm registry:build` writes it.          |
| `registry/components/shadcntable`      | The source of the components that people install.             |
| `registry/components/shadcntable/grid` | The parts of `DataGrid`, and all its UI SDK calls.            |
| `registry.json`                        | The registry items, with their files and dependencies.        |
| `scripts/grid`                         | Tests both tables in a browser, and measures `DataGrid`.      |
| `scripts/site`                         | Serves the built website, and tests it in a browser.          |
| `scripts/test-install`                 | Installs every item into new apps and builds them.            |
| `skills/shadcntable`                   | The skill for coding agents. Update it when an API changes.   |
| `test`                                 | The tests.                                                    |

## Development

### Fork this repo

You can fork this repo by clicking the fork button in the top right corner of this page.

### Clone on your local machine

```bash
git clone https://github.com/your-username/shadcntable.git
```

### Navigate to project directory

```bash
cd shadcntable
```

### Create a new branch

Branch off `feature/v1` and open your pull request into it. Version 1 is being built there.

```bash
git checkout -b my-new-branch
```

### Install dependencies

```bash
pnpm install
```

### Run

The site needs its own URL. Create a `.env.local` file:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Then start the website:

```bash
pnpm dev
```

## Documentation

Documentation is written using [MDX](https://mdxjs.com). You can find the documentation files in the `content/docs` directory.

## Components

We use a registry system for developing components. You can find the source code for the components under `registry/components/shadcntable`.

When adding or modifying components, please ensure that:

1. You add or update tests.
2. You update the documentation.
3. You list new files and npm packages in `registry.json`. A new feature is its own item: see "Adding a feature item" in [AGENTS.md](/AGENTS.md).
4. You run `pnpm registry:build` and commit the changes in `public/r`. CI fails if they are out of date.
5. You run `pnpm changeset` to describe the change.

## Commit Convention

Before you create a Pull Request, please check whether your commits comply with
the commit conventions used in this repository.

When you create a commit we kindly ask you to follow the convention
`category(scope or module): message` in your commit message while using one of
the following categories:

- `feat / feature`: all changes that introduce completely new code or new
  features
- `fix`: changes that fix a bug (ideally you will additionally reference an
  issue if present)
- `refactor`: any code related change that is not a fix nor a feature
- `docs`: changing existing or creating new documentation (i.e. README, docs)
- `build`: all changes regarding the build of the software, changes to
  dependencies or the addition of new dependencies
- `test`: all changes regarding tests (adding new tests or changing existing
  ones)
- `ci`: all changes regarding the configuration of continuous integration (i.e.
  github actions, ci system)
- `chore`: all changes to the repository that do not fit into any of the above
  categories

  e.g. `feat(components): add new prop to the avatar component`

If you are interested in the detailed specification you can visit
https://www.conventionalcommits.org/ or check out the
[Angular Commit Message Guidelines](https://github.com/angular/angular/blob/22b96b9/CONTRIBUTING.md#-commit-message-guidelines).

## Requests for new components

If you have a request for a new component, please open a discussion on GitHub. We'll be happy to help you out.

## Testing

Tests are written using [Vitest](https://vitest.dev). You can run all the tests from the root of the repository.

```bash
pnpm test
```

CI runs only the quick checks: the tests, and these:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
```

CI doesn't run the slow checks below. Run the ones your change touches yourself before you push.

```bash
pnpm build
pnpm test:site
```

`pnpm test:site` opens the website that `pnpm build` made in Chromium. It needs Playwright on your machine:

```bash
npm install -g playwright
playwright install chromium
```

When registry files change, install every item into new Next.js and Vite apps with `pnpm test:install`. This takes several minutes. To test only some items, add their names:

```bash
pnpm test:install data-table-sorting
```

Add `--app=next`, `--app=next-src` or `--app=vite` to use only one app.

Then check both tables in Chromium: layout, scrolling, focus and accessibility. This needs Playwright too:

```bash
pnpm test:grid
```

Please ensure that they all pass when submitting a pull request. If you're adding new features, please include tests.
