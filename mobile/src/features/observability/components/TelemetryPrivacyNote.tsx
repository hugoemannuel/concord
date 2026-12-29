import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'

/** Configurações → Privacidade: o que as estatísticas das calls e lives mandam (ADR 0029). O mesmo texto do desktop. */
export function TelemetryPrivacyNote() {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Estatísticas das calls e lives</Text>
      <Text style={styles.text}>
        Durante calls e lives, o app manda ao servidor números técnicos da conexão e do vídeo (qualidade, codec, perda de pacotes, placa de vídeo e sistema) para a gente ver onde as transmissões travam. Nada do que você fala, escreve ou mostra é enviado. Os números ficam guardados por 14 dias e só os devs veem.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  text: { color: colors.textMuted, fontSize: fontSize.sm }
})
