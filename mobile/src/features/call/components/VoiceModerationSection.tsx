import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { disconnectParticipant, moveToVoiceChannel, setServerDeafen, setServerMute } from '../api/calls'
import { voiceMenuItems, type VoiceMenuItem, type VoicePowers, type VoiceSpot } from '../lib/voiceModeration'

interface VoiceModerationSectionProps {
  spot: VoiceSpot
  userId: string
  name: string
  powers: VoicePowers
  targets: { id: string; name: string }[]
  /** Deu certo: quem abriu fecha a folha. */
  onDone: () => void
}

/** A chamada à API de cada item, com o estado de agora (silenciar quem está liberado e vice-versa). */
function actionOf(key: VoiceMenuItem['key'], { callId, voice }: VoiceSpot, userId: string): () => Promise<unknown> {
  if (key === 'mute') return () => setServerMute(callId, userId, !voice.serverMuted)
  if (key === 'deafen') return () => setServerDeafen(callId, userId, !voice.serverDeafened)
  return () => disconnectParticipant(callId, userId)
}

/** "Voz" no menu de alguém que está num canal do servidor: mover, silenciar, ensurdecer e desconectar (a ordem do desktop). */
export function VoiceModerationSection({ spot, userId, name, powers, targets, onDone }: VoiceModerationSectionProps) {
  const [busy, setBusy] = useState(false)
  const [moving, setMoving] = useState(false)
  const items = voiceMenuItems(spot.voice, powers)
  const canMove = powers.move && targets.length > 0
  if (items.length === 0 && !canMove) return null

  const run = async (action: () => Promise<unknown>, fallback: string): Promise<void> => {
    setBusy(true)
    try {
      await action()
      onDone()
    } catch (err) {
      showToast(actionErrorMessage(err, fallback), 'error')
    } finally {
      setBusy(false)
    }
  }
  const move = (channelId: string): Promise<void> => run(() => moveToVoiceChannel(userId, channelId), 'Não foi possível mover.')

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.header}>
        Voz
      </Text>
      <MenuList label={`Moderação de voz de ${name}`}>
        {canMove ? <MenuItem icon={moving ? 'chevron-up' : 'swap-horizontal'} label="Mover para" disabled={busy} onPress={() => setMoving((m) => !m)} /> : null}
        {moving ? targets.map((t) => <MenuItem key={t.id} icon="volume-high-outline" label={t.name} disabled={busy} onPress={() => void move(t.id)} />) : null}
        {items.map((item) => (
          <MenuItem
            key={item.key}
            icon={item.icon}
            label={item.label}
            tone={item.danger ? 'danger' : undefined}
            disabled={busy}
            onPress={() => void run(actionOf(item.key, spot, userId), item.fallback)}
          />
        ))}
      </MenuList>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  header: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' }
})
