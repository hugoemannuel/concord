import Button from '../../../shared/ui/Button'
import { FlagIcon } from '../../../shared/ui/icons'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useReportModalStore } from '../store/reportModalStore'

interface ReportServerLookButtonProps {
  serverId: string
  name: string
  iconUrl?: string | null
  /** Antes de abrir a denúncia (fecha a janela em que o botão está). */
  onOpen?: () => void
}

/** Denunciar a imagem, a capa ou o nome, no "Perfil do servidor". O dono não vê. */
function ReportServerLookButton({
  serverId,
  name,
  iconUrl,
  onOpen
}: ReportServerLookButtonProps): React.JSX.Element | null {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServerStore((s) => s.servers.find((server) => server.id === serverId)?.owner_id)
  if (ownerId && ownerId === meId) return null
  return (
    <Button
      size="sm"
      variant="ghost"
      icon={FlagIcon}
      onClick={() => {
        onOpen?.()
        useReportModalStore.getState().openServer({ focus: 'look', serverId, name, iconUrl })
      }}
      className="w-full justify-center text-danger hover:bg-danger/10"
    >
      Denunciar imagem, capa ou nome
    </Button>
  )
}

export default ReportServerLookButton
