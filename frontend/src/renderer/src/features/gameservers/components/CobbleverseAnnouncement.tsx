import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { DownloadIcon, GamepadIcon } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { GAME_SERVERS_PATH } from '../../improvements/lib/hub'
import { COBBLEVERSE_INSTALLER_URL } from '../lib/gameServers'
import { openInstaller } from '../lib/openInstaller'

interface ContentProps extends AnnouncementContentProps {
  titleId: string
  /** Abre o link do instalador (padrão: fora do app). Não fecha: dá para ir aos jogos depois. */
  onDownload?(url: string): void
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function CobbleverseAnnouncementContent({
  titleId,
  onClose,
  onOpen,
  onDownload = openInstaller
}: ContentProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <div aria-hidden="true" className="flex h-24 items-center justify-center rounded-xl bg-primary text-brand">
        <GamepadIcon className="size-12" />
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          Chegou o Cobbleverse da Salinha!
        </h2>
        <p className="text-ds-sm text-secondary">
          Agora também temos um servidor de Minecraft com Pokémon: capture, batalhe, desafie ginásios e enfrente raids com a
          galera. No Windows, o instalador baixa e instala todos os mods sozinho, no Minecraft original ou alternativo.
        </p>
      </div>
      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
          Fechar
        </Button>
        <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => onOpen(GAME_SERVERS_PATH)}>
          Ver jogos da Salinha
        </Button>
        <Button
          type="button"
          icon={DownloadIcon}
          className="w-full sm:w-auto"
          onClick={() => onDownload(COBBLEVERSE_INSTALLER_URL)}
        >
          Baixar instalador
        </Button>
      </div>
    </div>
  )
}

/** Anúncio do servidor Cobbleverse, uma vez por aparelho (ADR 0092). */
function CobbleverseAnnouncement(props: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  return (
    <Modal open labelledBy={titleId} onClose={props.onClose}>
      <CobbleverseAnnouncementContent titleId={titleId} {...props} />
    </Modal>
  )
}

export default CobbleverseAnnouncement
