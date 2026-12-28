import { describe, expect, it } from 'vitest'
import { API_ONLY_TOOLS, TEAM_SHORTCUTS } from './teamTools'

describe('ferramentas do time', () => {
  it('os atalhos são telas do app', () => {
    expect(TEAM_SHORTCUTS.map((s) => s.to)).toEqual([
      '/observabilidade',
      '/proposals',
      '/melhorias/servidores-de-jogos',
      '/time/plugins'
    ])
  })
  it('o que é só pela API diz o método e a rota (e Eventos de XP saiu da lista)', () => {
    expect(API_ONLY_TOOLS.some((t) => t.label === 'Eventos de XP')).toBe(false)
    for (const tool of API_ONLY_TOOLS) {
      expect(tool.routes.length).toBeGreaterThan(0)
      for (const r of tool.routes) expect(r).toMatch(/^(GET|POST|PATCH|PUT|DELETE) \/api\//)
    }
  })
})
