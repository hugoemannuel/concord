import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { CrownIcon, EyeOffIcon } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { HIDDEN_SERVER_NAME, SERVER_RANKING_PATH } from '../lib/serverRanking'

/** Pódio desenhado (2º, 1º, 3º oculto): só decoração. */
function PodiumArt(): React.JSX.Element {
  return (
    <div aria-hidden="true" className="flex h-36 items-end justify-center gap-3 rounded-xl bg-primary px-4">
      <div className="flex flex-col items-center gap-1.5">
        <span className="flex size-10 items-center justify-center rounded-xl bg-success-strong text-ds-md font-bold text-white">G</span>
        <span className="flex h-10 w-16 items-center justify-center rounded-t-lg bg-fg/10 font-bold text-secondary">2</span>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <CrownIcon className="size-6 text-warning" />
        <span className="flex size-12 items-center justify-center rounded-xl bg-brand text-ds-lg font-bold text-white">S</span>
        <span className="flex h-14 w-20 items-center justify-center rounded-t-lg bg-fg/15 text-ds-lg font-bold text-warning">1</span>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-muted">
          <EyeOffIcon className="size-5" />
        </span>
        <span className="flex h-8 w-16 items-center justify-center rounded-t-lg bg-fg/5 font-bold text-secondary">3</span>
      </div>
    </div>
  )
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function ServerRankingAnnouncementContent({
  titleId,
  onClose,
  onOpen
}: AnnouncementContentProps & { titleId: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <PodiumArt />
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          Chegou o rank global de servidores
        </h2>
        <p className="text-ds-sm text-secondary">
          Agora os servidores da Salinha também têm um placar. A posição vem do nível do servidor, que sobe com a
          atividade dos membros: mensagens, calls, lives e gente nova.
        </p>
      </div>
      <div className="flex flex-col gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3">
        <p className="text-ds-sm text-normal">
          <strong className="text-warning">Já vem ativado em todos os servidores, com nome e ícone visíveis.</strong>
        </p>
        <p className="text-ds-sm text-normal">
          Administra um servidor e prefere esconder? É só desativar nas configurações dele. O servidor continua no
          rank, mas aparece como <strong>{HIDDEN_SERVER_NAME}</strong>.
        </p>
        <p className="text-ds-xs text-muted">Configurações do servidor › Rank global</p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="w-full sm:w-auto" onClick={() => onOpen(SERVER_RANKING_PATH)}>
          Ver o rank
        </Button>
        <Button className="w-full sm:w-auto" onClick={onClose}>
          Entendi
        </Button>
      </div>
    </div>
  )
}

/** Anúncio do rank global de servidores (#756), uma vez por aparelho. */
function ServerRankingAnnouncement(props: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  return (
    <Modal open labelledBy={titleId} onClose={props.onClose}>
      <ServerRankingAnnouncementContent titleId={titleId} {...props} />
    </Modal>
  )
}

export default ServerRankingAnnouncement
