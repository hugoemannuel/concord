import { StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { inkRuns, type Stops, type Window } from '../../lib/name/nameInk'
import type { NameShadow } from '../../lib/name/nameLook'

/** O que todo pedaço do nome recebe: o texto, a letra e quantas linhas. */
export interface NameParts {
  name: string
  /** Letra, tamanho e cor de quem está em volta. */
  text: StyleProp<TextStyle>
  /** Onde o nome fica na linha (flex, margem...). */
  box: StyleProp<ViewStyle>
  lines: number
  /** Tamanho da letra, para o que é medido em relação a ela. */
  size: number
}

const shadowStyle = ({ color, blur, offset = 0, side }: NameShadow): TextStyle => ({
  textShadowColor: color,
  textShadowRadius: blur,
  textShadowOffset: { width: side ?? offset, height: side ? 0 : offset }
})

interface NameTextProps {
  name: string
  style: StyleProp<TextStyle>
  lines: number
  /** Degradê deitado: uma cor por letra. */
  stops?: Stops
  window?: Window
  shadow?: NameShadow
  /** Cópia de enfeite, por cima ou por baixo do nome: o leitor de tela não lê. */
  copy?: boolean
}

const HIDDEN = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const

/** O nome como texto do Android, numa cor ou em degradê. */
export function NameText({ name, style, lines, stops, window, shadow, copy }: NameTextProps) {
  return (
    <Text numberOfLines={lines} {...(copy ? HIDDEN : null)} style={[style, shadow && shadowStyle(shadow), copy && styles.copy]}>
      {stops
        ? inkRuns(name, stops, window).map((run, i) => (
            <Text key={i} style={{ color: run.color }}>
              {run.text}
            </Text>
          ))
        : name}
    </Text>
  )
}

const styles = StyleSheet.create({
  copy: { ...StyleSheet.absoluteFill }
})
