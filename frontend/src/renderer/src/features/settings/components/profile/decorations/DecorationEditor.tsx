import { useState } from 'react'
import { showToast } from '../../../../../shared/store/toastStore'
import { commitMe } from '../../../../auth/store/accountActions'
import { useAuthStore, type User } from '../../../../auth/store/authStore'
import { setDecoration } from '../../../../profile/api/users'
import { saveErrorMessage } from '../../../lib/saveProfile'
import DecorationModal from './DecorationModal'

export interface DecorationTarget {
  user: User | null
  /** No modo servidor: valor bruto da sobrescrita (null = herda, 'none' = desliga). */
  currentId: string | null
  globalId?: string | null
  serverMode: boolean
  save: (presetId: string | null) => Promise<void>
}

export async function applyDecorationChoice(
  target: DecorationTarget | undefined,
  nextId: string | null,
  onClose: () => void
): Promise<void> {
  try {
    if (target) {
      await target.save(nextId)
    } else {
      commitMe(await setDecoration(nextId))
    }
    onClose()
  } catch (err) {
    showToast.error(saveErrorMessage(err))
  }
}

/** O editor "Mudar moldura de avatar" ligado ao perfil global ou ao servidor. */
export default function DecorationEditor({
  target,
  onClose
}: {
  target?: DecorationTarget
  onClose: () => void
}): React.JSX.Element | null {
  const sessionUser = useAuthStore((s) => s.user)
  const [busy, setBusy] = useState(false)
  const user = target?.user ?? sessionUser
  if (!user) return null

  const serverMode = Boolean(target?.serverMode)
  const initialId = serverMode ? (target?.currentId ?? null) : (user.avatar_decoration_id ?? null)

  const handleApply = async (nextId: string | null): Promise<void> => {
    setBusy(true)
    try {
      await applyDecorationChoice(target, nextId, onClose)
    } finally {
      setBusy(false)
    }
  }

  return (
    <DecorationModal
      name={user.display_name || user.username}
      avatarUrl={user.avatar_url}
      initialId={initialId}
      allowInherit={serverMode}
      globalId={target?.globalId}
      busy={busy}
      onApply={(id) => void handleApply(id)}
      onClose={onClose}
    />
  )
}
