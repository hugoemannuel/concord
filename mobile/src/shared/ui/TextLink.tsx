import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius } from '../theme/tokens'
import { Touchable } from './Touchable'

interface TextLinkProps {
  title: string
  onPress: () => void
}

/** Link de texto (alvo de toque de 48 dp, anunciado como link). */
export function TextLink({ title, onPress }: TextLinkProps) {
  return (
    <Touchable accessibilityRole="link" accessibilityLabel={title} onPress={onPress} style={styles.link}>
      <Text style={styles.text}>{title}</Text>
    </Touchable>
  )
}

const styles = StyleSheet.create({
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start', borderRadius: radius.sm },
  text: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '600' }
})
