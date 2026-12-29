import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

/** O token recém-criado, mostrado uma vez só. */
export function NewToken({ token, onDone }: { token: string; onDone: () => void }) {
  return (
    <View style={styles.box}>
      <Text accessibilityLiveRegion="polite" style={styles.text}>
        Copie agora e guarde num lugar seguro. Ele não aparece de novo.
      </Text>
      <Text selectable accessibilityLabel={`Token: ${token}`} style={styles.token}>
        {token}
      </Text>
      <Button title="Copiar" label="Copiar Token" variant="secondary" onPress={() => void copyText(token, 'Copiado.')} />
      <View style={styles.notice}>
        <Ionicons name="alert-circle-outline" size={20} color={colors.textWarning} />
        <Text style={styles.noticeText}>Quem tiver este token age pela sua conta, com as permissões que você marcou. Não mande para ninguém nem cole em conversa. Se vazar, apague.</Text>
      </View>
      <Button title="Já guardei" onPress={onDone} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.lg },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  token: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput, color: colors.textStrong, fontFamily: 'monospace', fontSize: fontSize.sm },
  notice: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(240,178,50,0.12)' },
  noticeText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 }
})
