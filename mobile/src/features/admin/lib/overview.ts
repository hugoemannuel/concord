// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/overview.ts): mantenha os dois iguais.
import type { Overview } from '../api/admin'
import { countLabel, plural } from './format'

export interface Tile {
  label: string
  value: string
  hint?: string
}

const growth = (day: number, week: number): string =>
  `+${countLabel(day)} em 24 h · +${countLabel(week)} em 7 dias`

/** Os números da aba Visão geral, na ordem em que aparecem. */
export function overviewTiles(o: Overview): Tile[] {
  return [
    {
      label: 'Contas',
      value: countLabel(o.accounts.total),
      hint: growth(o.accounts.new_24h, o.accounts.new_7d)
    },
    { label: 'E-mail por confirmar', value: countLabel(o.accounts.unverified) },
    { label: 'Suspensas', value: countLabel(o.accounts.suspended) },
    { label: 'Online agora', value: countLabel(o.online_now) },
    {
      label: 'Em chamada agora',
      value: countLabel(o.in_call.people),
      hint: `em ${plural(o.in_call.calls, 'chamada', 'chamadas')}`
    },
    {
      label: 'Servidores',
      value: countLabel(o.servers.total),
      hint: growth(o.servers.new_24h, o.servers.new_7d)
    },
    { label: 'Mensagens nas últimas 24 h', value: countLabel(o.messages_24h) },
    { label: 'Versão do backend', value: o.backend_version || 'desconhecida' }
  ]
}
