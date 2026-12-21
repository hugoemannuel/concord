import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { typingSegments, type TypingStyle } from '../../chat/lib/typing'
import { TypingDrawing } from './TypingDrawing'

/** Marcas que isolam a frase: um texto da direita para a esquerda não passa na frente do nome. */
const isolate = (text: string): string => `\u2068${text}\u2069`

/** "Fulano está digitando…": o desenho e a frase, no chat e na prévia. */
export function TypingLine({ names, style }: { names: string[]; style?: TypingStyle }) {
  return (
    <>
      <TypingDrawing id={style?.animation} />
      <Text style={styles.text} numberOfLines={1}>
        {typingSegments(names, style?.phrase).map((s, i) => (
          <Text key={i} style={s.bold ? styles.bold : undefined}>
            {s.phrase ? isolate(s.text) : s.text}
          </Text>
        ))}
      </Text>
    </>
  )
}

const styles = StyleSheet.create({
  text: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm },
  bold: { color: colors.textNormal, fontWeight: '600' }
})
