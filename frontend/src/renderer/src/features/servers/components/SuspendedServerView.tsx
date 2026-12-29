import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { BanIcon } from '../../../shared/ui/icons'
import SectionHeader from '../../../shared/ui/SectionHeader'
import ServerIcon from '../../../shared/ui/ServerIcon'
import { useAuthStore } from '../../auth/store/authStore'
import type { Server } from '../api/servers'
import { useServerStore } from '../store/serverStore'

export interface SuspendedServerContentProps {
  server: Server
  canLeave: boolean
  leaving: boolean
  onLeave: () => void
}

/** Conteúdo puro da tela de servidor suspenso, testável sem store nem router. */
export function SuspendedServerContent({
  server,
  canLeave,
  leaving,
  onLeave
}: SuspendedServerContentProps): React.JSX.Element {
  const reason = server.suspended_reason?.trim() || 'Nenhum motivo informado.'
  return (
    <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-4 sm:p-6">
      <section
        aria-labelledby="suspended-server-title"
        className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-subtle bg-surface p-5 shadow-sm sm:p-6"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            <ServerIcon name={server.name} iconUrl={server.icon_url} size="lg" />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-danger text-white shadow-md"
            >
              <BanIcon size={12} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="break-words text-ds-sm font-medium text-muted">{server.name}</p>
            <h1 id="suspended-server-title" className="text-ds-lg font-bold text-strong">
              Este servidor foi suspenso
            </h1>
          </div>
        </div>

        <p className="text-ds-sm text-normal">
          O acesso a este servidor foi bloqueado pela equipe da Salinha.
        </p>

        <div className="flex flex-col gap-1 rounded-lg border border-subtle bg-fg/5 p-3">
          <SectionHeader as="p">Motivo</SectionHeader>
          <p className="break-words text-ds-sm text-strong">{reason}</p>
        </div>

        <p className="text-ds-xs text-muted">
          Se o servidor for reativado pela equipe, os canais e as mensagens voltam ao normal.
        </p>

        {canLeave && (
          <div className="flex justify-end pt-1">
            <Button
              variant="danger"
              size="md"
              loading={leaving}
              onClick={onLeave}
              className="w-full sm:w-auto"
            >
              Sair do servidor
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}

/** Tela exibida ao membro quando abre um servidor suspenso pela equipe da Salinha. */
export default function SuspendedServerView({ server }: { server: Server }): React.JSX.Element {
  const navigate = useNavigate()
  const myId = useAuthStore((s) => s.user?.id ?? null)
  const leaveServer = useServerStore((s) => s.leaveServer)
  const [leaving, setLeaving] = useState(false)

  const canLeave = Boolean(myId) && server.owner_id !== myId

  const handleLeave = async (): Promise<void> => {
    if (leaving) return
    setLeaving(true)
    try {
      await leaveServer(server.id)
      showToast.info(`Você saiu de ${server.name}.`)
      navigate('/')
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível sair do servidor.'))
      setLeaving(false)
    }
  }

  return (
    <SuspendedServerContent
      server={server}
      canLeave={canLeave}
      leaving={leaving}
      onLeave={() => void handleLeave()}
    />
  )
}
