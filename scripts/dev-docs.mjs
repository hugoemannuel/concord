// Gera as páginas de site/dev (HTML, texto, llms.txt e busca) a partir de docs/dev e do código.
//
//   node scripts/dev-docs.mjs           # grava
//   node scripts/dev-docs.mjs --check   # só diz o que está velho (o teste faz o mesmo)
//
// A referência sai do openapi.json. Mudou uma rota? Antes, em backend/:
//   go run ./cmd openapi > ../site/dev/openapi.json
// Precisa do frontend instalado (yarn em frontend/): usa o esbuild dele para ler os textos do app.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { outputs } from './lib/devDocs/outputs.mjs'
import { ROOT } from './lib/run.mjs'

const DEST = path.join(ROOT, 'site/dev')

/** Os arquivos gravados que não batem com a fonte. */
export async function stale() {
  const saved = (file) => (existsSync(file) ? readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : null)
  return Object.entries(await outputs()).filter(([file, text]) => saved(path.join(DEST, file)) !== text)
}

async function main() {
  const old = await stale()
  if (process.argv.includes('--check')) {
    for (const [file] of old) console.log(`velho: site/dev/${file}`)
    process.exit(old.length ? 1 : 0)
  }
  for (const [file, text] of old) {
    const target = path.join(DEST, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, text)
    console.log(`site/dev/${file} (${Math.ceil(text.length / 1024)} KB)`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
