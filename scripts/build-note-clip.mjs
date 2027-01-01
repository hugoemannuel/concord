// Empacota o cortador da música da nota do desktop numa página, para o app Android (docs/adr/0165).
//
//   node scripts/build-note-clip.mjs            # grava
//   node scripts/build-note-clip.mjs --check    # só diz se está velho (o teste faz o mesmo)
//
// Gera mobile/src/features/noteMusic/lib/noteClipHtml.generated.ts. Rode de novo quando
// frontend/src/renderer/src/features/noteMusic/{lib/clip,pages} mudar. Usa o esbuild do frontend
// (precisa de `yarn` lá antes; outro checkout: ESBUILD_FROM=/caminho/frontend).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT } from './lib/run.mjs'

const from = process.env.ESBUILD_FROM ?? path.join(ROOT, 'frontend')
const ENTRY = path.join(ROOT, 'frontend/src/renderer/src/features/noteMusic/pages/noteClipEmbed.ts')
export const OUT = path.join(ROOT, 'mobile/src/features/noteMusic/lib/noteClipHtml.generated.ts')

/** O arquivo gerado, a partir do código de agora. */
export async function noteClipSource() {
  const esbuild = createRequire(path.join(from, 'package.json'))('esbuild')
  const result = await esbuild.build({
    entryPoints: [ENTRY],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'chrome100',
    write: false,
    logLevel: 'warning'
  })
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').trim()
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${js}</script></body></html>`
  return `// GERADO por scripts/build-note-clip.mjs a partir do cortador do desktop: não edite à mão.\n/* eslint-disable */\nexport const NOTE_CLIP_HTML = ${JSON.stringify(html)}\n`
}

/** O arquivo gravado é o do código de agora? (checkout do Windows é CRLF) */
export async function isFresh() {
  return existsSync(OUT) && readFileSync(OUT, 'utf8').replaceAll('\r\n', '\n') === (await noteClipSource())
}

async function main() {
  if (process.argv.includes('--check')) {
    const fresh = await isFresh()
    if (!fresh) console.log(`velho: ${path.relative(ROOT, OUT)}`)
    process.exit(fresh ? 0 : 1)
  }
  const source = await noteClipSource()
  mkdirSync(path.dirname(OUT), { recursive: true })
  writeFileSync(OUT, source)
  console.log(`ok: ${path.relative(ROOT, OUT)} (${Math.round(source.length / 1024)} KB)`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
