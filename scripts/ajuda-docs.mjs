// Gera as páginas de site/ajuda (HTML e busca) a partir de docs/ajuda.
//
//   node scripts/ajuda-docs.mjs           # grava
//   node scripts/ajuda-docs.mjs --check   # só diz o que está velho (o teste faz o mesmo)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { outputs } from './lib/ajudaDocs/outputs.mjs'
import { ROOT } from './lib/run.mjs'

const DEST = path.join(ROOT, 'site/ajuda')

/** Os arquivos gravados que não batem com a fonte. */
export function stale() {
  const saved = (file) => (existsSync(file) ? readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : null)
  return Object.entries(outputs()).filter(([file, text]) => saved(path.join(DEST, file)) !== text)
}

function main() {
  const old = stale()
  if (process.argv.includes('--check')) {
    for (const [file] of old) console.log(`velho: site/ajuda/${file}`)
    process.exit(old.length ? 1 : 0)
  }
  for (const [file, text] of old) {
    const target = path.join(DEST, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, text)
    console.log(`site/ajuda/${file} (${Math.ceil(text.length / 1024)} KB)`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
