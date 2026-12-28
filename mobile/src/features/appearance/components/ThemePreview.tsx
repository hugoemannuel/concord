import { useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { ThemeColors } from '../../../shared/theme/savedTheme'
import { radiusFor, spacingFor } from '../../../shared/theme/themeShape'
import { colors, radius } from '../../../shared/theme/tokens'
import { useNameFont } from '../../profile/hooks/useNameFont'
import { FONT_OPTIONS } from '../lib/themeFonts'
import { PanelFill, ThemeArt } from './ThemeArt'

interface FrameProps {
  theme: ThemeColors
  height: number
  still?: boolean
  side: ReactNode
  chat: ReactNode
}

/** A lista e a conversa em miniatura, com o fundo do tema atrás. */
function Frame({ theme, height, still = false, side, chat }: FrameProps) {
  const [width, setWidth] = useState(0)
  const { extras, colors: c } = theme
  const panels = extras ?? { side: { color: c.bgSecondary }, chat: { color: c.bgPrimary } }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.preview, { height, backgroundColor: c.bgPrimary }]}
    >
      {extras?.art && width > 0 ? <ThemeArt art={extras.art} size={{ width, height }} still={still} /> : null}
      <View style={styles.side}>
        <PanelFill fill={panels.side} />
        {side}
      </View>
      <View style={styles.chat}>
        <PanelFill fill={panels.chat} />
        {chat}
      </View>
    </View>
  )
}

const gradientOf = (css: string | undefined) => (css ? { backgroundImage: css } : null)

/** Uma miniatura do app com as cores do tema: a lista, o chat e o destaque. */
export function ThemePreview({ theme, height = 72 }: { theme: ThemeColors; height?: number }) {
  const c = theme.colors
  const line = (width: `${number}%`, color: string) => <View style={[styles.line, { width, backgroundColor: color }]} />
  return (
    <Frame
      theme={theme}
      height={height}
      still
      side={
        <View style={styles.lines}>
          {line('80%', c.textStrong)}
          {line('60%', c.textMuted)}
        </View>
      }
      chat={
        <View style={styles.lines}>
          {line('70%', c.textNormal)}
          {line('45%', c.textMuted)}
          <View style={[styles.button, { backgroundColor: c.brand }, gradientOf(theme.extras?.brand)]} />
        </View>
      }
    />
  )
}

/** A família da fonte do tema; undefined = a do aparelho (ou ainda carregando). */
function useThemeFamily(font: string | undefined): string | undefined {
  const option = FONT_OPTIONS.find((f) => f.id === font)
  const bundled = useNameFont(option?.bundled ?? 'default')
  return option?.system ?? bundled
}

const BASE_SPACING = { gap: 6, pad: 8 }
const BASE_RADIUS = { row: 4, field: 8, card: 12 }

/** A prévia grande do editor: um pedaço do app de verdade, com a letra, os cantos e o espaço do tema. */
export function ThemeDemo({ theme, height }: { theme: ThemeColors; height: number }) {
  const { colors: c, extras } = theme
  const fontFamily = useThemeFamily(extras?.shape.font)
  const { gap, pad } = spacingFor(BASE_SPACING, extras?.shape.density)
  const corner = radiusFor(BASE_RADIUS, extras?.shape.radius)
  const text = (color: string, size: number, bold = false) => ({ color, fontSize: size, fontFamily, fontWeight: bold ? ('600' as const) : undefined })
  return (
    <Frame
      theme={theme}
      height={height}
      side={
        <View style={{ gap, padding: pad }}>
          <Text numberOfLines={1} style={[text(c.textStrong, 12, true), { backgroundColor: c.bgAccent, borderRadius: corner.row, padding: gap }]}>
            # geral
          </Text>
          <Text numberOfLines={1} style={[text(c.interactiveNormal, 12), { padding: gap }]}>
            # jogos
          </Text>
        </View>
      }
      chat={
        <View style={[styles.demo, { gap, padding: pad }]}>
          <View style={[{ gap: 2, padding: pad, borderRadius: corner.card, backgroundColor: c.bgSurface }, gradientOf(extras?.surface)]}>
            <Text numberOfLines={1} style={text(c.textStrong, 13, true)}>
              Ana <Text style={text(c.textFaint, 11)}>agora</Text>
            </Text>
            <Text numberOfLines={1} style={text(c.textNormal, 13)}>
              Bora jogar hoje?
            </Text>
          </View>
          <View style={[styles.composer, { gap }]}>
            <View style={[styles.field, { borderRadius: corner.field, backgroundColor: c.bgInput, borderColor: c.borderNormal }]} />
            <Text style={[text(c.white, 12, true), { paddingVertical: gap, paddingHorizontal: pad, borderRadius: corner.field, backgroundColor: c.brand }, gradientOf(extras?.brand)]}>Enviar</Text>
          </View>
        </View>
      }
    />
  )
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle },
  side: { width: '34%' },
  chat: { flex: 1 },
  lines: { flex: 1, gap: 6, padding: 6 },
  line: { height: 6, borderRadius: 3 },
  button: { width: 28, height: 12, borderRadius: 4, marginTop: 'auto', alignSelf: 'flex-end' },
  demo: { flex: 1, justifyContent: 'space-between' },
  composer: { flexDirection: 'row', alignItems: 'center' },
  field: { flex: 1, height: 28, borderWidth: 1 }
})
