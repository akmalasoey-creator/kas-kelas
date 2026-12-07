import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

function collectDistFiles(dir, baseDir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectDistFiles(fullPath, baseDir))
    } else {
      const rel = '/' + path.relative(baseDir, fullPath).replace(/\\/g, '/')
      if (rel !== '/sw.js') {
        files.push(rel)
      }
    }
  }
  return files
}

function pwaPrecachePlugin() {
  let outDir = 'dist'
  return {
    name: 'casa-pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir || 'dist'
    },
    closeBundle() {
      const distPath = path.resolve(outDir)
      const swPath = path.join(distPath, 'sw.js')
      if (!fs.existsSync(swPath)) return

      const urls = ['/', ...collectDistFiles(distPath, distPath)]
      const uniqueUrls = Array.from(new Set(urls))
      const hash = crypto
        .createHash('sha256')
        .update(uniqueUrls.join('|') + ':' + Date.now())
        .digest('hex')
        .slice(0, 10)

      let swContent = fs.readFileSync(swPath, 'utf8')
      swContent = swContent.replace(
        /const CACHE_VERSION = '[^']+';/,
        `const CACHE_VERSION = 'casa-pwa-${hash}';`
      )
      swContent = swContent.replace(
        /const PRECACHE_URLS = \[[\s\S]*?\];/,
        `const PRECACHE_URLS = ${JSON.stringify(uniqueUrls, null, 2)};`
      )
      fs.writeFileSync(swPath, swContent, 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), pwaPrecachePlugin()],
})
