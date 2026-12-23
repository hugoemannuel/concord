import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { PendantLampArt } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { useRetrospectivaStore } from '../store/retrospectivaStore'
import './anuncio.css'

interface ContentProps {
  titleId: string
  year: number
  onClose(): void
  onWatch(): void
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function RetrospectivaAnnouncementContent({ titleId, year, onClose, onWatch }: ContentProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="rt-chamada" aria-hidden="true">
        <p>{year}</p>
        <p className="rt-chamada-luz">{year}</p>
        <PendantLampArt className="rt-chamada-lampada" />
      </div>
      <div className="flex flex-col gap-4 px-6 pb-6 pt-5">
        <div className="flex flex-col gap-1.5">
          <h2 id={titleId} className="text-ds-xl font-bold text-strong">
            A sua retrospectiva está pronta
          </h2>
          <p className="text-ds-sm text-secondary">
            Suas conversas, suas calls, sua hora preferida e o título que você ganhou este ano. Só você vê, e no fim dá
            para levar um cartão com os seus números.
          </p>
          <p className="text-ds-xs text-muted">Ela fica no seu perfil até 15 de janeiro.</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
            Depois
          </Button>
          <Button className="w-full sm:w-auto" onClick={onWatch}>
            Ver a minha
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Anúncio da Retrospectiva, uma vez por aparelho, quando ela abre (ADR 0092 e 0125). */
function RetrospectivaAnnouncement({ onClose }: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  const year = useRetrospectivaStore((s) => s.year)
  const watch = (): void => {
    // Primeiro abrir: com ela a caminho, o anúncio seguinte espera.
    void useRetrospectivaStore.getState().show()
    onClose()
  }
  return (
    <Modal open bare labelledBy={titleId} onClose={onClose}>
      <RetrospectivaAnnouncementContent titleId={titleId} year={year} onClose={onClose} onWatch={watch} />
    </Modal>
  )
}

export default RetrospectivaAnnouncement
