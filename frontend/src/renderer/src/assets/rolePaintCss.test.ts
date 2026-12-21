import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, 'nameStyle.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
/** O corpo da regra cujos seletores incluem `selector` (a primeira depois de `from`). */
const rule = (selector: string, from = 0): string => {
  const at = css.indexOf(selector, from)
  return at < 0 ? '' : css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at))
}

describe('degradê do cargo (.role-paint)', () => {
  it('parado por padrão; anda no hover ou no foco', () => {
    expect(rule('\n.role-paint {')).not.toContain('animation')
    expect(rule('.role-paint:hover')).toContain('animation: name-rainbow')
  })

  it('tema claro usa as cores do fundo claro; por cima de vídeo, as do escuro', () => {
    expect(rule("[data-scheme='light'] .role-paint")).toContain('var(--role-light)')
    expect(rule('.on-media .role-paint')).toContain('var(--role-dark)')
    expect(css.indexOf('.on-media .role-paint')).toBeGreaterThan(
      css.indexOf("[data-scheme='light'] .role-paint")
    )
  })

  it('"reduzir movimento" para também o hover e o foco', () => {
    const reduced = css.indexOf('@media (prefers-reduced-motion: reduce)')
    expect(rule('.role-paint:hover', reduced)).toContain('animation: none')
  })

  it('sem mask nem filter: a lista é longa', () => {
    expect(rule('\n.role-paint {')).not.toMatch(/mask|filter/)
  })
})
