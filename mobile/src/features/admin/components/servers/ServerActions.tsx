import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Section } from '../../../team/components/kit/Blocks'
import type { ServerDetail, ServerRow } from '../../api/admin'
import { useServerAction } from '../../hooks/useServerAction'
import { SERVER_ACTION_LABELS, visibleServerActions, type ServerActionKind } from '../../lib/serverActions'
import { ServerActionSheet } from './actions/ServerActionSheet'

interface ServerActionsProps {
  server: ServerDetail
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onPatched: (patch: Partial<ServerRow>) => void
  onDeleted: () => void
}

/** Os botões de moderação do servidor; cada um abre a sua folha antes de agir. */
export function ServerActions({ server, busy, onPatched, onDeleted }: ServerActionsProps) {
  const [active, setActive] = useState<ServerActionKind | null>(null)
  const runner = useServerAction(server, onPatched, onDeleted)
  const locked = busy || runner.pending !== null
  return (
    <Section title="Ações" hint={server.official ? 'Servidor oficial: suspender, transferir posse e apagar ficam desativados.' : undefined}>
      <View style={styles.buttons}>
        {visibleServerActions(server).map((kind) => (
          <Button key={kind} title={SERVER_ACTION_LABELS[kind]} variant="secondary" disabled={locked} onPress={() => setActive(kind)} />
        ))}
      </View>
      {active ? <ServerActionSheet kind={active} server={server} runner={runner} onClose={() => setActive(null)} /> : null}
    </Section>
  )
}

const styles = StyleSheet.create({ buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
