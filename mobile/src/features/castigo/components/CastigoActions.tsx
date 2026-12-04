import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useCastigoTarget } from '../hooks/useCastigoTarget'
import { CASTIGO_COPY } from '../lib/castigoCopy'
import { CastigoSheet } from './CastigoSheet'

/** "Castigo…" e "Tirar castigo" na folha de alguém da call de um servidor (só para quem pode). */
export function CastigoActions({ serverId, callId, userId, name }: { serverId: string; callId: string | null; userId: string; name: string }) {
  const castigo = useCastigoTarget(serverId, callId, userId, name)
  const [open, setOpen] = useState(false)
  if (!castigo.canOpen && !castigo.canLift) return null
  return (
    <View style={styles.row}>
      {castigo.canOpen ? <Button title={CASTIGO_COPY.menuItem} variant="secondary" onPress={() => setOpen(true)} /> : null}
      {castigo.canLift ? <Button title={CASTIGO_COPY.liftItem} variant="secondary" onPress={() => void castigo.lift()} /> : null}
      {open ? <CastigoSheet target={castigo.target} onClose={() => setOpen(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
