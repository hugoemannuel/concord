import type { Ionicons } from '@expo/vector-icons'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { showToast } from '../../../shared/store/toastStore'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { chooseAudioOutput, currentOutput, refreshAudioOutputs, type AudioOutput } from '../lib/audioOutput'
import { useAudioOutputStore } from '../store/audioOutputStore'
import { OptionRow } from './OptionRow'

const OUTPUTS: Record<AudioOutput, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  speaker: { label: 'Viva-voz', icon: 'volume-high' },
  earpiece: { label: 'Telefone no ouvido', icon: 'call' },
  headset: { label: 'Fone de ouvido', icon: 'headset' },
  bluetooth: { label: 'Bluetooth', icon: 'bluetooth' }
}

/** Por onde sai o som da chamada: só as saídas ligadas agora, com a que está em uso marcada. */
export function AudioOutputPicker() {
  const available = useAudioOutputStore((s) => s.available)
  const chosen = useAudioOutputStore((s) => s.chosen)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    refreshAudioOutputs().catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])

  const current = currentOutput(available, chosen)
  const pick = (output: AudioOutput): void => void chooseAudioOutput(output).catch(() => showToast('Não foi possível trocar a saída de som.', 'error'))
  return (
    <SettingsBlock title="Saída de som">
      {failed ? <LoadFailed text="Não foi possível ver as saídas de som." onRetry={load} /> : null}
      <View accessibilityRole="radiogroup" style={{ gap: spacing.xs }}>
        {available.map((id) => (
          <OptionRow key={id} label={OUTPUTS[id].label} icon={OUTPUTS[id].icon} selected={id === current} onPress={() => pick(id)} />
        ))}
      </View>
    </SettingsBlock>
  )
}
