import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { ServerReportTarget } from '../lib/reportMeta'

interface ReportServerLookItemProps {
  serverId: string
  /** O cartão como a pessoa o vê; trancado, não há o que denunciar. */
  card: { locked: boolean; name?: string; icon_url?: string | null }
  onReport: (target: ServerReportTarget) => void
}

/** Denunciar a imagem, a capa ou o nome, no "Perfil do servidor". O dono não vê. */
export function ReportServerLookItem({ serverId, card, onReport }: ReportServerLookItemProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServersStore((s) => s.servers.find((server) => server.id === serverId)?.owner_id)
  const { locked, name, icon_url: iconUrl } = card
  if (locked || !name || (ownerId && ownerId === meId)) return null
  return (
    <MenuList>
      <MenuItem
        icon="flag-outline"
        label="Denunciar imagem, capa ou nome"
        tone="danger"
        onPress={() => onReport({ kind: 'server', focus: 'look', serverId, name, iconUrl })}
      />
    </MenuList>
  )
}
