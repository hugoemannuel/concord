import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { veil } from '../theme/tokens'

/** O que falta para o alvo de 44 dp chegar aos 48 que o Android pede, sem mexer no desenho. */
const REACH = 2

/** A onda por cima de um fundo colorido ou de uma foto, em qualquer tema. */
export const RIPPLE_ON_COLOR = 'rgba(255, 255, 255, 0.24)'

export interface TouchableProps extends Omit<PressableProps, 'style' | 'android_ripple'> {
  /** Cor da onda; o padrão serve para os fundos do tema. */
  ripple?: string
  style?: StyleProp<ViewStyle>
}

/**
 * O toque padrão do app: a onda do Android (por cima do conteúdo e recortada nos cantos da caixa) e um alvo que passa um
 * pouco da borda. O tamanho mínimo (MIN_TOUCH) é de quem desenha a caixa.
 */
export function Touchable({ ripple = veil(0.14), style, ...rest }: TouchableProps) {
  return <Pressable accessibilityRole="button" hitSlop={REACH} {...rest} android_ripple={{ color: ripple, foreground: true }} style={[style, styles.clip]} />
}

const styles = StyleSheet.create({
  // A onda não segue o borderRadius sozinha: é o recorte da caixa que a arredonda.
  clip: { overflow: 'hidden' }
})
