import { View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { ChoicePills } from '../../call/components/ChoicePills'
import { OptionRow } from '../../call/components/OptionRow'
import { RELEASE_OPTIONS, type InputMode } from '../lib/pushToTalk'
import { usePushToTalkStore } from '../store/pushToTalkStore'

const MODES: { id: InputMode; label: string; hint: string }[] = [
  { id: 'voice', label: 'Microfone aberto', hint: 'Todos ouvem você enquanto o microfone estiver ligado.' },
  { id: 'push', label: 'Apertar para falar', hint: 'O microfone só abre enquanto você segura o botão na tela da chamada.' }
]
const RELEASES = RELEASE_OPTIONS.map((value) => ({ value, label: `${value} ms` }))

/** "Modo de entrada": como o microfone abre na chamada. Vale na hora. */
export function VoiceInputMode() {
  const mode = usePushToTalkStore((s) => s.mode)
  const releaseMs = usePushToTalkStore((s) => s.releaseMs)
  const set = usePushToTalkStore((s) => s.set)
  return (
    <>
      <SettingsBlock title="Modo de entrada">
        <View accessibilityRole="radiogroup" accessibilityLabel="Modo de entrada" style={{ gap: spacing.xs }}>
          {MODES.map(({ id, label, hint }) => (
            <OptionRow key={id} label={label} hint={hint} selected={mode === id} onPress={() => set({ mode: id })} />
          ))}
        </View>
      </SettingsBlock>
      {mode === 'push' ? (
        <SettingsBlock title="Atraso ao soltar" hint="Quanto o microfone continua aberto depois que você solta, para não cortar o fim da frase.">
          <ChoicePills title="Atraso" options={RELEASES} value={releaseMs} onChange={(next) => set({ releaseMs: next })} />
        </SettingsBlock>
      ) : null}
    </>
  )
}
