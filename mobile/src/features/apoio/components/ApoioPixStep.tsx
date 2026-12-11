import { Ionicons } from '@expo/vector-icons'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { ApoioCharge } from '../api/apoio'
import { formatBRL } from '../lib/apoio'

interface Props {
  charge: ApoioCharge
  copied: boolean
  onCopy(): void
}

/** Segundo passo: o Pix gerado. No celular, copiar o código é o caminho principal. */
export function ApoioPixStep({ charge, copied, onCopy }: Props) {
  const label = copied ? 'Código copiado' : 'Copiar código'
  return (
    <View style={styles.step}>
      <Text accessibilityRole="header" style={styles.title}>
        {formatBRL(charge.amount_cents)} via Pix
      </Text>
      <Text style={styles.text}>Escaneie no app do banco ou copie o código. Vale por 30 minutos.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onCopy} style={({ pressed }) => [styles.copy, pressed && styles.down]}>
        <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={20} color={colors.white} />
        <Text style={styles.copyText}>{label}</Text>
      </Pressable>
      <Text selectable numberOfLines={1} style={styles.code}>
        {charge.qr_code}
      </Text>
      {charge.qr_base64 ? <Image accessibilityLabel="QR code do Pix" source={{ uri: `data:image/png;base64,${charge.qr_base64}` }} style={styles.qr} /> : null}
      <View style={styles.waiting}>
        <View style={styles.dot} />
        <Text style={styles.waitingText}>aguardando pagamento…</Text>
      </View>
      <Text style={styles.small}>Pode fechar esta janela: quando cair, o Salinha Bot avisa você na DM.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  step: { alignItems: 'center', gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
  copy: { alignSelf: 'stretch', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brand },
  copyText: { color: colors.white, fontSize: fontSize.md, fontWeight: '600' },
  down: { opacity: 0.7 },
  code: { alignSelf: 'stretch', borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.textMuted, fontSize: fontSize.xs, fontFamily: 'monospace' },
  qr: { width: 200, height: 200, borderRadius: radius.md, backgroundColor: colors.white },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.07)', paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.yellow },
  waitingText: { color: colors.textNormal, fontSize: fontSize.xs, fontWeight: '600' },
  small: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' }
})
