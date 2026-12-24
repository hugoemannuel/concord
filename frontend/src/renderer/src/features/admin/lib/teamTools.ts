// Seção "Ferramentas do time" da visão geral: atalhos para as telas que o time
// já tem e o que ainda só existe pela API (rotas conferidas nos routes.go).

export interface TeamShortcut {
  label: string
  description: string
  to: string
}

export const TEAM_SHORTCUTS: TeamShortcut[] = [
  {
    label: 'Observabilidade',
    description: 'Lives, chamadas, servidor e erros.',
    to: '/observabilidade'
  },
  { label: 'Propostas', description: 'O quadro de propostas de melhorias.', to: '/proposals' },
  {
    label: 'Servidores de jogos',
    description: 'Os servidores de jogos e as sugestões de jogos.',
    to: '/melhorias/servidores-de-jogos'
  },
  {
    label: 'Revisão de plugins',
    description: 'Os pedidos para a vitrine, as denúncias e tirar do ar.',
    to: '/time/plugins'
  }
]

export interface ApiOnlyTool {
  label: string
  routes: string[]
}

export const API_ONLY_TOOLS: ApiOnlyTool[] = [
  { label: 'Eventos de XP', routes: ['POST /api/xp-events', 'DELETE /api/xp-events/active'] }
]
