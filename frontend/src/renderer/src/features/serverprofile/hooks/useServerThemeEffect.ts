import { useEffect, useMemo } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { activeTheme } from '../../appearance/lib/themeBackdrop'
import { customThemesCss } from '../../appearance/lib/themeCss'
import { imageOrigin } from '../../appearance/lib/themeImage'
import { schemeOf } from '../../appearance/lib/palette'
import type { ThemeInput } from '../../appearance/lib/themeInput'
import { writeStyleSheet } from '../../appearance/lib/themeStyleSheet'
import { useCustomThemesStore } from '../../appearance/store/customThemesStore'
import { selectDraft, useThemeEditorStore } from '../../appearance/store/themeEditorStore'
import { setThemePreview, useThemeStore } from '../../settings/store/themeStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import type { ServerTheme } from '../api/serverProfile'
import { withOwnShape } from '../lib/ownShape'
import { serverThemeInput } from '../lib/serverThemeInput'
import { useServerThemePrefStore } from '../store/serverThemePrefStore'
import { useServerProfile } from './useServerProfile'

const SERVER_THEME_STYLE = 'salinha-server-theme'
const SERVER_THEME_KEY = 'custom-server'
const IMAGE_ORIGIN = imageOrigin(API_BASE_URL)

/** O fundo do servidor; nas configurações dele, com a forma do tema da pessoa (lib/ownShape). */
function useServerInput(theme: ServerTheme | undefined): ThemeInput | null {
  const inServerSettings = useServerSettingsStore((s) => s.open)
  const applied = useThemeStore((s) => s.theme)
  const themes = useCustomThemesStore((s) => s.themes)
  return useMemo(() => {
    const input = serverThemeInput(theme)
    return input && inServerSettings ? withOwnShape(input, activeTheme(null, applied, themes)) : input
  }, [theme, inServerSettings, applied, themes])
}

/**
 * Enquanto a pessoa está no servidor, o app mostra o fundo dele pelo mesmo
 * mecanismo da prévia do editor de tema. Cede a vez ao editor e às Configurações
 * (lá a pessoa precisa ver o tema dela) e respeita quem desligou.
 */
export function useServerThemeEffect(serverId: string | undefined): void {
  const profile = useServerProfile(serverId)
  const enabled = useServerThemePrefStore((s) => s.enabled)
  const editing = useThemeEditorStore((s) => selectDraft(s) !== null)
  const inSettings = useSettingsStore((s) => s.open)
  const input = useServerInput(profile?.theme)
  const show = enabled && !editing && !inSettings ? input : null

  useEffect(() => {
    if (!show) return
    writeStyleSheet(SERVER_THEME_STYLE, customThemesCss([{ key: SERVER_THEME_KEY, input: show }], IMAGE_ORIGIN))
    setThemePreview({ key: SERVER_THEME_KEY, scheme: schemeOf(show.background) })
    return () => {
      setThemePreview(null)
      writeStyleSheet(SERVER_THEME_STYLE, '')
    }
  }, [show])
}
