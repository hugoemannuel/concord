import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { NATAL_THEME_ID, natalSeasonOpen } from '../../../shared/theme/natalSeason'
import { NATAL_THEME } from '../../../shared/theme/natalTheme'
import { spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { NatalOptions } from '../../seasonal/components/NatalOptions'
import { useServerThemePrefStore } from '../../serverprofile/store/serverThemePrefStore'
import { applyTheme, currentPreference, switchNatal } from '../lib/applyTheme'
import { presetTheme } from '../lib/themeColors'
import { DEFAULT_THEME, THEMES } from '../lib/themes'
import { useCustomThemesStore } from '../store/customThemesStore'
import { ApplyThemeBar } from './ApplyThemeBar'
import { CustomThemesBlock } from './CustomThemesBlock'
import { ThemeCard } from './ThemeCard'

/** Configurações → Aparência: o tema (vale neste aparelho e reinicia o app), os temas da conta e o fundo dos servidores. */
export function AppearanceSection() {
  const [inUse] = useState(currentPreference)
  const [selected, setSelected] = useState(inUse)
  const inCall = useCallSessionStore((s) => s.phase !== 'idle')
  const showServers = useServerThemePrefStore((s) => s.enabled)
  const followSystem = selected === 'system'
  const apply = (key: string): void => void applyTheme(key, useCustomThemesStore.getState().themes)
  return (
    <View style={styles.section}>
      <SwitchRow title="Seguir o sistema" description="Usa o Claro ou o Escuro conforme o modo do sistema." value={followSystem} onChange={(on) => setSelected(on ? 'system' : inUse === 'system' ? DEFAULT_THEME : inUse)} />
      <SettingsBlock title="Tema" hint="A escolha vale só neste aparelho; os temas que você cria ficam na sua conta.">
        <View accessibilityRole="radiogroup" accessibilityLabel="Tema" style={styles.grid}>
          {THEMES.map((theme) => (
            <ThemeCard key={theme.id} label={theme.label} description={theme.description} theme={presetTheme(theme.id)} selected={selected === theme.id} onSelect={() => setSelected(theme.id)} />
          ))}
          {natalSeasonOpen() ? <ThemeCard label="Natal" description="Noite de inverno com neve e pisca-pisca." theme={NATAL_THEME} selected={selected === NATAL_THEME_ID} onSelect={() => setSelected(NATAL_THEME_ID)} /> : null}
        </View>
      </SettingsBlock>
      {inUse === NATAL_THEME_ID ? <NatalOptions inCall={inCall} onRestore={() => void switchNatal(false)} /> : null}
      <CustomThemesBlock selected={selected} onSelect={setSelected} inCall={inCall} onUse={apply} />
      <SwitchRow title="Mostrar o fundo dos servidores" description="Enquanto você está num servidor, o app usa o fundo que ele escolheu." value={showServers} onChange={(on) => useServerThemePrefStore.getState().setEnabled(on)} />
      {selected === inUse ? null : <ApplyThemeBar inCall={inCall} onApply={() => apply(selected)} />}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
