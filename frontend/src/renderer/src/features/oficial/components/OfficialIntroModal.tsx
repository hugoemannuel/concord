import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { OfficialServer } from '../api/officialServer'
import { COMING_BACK } from '../lib/officialCopy'
import { answerIntro } from '../lib/answerIntro'
import { useOfficialServerStore } from '../store/officialServerStore'

const membersText = (count: number): string => (count === 1 ? '1 pessoa' : `${count.toLocaleString('pt-BR')} pessoas`)

/** O conteúdo da janela, sem o comportamento. */
export function OfficialIntroCard({ server, busy, onStay, onLeave }: {
  server: OfficialServer
  /** A escolha que está sendo enviada. */
  busy: 'stay' | 'leave' | null
  onStay: () => void
  onLeave: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <ServerIcon name={server.name} iconUrl={server.icon_url} size="xl" shape="xl" />
        <div className="min-w-0">
          <p className="truncate text-ds-md font-semibold text-strong">{server.name}</p>
          <p className="text-ds-sm text-muted">{membersText(server.member_count)}</p>
        </div>
      </div>
      <p className="text-ds-sm text-normal">
        Quem cria uma conta na Salinha já entra aqui. É o lugar para achar gente para jogar, tirar dúvidas e saber das novidades primeiro.
      </p>
      <p className="text-ds-sm text-muted">Se não for para você, pode sair agora. {COMING_BACK}</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onLeave} loading={busy === 'leave'} disabled={busy !== null}>
          Sair do servidor
        </Button>
        <Button onClick={onStay} loading={busy === 'stay'} disabled={busy !== null}>
          Continuar no servidor
        </Button>
      </div>
    </div>
  )
}

/**
 * A janela da primeira vez que a pessoa abre o servidor oficial. Fechar é
 * continuar: ela já está dentro, e sair fica sempre no menu do servidor.
 */
function OfficialIntroModal({ server }: { server: OfficialServer }): React.JSX.Element {
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'stay' | 'leave' | null>(null)
  const setIntroOpen = useOfficialServerStore((s) => s.setIntroOpen)
  useEffect(() => {
    setIntroOpen(true)
    return () => setIntroOpen(false)
  }, [setIntroOpen])

  const answer = async (choice: 'stay' | 'leave'): Promise<void> => {
    setBusy(choice)
    if (!(await answerIntro(server, choice === 'stay', navigate))) setBusy(null)
  }

  return (
    <Modal open title="Este é o servidor oficial da Salinha" onClose={busy ? undefined : () => void answer('stay')}>
      <OfficialIntroCard server={server} busy={busy} onStay={() => void answer('stay')} onLeave={() => void answer('leave')} />
    </Modal>
  )
}

export default OfficialIntroModal
