import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { CheckIcon, HeartIcon } from '../../../shared/ui/icons'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { daysLeft } from '../lib/apoio'
import { useApoioStore } from '../store/apoioStore'
import { CoracaoHero } from './CoracaoPodium'

const POINTS = [
  'Pix na hora, a partir de R$ 2',
  'Ninguém vê quanto você deu, só a posição no top 10',
  'Quer apoiar sem aparecer? Desligue "Aparecer nos ranks" em Privacidade'
]

function Corner({ endsAt }: { endsAt: string | null }): React.JSX.Element {
  const days = endsAt ? daysLeft(endsAt, new Date()) : 0
  return (
    <>
      <span className="rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">Novidade</span>
      {days > 0 && (
        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-ds-xs font-semibold text-warning">
          {days <= 1 ? 'Fecha hoje' : `Fecha em ${days} dias`}
        </span>
      )}
    </>
  )
}

interface ContentProps {
  titleId: string
  endsAt: string | null
  onClose(): void
  onSupport(): void
}

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function ApoioAnnouncementContent({ titleId, endsAt, onClose, onSupport }: ContentProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-col overflow-y-auto">
      <CoracaoHero label="Mítica · edição única · do 1º ao 10º" corner={<Corner endsAt={endsAt} />} />
      <div className="flex flex-col gap-4 px-6 pb-6 pt-5">
        <div className="flex flex-col gap-1.5">
          <h2 id={titleId} className="text-ds-xl font-bold text-strong">
            Um coração que nunca mais vai existir
          </h2>
          <p className="text-ds-sm text-secondary">
            A Salinha é feita por pouca gente, no tempo livre, sem anúncio e sem vender seus dados. Quem paga a conta do
            servidor até hoje somos nós. Agora você pode segurar essa com a gente.
          </p>
        </div>
        <p className="rounded-lg border border-warning/35 bg-warning/10 px-3.5 py-3 text-ds-sm text-normal">
          <strong className="text-warning">
            Os 10 que mais apoiarem até o fim da campanha ganham a badge Coração da Salinha com o número da posição em
            que terminaram.
          </strong>{' '}
          Ela fica no perfil para sempre e não volta: quando a campanha fechar, ninguém mais consegue.
        </p>
        <ul className="flex flex-col gap-2">
          {POINTS.map((p) => (
            <li key={p} className="flex gap-2.5 text-ds-sm text-normal">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" />
              {p}
            </li>
          ))}
        </ul>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
            Agora não
          </Button>
          <Button variant="support" icon={HeartIcon} className="w-full sm:w-auto" onClick={onSupport}>
            Quero apoiar
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Anúncio da campanha de apoio e da badge numerada, uma vez por aparelho (ADR 0092). */
function ApoioAnnouncement({ onClose }: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  const endsAt = useApoioStore((s) => s.view?.ends_at ?? null)
  const support = (): void => {
    onClose()
    useApoioStore.getState().show()
  }
  return (
    <Modal open bare labelledBy={titleId} onClose={onClose}>
      <ApoioAnnouncementContent titleId={titleId} endsAt={endsAt} onClose={onClose} onSupport={support} />
    </Modal>
  )
}

export default ApoioAnnouncement
