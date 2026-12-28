// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/ruleFixture.ts): mantenha os dois iguais.
import type { BotRule } from '../api/rules'
import type { Places } from './places'

// Dados de mentira para os testes.

export const PLACES: Places = {
  serverId: 's1',
  serverName: 'Turma',
  channels: [
    { id: 'c1', name: 'geral' },
    { id: 'c2', name: 'boas-vindas' },
    { id: 'c3', name: 'regras' }
  ],
  roles: [
    { id: 'r1', name: 'Vip', position: 4, color: '#ff0000' },
    { id: 'r2', name: 'Jogador', position: 1 }
  ],
  botRole: { id: 'rb', position: 2 },
  roleOrder: ['r1', 'outro', 'rb', 'r2']
}

export const rule = (over: Partial<BotRule> = {}): BotRule => ({
  name: '',
  enabled: true,
  trigger: { type: 'member_join' },
  conditions: { channel_ids: [], role_ids: [], cooldown_seconds: 0 },
  actions: [{ type: 'send_message', channel_id: 'c1', content: 'Oi, {usuario}!' }],
  ...over
})
