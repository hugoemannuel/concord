// Porte do desktop (frontend/src/renderer/src/features/admin/lib/teamTools.ts): os atalhos para as telas que o app tem.
import type { Href } from 'expo-router'
import { observabilityRoute, TEAM_PLUGINS_ROUTE } from '../../team/lib/teamArea'

export interface TeamShortcut {
  label: string
  description: string
  to: Href
}

export const TEAM_SHORTCUTS: TeamShortcut[] = [
  { label: 'Observabilidade', description: 'Lives, chamadas, servidor e erros.', to: observabilityRoute() },
  { label: 'Propostas', description: 'O quadro de propostas de melhorias.', to: '/propostas' },
  { label: 'Servidores de jogos', description: 'Os servidores de jogos e as sugestões de jogos.', to: '/servidores-de-jogos' },
  { label: 'Revisão de plugins', description: 'Os pedidos para a vitrine, as denúncias e tirar do ar.', to: TEAM_PLUGINS_ROUTE }
]
