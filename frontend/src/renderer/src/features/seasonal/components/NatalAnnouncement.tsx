import { useId } from 'react'
import heroUrl from '../../../assets/natal/anuncio.webp'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { dismissSeasonalTheme } from '../../settings/store/themeStore'

/** O visto gravado no aparelho. Outra edição do tema ganha um id novo. */
export const NATAL_ANNOUNCEMENT_ID = 'tema-natal-2026'

interface ContentProps {
  titleId: string
  onKeep(): void
  onDisable(): void
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function NatalAnnouncementContent({ titleId, onKeep, onDisable }: ContentProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      <img
        src={heroUrl}
        alt=""
        width={1200}
        height={500}
        className="aspect-[12/5] w-full rounded-xl object-cover"
      />
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          A Salinha entrou no clima de Natal
        </h2>
        <p className="text-ds-sm text-secondary">
          Ligamos o tema de Natal para todo mundo: fundo de inverno, neve, pisca-pisca e sons natalinos.
        </p>
        <p className="text-ds-sm text-secondary">
          O tema que você usava continua guardado. Se desabilitar, você volta na hora para ele, do jeito que estava. O
          tema natalino fica até 6 de janeiro e depois sai sozinho.
        </p>
        <p className="text-ds-xs text-muted">Configurações › Aparência</p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="w-full sm:w-auto" onClick={onDisable}>
          Desabilitar
        </Button>
        <Button className="w-full sm:w-auto" onClick={onKeep}>
          Manter tema natalino
        </Button>
      </div>
    </div>
  )
}

/**
 * As duas escolhas do anúncio: manter só fecha (o tema já está ligado);
 * desabilitar desliga a camada da temporada, que devolve o tema da pessoa.
 */
export function natalChoices(
  onClose: () => void,
  dismiss: () => void = dismissSeasonalTheme
): { onKeep(): void; onDisable(): void } {
  return {
    onKeep: onClose,
    onDisable: () => {
      dismiss()
      onClose()
    }
  }
}

/**
 * Anúncio do tema de Natal, uma vez por aparelho, enquanto ele está ligado pela
 * temporada. Fechar pelo X, por Esc ou clicando fora conta como manter.
 */
function NatalAnnouncement({ onClose }: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  return (
    <Modal open labelledBy={titleId} onClose={onClose}>
      <NatalAnnouncementContent titleId={titleId} {...natalChoices(onClose)} />
    </Modal>
  )
}

export default NatalAnnouncement
