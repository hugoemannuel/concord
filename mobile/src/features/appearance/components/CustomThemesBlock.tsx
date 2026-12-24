import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { customThemeKey, MAX_CUSTOM_THEMES, newCustomTheme, seedOf, type CustomTheme } from '../lib/customThemes'
import { inputTheme } from '../lib/themeColors'
import { useCustomThemesStore } from '../store/customThemesStore'
import { ThemeCard } from './ThemeCard'
import { ThemeEditorSheet } from './ThemeEditorSheet'

interface CustomThemesBlockProps {
  /** A escolha na tela e a que está em uso. */
  selected: string
  inUse: string
  onSelect: (key: string) => void
  /** O tema em uso foi editado: reaplica. */
  onEditedInUse: (key: string) => void
}

/** Os temas da conta: escolher, criar e editar. */
export function CustomThemesBlock({ selected, inUse, onSelect, onEditedInUse }: CustomThemesBlockProps) {
  const themes = useCustomThemesStore((s) => s.themes)
  const [editing, setEditing] = useState<{ theme: CustomTheme; isNew: boolean } | null>(null)
  useEffect(() => void useCustomThemesStore.getState().load(), [])
  const full = themes.length >= MAX_CUSTOM_THEMES
  const saved = (theme: CustomTheme): void => {
    setEditing(null)
    const key = customThemeKey(theme.id)
    if (key === inUse) onEditedInUse(key)
    else onSelect(key)
  }
  return (
    <SettingsBlock title="Seus temas" hint="Crie um tema com as suas cores. Ele fica salvo na sua conta e aparece em todos os seus aparelhos.">
      {themes.map((theme) => {
        const key = customThemeKey(theme.id)
        return (
          <View key={theme.id} style={styles.row}>
            <ThemeCard label={theme.name} theme={inputTheme(theme)} selected={selected === key} onSelect={() => onSelect(key)} />
            <IconButton icon="pencil-outline" label={`Editar ${theme.name}`} onPress={() => setEditing({ theme, isNew: false })} />
          </View>
        )
      })}
      <Button title="Criar tema" variant="secondary" disabled={full} onPress={() => setEditing({ theme: newCustomTheme(seedOf(selected, themes), themes), isNew: true })} />
      {full ? <Text style={styles.muted}>Limite de {MAX_CUSTOM_THEMES} temas: apague um para criar outro.</Text> : null}
      {editing ? <ThemeEditorSheet key={editing.theme.id} {...editing} onSaved={saved} onClose={() => setEditing(null)} /> : null}
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs }
})
