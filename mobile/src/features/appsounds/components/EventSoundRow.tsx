import * as DocumentPicker from 'expo-document-picker'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { SelectField } from '../../../shared/ui/SelectField'
import { playSound } from '../../call/lib/sounds/soundPlayer'
import { choiceFor, withChoice } from '../lib/choice'
import { eventOptions } from '../lib/eventOptions'
import type { SoundEvent } from '../lib/events'
import { useAppSoundsStore } from '../store/appSoundsStore'

/** Um evento: o som dele, ouvir, enviar um áudio próprio e apagar o áudio. */
export function EventSoundRow({ event, label }: { event: SoundEvent; label: string }) {
  const settings = useAppSoundsStore((s) => s.settings)
  const hasCustom = useAppSoundsStore((s) => Boolean(s.custom[event]))
  const busy = useAppSoundsStore((s) => s.busy !== null)
  const sending = useAppSoundsStore((s) => s.busy?.event === event)
  const error = useAppSoundsStore((s) => (s.error?.event === event ? s.error.message : null))
  const { update, upload, removeCustom } = useAppSoundsStore.getState()
  const pick = async (): Promise<void> => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true }).catch(() => null)
    const asset = result?.canceled === false ? result.assets[0] : undefined
    if (asset) await upload(event, { uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? '', size: asset.size ?? 0 })
  }
  return (
    <View style={styles.item}>
      <SelectField label={label} options={eventOptions(settings.pack, hasCustom)} value={choiceFor(event, settings)} onChange={(choice) => update(withChoice(settings, event, choice))} />
      <View style={styles.actions}>
        <IconButton icon="play" label={`Ouvir: ${label}`} onPress={() => playSound(event)} />
        {busy ? null : <IconButton icon="cloud-upload-outline" label={`Enviar áudio: ${label}`} onPress={() => void pick()} />}
        {hasCustom && !busy ? <IconButton icon="trash-outline" label={`Remover áudio: ${label}`} danger onPress={() => void removeCustom(event)} /> : null}
        {sending ? <Text style={styles.muted}>Salvando…</Text> : null}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  item: { gap: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
