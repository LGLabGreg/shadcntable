// Serves `out/` as Vercel does: the redirects, headers and clean addresses of
// `vercel.json`, and `404.html` for the rest. Run `pnpm build` first.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../..')
const out = path.join(root, 'out')
const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'))

const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
}

const isFile = (file) => existsSync(file) && statSync(file).isFile()

/** The place that an address redirects to, if any. */
function findRedirect(pathname) {
  const redirect = config.redirects.find(({ source }) => source === pathname)
  if (redirect) return redirect.destination
  if (pathname !== '/' && pathname.endsWith('/')) return pathname.slice(0, -1)
  if (pathname.endsWith('.html')) return pathname.slice(0, -5).replace(/\/index$/, '/')
  return undefined
}

function findFile(pathname) {
  const file = path.join(out, pathname)
  if (!file.startsWith(out)) return undefined
  return [file, `${file}.html`, path.join(file, 'index.html')].find(isFile)
}

function answer(request, response) {
  const { pathname } = new URL(request.url, 'http://localhost')
  const location = findRedirect(pathname)
  if (location) {
    response.writeHead(308, { location }).end()
    return
  }
  const found = findFile(decodeURIComponent(pathname))
  const file = found ?? path.join(out, '404.html')
  const headers = {
    'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
  }
  for (const rule of config.headers) {
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue
    for (const { key, value } of rule.headers) headers[key.toLowerCase()] = value
  }
  response.writeHead(found ? 200 : 404, headers).end(readFileSync(file))
}

export async function serve(port = 0) {
  if (!isFile(path.join(out, 'index.html'))) {
    throw new Error('There is no `out/`. Run `pnpm build` first.')
  }
  const server = createServer(answer)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, resolve)
  })
  return {
    out,
    config,
    url: `http://localhost:${server.address().port}`,
    close: () => {
      server.closeAllConnections()
      return new Promise((resolve) => server.close(resolve))
    },
  }
}

if (import.meta.filename === process.argv[1]) {
  const { url } = await serve(Number(process.env.PORT ?? 3000))
  console.log(`Serving out/ at ${url}`)
}
