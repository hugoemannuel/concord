import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { SALINHAS_PATH } from '../lib/matches'

/** Duas salinhas ligadas por um VS: só decoração. */
function DuelArt(): React.JSX.Element {
  const room = (initial: string, tone: string): React.JSX.Element => (
    <span className={`flex size-16 items-center justify-center rounded-xl border-4 ${tone}`}>
      <span className="text-ds-lg font-bold text-strong">{initial}</span>
    </span>
  )
  return (
    <div aria-hidden="true" className="flex h-36 items-center justify-center gap-2 rounded-xl bg-primary px-4">
      {room('S', 'border-brand bg-brand/15')}
      <span className="h-1 w-8 rounded-full bg-brand sm:w-14" />
      <span className="flex size-10 items-center justify-center rounded-full border-2 border-strong bg-surface text-ds-xs font-bold text-strong">
        VS
      </span>
      <span className="h-1 w-8 rounded-full bg-success sm:w-14" />
      {room('T', 'border-success bg-success/15')}
    </div>
  )
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function SalinhasEmJogoAnnouncementContent({
  titleId,
  onClose,
  onOpen
}: AnnouncementContentProps & { titleId: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <DuelArt />
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          Chegou o Salinhas em Jogo
        </h2>
        <p className="text-ds-sm text-secondary">
          Falta gente pro time? Publique as vagas e jogadores de outros servidores completam. Quer medir forças? Lance um
          desafio e outra salinha aceita. Quem confirma recebe na DM um link para entrar direto na call.
        </p>
      </div>
      <div className="flex flex-col gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3">
        <p className="text-ds-sm text-normal">
          <strong className="text-warning">Já vem ativado em todos os servidores.</strong>
        </p>
        <p className="text-ds-sm text-normal">
          Administra um servidor e prefere ficar de fora? É só desativar nas configurações dele. O servidor deixa de
          publicar e de aparecer para os outros.
        </p>
        <p className="text-ds-xs text-muted">Configurações do servidor › Salinhas em Jogo</p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="w-full sm:w-auto" onClick={() => onOpen(SALINHAS_PATH)}>
          Ver as partidas
        </Button>
        <Button variant="contrast" className="w-full sm:w-auto" onClick={onClose}>
          Entendi
        </Button>
      </div>
    </div>
  )
}

/** Anúncio do Salinhas em Jogo (#829), uma vez por aparelho (ADR 0092). */
function SalinhasEmJogoAnnouncement(props: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  return (
    <Modal open labelledBy={titleId} onClose={props.onClose}>
      <SalinhasEmJogoAnnouncementContent titleId={titleId} {...props} />
    </Modal>
  )
}

export default SalinhasEmJogoAnnouncement
