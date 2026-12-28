import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { resendVerification } from '../api/auth'
import { emailActionErrorMessage } from '../lib/loginError'
import { useAuthStore } from '../store/authStore'

type Status = 'idle' | 'sending' | 'sent'

/**
 * Aviso no topo enquanto o e-mail não foi confirmado (o EmailVerifyBanner do desktop). Só aparece quando o
 * servidor diz explicitamente que não foi (contas antigas não trazem o campo).
 */
export function EmailVerifyBanner() {
  const user = useAuthStore((s) => s.user)
  const [dismissed, setDismissed] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState<string | null>(null)
  if (!user || user.email_verified !== false || dismissed) return null

  async function resend(email: string): Promise<void> {
    setStatus('sending')
    setMessage(null)
    try {
      const { sent } = await resendVerification()
      setStatus('sent')
      setMessage(sent ? `Enviamos um novo e-mail para ${email}.` : 'Seu e-mail já está confirmado.')
    } catch (err) {
      setStatus('idle')
      setMessage(emailActionErrorMessage(err))
    }
  }

  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <View style={styles.texts}>
        <Text style={styles.text}>{message ?? `Confirme seu e-mail (${user.email}): é por ele que você recupera a conta se esquecer a senha.`}</Text>
        {status !== 'sent' ? (
          <Pressable accessibilityRole="button" disabled={status === 'sending'} onPress={() => void resend(user.email)} style={styles.resend}>
            <Text style={styles.resendText}>{status === 'sending' ? 'Enviando…' : 'Reenviar e-mail'}</Text>
          </Pressable>
        ) : null}
      </View>
      <IconButton icon="close" label="Fechar aviso" onPress={() => setDismissed(true)} />
    </View>
  )
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.lg, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.borderNormal, backgroundColor: colors.bgSurface },
  texts: { flex: 1, minWidth: 0 },
  text: { color: colors.textWarning, fontSize: fontSize.sm },
  resend: { minHeight: MIN_TOUCH, alignSelf: 'flex-start', justifyContent: 'center' },
  resendText: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '700', textDecorationLine: 'underline' }
})
