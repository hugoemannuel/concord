import { useEffect, useState } from 'react'
import { Text } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { deleteServerSound } from '../../expressions/api/expressions'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { Perm } from '../../servers/lib/permissions'
import type { SoundboardSound } from '../api/soundboard'
import { previewSound } from '../lib/soundboardEvents'
import { clipPlayer } from '../lib/soundboardPlayer'
import { useSoundboardStore } from '../store/soundboardStore'

/** O que dá para fazer com um som da mesa (segurando o botão dele): ouvir só para mim, favoritar e excluir. */
export function SoundActionsSheet({ sound, onClose }: { sound: SoundboardSound; onClose: () => void }) {
  const [asking, setAsking] = useState(false)
  const meId = useAuthStore((s) => s.user?.id)
  const access = useServerSettingsAccess(sound.server_id)
  const favorite = useSoundboardStore((s) => s.favorites.some((f) => f.id === sound.id))
  const toggleFavorite = useSoundboardStore((s) => s.toggleFavorite)
  // Fechou a folha: a prévia para junto.
  useEffect(() => () => clipPlayer.stopAll(), [])

  const favor = (): void => {
    onClose()
    toggleFavorite(sound.id).catch(() => showToast('Não foi possível favoritar o som.', 'error'))
  }
  const remove = async (): Promise<void> => {
    try {
      await deleteServerSound(sound.server_id, sound.id)
      showToast(`Som "${sound.name}" removido.`)
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível excluir o som.'), 'error')
    }
  }
  if (asking) {
    return (
      <ConfirmSheet title="Excluir som" confirmLabel="Excluir som" onConfirm={remove} onClose={onClose}>
        {`O som "${sound.name}" sai da mesa para todo mundo.`}
      </ConfirmSheet>
    )
  }
  const canDelete = (!!meId && sound.uploader_id === meId) || access.can(Perm.MANAGE_EXPRESSIONS)
  return (
    <ModalSheet title={sound.name} onClose={onClose}>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>
        {(sound.duration_ms / 1000).toFixed(1).replace('.', ',')}s{sound.uploader_name ? ` · ${sound.uploader_name}` : ''}
      </Text>
      <MenuList>
        <MenuItem icon="play-outline" label="Ouvir prévia" onPress={() => previewSound(sound)} />
        <MenuItem icon={favorite ? 'star' : 'star-outline'} label={favorite ? 'Remover dos favoritos' : 'Favoritar som'} onPress={favor} />
        {canDelete ? <MenuItem icon="trash-outline" label="Excluir som" tone="danger" onPress={() => setAsking(true)} /> : null}
      </MenuList>
    </ModalSheet>
  )
}
