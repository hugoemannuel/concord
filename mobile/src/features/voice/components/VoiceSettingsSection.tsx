import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { VolumeSlider } from '../../call/components/VolumeSlider'
import type { MicProcessing } from '../../call/lib/micProcessing'
import { OUTPUT_VOLUME_MAX, useOutputVolumeStore } from '../store/outputVolumeStore'
import { useVoiceProcessingStore } from '../store/voiceProcessingStore'
import { MicTest } from './MicTest'
import { VideoSettings } from './VideoSettings'
import { VoiceInputMode } from './VoiceInputMode'

const ROWS: { key: keyof MicProcessing; title: string; description: string }[] = [
  { key: 'noiseSuppression', title: 'Supressão de ruído', description: 'Corta barulho de fundo, como ventilador, teclado e rua.' },
  { key: 'echoCancellation', title: 'Cancelamento de eco', description: 'Evita que os outros ouçam o eco da própria voz quando você usa o alto-falante.' },
  { key: 'autoGainControl', title: 'Ganho automático', description: 'Ajusta sozinho o volume do seu microfone.' }
]

/** Configurações > Voz e áudio: volume, como o microfone abre, o tratamento dele, os testes e o vídeo. A chamada aplica na hora. */
export function VoiceSettingsSection() {
  const settings = useVoiceProcessingStore()
  const volume = useOutputVolumeStore((s) => s.volume)
  const setVolume = useOutputVolumeStore((s) => s.setVolume)
  return (
    <View style={styles.list}>
      <SettingsBlock title="Volume de saída" hint="O volume de todas as pessoas da chamada. O de cada uma continua valendo por cima.">
        <VolumeSlider label="Volume de saída" value={volume} max={OUTPUT_VOLUME_MAX} onChange={setVolume} />
      </SettingsBlock>
      <VoiceInputMode />
      {ROWS.map((row) => (
        <SwitchRow key={row.key} title={row.title} description={row.description} value={settings[row.key]} onChange={(value) => void settings.set(row.key, value)} />
      ))}
      <MicTest />
      <VideoSettings />
    </View>
  )
}

const styles = StyleSheet.create({ list: { gap: spacing.lg } })
