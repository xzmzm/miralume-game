// The same source produces a portable single file and a small, cacheable
// Cloudflare Pages site. Only esbuild outputs and the files listed here ship.
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { join, relative, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url))
const serve = process.argv.includes('--serve')
const read = (file) => readFile(join(root, file), 'utf8')
const output = join(root, 'dist')
const size = (bytes) => (bytes / 1048576).toFixed(2) + ' MiB'

// Keep the small HTML shell free of injected scripts on proxied domains.
// Leave compression enabled on the much larger JS, CSS and other assets.
const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/index.html
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/404.html
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`

async function bundle(offline) {
  const [result, template, license, credits, fontLicense, decoderLicense] = await Promise.all([
    build({
      absWorkingDir: root,
      entryPoints: { game: 'src/main.ts', canyon: 'src/style.css' },
      bundle: true,
      outdir: output,
      write: false,
      platform: 'browser',
      format: 'iife',
      target: 'es2022',
      minify: !serve,
      legalComments: 'inline',
      entryNames: 'assets/[name]-[hash]',
      assetNames: 'assets/[name]-[hash]',
      publicPath: '/',
      loader: {
        '.glsl': 'text',
        '.webp': offline ? 'dataurl' : 'file',
        '.woff2': offline ? 'dataurl' : 'file',
        '.mp3': offline ? 'binary' : 'file',
        '.wasm': offline ? 'binary' : 'file',
      },
    }),
    read('src/game.html'),
    read('node_modules/three/LICENSE'),
    read('assets/CREDITS.md'),
    read('assets/NotoSerifSC-OFL.txt'),
    read('node_modules/minimp3-wasm/LICENSE'),
  ])
  const attribution = ['Three.js', license, credits, fontLicense, 'minimp3-wasm', decoderLicense].join('\n\n')
  const files = new Map(
    result.outputFiles.map((file) => [
      relative(output, file.path).replaceAll('\\', '/'),
      Buffer.from(file.contents),
    ]),
  )
  const find = (suffix) => [...files.keys()].find((name) => name.endsWith(suffix))
  const js = find('.js')
  const css = find('.css')
  const html = (styles, app) =>
    template
      .trim()
      .replace(/>\s+</g, '><')
      .replace('<!--STYLE-->', () => styles)
      .replace('<!--APP-->', () => app)
  if (offline) {
    const source = files.get(js).toString().replaceAll('</script', '<\\/script')
    const page = html(
      '<!--\n' + attribution.replaceAll('--', '—') + '\n-->\n<style>' + files.get(css) + '</style>',
      '<script>' + source + '</script>',
    )
    return new Map([['Miralume.html', Buffer.from(page)]])
  }
  const preloads = [...files.keys()]
    .filter((path) => /\/cliff(-n)?-[A-Z0-9]+\.webp$/.test(path))
    .map((path) => '<link rel="preload" as="image" crossorigin href="/' + path + '">')
    .join('')
  const page = html(
    '<link rel="stylesheet" href="/' + css + '">' + preloads + '<link rel="license" href="/credits.txt">',
    '<script defer src="/' + js + '"></script>',
  )
  files.set('index.html', Buffer.from(page))
  files.set('_headers', Buffer.from(headers))
  files.set('credits.txt', Buffer.from(attribution))
  files.set(
    '404.html',
    Buffer.from(
      '<!doctype html><meta charset="utf-8"><title>Miralume</title><a href="/">Miralume Canyon · 映光峡谷</a>',
    ),
  )
  return files
}

async function publishFiles(folder, files) {
  await Promise.all(
    [...files].map(async ([name, contents]) => {
      const file = join(folder, name)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, contents)
    }),
  )
}
if (!serve) {
  if (!process.argv.includes('--web')) {
    const files = await bundle(true)
    await publishFiles(output, files)
    console.log('Built dist/Miralume.html', size(files.get('Miralume.html').length))
  }
  if (!process.argv.includes('--offline')) {
    const files = await bundle(false)
    // One directory per release. Stale hashed files from an earlier build
    // cannot be included by the recursive Pages uploader.
    const hash = createHash('sha256')
    for (const name of [...files.keys()].sort()) hash.update(name).update(files.get(name))
    const dir = join(output, 'web', hash.digest('hex').slice(0, 12))
    await publishFiles(dir, files)
    const bytes = [...files.values()].reduce((sum, data) => sum + data.length, 0)
    console.log(
      'Pages site',
      files.get('index.html').length,
      'bytes HTML,',
      size(bytes),
      'including all optional assets',
    )
    console.log(relative(root, dir))
  }
} else {
  const port = Number(process.env.PORT || 5173)
  if (port === 8000) throw Error('Choose an unused port other than 8000.')
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.woff2': 'font/woff2',
    '.webp': 'image/webp',
    '.mp3': 'audio/mpeg',
    '.wasm': 'application/wasm',
    '.txt': 'text/plain; charset=utf-8',
  }
  let files
  const preview = process.argv.indexOf('--preview')
  createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, 'http://localhost').pathname
      const name = pathname === '/' ? 'index.html' : pathname.slice(1)
      let data
      if (preview !== -1) {
        // Preview the exact release directory. Never serve the workspace.
        if (/^(?:index\.html|credits\.txt|assets\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.[a-zA-Z0-9]+)$/.test(name))
          data = await readFile(join(process.argv[preview + 1], name)).catch(() => undefined)
      } else {
        if (name === 'index.html' || !files) files = await bundle(false)
        data = files.get(name)
      }
      if (!data || !types[extname(name)]) return res.writeHead(404).end()
      const cached = preview !== -1 && name.startsWith('assets/')
      res.writeHead(200, {
        'Content-Type': types[extname(name)],
        'Content-Length': data.length,
        'Cache-Control': cached ? 'public, max-age=31536000, immutable' : 'no-store',
      })
      res.end(data)
    } catch (error) {
      res.writeHead(500).end(String(error))
    }
  }).listen(port, '127.0.0.1', () => console.log('Miralume at http://127.0.0.1:' + port))
}
