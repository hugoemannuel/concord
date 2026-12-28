import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'

/** O que posiciona o nome na linha e, quando ele tem camadas, vai para a caixa em volta, não para o texto. */
const BOX_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical'] as const

const DEFAULT_SIZE = 14

/** Separa o estilo de quem usa o nome em caixa (posição) e texto (letra e cor). Sem cor nenhuma, o Android pintaria de preto. */
export function splitNameStyle(style: StyleProp<TextStyle>): { box: ViewStyle; text: TextStyle; size: number } {
  const text: Record<string, unknown> = { color: colors.textStrong, ...StyleSheet.flatten(style) }
  const box: Record<string, unknown> = {}
  for (const key of BOX_KEYS) {
    if (key in text) box[key] = text[key]
    delete text[key]
  }
  return { box, text, size: typeof text.fontSize === 'number' ? text.fontSize : DEFAULT_SIZE }
}
