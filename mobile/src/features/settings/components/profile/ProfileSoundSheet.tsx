import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { User } from '../../../auth/store/authStore'
import type { SoundName } from '../../../call/lib/sounds/soundNotes'
import { playSound } from '../../../call/lib/sounds/soundPlayer'
import { useProfileSound } from '../../../profile/hooks/useProfileSound'
import { MAX_PROFILE_SOUND_MS, profileSoundSrc, profileSoundUrl, type ProfileSoundKind } from '../../../profile/lib/profileSound'
import { clipPlayer } from '../../../soundboard/lib/soundboardPlayer'
import { useSoundboardStore } from '../../../soundboard/store/soundboardStore'

/** Título, quando toca e o som padrão que os outros ouvem ("alguém entrou", "alguém saiu", "Live começou"). */
const TEXT: Record<ProfileSoundKind, { title: string; when: string; standard: SoundName }> = {
  entrance: { title: 'Som de entrada', when: 'Toca para quem já está na call quando você entra.', standard: 'userJoin' },
  exit: { title: 'Som de saída', when: 'Toca para quem continua na call quando você sai.', standard: 'userLeave' },
  live: { title: 'Som da live', when: 'Toca para quem está na call quando você abre uma live.', standard: 'liveStart' }
}

const BUSY_TEXT = { upload: 'Enviando…', remove: 'Removendo…' } as const

/** "Ouvir": o som salvo (ou o padrão), como os outros ouvem. */
function listen(kind: ProfileSoundKind, url: string | null): void {
  const src = profileSoundSrc(kind, url)
  if (!src) return playSound(TEXT[kind].standard)
  clipPlayer.stopAll()
  clipPlayer.play(src, useSoundboardStore.getState().volume, undefined, MAX_PROFILE_SOUND_MS * 2)
}

/** Um som do perfil: escolher, ouvir ou voltar ao padrão (cada ação já salva). */
export function ProfileSoundSheet({ kind, user, onClose }: { kind: ProfileSoundKind; user: User; onClose: () => void }) {
  const { busy, error, pick, remove } = useProfileSound(kind)
  const url = profileSoundUrl(kind, user)
  const { title, when } = TEXT[kind]
  return (
    <ModalSheet title={title} onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>{when} Um áudio de até 5 segundos (MP3, WAV, OGG, M4A ou WebM, até 2 MB).</Text>
      <View style={styles.actions}>
        <Button title={url ? 'Trocar som' : 'Escolher som'} disabled={busy !== null} onPress={() => void pick()} />
        <Button title="Ouvir" variant="secondary" onPress={() => listen(kind, url)} />
        {url ? <Button title="Usar o som padrão" variant="secondary" disabled={busy !== null} onPress={() => void remove()} /> : null}
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.status}>
        {busy ? BUSY_TEXT[busy] : url ? 'Usando o seu som.' : 'Usando o som padrão.'}
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  status: { color: colors.textMuted, fontSize: fontSize.xs },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
