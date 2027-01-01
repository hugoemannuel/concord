import type { ChosenStatus } from '../../../../friends/lib/presenceStatus'
import { draftFromProfile } from '../../../../profile/lib/profileValidation'
import { changeMyStatus } from '../../../../profile/store/meActions'
import type { CosmeticsTarget } from '../../../hooks/useCosmeticsEditor'
import type { DraftPatch } from '../../../lib/draftPatch'
import type { PreviewBase } from '../ProfilePreview'
import CosmeticsEditor from '../cosmetics/CosmeticsEditor'
import DecorationEditor, { type DecorationTarget } from '../decorations/DecorationEditor'
import NoteMusicSetting, { type NoteMusicSource } from './NoteMusicSetting'
import FieldModal from './FieldModal'
import NameStyleModal from './NameStyleModal'
import ProfileSoundModal from './ProfileSoundModal'
import { SPOT_FIELDS, type FieldModalId } from './spotFields'
import StatusModal from './StatusModal'

/** Cada editor de Configurações → Perfis que abre num modal. */
export type ProfileModalId =
  | 'name'
  | 'sound'
  | 'exit_sound'
  | 'live_sound'
  | 'status'
  | 'cosmetics'
  | 'decoration'
  | FieldModalId

/**
 * O modal aberto (pela parte do cartão ou pelo bloco da coluna). "Aplicar"
 * salva na hora e fecha quando o servidor confirma; com erro, o modal fica
 * aberto com o que a pessoa digitou.
 */
export default function ProfileEditModal({
  modal,
  base,
  busy,
  cosmetics,
  decoration,
  noteMusic,
  onClose,
  onApply
}: {
  modal: ProfileModalId | null
  base: PreviewBase
  busy: boolean
  /** Perfil de servidor: faixa salva nele. */
  cosmetics?: CosmeticsTarget
  /** Perfil de servidor: moldura salva nele. */
  decoration?: DecorationTarget
  /** Perfil de servidor: música da nota salva nele. */
  noteMusic?: NoteMusicSource
  onClose: () => void
  onApply: (patch: DraftPatch) => Promise<boolean>
}): React.JSX.Element | null {
  if (!modal) return null
  if (modal === 'sound') return <ProfileSoundModal kind="entrance" onClose={onClose} />
  if (modal === 'exit_sound') return <ProfileSoundModal kind="exit" onClose={onClose} />
  if (modal === 'live_sound') return <ProfileSoundModal kind="live" onClose={onClose} />
  if (modal === 'cosmetics') return <CosmeticsEditor target={cosmetics} onClose={onClose} />
  if (modal === 'decoration') return <DecorationEditor target={decoration} onClose={onClose} />
  if (modal === 'status') {
    return (
      <StatusModal
        status={(base.user.status as ChosenStatus) ?? 'online'}
        onClose={onClose}
        onSelect={(s) => void changeMyStatus(s)}
      />
    )
  }
  const draft = draftFromProfile(base.user)
  const apply = async (patch: DraftPatch): Promise<void> => {
    if (await onApply(patch)) onClose()
  }
  if (modal === 'name') {
    return (
      <NameStyleModal
        base={base}
        draft={draft}
        busy={busy}
        onClose={onClose}
        onApply={(patch) => void apply(patch)}
      />
    )
  }
  return (
    <FieldModal
      key={modal}
      field={SPOT_FIELDS[modal]}
      base={base}
      draft={draft}
      busy={busy}
      extra={modal === 'note' && <NoteMusicSetting user={base.user} source={noteMusic} />}
      onClose={onClose}
      onApply={(patch) => void apply(patch)}
    />
  )
}
