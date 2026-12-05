// Empacota as cenas de marco de nível do desktop numa página só, para o app Android (docs/adr/0083).
//
//   node scripts/build-level-scene.mjs
//
// Gera mobile/src/features/levels/lib/levelSceneHtml.generated.ts. Rode de novo quando as cenas do
// desktop (frontend/src/renderer/src/features/levels/lib) mudarem. Usa o esbuild do frontend
// (instalado com o Vite): precisa de `yarn` no frontend antes. Outra pasta com o esbuild (outro
// checkout): ESBUILD_FROM=/caminho/frontend node scripts/build-level-scene.mjs
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT } from './lib/run.mjs'

const from = process.env.ESBUILD_FROM ?? path.join(ROOT, 'frontend')
const require = createRequire(path.join(from, 'package.json'))
const esbuild = require('esbuild')

const entry = path.join(ROOT, 'frontend/src/renderer/src/features/levels/pages/levelSceneEmbed.tsx')
const out = path.join(ROOT, 'mobile/src/features/levels/lib/levelSceneHtml.generated.ts')

const result = await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome100',
  jsx: 'automatic',
  write: false,
  loader: { '.png': 'dataurl', '.gif': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  nodePaths: [path.join(from, 'node_modules')],
  logLevel: 'warning'
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"></head><body><div id="root"></div><script>${js}</script></body></html>`
mkdirSync(path.dirname(out), { recursive: true })
writeFileSync(
  out,
  `// GERADO por scripts/build-level-scene.mjs a partir das cenas do desktop: não edite à mão.\n/* eslint-disable */\nexport const LEVEL_SCENE_HTML = ${JSON.stringify(html)}\n`
)
console.log(`ok: ${path.relative(ROOT, out)} (${Math.round(html.length / 1024)} KB)`)
