import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { CallUser } from '../lib/callTypes'
import { DEFAULT_USER_AUDIO, USER_VOLUME_MAX } from '../lib/userVolume'
import { useScreenShareStore } from '../store/screenShareStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { useOpenProfile } from '../../profile/hooks/useOpenProfile'
import { CastigoActions } from '../../castigo/components/CastigoActions'
import { RemoveMaestroItem } from '../../music/components/RemoveMaestroItem'
import { CallVoiceModeration } from './CallVoiceModeration'
import { StreamAudio } from './StreamAudio'
import { VolumeSlider } from './VolumeSlider'

interface UserAudioSheetProps {
  user: CallUser
  /** Call de servidor: mostra o castigo e a moderação de voz (para quem pode). */
  serverId?: string | null
  callId?: string | null
  onClose: () => void
}

/** Volume e "silenciar" de uma pessoa da chamada, só para mim (abre ao tocar no quadro dela ou na lista do canal de voz), e o que dá para fazer com a voz dela no servidor. */
export function UserAudioSheet({ user, serverId, callId, onClose }: UserAudioSheetProps) {
  const audio = useUserAudioStore((s) => s.settings[user.id] ?? DEFAULT_USER_AUDIO)
  const setVolume = useUserAudioStore((s) => s.setVolume)
  const toggleMuted = useUserAudioStore((s) => s.toggleMuted)
  const openProfile = useOpenProfile(serverId ?? undefined)
  const live = useScreenShareStore((s) => s.sharers.includes(user.id))

  return (
    <ModalSheet title={user.display_name} onClose={onClose}>
      {user.is_bot ? null : (
        <MenuList>
          <MenuItem
            icon="person-circle-outline"
            label="Ver perfil"
            onPress={() => {
              onClose()
              openProfile(user.id)
            }}
          />
        </MenuList>
      )}
      <SwitchRow title="Silenciar para mim" description="Só você deixa de ouvir. Ninguém fica sabendo." value={audio.muted} onChange={() => toggleMuted(user.id)} />
      <View style={styles.block}>
        <Text style={styles.label}>Volume do usuário</Text>
        <VolumeSlider label={`Volume de ${user.display_name}`} value={audio.volume} max={USER_VOLUME_MAX} muted={audio.muted} onChange={(volume) => setVolume(user.id, volume)} />
      </View>
      {live ? (
        <View style={styles.block}>
          <Text style={styles.label}>Volume da transmissão</Text>
          <StreamAudio userId={user.id} />
        </View>
      ) : null}
      {user.is_bot && serverId ? <RemoveMaestroItem serverId={serverId} onDone={onClose} /> : null}
      {serverId && !user.is_bot ? <CastigoActions serverId={serverId} callId={callId ?? null} userId={user.id} name={user.display_name} /> : null}
      {serverId && !user.is_bot ? <CallVoiceModeration serverId={serverId} userId={user.id} name={user.display_name} onDone={onClose} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' }
})
