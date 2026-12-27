import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { SparkleIcon } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { openMcpSetup } from '../lib/openMcpSetup'

/** O pedido e a resposta da IA: só decoração. */
function ChatArt(): React.JSX.Element {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5 rounded-xl bg-primary p-4">
      <span className="max-w-[85%] self-end rounded-xl bg-brand px-3 py-2 text-ds-sm text-white">
        Crie um servidor para a minha turma, com canais de jogos e de música
      </span>
      <span className="flex max-w-[85%] items-center gap-2 self-start rounded-xl bg-surface px-3 py-2 text-ds-sm text-strong">
        <SparkleIcon size={16} className="shrink-0 text-brand" />
        Pronto, seu servidor está no ar!
      </span>
    </div>
  )
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function McpAnnouncementContent({
  titleId,
  onClose,
  onSetup
}: {
  titleId: string
  onClose: () => void
  onSetup: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <ChatArt />
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          Sua IA agora cria e configura seus servidores
        </h2>
        <p className="text-ds-sm text-secondary">
          Fale para a sua IA, como o Claude ou o ChatGPT, se conectar na Salinha e comece a pedir: criar servidores,
          canais e cargos, e deixar tudo do seu jeito.
        </p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
          Agora não
        </Button>
        <Button variant="contrast" className="w-full sm:w-auto" onClick={onSetup}>
          Ver como conectar
        </Button>
      </div>
    </div>
  )
}

export const MCP_ANNOUNCEMENT_ID = 'ia-cria-servidores'

/** Anúncio da IA ligada à conta (ADR 0130), uma vez por aparelho (ADR 0092). */
function McpAnnouncement({ onClose }: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  const setup = (): void => {
    onClose()
    openMcpSetup()
  }
  return (
    <Modal open labelledBy={titleId} onClose={onClose}>
      <McpAnnouncementContent titleId={titleId} onClose={onClose} onSetup={setup} />
    </Modal>
  )
}

export default McpAnnouncement
