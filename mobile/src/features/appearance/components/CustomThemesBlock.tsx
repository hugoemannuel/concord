import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { customThemeKey, MAX_CUSTOM_THEMES, newCustomTheme, seedOf, type CustomTheme } from '../lib/customThemes'
import { inputTheme } from '../lib/themeColors'
import { useCustomThemesStore } from '../store/customThemesStore'
import { useThemeEditorStore } from '../store/themeEditorStore'
import { ThemeEditorHost } from './editor/ThemeEditor'
import { ThemeCard } from './ThemeCard'

interface CustomThemesBlockProps {
  /** A escolha na tela. */
  selected: string
  onSelect: (key: string) => void
  inCall: boolean
  /** "Salvar e usar": aplica o tema recém-salvo. */
  onUse: (key: string) => void
}

/** Os temas da conta: escolher, criar e editar. */
export function CustomThemesBlock({ selected, onSelect, inCall, onUse }: CustomThemesBlockProps) {
  const themes = useCustomThemesStore((s) => s.themes)
  const open = useThemeEditorStore((s) => s.open)
  useEffect(() => void useCustomThemesStore.getState().load(), [])
  const full = themes.length >= MAX_CUSTOM_THEMES
  const saved = ({ id }: CustomTheme): void => {
    onSelect(customThemeKey(id))
    if (!inCall) onUse(customThemeKey(id))
  }
  return (
    <SettingsBlock title="Seus temas" hint="Crie um tema com as suas cores. Ele fica salvo na sua conta e aparece em todos os seus aparelhos.">
      {themes.map((theme) => {
        const key = customThemeKey(theme.id)
        return (
          <View key={theme.id} style={styles.row}>
            <ThemeCard label={theme.name} theme={inputTheme(theme)} selected={selected === key} onSelect={() => onSelect(key)} />
            <IconButton icon="pencil-outline" label={`Editar ${theme.name}`} onPress={() => open({ ...theme, isNew: false })} />
          </View>
        )
      })}
      <Button title="Criar tema" variant="secondary" disabled={full} onPress={() => open({ ...newCustomTheme(seedOf(selected, themes), themes), isNew: true })} />
      {full ? <Text style={styles.muted}>Limite de {MAX_CUSTOM_THEMES} temas: apague um para criar outro.</Text> : null}
      <ThemeEditorHost inCall={inCall} onSaved={saved} />
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs }
})
