import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { agoLabel } from '../../../shared/lib/agoLabel'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { permissionsLabel } from '../../oauth/lib/permissionLabels'
import type { Connection } from '../api/connections'

function Row({ connection, now, onAsk }: { connection: Connection; now: number; onAsk: () => void }) {
  const { client_name: name, client_host: host, scopes, last_used_at } = connection
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={[styles.text, !host && styles.warning]}>{host || 'Endereço não conferido'}</Text>
      <Text style={styles.text}>{permissionsLabel(scopes)}</Text>
      <Text style={styles.muted}>Usada {agoLabel(last_used_at, now)}</Text>
      <View style={styles.action}>
        <Button title="Desligar" label={`Desligar ${name}`} variant="secondary" onPress={onAsk} />
      </View>
    </View>
  )
}

interface ConnectionListProps {
  connections: Connection[]
  now: number
  onDisconnect: (id: string) => Promise<void>
}

/** As IAs ligadas à conta, com o desligar. Sem nenhuma, quem usa não mostra a lista. */
export function ConnectionList({ connections, now, onDisconnect }: ConnectionListProps) {
  const [asking, setAsking] = useState<Connection | null>(null)
  return (
    <View style={styles.list}>
      {connections.map((c) => (
        <Row key={c.id} connection={c} now={now} onAsk={() => setAsking(c)} />
      ))}
      {asking ? (
        <ConfirmSheet title={`Desligar ${asking.client_name}?`} confirmLabel="Desligar" onConfirm={() => onDisconnect(asking.id)} onClose={() => setAsking(null)}>
          Ela perde o acesso à sua conta na hora. O que ela já fez continua como está. Para usar de novo, é só ligar outra vez.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  warning: { color: colors.textWarning },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  action: { alignItems: 'flex-start', marginTop: spacing.xs }
})
