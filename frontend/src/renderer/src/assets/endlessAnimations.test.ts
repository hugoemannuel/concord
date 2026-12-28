import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Animação sem fim só pode mexer no que a placa de vídeo faz sozinha. Qualquer outra
// propriedade (posição do fundo, clip-path, visibility...) redesenha a página a cada quadro:
// num servidor grande, os nomes animados sozinhos tomavam 12% de um núcleo com o app parado.
const ON_THE_GPU = new Set(['opacity', 'transform', 'translate', 'scale', 'rotate'])
/** Terminam, mas duram muitos segundos. */
const LONG = ['natal-gift-toss']
/** As que ainda redesenham: só em telas passageiras, numa coisa só, ou com o mouse em cima. */
const KNOWN = [
  'boost-glitch',
  'boost-pulse',
  'level-legendary',
  'mythic-pan',
  'mythic-sweep',
  'name-fire',
  'name-rainbow',
  'name-shimmer',
  'pt-spin',
  'rt-balanca',
  'xp-bar-pulse'
]

const root = join(__dirname, '..')
const css = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))
  .join('\n')

/** Nome da animação → propriedades que ela mexe. */
function keyframes(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const { 1: name, index } of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    let end = css.indexOf('{', index) + 1
    for (let depth = 1; depth > 0; end++) depth += { '{': 1, '}': -1 }[css[end]] ?? 0
    const body = css.slice(css.indexOf('{', index) + 1, end)
    found.set(name, [...new Set([...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]))])
  }
  return found
}

describe('nomes animados', () => {
  it('em repouso, nenhum redesenha: o degradê só corre com o mouse em cima ou no cartão', () => {
    const names = readFileSync(join(__dirname, 'nameStyle.css'), 'utf8')
    const running = [...names.matchAll(/^\s*(--name-run|animation): (name-(?:rainbow|fire|shimmer)) /gm)]
    expect(running.map((m) => `${m[1]} ${m[2]}`)).toEqual([
      '--name-run name-rainbow',
      'animation name-rainbow',
      '--name-run name-rainbow',
      '--name-run name-fire',
      '--name-run name-shimmer'
    ])
  })
})

describe('animações sem fim', () => {
  it('só mexem no que a placa de vídeo faz sozinha', () => {
    const all = keyframes()
    const endless = [...css.matchAll(/:\s*([^:;{}]*\binfinite\b[^;{}]*)/g)]
      .flatMap((m) => m[1].split(','))
      .filter((part) => part.includes('infinite'))
      .flatMap((part) => part.split(/\s+/).filter((word) => all.has(word)))
    const heavy = [...new Set([...endless, ...LONG])].filter((name) =>
      all.get(name)!.some((prop) => !ON_THE_GPU.has(prop) && prop !== 'animation-timing-function')
    )
    expect(endless.length).toBeGreaterThan(30)
    expect(heavy.sort()).toEqual(KNOWN)
  })
})
