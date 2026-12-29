import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { themeExtras } from '../../../shared/theme/tokens'
import { EffectsFocusProvider } from '../../profile/components/EffectsFocus'
import { PanelFill, ThemeArt } from './ThemeArt'

/**
 * O fundo do tema próprio atrás de uma conversa ("chat") ou de uma lista ("side"): a arte e o painel por cima. Nos
 * temas prontos não desenha nada, e o efeito para quando outra tela abre por cima.
 */
export function ThemePanel({ kind }: { kind: 'chat' | 'side' }) {
  // O tamanho da janela, e não o do painel: a arte não muda de lugar quando o teclado abre.
  const { width, height } = useWindowDimensions()
  if (!themeExtras) return null
  const { art } = themeExtras
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.fill}>
      {art ? (
        <EffectsFocusProvider>
          <View style={[styles.window, { width, height }]}>
            <ThemeArt art={art} size={{ width, height }} />
          </View>
        </EffectsFocusProvider>
      ) : null}
      <PanelFill fill={themeExtras[kind]} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  window: { position: 'absolute', top: 0, left: 0 }
})
