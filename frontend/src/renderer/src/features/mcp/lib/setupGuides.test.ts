import { describe, expect, it } from 'vitest'
import { setupGuides } from './setupGuides'

const URL_ = 'https://app-salinha.bhrx.com.br/mcp'
const guides = setupGuides(URL_)
const codeOf = (id: string): string =>
  guides
    .find((g) => g.id === id)
    ?.steps.map((s) => s.code ?? '')
    .join('') ?? ''

describe('passo a passo por programa', () => {
  it('um guia para cada programa, todos com passos', () => {
    expect(guides.map((g) => g.label)).toEqual([
      'Claude',
      'Claude Code',
      'ChatGPT',
      'Cursor',
      'VS Code'
    ])
    for (const g of guides) expect(g.steps.length).toBeGreaterThan(1)
  })

  it('o comando do Claude Code vai pronto', () => {
    expect(codeOf('claude-code')).toBe(
      `claude mcp add --transport http --scope user salinha ${URL_}`
    )
  })

  it('o JSON do Cursor e o do VS Code são válidos e apontam para o endereço', () => {
    expect(JSON.parse(codeOf('cursor'))).toEqual({ mcpServers: { salinha: { url: URL_ } } })
    expect(JSON.parse(codeOf('vscode'))).toEqual({
      servers: { salinha: { type: 'http', url: URL_ } }
    })
  })
})
