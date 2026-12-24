import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SelectField } from '../../../shared/ui/SelectField'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { playSound } from '../../call/lib/sounds/soundPlayer'
import { RangeField } from '../../settings/components/profile/controls'
import { APP_SOUND_GROUPS } from '../lib/appEvents'
import { MAX_VOLUME } from '../lib/choice'
import { volumeLabel } from '../lib/eventOptions'
import { findPack, listedPacks } from '../lib/packs'
import { useAppSoundsStore } from '../store/appSoundsStore'
import { EventSoundRow } from './EventSoundRow'

/** Configurações → Notificações → Sons: o pacote, o volume e o ajuste por evento. Só muda o que você ouve. */
export function AppSoundsSettings() {
  const settings = useAppSoundsStore((s) => s.settings)
  const saveError = useAppSoundsStore((s) => (s.error?.event === null ? s.error.message : null))
  const { update } = useAppSoundsStore.getState()
  const pack = findPack(settings.pack)
  return (
    <View style={styles.section}>
      <SettingsBlock title="Sons" hint="Escolha os sons que o app toca para você. Ninguém mais ouve a diferença.">
        <SelectField label="Pacote de sons" options={listedPacks().map((p) => ({ value: p.id, label: p.label }))} value={pack.id} onChange={(id) => update({ ...settings, pack: id })} />
        <Text style={styles.muted}>{pack.description}</Text>
        <RangeField label="Volume dos sons" value={settings.volume} min={0} max={MAX_VOLUME} step={10} display={volumeLabel(settings.volume)} onChange={(volume) => update({ ...settings, volume })} />
        <Button title="Ouvir" variant="secondary" onPress={() => playSound('userJoin')} />
        {saveError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {saveError}
          </Text>
        ) : null}
      </SettingsBlock>
      <SettingsBlock title="Ajustar por evento" hint="Troque o som de um evento só, envie um áudio seu (MP3, OGG, WAV ou M4A, até 1 MB e 5 s) ou deixe sem som.">
        {APP_SOUND_GROUPS.map((group) => (
          <View key={group.label} style={styles.group}>
            <Text accessibilityRole="header" style={styles.groupTitle}>
              {group.label}
            </Text>
            {group.events.map(({ id, label }) => (
              <EventSoundRow key={id} event={id} label={label} />
            ))}
          </View>
        ))}
        <Text style={styles.muted}>Mensagens e chamadas recebidas usam o som de notificação do Android.</Text>
      </SettingsBlock>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  group: { gap: spacing.sm },
  groupTitle: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
