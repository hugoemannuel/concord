import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { expiryLabel } from '../../invitelinks/lib/inviteOptions'
import type { PersonalToken } from '../api/tokens'
import { permissionsLabel } from '../lib/permissionLabels'
import { usedLabel } from '../lib/tokenDraft'

const dateLabel = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR')

function Row({ token, now, onAsk }: { token: PersonalToken; now: number; onAsk: () => void }) {
  const expired = token.expires_at !== undefined && Date.parse(token.expires_at) <= now
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{token.name}</Text>
      <Text style={styles.scopes}>{permissionsLabel(token.scopes)}</Text>
      <Text style={styles.meta}>Criado em {dateLabel(token.created_at)}</Text>
      <Text style={styles.meta}>{usedLabel(token.last_used_at, now)}</Text>
      <Text style={[styles.meta, expired && styles.expired]}>{expiryLabel(token.expires_at ?? null, now)}</Text>
      <Button title="Apagar" label={`Apagar ${token.name}`} variant="secondary" onPress={onAsk} />
    </View>
  )
}

interface TokenListProps {
  tokens: PersonalToken[]
  now: number
  onRemove: (id: string) => Promise<void>
}

/** Os tokens da conta, com o apagar. */
export function TokenList({ tokens, now, onRemove }: TokenListProps) {
  const [asking, setAsking] = useState<PersonalToken | null>(null)
  if (tokens.length === 0) return <Text style={styles.empty}>Nenhum token ainda.</Text>
  return (
    <>
      {tokens.map((t) => (
        <Row key={t.id} token={t} now={now} onAsk={() => setAsking(t)} />
      ))}
      {asking ? (
        <ConfirmSheet title={`Apagar ${asking.name}?`} confirmLabel="Apagar token" onClose={() => setAsking(null)} onConfirm={() => onRemove(asking.id)}>
          O que usa este token para de funcionar na hora. Não dá para desfazer.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  scopes: { color: colors.textSecondary, fontSize: fontSize.sm },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  expired: { color: colors.textDanger },
  empty: { padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
