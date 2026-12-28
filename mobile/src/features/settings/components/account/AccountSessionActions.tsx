import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { DeleteAccountSheet } from './DeleteAccountSheet'
import { LogoutAllSheet } from './LogoutAllSheet'

/** Minha conta → sair de todos os dispositivos e excluir a conta (como no desktop). */
export function AccountSessionActions() {
  const [dialog, setDialog] = useState<'logout-all' | 'delete' | null>(null)
  const close = (): void => setDialog(null)

  return (
    <View style={styles.actions}>
      <Button title="Sair de todos os dispositivos" variant="secondary" onPress={() => setDialog('logout-all')} />
      <Button title="Excluir conta" variant="danger" onPress={() => setDialog('delete')} />
      {dialog === 'logout-all' ? <LogoutAllSheet onClose={close} /> : null}
      {dialog === 'delete' ? <DeleteAccountSheet onClose={close} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm }
})
