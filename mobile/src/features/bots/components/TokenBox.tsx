import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { CopyBox } from './CopyBox'

/** O token recém-criado: a única vez em que ele aparece. */
export function TokenBox({ token }: { token: string }) {
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.title}>
        Guarde o token do bot
      </Text>
      <Text style={styles.text}>
        É a senha dele, e aparece só agora. Você só precisa dele para ligar um programa ao bot. Não mande para ninguém, nem para uma IA. Perdeu? Gere outro na aba Avançado.
      </Text>
      <CopyBox label="Token" value={token} copyLabel="Copiar token" />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(240,178,50,0.4)', backgroundColor: 'rgba(240,178,50,0.1)' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
