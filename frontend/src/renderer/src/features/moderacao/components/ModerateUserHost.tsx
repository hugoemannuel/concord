import { useAuthStore } from '../../auth/store/authStore'
import { useModerationAccessSync } from '../hooks/useModerationAccessSync'
import ModerateUserModal from './ModerateUserModal'

/** A moderação pelo perfil no app: quem pode e a janela "Moderar". */
function ModerateUserHost(): React.JSX.Element {
  useModerationAccessSync(Boolean(useAuthStore((s) => s.accessToken)))
  return <ModerateUserModal />
}

export default ModerateUserHost
