import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { logoutAll } from '../../../auth/api/account'
import { leaveDevice } from '../../lib/leaveDevice'

/**
 * Confirma "Sair de todos os dispositivos" (este também sai). Se o servidor falhar, ninguém sai e a pessoa fica
 * sabendo: quem pede isso costuma ter perdido um aparelho, e achar que ele saiu seria pior que tentar de novo.
 */
export function LogoutAllSheet({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await logoutAll()
    } catch {
      setError('Não foi possível encerrar as sessões. Tente de novo.')
      setBusy(false)
      return
    }
    await leaveDevice()
    showToast('Você saiu de todos os dispositivos.')
  }

  return (
    <ModalSheet title="Sair de todos os dispositivos" onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>
        Todos os aparelhos e navegadores em que a sua conta está aberta saem na hora, inclusive este. Para voltar, é só
        entrar de novo com a senha.
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
        <Button title="Sair de todos" variant="danger" onPress={() => void confirm()} loading={busy} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.md },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
