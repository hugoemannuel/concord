// Porte do desktop (frontend/src/renderer/src/features/admin/lib/teamTools.test.ts).
import { TEAM_SHORTCUTS } from './teamTools'

it('os atalhos são os do desktop, na mesma ordem', () => {
  expect(TEAM_SHORTCUTS.map((s) => s.label)).toEqual(['Observabilidade', 'Propostas', 'Servidores de jogos', 'Revisão de plugins'])
  expect(TEAM_SHORTCUTS[1].to).toBe('/propostas')
})
