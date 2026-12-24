// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/installedView.ts): mantenha os dois iguais.
import type { InstalledBot } from '../api/bots'

interface MemberName {
  user_id: string
  username?: string
  display_name?: string
  nickname?: string | null
}

/** "Adicionado por Bia em 23/12/2026". */
export function installedLine(item: InstalledBot, members: MemberName[]): string {
  const who = members.find((m) => m.user_id === item.installed_by)
  const name = who?.nickname || who?.display_name || who?.username || 'alguém que já saiu'
  return `Adicionado por ${name} em ${new Date(item.installed_at).toLocaleDateString('pt-BR')}`
}
