import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import type { ProfileTheme } from '../../../profile/lib/profileTheme'
import { EditorSection } from './controls'
import { EffectControls } from './theme/EffectControls'
import { BackgroundControls, BorderControls } from './theme/ThemeControls'
import { ThemePresets } from './theme/ThemePresets'

interface Props {
  value: ProfileTheme
  onChange: (next: ProfileTheme) => void
}

/** Tema do cartão de perfil em seções curtas: predefinições, borda, fundo e efeito (igual ao desktop). */
export function ThemeEditor({ value, onChange }: Props) {
  return (
    <View style={styles.editor}>
      <EditorSection title="Predefinições" description="Um toque muda o cartão inteiro; depois ajuste o que quiser.">
        <ThemePresets value={value} onPick={onChange} />
      </EditorSection>
      <EditorSection title="Borda">
        <BorderControls value={value} onChange={onChange} />
      </EditorSection>
      <EditorSection title="Fundo do perfil">
        <BackgroundControls value={value} onChange={onChange} />
      </EditorSection>
      <EditorSection title="Efeito" description="Animado por cima do cartão, para todo mundo que abrir seu perfil.">
        <EffectControls value={value} onChange={onChange} />
      </EditorSection>
    </View>
  )
}

const styles = StyleSheet.create({
  editor: { gap: spacing.xl }
})
