import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { PurgeMessagesSheet } from './PurgeMessagesSheet'

/** Configurações → Privacidade → Histórico: abre a limpeza das próprias mensagens. */
export function HistorySection() {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Histórico</Text>
      <Text style={styles.muted}>Apague as mensagens que você enviou, em todo lugar ou só num servidor ou numa DM.</Text>
      <Button title="Apagar minhas mensagens" variant="danger" onPress={() => setOpen(true)} />
      {open ? <PurgeMessagesSheet onClose={() => setOpen(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
