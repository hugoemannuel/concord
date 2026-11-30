import type { User } from '../../../../auth/store/authStore'
import type { CosmeticImageKind } from '../../../../profile/api/users'
import type { NameplateMode } from '../../../../profile/lib/cosmetics'
import Button from '../../../../../shared/ui/Button'
import Modal from '../../../../../shared/ui/Modal'
import SectionHeader from '../../../../../shared/ui/SectionHeader'
import NameplateOptions from './NameplateOptions'
import NameplatePreview from './NameplatePreview'

/**
 * "Faixa" (#482): a faixa atrás do nome nas listas (desligada, o banner ou
 * uma imagem própria). Cada escolha salva na hora; a prévia mostra como fica
 * parada e animando.
 */
export default function CosmeticsModal({
  user,
  busy,
  status,
  animatedPreview = false,
  onChoose,
  onRemove,
  onClose
}: {
  user: User
  busy: boolean
  status?: string | null
  animatedPreview?: boolean
  onChoose: (mode: NameplateMode) => void
  onRemove: (kind: CosmeticImageKind) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <Modal open title="Faixa" onClose={busy ? undefined : onClose} wide>
      <div className="flex flex-col gap-6">
        <NameplatePreview user={user} forceAnimated={animatedPreview} />
        {status && (
          <p role="status" aria-live="polite" className="text-ds-xs font-medium text-link">
            {status}
          </p>
        )}
        <section className="flex flex-col gap-2">
          <SectionHeader>Faixa</SectionHeader>
          <NameplateOptions mode={user.nameplate_mode} busy={busy} onChoose={onChoose} />
          {user.nameplate_custom_url && (
            <div>
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => onRemove('nameplate')}
              >
                Remover faixa
              </Button>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
