// Installs every registry item on its own into new Next.js and Vite apps with the
// shadcn CLI, then checks the files, types, lint and build. Run: pnpm test:install
// Pass item names to test only those, and --app=next, next-src or vite to use one
// app. KEEP_APPS=1 keeps the apps for debugging.
import { spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { availableParallelism, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const SITE_REGISTRY = 'https://shadcntable.com/r/'
const SOURCE_DIR = 'registry/components/shadcntable'
const STEPS = ['install', 'files', 'types', 'lint', 'build']
const SHADCN_INIT = ['init', '--base', 'ui-sdk', '--preset', 'vega', '--yes']
const COMMAND_TIMEOUT = 10 * 60 * 1000

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const shadcn = path.join(root, 'node_modules/.bin/shadcn')
const work = await mkdtemp(path.join(tmpdir(), 'shadcntable-install-'))
const children = new Set()

const LAYOUTS = [
  {
    name: 'next',
    src: '',
    page: 'app/page.tsx',
    html: '.next/server/app/index.html',
    typecheck: ['tsc', '--noEmit'],
    create: async (cwd) => {
      await run(
        shadcn,
        [...SHADCN_INIT, '-t', 'next', '--no-monorepo', '-n', 'next'],
        cwd,
      )
    },
  },
  {
    name: 'next-src',
    src: 'src/',
    page: 'src/app/page.tsx',
    html: '.next/server/app/index.html',
    typecheck: ['tsc', '--noEmit'],
    create: async (cwd) => {
      const flags = ['--yes', '--ts', '--tailwind', '--eslint', '--app', '--src-dir']
      const alias = ['--import-alias', '@/*', '--use-pnpm', '--disable-git']
      await run(
        'pnpm',
        ['dlx', 'create-next-app@16', 'next-src', ...flags, ...alias],
        cwd,
      )
      await run(shadcn, SHADCN_INIT, path.join(cwd, 'next-src'))
    },
  },
  {
    name: 'vite',
    src: 'src/',
    page: 'src/App.tsx',
    typecheck: ['tsc', '-b'],
    create: async (cwd) => {
      await run(
        shadcn,
        [...SHADCN_INIT, '-t', 'vite', '--no-monorepo', '-n', 'vite'],
        cwd,
      )
    },
  },
]

/** Runs a command and returns its output. Throws with the output if it fails. */
function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, CI: '1', NEXT_TELEMETRY_DISABLED: '1' },
    })
    children.add(child)
    let output = ''
    const timer = setTimeout(() => stop(child), COMMAND_TIMEOUT)
    child.stdout.on('data', (data) => (output += data))
    child.stderr.on('data', (data) => (output += data))
    child.on('error', reject)
    child.on('close', (code) => {
      clearTimeout(timer)
      children.delete(child)
      if (code === 0) resolve(output)
      else reject(new Error(`${path.basename(command)} ${args.join(' ')}\n${output}`))
    })
  })
}

/** Stops a command and everything it started. */
function stop(child) {
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    // It has already ended.
  }
}

async function listFiles(directory) {
  const files = new Map()
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    if (['node_modules', '.git', '.next', 'next-env.d.ts'].includes(entry.name)) continue
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      for (const [name, content] of await listFiles(file)) {
        files.set(`${entry.name}/${name}`, content)
      }
    } else {
      files.set(entry.name, await readFile(file, 'utf8'))
    }
  }
  return files
}

/** An item plus the items of this registry that it installs. */
function withDependencies(name, items, seen = new Set()) {
  if (seen.has(name)) return seen
  seen.add(name)
  for (const dependency of items.get(name).registryDependencies ?? []) {
    if (dependency.startsWith(SITE_REGISTRY)) {
      const own = dependency.slice(SITE_REGISTRY.length).replace(/\.json$/, '')
      withDependencies(own, items, seen)
    }
  }
  return seen
}

const packageName = (spec) => spec.replace(/(?<=.)@.*$/, '')
/** The UI SDK packages have to be the exact version that an item names. */
async function checkUiSdk({ app, item, items }) {
  const specs = new Set(
    [...withDependencies(item, items)]
      .flatMap((name) => items.get(name).dependencies ?? [])
      .filter((spec) => spec.startsWith('@ui-sdk/')),
  )
  const problems = []
  for (const spec of specs) {
    const name = packageName(spec)
    const file = path.join(app, 'node_modules', name, 'package.json')
    const { version } = JSON.parse(await readFile(file, 'utf8'))
    if (spec !== `${name}@${version}`)
      problems.push(`installed ${name}@${version}, not ${spec}`)
  }
  return problems
}

const isImported = (name, contents) =>
  contents.some((content) => content.includes(`/ui/${name}"`))

/** Returns what is wrong with the files that the CLI wrote. */
function checkFiles({ before, after, layout, item, items }) {
  const problems = []
  const installed = [...withDependencies(item, items)].map((name) => items.get(name))
  const ui = `${layout.src}components/ui/`
  const added = [...after.keys()].filter((file) => !before.has(file))
  const changed = [...before.keys()].filter(
    (file) => before.get(file) !== after.get(file),
  )

  const expected = installed.flatMap(({ files }) =>
    files.map(({ target }) => target.replace('@components/', `${layout.src}components/`)),
  )
  for (const file of expected) {
    if (!after.has(file)) problems.push(`missing ${file}`)
  }

  const expectedUi = installed
    .flatMap(({ registryDependencies = [] }) => registryDependencies)
    .filter((dependency) => !dependency.includes('/'))
  for (const name of expectedUi) {
    if (!after.has(`${ui}${name}.tsx`)) problems.push(`missing ${ui}${name}.tsx`)
  }

  // A shadcn component can bring others, but only ones that it imports.
  const addedUi = added.filter((file) => file.startsWith(ui))
  const uiContents = addedUi.map((file) => after.get(file))
  for (const file of added) {
    if (expected.includes(file)) continue
    const name = path.basename(file, '.tsx')
    const isKnownUi =
      addedUi.includes(file) &&
      (expectedUi.includes(name) || isImported(name, uiContents))
    if (!isKnownUi) problems.push(`unexpected ${file}`)
  }

  for (const file of changed) {
    if (!['package.json', 'package-lock.json', 'pnpm-lock.yaml'].includes(file)) {
      problems.push(`changed ${file}`)
    }
  }

  const old = JSON.parse(before.get('package.json')).dependencies
  const now = JSON.parse(after.get('package.json')).dependencies
  const declared = installed.flatMap(({ dependencies = [] }) =>
    dependencies.map(packageName),
  )
  for (const name of declared) {
    if (!now[name]) problems.push(`missing npm package ${name}`)
  }
  for (const name of Object.keys(now)) {
    if (old[name] || declared.includes(name)) continue
    const usedByUi = uiContents.some((content) => content.includes(`"${name}`))
    if (!usedByUi) problems.push(`unexpected npm package ${name}`)
  }
  return problems
}

async function writeExample(app, layout, item) {
  const example = await readFile(
    path.join(root, 'scripts/test-install/examples', `${item}.tsx`),
    'utf8',
  )
  await writeFile(
    path.join(app, `${layout.src}components/example.tsx`),
    example.replaceAll('@/registry/components/', '@/components/'),
  )
  await writeFile(
    path.join(app, layout.page),
    "import { Example } from '@/components/example'\n\nexport default function Page() {\n  return <Example />\n}\n",
  )
}

async function testItem({ layout, item, items, url }) {
  const app = path.join(work, 'apps', `${layout.name}-${item}`)
  const result = { layout: layout.name, item, steps: {}, error: undefined }
  const bin = (name) => path.join(app, 'node_modules/.bin', name)

  const steps = {
    install: async () => {
      await cp(path.join(work, 'templates', layout.name), app, {
        recursive: true,
        verbatimSymlinks: true,
      })
      result.before = await listFiles(app)
      await run(shadcn, ['add', `${url}/${item}.json`, '--yes'], app)
    },
    files: async () => {
      const after = await listFiles(app)
      const problems = checkFiles({ before: result.before, after, layout, item, items })
      problems.push(...(await checkUiSdk({ app, item, items })))
      if (problems.length > 0) throw new Error(problems.join('\n'))
      await writeExample(app, layout, item)
    },
    types: async () => {
      if (layout.html) await run(bin('next'), ['typegen'], app)
      await run(bin(layout.typecheck[0]), layout.typecheck.slice(1), app)
    },
    lint: async () => {
      await run(bin('eslint'), ['.'], app)
      // The new app can have warnings of its own. The installed files can't.
      const installed = `${layout.src}components/shadcntable`
      await run(bin('eslint'), [installed, '--max-warnings', '0'], app)
    },
    build: async () => {
      await run(bin(layout.html ? 'next' : 'vite'), ['build'], app)
      if (!layout.html) return
      const html = await readFile(path.join(app, layout.html), 'utf8')
      if (!/data-slot="(table|data-grid)-body"/.test(html)) {
        throw new Error('The built page has no table.')
      }
    },
  }

  for (const step of STEPS) {
    try {
      await steps[step]()
      result.steps[step] = 'ok'
    } catch (error) {
      result.steps[step] = 'FAIL'
      result.error = `${step}: ${error.message}`
      break
    }
  }
  if (!process.env.KEEP_APPS) await rm(app, { recursive: true, force: true })
  return result
}

function printTable(results) {
  const rows = [
    ['item', 'app', ...STEPS],
    ...results.map(({ item, layout, steps }) => [
      item,
      layout,
      ...STEPS.map((step) => steps[step] ?? '-'),
    ]),
  ]
  const widths = rows[0].map((_, column) =>
    Math.max(...rows.map((row) => row[column].length)),
  )
  for (const row of rows) {
    console.log(row.map((cell, column) => cell.padEnd(widths[column])).join('  '))
  }
}

/** Builds the registry and serves it with its own URLs pointing at the server. */
async function serveRegistry() {
  const output = path.join(work, 'registry')
  await run(shadcn, ['build', 'registry.json', '--output', output], root)
  const server = createServer((request, response) => {
    const file = path.join(output, path.basename(request.url ?? ''))
    readFile(file, 'utf8').then(
      (json) => {
        const { port } = server.address()
        response.setHeader('content-type', 'application/json')
        response.end(json.replaceAll(SITE_REGISTRY, `http://localhost:${port}/`))
      },
      () => {
        response.statusCode = 404
        response.end()
      },
    )
  })
  await new Promise((resolve) => server.listen(0, 'localhost', resolve))
  return server
}

async function main() {
  const registry = JSON.parse(await readFile(path.join(root, 'registry.json'), 'utf8'))
  const items = new Map(registry.items.map((item) => [item.name, item]))
  const seen = new Set()
  for (const { files } of items.values()) {
    for (const { path: file, target } of files) {
      if (seen.has(file)) throw new Error(`${file} is in more than one item`)
      seen.add(file)
      const expected = file.replace(SOURCE_DIR, '@components/shadcntable')
      if (target !== expected) throw new Error(`${file} must have target ${expected}`)
    }
  }
  const { values, positionals: names } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== '--'),
    options: { app: { type: 'string' } },
    allowPositionals: true,
  })
  const unknown = names.filter((name) => !items.has(name))
  if (unknown.length > 0) throw new Error(`Unknown items: ${unknown.join(', ')}`)
  const layouts = LAYOUTS.filter(({ name }) => !values.app || name === values.app)
  if (layouts.length === 0) throw new Error(`Unknown app: ${values.app}`)

  const server = await serveRegistry()
  try {
    console.log('Creating the apps...')
    const templates = path.join(work, 'templates')
    await mkdir(templates)
    await Promise.all(layouts.map((layout) => layout.create(templates)))

    const url = `http://localhost:${server.address().port}`
    const queue = (names.length > 0 ? names : [...items.keys()]).flatMap((item) =>
      layouts.map((layout) => ({ item, layout })),
    )
    const order = queue.map(({ item, layout }) => `${item} ${layout.name}`)
    const results = []
    const runJobs = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const result = await testItem({ ...job, items, url })
        results.push(result)
        const mark = result.error ? `FAIL (${result.error.split('\n')[0]})` : 'ok'
        console.log(
          `[${results.length}/${order.length}] ${job.item} ${job.layout.name}: ${mark}`,
        )
      }
    }
    const workers = Math.max(1, Math.floor(availableParallelism() / 2))
    await Promise.all(Array.from({ length: workers }, runJobs))

    results.sort(
      (a, b) =>
        order.indexOf(`${a.item} ${a.layout}`) - order.indexOf(`${b.item} ${b.layout}`),
    )
    console.log()
    printTable(results)
    const failed = results.filter(({ error }) => error)
    for (const { item, layout, error } of failed) {
      console.log(`\n--- ${item} in ${layout} ---\n${error}`)
    }
    console.log(`\n${results.length - failed.length} of ${results.length} passed`)
    return failed.length === 0
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

async function cleanUp() {
  for (const child of children) stop(child)
  if (process.env.KEEP_APPS) console.log(`Apps kept in ${work}`)
  else await rm(work, { recursive: true, force: true, maxRetries: 3 })
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => void cleanUp().finally(() => process.exit(1)))
}

try {
  process.exitCode = (await main()) ? 0 : 1
} finally {
  await cleanUp()
}
