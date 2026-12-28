import { useMemo } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { ThemePanel } from '../../appearance/components/ThemePanel'
import { useServerProfile } from '../hooks/useServerProfile'
import { serverBackdrop, type ServerBackdropLook } from '../lib/serverBackdrop'
import { serverThemeInput } from '../lib/serverThemeInput'
import { useServerThemePrefStore } from '../store/serverThemePrefStore'

/** A arte com o véu por cima (também a prévia do editor). */
export function BackdropArt({ look }: { look: ServerBackdropLook }) {
  return (
    <View testID="server-backdrop" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { backgroundColor: look.color }, look.gradient ? { backgroundImage: look.gradient } : null]}>
      {look.image ? <Image source={{ uri: look.image }} resizeMode="cover" blurRadius={look.blur} style={StyleSheet.absoluteFill} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bgPrimary, opacity: look.veil }]} />
    </View>
  )
}

/**
 * O fundo que o servidor escolheu, atrás da lista de canais ("side") e do chat dele. Sem ele, ou para quem desligou
 * em Aparência, o do tema da pessoa.
 */
export function ServerBackdrop({ serverId, panel = 'chat' }: { serverId: string | undefined; panel?: 'chat' | 'side' }) {
  const theme = useServerProfile(serverId)?.theme
  const enabled = useServerThemePrefStore((s) => s.enabled)
  const look = useMemo(() => {
    const input = serverThemeInput(theme)
    return input && serverBackdrop(input, { background: colors.bgPrimary, text: colors.textMuted })
  }, [theme])
  return enabled && look ? <BackdropArt look={look} /> : <ThemePanel kind={panel} />
}
