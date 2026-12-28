// Empacota as cenas de subida de nível do desktop em páginas, para o app Android (docs/adr/0083).
//
//   node scripts/build-level-scene.mjs            # todas
//   node scripts/build-level-scene.mjs servidor   # só uma (pessoa | servidor)
//
// Gera mobile/src/features/{levels/lib/levelSceneHtml,serverlevel/lib/serverSceneHtml}.generated.ts. Rode de
// novo quando as cenas do desktop (frontend/src/renderer/src/features/{levels,serverlevel}/lib) mudarem. Usa o esbuild do frontend
// (instalado com o Vite): precisa de `yarn` no frontend antes. Outra pasta com o esbuild (outro
// checkout): ESBUILD_FROM=/caminho/frontend node scripts/build-level-scene.mjs
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT } from './lib/run.mjs'

const from = process.env.ESBUILD_FROM ?? path.join(ROOT, 'frontend')
const require = createRequire(path.join(from, 'package.json'))
const esbuild = require('esbuild')

const FEATURES = path.join(ROOT, 'frontend/src/renderer/src/features')
const PAGES = {
  pessoa: { entry: 'levels/pages/levelSceneEmbed.tsx', out: 'levels/lib/levelSceneHtml.generated.ts', name: 'LEVEL_SCENE_HTML' },
  servidor: { entry: 'serverlevel/pages/serverSceneEmbed.ts', out: 'serverlevel/lib/serverSceneHtml.generated.ts', name: 'SERVER_SCENE_HTML' }
}

const bundle = async (entry) => {
  const result = await esbuild.build({
    entryPoints: [path.join(FEATURES, entry)],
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
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"></head><body><div id="root"></div><script>${js}</script></body></html>`
}

for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(PAGES)) {
  const { entry, out, name } = PAGES[id]
  const html = await bundle(entry)
  const file = path.join(ROOT, 'mobile/src/features', out)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, `// GERADO por scripts/build-level-scene.mjs a partir das cenas do desktop: não edite à mão.\n/* eslint-disable */\nexport const ${name} = ${JSON.stringify(html)}\n`)
  console.log(`ok: ${path.relative(ROOT, file)} (${Math.round(html.length / 1024)} KB)`)
}
