import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import { commitMe } from '../../auth/store/accountActions'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { copyProfile } from '../api/copyProfile'
import { useCopyProfileStore, type CopyProfileTarget } from '../store/copyProfileStore'

async function copyFrom(target: CopyProfileTarget): Promise<void> {
  try {
    commitMe(await copyProfile(target.userId, target.serverId))
    showToast.success('Perfil copiado!')
  } catch (err) {
    showToast.error(errorMessage(err, 'Não foi possível copiar o perfil.'))
  }
}

/** Confirma antes de trocar o meu visual pelo de outra pessoa. Montado uma vez no App. */
export default function CopyProfileHost(): React.JSX.Element | null {
  const target = useCopyProfileStore((s) => s.target)
  const close = useCopyProfileStore((s) => s.close)
  if (!target) return null
  return (
    <ConfirmModal
      open
      title={`Copiar o perfil de ${target.name}?`}
      confirmLabel="Copiar perfil"
      danger={false}
      onConfirm={() => copyFrom(target)}
      onClose={close}
    >
      A faixa, a moldura, a cor do banner, o tema do perfil e o estilo do nome de{' '}
      <strong className="text-strong">{target.name}</strong> entram no lugar dos seus. Seu nome, sua
      foto e seu banner continuam os mesmos.
    </ConfirmModal>
  )
}
