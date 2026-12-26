import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'

/** Configurações → Privacidade: o que o app conta sobre o uso (ADR 0137). O mesmo texto do desktop. */
export function UsagePrivacyNote() {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Uso do app</Text>
      <Text style={styles.text}>
        A gente conta quais funções da Salinha você usa, quantas vezes e em que dias, os minutos de uso, a plataforma e a versão do app, para saber o que vale a pena melhorar. Nunca o que você escreve, fala, busca ou joga, nem com quem. As contagens ficam ligadas à sua conta por 31 dias; depois sobram só os totais, sem ninguém identificado. No painel dos devs aparecem só totais.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  text: { color: colors.textMuted, fontSize: fontSize.sm }
})
