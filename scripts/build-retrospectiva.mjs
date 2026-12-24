// Empacota a Retrospectiva do desktop numa página só, para o app Android (docs/adr/0133).
//
//   node scripts/build-retrospectiva.mjs
//
// Gera, em mobile/src/features/retrospectiva/lib, a página (retroHtml.generated.ts) e a arte grande dos badges
// (retroBadges.generated.ts). Rode de novo quando as telas do desktop
// (frontend/src/renderer/src/features/retrospectiva) mudarem. Usa o Vite do frontend: precisa de `yarn` nele antes.
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT } from './lib/run.mjs'

const FRONTEND = path.join(ROOT, 'frontend')
const SRC = path.join(FRONTEND, 'src/renderer/src')
const FEATURE = path.join(SRC, 'features/retrospectiva')
const OUT = path.join(ROOT, 'mobile/src/features/retrospectiva/lib')
const require = createRequire(path.join(FRONTEND, 'package.json'))
const load = async (name) => {
  const mod = await import(pathToFileURL(require.resolve(name)).href)
  return mod.default?.default ?? mod.default ?? mod
}

/** O que a página troca: aqui não há navegador para salvar nem sessão para buscar imagem. */
const SWAPS = [
  [/\/shareImage$/, path.join(FEATURE, 'lib/shareImageEmbed.ts')],
  [/\/levels\/lib\/badgeArt$/, path.join(FEATURE, 'lib/badgeArtEmbed.ts')],
  [/\/emojis\/components\/ReactionEmoji$/, path.join(FEATURE, 'components/ReactionEmojiEmbed.tsx')]
]

const embed = {
  name: 'retrospectiva-embed',
  enforce: 'pre',
  resolveId(source, importer = '') {
    if (importer.includes('Embed')) return null
    return SWAPS.find(([from]) => from.test(source))?.[1] ?? null
  },
  // As artes dos títulos vão dentro da página (no app web cada uma é um arquivo).
  transform: (code, id) => (id.includes('titleLook') ? code.replace('?no-inline', '?inline') : null)
}

async function bundle() {
  const { build } = await import(pathToFileURL(path.join(FRONTEND, 'node_modules/vite/dist/node/index.js')).href)
  const [react, tailwindcss] = await Promise.all([load('@vitejs/plugin-react'), load('@tailwindcss/vite')])
  const { output } = [
    await build({
      configFile: false,
      root: FRONTEND,
      publicDir: false,
      logLevel: 'warn',
      plugins: [embed, react(), tailwindcss()],
      define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.VITE_APP_TARGET': '"web"' },
      build: {
        write: false,
        target: 'chrome100',
        cssCodeSplit: false,
        assetsInlineLimit: Number.MAX_SAFE_INTEGER,
        lib: { entry: path.join(FEATURE, 'pages/retrospectivaEmbed.tsx'), formats: ['iife'], name: 'retro', fileName: 'retro' }
      }
    })
  ].flat()[0]
  const css = output.filter((o) => o.fileName.endsWith('.css')).map((o) => o.source).join('\n')
  const js = output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n')
  const extra = output.filter((o) => o.type !== 'chunk' && !o.fileName.endsWith('.css'))
  if (extra.length > 0) throw new Error(`ficou de fora da página: ${extra.map((o) => o.fileName).join(', ')}`)
  return `<!DOCTYPE html><html lang="pt-BR" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"><style>${css.replace(/<\/style/gi, '<\\/style')}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
}

function badges() {
  const dir = path.join(SRC, 'assets/badges')
  const files = readdirSync(dir).filter((f) => f.endsWith('.webp') && !f.endsWith('-64.webp'))
  return Object.fromEntries(files.map((f) => [f.slice(0, -'.webp'.length), readFileSync(path.join(dir, f)).toString('base64')]))
}

const HEAD = '// GERADO por scripts/build-retrospectiva.mjs a partir do desktop: não edite à mão.\n/* eslint-disable */\n'
const save = (name, code) => {
  writeFileSync(path.join(OUT, name), HEAD + code)
  console.log(`ok: ${name} (${Math.round(code.length / 1024)} KB)`)
}

mkdirSync(OUT, { recursive: true })
save('retroHtml.generated.ts', `export const RETRO_HTML = ${JSON.stringify(await bundle())}\n`)
save('retroBadges.generated.ts', `/** Arte de 256 px (webp em base64) por "<categoria>-<tier>". */\nexport const RETRO_BADGES: Record<string, string> = ${JSON.stringify(badges())}\n`)
