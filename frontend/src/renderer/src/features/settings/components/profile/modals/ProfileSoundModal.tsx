import Button from '../../../../../shared/ui/Button'
import Modal from '../../../../../shared/ui/Modal'
import type { ProfileSoundKind } from '../../../../call/lib/profileSound'
import ProfileSoundSettings from '../../../../profile/components/ProfileSoundSettings'

const TITLE: Record<ProfileSoundKind, string> = {
  entrance: 'Som de entrada',
  exit: 'Som de saída',
  live: 'Som da live'
}

/** Um som do perfil: escolher, ouvir ou voltar ao padrão (cada ação já salva). */
export default function ProfileSoundModal({
  kind,
  onClose
}: {
  kind: ProfileSoundKind
  onClose: () => void
}): React.JSX.Element {
  return (
    <Modal open title={TITLE[kind]} onClose={onClose}>
      <ProfileSoundSettings kind={kind} />
      <div className="mt-5 flex justify-end">
        <Button type="button" onClick={onClose} className="min-h-10">
          Pronto
        </Button>
      </div>
    </Modal>
  )
}
