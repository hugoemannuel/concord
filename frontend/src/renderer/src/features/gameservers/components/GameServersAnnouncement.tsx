import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { GamepadIcon } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { GAME_SERVERS_PATH } from '../../improvements/lib/hub'
import GameSuggestionBox from './GameSuggestionBox'

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). Enviar não fecha: o agradecimento aparece aqui. */
export function GameServersAnnouncementContent({
  titleId,
  onClose,
  onOpen
}: AnnouncementContentProps & { titleId: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <div aria-hidden="true" className="flex h-24 items-center justify-center rounded-xl bg-primary text-brand">
        <GamepadIcon className="size-12" />
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          A Salinha agora tem servidores de jogos
        </h2>
        <p className="text-ds-sm text-secondary">
          Já dá para jogar Minecraft e Terraria nos servidores da Salinha. E é só o começo: vamos colocar mais jogos.
        </p>
      </div>
      <GameSuggestionBox
        actions={
          <>
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
              Fechar
            </Button>
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => onOpen(GAME_SERVERS_PATH)}>
              Ver servidores
            </Button>
          </>
        }
      />
    </div>
  )
}

/** Anúncio dos servidores de jogos, uma vez por aparelho (ADR 0092). */
function GameServersAnnouncement(props: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  return (
    <Modal open labelledBy={titleId} onClose={props.onClose}>
      <GameServersAnnouncementContent titleId={titleId} {...props} />
    </Modal>
  )
}

export default GameServersAnnouncement
