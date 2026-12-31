import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { darkColors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { RIPPLE_ON_COLOR, Touchable } from '../../../shared/ui/Touchable'
import type { Editor, EditorMode } from '../hooks/useEditor'

const TOOLS: { mode: Exclude<EditorMode, null>; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { mode: 'crop', label: 'Recortar e girar', icon: 'crop' },
  { mode: 'sticker', label: 'Figurinhas e emojis', icon: 'happy-outline' },
  { mode: 'text', label: 'Texto', icon: 'text' },
  { mode: 'pen', label: 'Desenhar', icon: 'pencil' }
]

interface RoundButtonProps {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  on?: boolean
  disabled?: boolean
  onPress: () => void
}

/** Botão redondo por cima da foto; ligado, fica na cor da marca. */
export function RoundButton({ icon, label, on, disabled = false, onPress }: RoundButtonProps) {
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: on }}
      disabled={disabled}
      onPress={onPress}
      ripple={RIPPLE_ON_COLOR}
      style={[styles.round, on && styles.on, disabled && styles.off]}
    >
      <Ionicons name={icon} size={22} color={darkColors.white} />
    </Touchable>
  )
}

/** A barra de cima: fechar e desfazer de um lado, as ferramentas do outro. */
export function EditorTopBar({ editor: { mode, show, ready, history, download, leave } }: { editor: Editor }) {
  return (
    <View style={styles.bar}>
      <RoundButton icon="close" label="Fechar" onPress={leave} />
      <RoundButton icon="arrow-undo" label="Desfazer" disabled={!ready || !history.canUndo} onPress={history.undo} />
      <View style={styles.gap} />
      <RoundButton icon="download-outline" label="Baixar" disabled={!ready} onPress={download} />
      {TOOLS.map((tool) => (
        <RoundButton key={tool.mode} icon={tool.icon} label={tool.label} on={mode === tool.mode} disabled={!ready} onPress={() => show(mode === tool.mode ? null : tool.mode)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  gap: { flex: 1 },
  round: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  on: { backgroundColor: darkColors.brand },
  off: { opacity: 0.4 }
})
