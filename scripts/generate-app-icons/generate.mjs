// Gera as variações do ícone do app a partir do frontend/build/icon.svg.
//   node scripts/generate-app-icons/generate.mjs     (precisa do rsvg-convert, do librsvg)
// O resultado é versionado: só rode de novo ao mudar variants.mjs ou o icon.svg.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VARIANTS, variantSvg } from './variants.mjs'

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend')
// Renderer: a grade de Aparência e o favicon. Resources: janela e bandeja do desktop.
const ASSETS = path.join(FRONTEND, 'src/renderer/src/assets/app-icons')
const RESOURCES = path.join(FRONTEND, 'resources/app-icons')

const png = (svg, size, out) => execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), '-o', out, svg])

const base = readFileSync(path.join(FRONTEND, 'build/icon.svg'), 'utf8')
mkdirSync(ASSETS, { recursive: true })
for (const [id, variant] of Object.entries(VARIANTS)) {
  const svg = path.join(ASSETS, `${id}.svg`)
  writeFileSync(svg, variantSvg(base, variant))
  png(svg, 32, path.join(ASSETS, `${id}-32.png`))
  // A padrão já está em resources/ (icon.png, tray.png e tray-2x.png).
  if (id === 'padrao') continue
  const dir = path.join(RESOURCES, id)
  mkdirSync(dir, { recursive: true })
  png(svg, 256, path.join(dir, 'icon.png'))
  png(svg, 32, path.join(dir, 'tray.png'))
  png(svg, 64, path.join(dir, 'tray-2x.png'))
}
console.log(`${Object.keys(VARIANTS).length} ícones gerados`)
