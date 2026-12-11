import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { MicProcessing } from '../../call/lib/micProcessing'
import { useVoiceProcessingStore } from '../store/voiceProcessingStore'

const ROWS: { key: keyof MicProcessing; title: string; description: string }[] = [
  { key: 'noiseSuppression', title: 'Supressão de ruído', description: 'Corta barulho de fundo, como ventilador, teclado e rua.' },
  { key: 'echoCancellation', title: 'Cancelamento de eco', description: 'Evita que os outros ouçam o eco da própria voz quando você usa o alto-falante.' },
  { key: 'autoGainControl', title: 'Ganho automático', description: 'Ajusta sozinho o volume do seu microfone.' }
]

/** Configurações > Voz e áudio: o tratamento do microfone, que a chamada aplica na hora (voiceProcessingSync). */
export function VoiceSettingsSection() {
  const settings = useVoiceProcessingStore()
  return (
    <View style={styles.list}>
      {ROWS.map((row) => (
        <SwitchRow key={row.key} title={row.title} description={row.description} value={settings[row.key]} onChange={(value) => void settings.set(row.key, value)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({ list: { gap: spacing.md } })
